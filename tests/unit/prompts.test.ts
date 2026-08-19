import { describe, expect, it } from 'vitest';
import {
  artifactsPrompt,
  getRequestPromptFromHints,
  regularPrompt,
  type RequestHints,
  systemPrompt,
  updateDocumentPrompt,
} from '@/lib/ai/prompts';

const requestHints: RequestHints = {
  latitude: '37.7749',
  longitude: '-122.4194',
  city: 'San Francisco',
  country: 'United States',
};

describe('getRequestPromptFromHints', () => {
  it('includes all request hints', () => {
    const prompt = getRequestPromptFromHints(requestHints);
    expect(prompt).toContain('lat: 37.7749');
    expect(prompt).toContain('lon: -122.4194');
    expect(prompt).toContain('city: San Francisco');
    expect(prompt).toContain('country: United States');
  });
});

describe('systemPrompt', () => {
  it('omits the artifacts prompt for the reasoning model', () => {
    const prompt = systemPrompt({
      selectedChatModel: 'chat-model-reasoning',
      requestHints,
    });

    expect(prompt).toContain(regularPrompt);
    expect(prompt).toContain(getRequestPromptFromHints(requestHints));
    expect(prompt).not.toContain(artifactsPrompt);
  });

  it('includes the artifacts prompt for other models', () => {
    const prompt = systemPrompt({
      selectedChatModel: 'chat-model',
      requestHints,
    });

    expect(prompt).toContain(regularPrompt);
    expect(prompt).toContain(getRequestPromptFromHints(requestHints));
    expect(prompt).toContain(artifactsPrompt);
  });
});

describe('updateDocumentPrompt', () => {
  it('builds a text improvement prompt', () => {
    const prompt = updateDocumentPrompt('my document', 'text');
    expect(prompt).toContain('Improve the following contents of the document');
    expect(prompt).toContain('my document');
  });

  it('builds a code improvement prompt', () => {
    const prompt = updateDocumentPrompt('print("hi")', 'code');
    expect(prompt).toContain('Improve the following code snippet');
    expect(prompt).toContain('print("hi")');
  });

  it('builds a sheet improvement prompt', () => {
    const prompt = updateDocumentPrompt('a,b,c', 'sheet');
    expect(prompt).toContain('Improve the following spreadsheet');
    expect(prompt).toContain('a,b,c');
  });

  it('returns an empty string for other artifact kinds', () => {
    expect(updateDocumentPrompt('content', 'image')).toBe('');
  });
});
