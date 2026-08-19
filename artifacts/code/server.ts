import { codePrompt, updateDocumentPrompt } from '@/lib/ai/prompts';
import { createDocumentHandler } from '@/lib/artifacts/server';
import { streamObjectDraft } from '@/lib/artifacts/streaming';

export const codeDocumentHandler = createDocumentHandler<'code'>({
  kind: 'code',
  onCreateDocument: ({ title, dataStream }) =>
    streamObjectDraft({
      dataStream,
      deltaType: 'data-codeDelta',
      system: codePrompt,
      prompt: title,
      key: 'code',
    }),
  onUpdateDocument: ({ document, description, dataStream }) =>
    streamObjectDraft({
      dataStream,
      deltaType: 'data-codeDelta',
      system: updateDocumentPrompt(document.content, 'code'),
      prompt: description,
      key: 'code',
    }),
});
