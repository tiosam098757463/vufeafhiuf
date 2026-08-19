import type { UIMessage } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DBMessage, Document } from '@/lib/db/schema';
import { ChatSDKError } from '@/lib/errors';
import type { ChatMessage } from '@/lib/types';
import {
  cn,
  convertToUIMessages,
  fetcher,
  fetchWithErrorHandlers,
  generateUUID,
  getDocumentTimestampByIndex,
  getLocalStorage,
  getMostRecentUserMessage,
  getTextFromMessage,
  getTrailingMessageId,
  sanitizeText,
} from '@/lib/utils';

describe('cn', () => {
  it('merges class names', () => {
    expect(cn('a', 'b')).toBe('a b');
  });

  it('ignores falsy values', () => {
    expect(cn('a', false, undefined, null, 'b')).toBe('a b');
  });

  it('resolves conflicting tailwind classes with the last one winning', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });
});

describe('generateUUID', () => {
  it('matches the UUID v4 format', () => {
    expect(generateUUID()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('generates unique values', () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateUUID()));
    expect(ids.size).toBe(100);
  });
});

describe('getMostRecentUserMessage', () => {
  const makeMessage = (id: string, role: UIMessage['role']): UIMessage => ({
    id,
    role,
    parts: [],
  });

  it('returns the last user message', () => {
    const messages = [
      makeMessage('1', 'user'),
      makeMessage('2', 'assistant'),
      makeMessage('3', 'user'),
      makeMessage('4', 'assistant'),
    ];
    expect(getMostRecentUserMessage(messages)?.id).toBe('3');
  });

  it('returns undefined when there are no user messages', () => {
    expect(getMostRecentUserMessage([makeMessage('1', 'assistant')])).toBe(
      undefined,
    );
  });

  it('returns undefined for an empty array', () => {
    expect(getMostRecentUserMessage([])).toBe(undefined);
  });
});

describe('getDocumentTimestampByIndex', () => {
  const createdAt = new Date('2024-01-01T00:00:00Z');
  const documents = [{ createdAt } as Document];

  it('returns the timestamp of the document at the given index', () => {
    expect(getDocumentTimestampByIndex(documents, 0)).toBe(createdAt);
  });

  it('returns the current date when documents is null', () => {
    const result = getDocumentTimestampByIndex(
      null as unknown as Array<Document>,
      0,
    );
    expect(result).toBeInstanceOf(Date);
    expect(result).not.toBe(createdAt);
  });

  it('returns the current date when index is out of range', () => {
    const result = getDocumentTimestampByIndex(documents, 2);
    expect(result).toBeInstanceOf(Date);
    expect(result).not.toBe(createdAt);
  });
});

describe('getTrailingMessageId', () => {
  it('returns the id of the last message', () => {
    const messages = [
      { id: 'a', role: 'assistant' as const, content: [] },
      { id: 'b', role: 'assistant' as const, content: [] },
    ];
    expect(getTrailingMessageId({ messages })).toBe('b');
  });

  it('returns null for an empty array', () => {
    expect(getTrailingMessageId({ messages: [] })).toBe(null);
  });
});

describe('sanitizeText', () => {
  it('removes the has_function_call marker', () => {
    expect(sanitizeText('hello <has_function_call>world')).toBe('hello world');
  });

  it('leaves plain text unchanged', () => {
    expect(sanitizeText('hello world')).toBe('hello world');
  });
});

describe('convertToUIMessages', () => {
  it('maps DB messages to UI messages with ISO metadata', () => {
    const createdAt = new Date('2024-06-15T12:30:00Z');
    const dbMessages = [
      {
        id: 'msg-1',
        chatId: 'chat-1',
        role: 'user',
        parts: [{ type: 'text', text: 'hi' }],
        attachments: [],
        createdAt,
      } as DBMessage,
    ];

    const result = convertToUIMessages(dbMessages);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('msg-1');
    expect(result[0].role).toBe('user');
    expect(result[0].parts).toEqual([{ type: 'text', text: 'hi' }]);
    expect(new Date(result[0].metadata?.createdAt ?? '').getTime()).toBe(
      createdAt.getTime(),
    );
  });

  it('returns an empty array for no messages', () => {
    expect(convertToUIMessages([])).toEqual([]);
  });
});

describe('getTextFromMessage', () => {
  it('concatenates only text parts', () => {
    const message = {
      id: '1',
      role: 'assistant',
      parts: [
        { type: 'text', text: 'Hello, ' },
        { type: 'step-start' },
        { type: 'text', text: 'world!' },
      ],
    } as unknown as ChatMessage;

    expect(getTextFromMessage(message)).toBe('Hello, world!');
  });

  it('returns an empty string when there are no text parts', () => {
    const message = {
      id: '1',
      role: 'assistant',
      parts: [{ type: 'step-start' }],
    } as unknown as ChatMessage;

    expect(getTextFromMessage(message)).toBe('');
  });
});

describe('fetcher', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns parsed JSON for a successful response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ data: 42 }), { status: 200 }),
        ),
    );

    await expect(fetcher('/api/test')).resolves.toEqual({ data: 42 });
  });

  it('throws a ChatSDKError for a failed response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({ code: 'not_found:chat', cause: 'missing' }),
            { status: 404 },
          ),
        ),
    );

    const error = await fetcher('/api/test').catch((e) => e);
    expect(error).toBeInstanceOf(ChatSDKError);
    expect(error.type).toBe('not_found');
    expect(error.surface).toBe('chat');
    expect(error.cause).toBe('missing');
  });
});

describe('fetchWithErrorHandlers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the response when successful', async () => {
    const response = new Response('ok', { status: 200 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

    await expect(fetchWithErrorHandlers('/api/test')).resolves.toBe(response);
  });

  it('throws a ChatSDKError for a failed response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 'unauthorized:auth' }), {
          status: 401,
        }),
      ),
    );

    const error = await fetchWithErrorHandlers('/api/test').catch((e) => e);
    expect(error).toBeInstanceOf(ChatSDKError);
    expect(error.statusCode).toBe(401);
  });

  it('throws an offline ChatSDKError when the browser is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    vi.stubGlobal('navigator', { onLine: false });

    const error = await fetchWithErrorHandlers('/api/test').catch((e) => e);
    expect(error).toBeInstanceOf(ChatSDKError);
    expect(error.type).toBe('offline');
    expect(error.surface).toBe('chat');
  });

  it('rethrows the original error when online', async () => {
    const original = new Error('network');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(original));
    vi.stubGlobal('navigator', { onLine: true });

    await expect(fetchWithErrorHandlers('/api/test')).rejects.toBe(original);
  });
});

describe('getLocalStorage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns an empty array when window is undefined', () => {
    expect(getLocalStorage('key')).toEqual([]);
  });

  it('returns parsed values from localStorage when window is defined', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue('["a","b"]'),
    });

    expect(getLocalStorage('key')).toEqual(['a', 'b']);
  });

  it('returns an empty array when the key is missing', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: vi.fn().mockReturnValue(null),
    });

    expect(getLocalStorage('key')).toEqual([]);
  });
});
