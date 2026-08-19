import { createDocumentHandler } from '@/lib/artifacts/server';
import { streamTextDraft } from '@/lib/artifacts/streaming';
import { updateDocumentPrompt } from '@/lib/ai/prompts';

export const textDocumentHandler = createDocumentHandler<'text'>({
  kind: 'text',
  onCreateDocument: ({ title, dataStream }) =>
    streamTextDraft({
      dataStream,
      deltaType: 'data-textDelta',
      system:
        'Write about the given topic. Markdown is supported. Use headings wherever appropriate.',
      prompt: title,
    }),
  onUpdateDocument: ({ document, description, dataStream }) =>
    streamTextDraft({
      dataStream,
      deltaType: 'data-textDelta',
      system: updateDocumentPrompt(document.content, 'text'),
      prompt: description,
      providerOptions: {
        openai: {
          prediction: {
            type: 'content',
            content: document.content,
          },
        },
      },
    }),
});
