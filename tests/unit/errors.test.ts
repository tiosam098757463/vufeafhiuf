import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ChatSDKError,
  getMessageByErrorCode,
  visibilityBySurface,
} from '@/lib/errors';

describe('ChatSDKError', () => {
  it('parses the error code into type and surface', () => {
    const error = new ChatSDKError('not_found:chat');
    expect(error.type).toBe('not_found');
    expect(error.surface).toBe('chat');
  });

  it('stores the cause', () => {
    const error = new ChatSDKError('bad_request:api', 'invalid payload');
    expect(error.cause).toBe('invalid payload');
  });

  it('sets the message from the error code', () => {
    const error = new ChatSDKError('unauthorized:auth');
    expect(error.message).toBe('You need to sign in before continuing.');
  });

  it.each([
    ['bad_request:api', 400],
    ['unauthorized:auth', 401],
    ['forbidden:chat', 403],
    ['not_found:document', 404],
    ['rate_limit:chat', 429],
    ['offline:chat', 503],
  ] as const)('maps %s to status code %i', (code, statusCode) => {
    expect(new ChatSDKError(code).statusCode).toBe(statusCode);
  });
});

describe('ChatSDKError.toResponse', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the code, message, and cause for response-visible surfaces', async () => {
    const error = new ChatSDKError('not_found:chat', 'missing chat');
    const response = error.toResponse();

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      code: 'not_found:chat',
      message: getMessageByErrorCode('not_found:chat'),
      cause: 'missing chat',
    });
  });

  it('hides details and logs for log-visible surfaces', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const error = new ChatSDKError('bad_request:database', 'query failed');
    const response = error.toResponse();

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      code: '',
      message: 'Something went wrong. Please try again later.',
    });
    expect(consoleError).toHaveBeenCalledWith({
      code: 'bad_request:database',
      message: 'An error occurred while executing a database query.',
      cause: 'query failed',
    });
  });
});

describe('getMessageByErrorCode', () => {
  it('returns the database message for any database error code', () => {
    expect(getMessageByErrorCode('bad_request:database')).toBe(
      'An error occurred while executing a database query.',
    );
    expect(getMessageByErrorCode('not_found:database')).toBe(
      'An error occurred while executing a database query.',
    );
  });

  it.each([
    [
      'bad_request:api',
      "The request couldn't be processed. Please check your input and try again.",
    ],
    ['unauthorized:auth', 'You need to sign in before continuing.'],
    ['forbidden:auth', 'Your account does not have access to this feature.'],
    [
      'rate_limit:chat',
      'You have exceeded your maximum number of messages for the day. Please try again later.',
    ],
    [
      'not_found:chat',
      'The requested chat was not found. Please check the chat ID and try again.',
    ],
    [
      'forbidden:chat',
      'This chat belongs to another user. Please check the chat ID and try again.',
    ],
    [
      'unauthorized:chat',
      'You need to sign in to view this chat. Please sign in and try again.',
    ],
    [
      'offline:chat',
      "We're having trouble sending your message. Please check your internet connection and try again.",
    ],
    [
      'not_found:document',
      'The requested document was not found. Please check the document ID and try again.',
    ],
    [
      'forbidden:document',
      'This document belongs to another user. Please check the document ID and try again.',
    ],
    [
      'unauthorized:document',
      'You need to sign in to view this document. Please sign in and try again.',
    ],
    [
      'bad_request:document',
      'The request to create or update the document was invalid. Please check your input and try again.',
    ],
  ] as const)('returns the message for %s', (code, message) => {
    expect(getMessageByErrorCode(code)).toBe(message);
  });

  it('returns a generic message for unknown codes', () => {
    expect(getMessageByErrorCode('not_found:vote')).toBe(
      'Something went wrong. Please try again later.',
    );
  });
});

describe('visibilityBySurface', () => {
  it('only the database surface is log-visible', () => {
    expect(visibilityBySurface.database).toBe('log');

    const otherSurfaces = Object.entries(visibilityBySurface).filter(
      ([surface]) => surface !== 'database',
    );
    for (const [, visibility] of otherSurfaces) {
      expect(visibility).toBe('response');
    }
  });
});
