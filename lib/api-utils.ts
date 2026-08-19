import type { Session } from 'next-auth';
import { auth } from '@/app/(auth)/auth';
import { ChatSDKError, type ErrorCode } from './errors';

export type AuthenticatedSession = Session & {
  user: NonNullable<Session['user']>;
};

export async function requireSession(
  unauthorizedCode: ErrorCode,
): Promise<AuthenticatedSession> {
  const session = await auth();

  if (!session?.user) {
    throw new ChatSDKError(unauthorizedCode);
  }

  return session as AuthenticatedSession;
}

export function requireSearchParam(
  searchParams: URLSearchParams,
  name: string,
  message = `Parameter ${name} is required.`,
): string {
  const value = searchParams.get(name);

  if (!value) {
    throw new ChatSDKError('bad_request:api', message);
  }

  return value;
}

export function requireOwnership({
  resourceUserId,
  userId,
  forbiddenCode,
}: {
  resourceUserId: string;
  userId: string;
  forbiddenCode: ErrorCode;
}) {
  if (resourceUserId !== userId) {
    throw new ChatSDKError(forbiddenCode);
  }
}

export function withRouteErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ChatSDKError) {
        return error.toResponse();
      }

      throw error;
    }
  };
}
