import { requireSession, withRouteErrorHandling } from '@/lib/api-utils';
import {
  getChatById,
  getMessagesByChatId,
  getStreamIdsByChatId,
} from '@/lib/db/queries';
import type { Chat } from '@/lib/db/schema';
import { ChatSDKError } from '@/lib/errors';
import type { ChatMessage } from '@/lib/types';
import { createUIMessageStream, JsonToSseTransformStream } from 'ai';
import { getStreamContext } from '../../route';
import { differenceInSeconds } from 'date-fns';

export const GET = withRouteErrorHandling(
  async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
    const { id: chatId } = await params;

    const streamContext = getStreamContext();
    const resumeRequestedAt = new Date();

    if (!streamContext) {
      return new Response(null, { status: 204 });
    }

    if (!chatId) {
      throw new ChatSDKError('bad_request:api');
    }

    const session = await requireSession('unauthorized:chat');

    let chat: Chat;

    try {
      chat = await getChatById({ id: chatId });
    } catch {
      throw new ChatSDKError('not_found:chat');
    }

    if (!chat) {
      throw new ChatSDKError('not_found:chat');
    }

    if (chat.visibility === 'private' && chat.userId !== session.user.id) {
      throw new ChatSDKError('forbidden:chat');
    }

    const streamIds = await getStreamIdsByChatId({ chatId });

    if (!streamIds.length) {
      throw new ChatSDKError('not_found:stream');
    }

    const recentStreamId = streamIds.at(-1);

    if (!recentStreamId) {
      throw new ChatSDKError('not_found:stream');
    }

    const emptyDataStream = createUIMessageStream<ChatMessage>({
      execute: () => {},
    });

    const stream = await streamContext.resumableStream(recentStreamId, () =>
      emptyDataStream.pipeThrough(new JsonToSseTransformStream()),
    );

    /*
     * For when the generation is streaming during SSR
     * but the resumable stream has concluded at this point.
     */
    if (!stream) {
      const messages = await getMessagesByChatId({ id: chatId });
      const mostRecentMessage = messages.at(-1);

      if (!mostRecentMessage) {
        return new Response(emptyDataStream, { status: 200 });
      }

      if (mostRecentMessage.role !== 'assistant') {
        return new Response(emptyDataStream, { status: 200 });
      }

      const messageCreatedAt = new Date(mostRecentMessage.createdAt);

      if (differenceInSeconds(resumeRequestedAt, messageCreatedAt) > 15) {
        return new Response(emptyDataStream, { status: 200 });
      }

      const restoredStream = createUIMessageStream<ChatMessage>({
        execute: ({ writer }) => {
          writer.write({
            type: 'data-appendMessage',
            data: JSON.stringify(mostRecentMessage),
            transient: true,
          });
        },
      });

      return new Response(
        restoredStream.pipeThrough(new JsonToSseTransformStream()),
        { status: 200 },
      );
    }

    return new Response(stream, { status: 200 });
  },
);
