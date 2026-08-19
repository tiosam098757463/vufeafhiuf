import { getChatById, getVotesByChatId, voteMessage } from '@/lib/db/queries';
import { ChatSDKError } from '@/lib/errors';
import {
  requireOwnership,
  requireSearchParam,
  requireSession,
  withRouteErrorHandling,
} from '@/lib/api-utils';

export const GET = withRouteErrorHandling(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const chatId = requireSearchParam(searchParams, 'chatId');

  const session = await requireSession('unauthorized:vote');

  const chat = await getChatById({ id: chatId });

  if (!chat) {
    throw new ChatSDKError('not_found:chat');
  }

  requireOwnership({
    resourceUserId: chat.userId,
    userId: session.user.id,
    forbiddenCode: 'forbidden:vote',
  });

  const votes = await getVotesByChatId({ id: chatId });

  return Response.json(votes, { status: 200 });
});

export const PATCH = withRouteErrorHandling(async (request: Request) => {
  const {
    chatId,
    messageId,
    type,
  }: { chatId: string; messageId: string; type: 'up' | 'down' } =
    await request.json();

  if (!chatId || !messageId || !type) {
    throw new ChatSDKError(
      'bad_request:api',
      'Parameters chatId, messageId, and type are required.',
    );
  }

  const session = await requireSession('unauthorized:vote');

  const chat = await getChatById({ id: chatId });

  if (!chat) {
    throw new ChatSDKError('not_found:vote');
  }

  requireOwnership({
    resourceUserId: chat.userId,
    userId: session.user.id,
    forbiddenCode: 'forbidden:vote',
  });

  await voteMessage({
    chatId,
    messageId,
    type: type,
  });

  return new Response('Message voted', { status: 200 });
});
