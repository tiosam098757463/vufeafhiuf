import { sheetPrompt, updateDocumentPrompt } from '@/lib/ai/prompts';
import { createDocumentHandler } from '@/lib/artifacts/server';
import { streamObjectDraft } from '@/lib/artifacts/streaming';

export const sheetDocumentHandler = createDocumentHandler<'sheet'>({
  kind: 'sheet',
  onCreateDocument: async ({ title, dataStream }) => {
    const draftContent = await streamObjectDraft({
      dataStream,
      deltaType: 'data-sheetDelta',
      system: sheetPrompt,
      prompt: title,
      key: 'csv',
      keyDescription: 'CSV data',
    });

    dataStream.write({
      type: 'data-sheetDelta',
      data: draftContent,
      transient: true,
    });

    return draftContent;
  },
  onUpdateDocument: ({ document, description, dataStream }) =>
    streamObjectDraft({
      dataStream,
      deltaType: 'data-sheetDelta',
      system: updateDocumentPrompt(document.content, 'sheet'),
      prompt: description,
      key: 'csv',
    }),
});
