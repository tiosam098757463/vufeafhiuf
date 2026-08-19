import 'server-only';

import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  type SQL,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  user,
  chat,
  type User,
  document,
  type Suggestion,
  suggestion,
  message,
  vote,
  type DBMessage,
  type Chat,
  stream,
} from './schema';
import type { ArtifactKind } from '@/components/artifact';
import { generateUUID } from '../utils';
import { generateHashedPassword } from './utils';
import type { VisibilityType } from '@/components/visibility-selector';
import { ChatSDKError } from '../errors';

// Optionally, if not using email/pass login, you can
// use the Drizzle adapter for Auth.js / NextAuth
// https://authjs.dev/reference/adapter/drizzle

// biome-ignore lint: Forbidden non-null assertion.
const client = postgres(process.env.POSTGRES_URL!);
const db = drizzle(client);

async function withDbErrorHandling<T>(
  errorMessage: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw new ChatSDKError('bad_request:database', errorMessage);
  }
}

export async function getUser(email: string): Promise<Array<User>> {
  return withDbErrorHandling('Failed to get user by email', async () => {
    return await db.select().from(user).where(eq(user.email, email));
  });
}

export async function createUser(email: string, password: string) {
  const hashedPassword = generateHashedPassword(password);

  return withDbErrorHandling('Failed to create user', async () => {
    return await db.insert(user).values({ email, password: hashedPassword });
  });
}

export async function createGuestUser() {
  const email = `guest-${Date.now()}`;
  const password = generateHashedPassword(generateUUID());

  return withDbErrorHandling('Failed to create guest user', async () => {
    return await db.insert(user).values({ email, password }).returning({
      id: user.id,
      email: user.email,
    });
  });
}

export async function saveChat({
  id,
  userId,
  title,
  visibility,
}: {
  id: string;
  userId: string;
  title: string;
  visibility: VisibilityType;
}) {
  return withDbErrorHandling('Failed to save chat', async () => {
    return await db.insert(chat).values({
      id,
      createdAt: new Date(),
      userId,
      title,
      visibility,
    });
  });
}

export async function deleteChatById({ id }: { id: string }) {
  return withDbErrorHandling('Failed to delete chat by id', async () => {
    await db.delete(vote).where(eq(vote.chatId, id));
    await db.delete(message).where(eq(message.chatId, id));
    await db.delete(stream).where(eq(stream.chatId, id));

    const [chatsDeleted] = await db
      .delete(chat)
      .where(eq(chat.id, id))
      .returning();
    return chatsDeleted;
  });
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  return withDbErrorHandling('Failed to get chats by user id', async () => {
    const extendedLimit = limit + 1;

    const query = (whereCondition?: SQL<any>) =>
      db
        .select()
        .from(chat)
        .where(
          whereCondition
            ? and(whereCondition, eq(chat.userId, id))
            : eq(chat.userId, id),
        )
        .orderBy(desc(chat.createdAt))
        .limit(extendedLimit);

    let filteredChats: Array<Chat> = [];

    if (startingAfter) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, startingAfter))
        .limit(1);

      if (!selectedChat) {
        throw new ChatSDKError(
          'not_found:database',
          `Chat with id ${startingAfter} not found`,
        );
      }

      filteredChats = await query(gt(chat.createdAt, selectedChat.createdAt));
    } else if (endingBefore) {
      const [selectedChat] = await db
        .select()
        .from(chat)
        .where(eq(chat.id, endingBefore))
        .limit(1);

      if (!selectedChat) {
        throw new ChatSDKError(
          'not_found:database',
          `Chat with id ${endingBefore} not found`,
        );
      }

      filteredChats = await query(lt(chat.createdAt, selectedChat.createdAt));
    } else {
      filteredChats = await query();
    }

    const hasMore = filteredChats.length > limit;

    return {
      chats: hasMore ? filteredChats.slice(0, limit) : filteredChats,
      hasMore,
    };
  });
}

export async function getChatById({ id }: { id: string }) {
  return withDbErrorHandling('Failed to get chat by id', async () => {
    const [selectedChat] = await db.select().from(chat).where(eq(chat.id, id));
    return selectedChat;
  });
}

export async function saveMessages({
  messages,
}: {
  messages: Array<DBMessage>;
}) {
  return withDbErrorHandling('Failed to save messages', async () => {
    return await db.insert(message).values(messages);
  });
}

export async function getMessagesByChatId({ id }: { id: string }) {
  return withDbErrorHandling('Failed to get messages by chat id', async () => {
    return await db
      .select()
      .from(message)
      .where(eq(message.chatId, id))
      .orderBy(asc(message.createdAt));
  });
}

export async function voteMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: 'up' | 'down';
}) {
  return withDbErrorHandling('Failed to vote message', async () => {
    const [existingVote] = await db
      .select()
      .from(vote)
      .where(and(eq(vote.messageId, messageId)));

    if (existingVote) {
      return await db
        .update(vote)
        .set({ isUpvoted: type === 'up' })
        .where(and(eq(vote.messageId, messageId), eq(vote.chatId, chatId)));
    }
    return await db.insert(vote).values({
      chatId,
      messageId,
      isUpvoted: type === 'up',
    });
  });
}

export async function getVotesByChatId({ id }: { id: string }) {
  return withDbErrorHandling('Failed to get votes by chat id', async () => {
    return await db.select().from(vote).where(eq(vote.chatId, id));
  });
}

export async function saveDocument({
  id,
  title,
  kind,
  content,
  userId,
}: {
  id: string;
  title: string;
  kind: ArtifactKind;
  content: string;
  userId: string;
}) {
  return withDbErrorHandling('Failed to save document', async () => {
    return await db
      .insert(document)
      .values({
        id,
        title,
        kind,
        content,
        userId,
        createdAt: new Date(),
      })
      .returning();
  });
}

export async function getDocumentsById({ id }: { id: string }) {
  return withDbErrorHandling('Failed to get documents by id', async () => {
    const documents = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(asc(document.createdAt));

    return documents;
  });
}

export async function getDocumentById({ id }: { id: string }) {
  return withDbErrorHandling('Failed to get document by id', async () => {
    const [selectedDocument] = await db
      .select()
      .from(document)
      .where(eq(document.id, id))
      .orderBy(desc(document.createdAt));

    return selectedDocument;
  });
}

export async function deleteDocumentsByIdAfterTimestamp({
  id,
  timestamp,
}: {
  id: string;
  timestamp: Date;
}) {
  return withDbErrorHandling(
    'Failed to delete documents by id after timestamp',
    async () => {
      await db
        .delete(suggestion)
        .where(
          and(
            eq(suggestion.documentId, id),
            gt(suggestion.documentCreatedAt, timestamp),
          ),
        );

      return await db
        .delete(document)
        .where(and(eq(document.id, id), gt(document.createdAt, timestamp)))
        .returning();
    },
  );
}

export async function saveSuggestions({
  suggestions,
}: {
  suggestions: Array<Suggestion>;
}) {
  return withDbErrorHandling('Failed to save suggestions', async () => {
    return await db.insert(suggestion).values(suggestions);
  });
}

export async function getSuggestionsByDocumentId({
  documentId,
}: {
  documentId: string;
}) {
  return withDbErrorHandling(
    'Failed to get suggestions by document id',
    async () => {
      return await db
        .select()
        .from(suggestion)
        .where(and(eq(suggestion.documentId, documentId)));
    },
  );
}

export async function getMessageById({ id }: { id: string }) {
  return withDbErrorHandling('Failed to get message by id', async () => {
    return await db.select().from(message).where(eq(message.id, id));
  });
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  return withDbErrorHandling(
    'Failed to delete messages by chat id after timestamp',
    async () => {
      const messagesToDelete = await db
        .select({ id: message.id })
        .from(message)
        .where(
          and(eq(message.chatId, chatId), gte(message.createdAt, timestamp)),
        );

      const messageIds = messagesToDelete.map((message) => message.id);

      if (messageIds.length > 0) {
        await db
          .delete(vote)
          .where(
            and(eq(vote.chatId, chatId), inArray(vote.messageId, messageIds)),
          );

        return await db
          .delete(message)
          .where(
            and(eq(message.chatId, chatId), inArray(message.id, messageIds)),
          );
      }
    },
  );
}

export async function updateChatVisiblityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: 'private' | 'public';
}) {
  return withDbErrorHandling(
    'Failed to update chat visibility by id',
    async () => {
      return await db
        .update(chat)
        .set({ visibility })
        .where(eq(chat.id, chatId));
    },
  );
}

export async function getMessageCountByUserId({
  id,
  differenceInHours,
}: { id: string; differenceInHours: number }) {
  return withDbErrorHandling(
    'Failed to get message count by user id',
    async () => {
      const twentyFourHoursAgo = new Date(
        Date.now() - differenceInHours * 60 * 60 * 1000,
      );

      const [stats] = await db
        .select({ count: count(message.id) })
        .from(message)
        .innerJoin(chat, eq(message.chatId, chat.id))
        .where(
          and(
            eq(chat.userId, id),
            gte(message.createdAt, twentyFourHoursAgo),
            eq(message.role, 'user'),
          ),
        )
        .execute();

      return stats?.count ?? 0;
    },
  );
}

export async function createStreamId({
  streamId,
  chatId,
}: {
  streamId: string;
  chatId: string;
}) {
  return withDbErrorHandling('Failed to create stream id', async () => {
    await db
      .insert(stream)
      .values({ id: streamId, chatId, createdAt: new Date() });
  });
}

export async function getStreamIdsByChatId({ chatId }: { chatId: string }) {
  return withDbErrorHandling(
    'Failed to get stream ids by chat id',
    async () => {
      const streamIds = await db
        .select({ id: stream.id })
        .from(stream)
        .where(eq(stream.chatId, chatId))
        .orderBy(asc(stream.createdAt))
        .execute();

      return streamIds.map(({ id }) => id);
    },
  );
}
