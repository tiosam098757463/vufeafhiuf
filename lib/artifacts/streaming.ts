import {
  smoothStream,
  streamObject,
  streamText,
  type UIMessageStreamWriter,
} from 'ai';
import { z } from 'zod';
import { myProvider } from '@/lib/ai/providers';
import type { ChatMessage, CustomUIDataTypes } from '@/lib/types';

type DeltaType = Extract<
  `data-${keyof CustomUIDataTypes & string}`,
  `data-${string}Delta`
>;

type StreamDraftProps = {
  dataStream: UIMessageStreamWriter<ChatMessage>;
  deltaType: DeltaType;
  system: string;
  prompt: string;
};

/*
 * Streams a text completion, writing every delta to the data stream while
 * accumulating the full draft content.
 */
export async function streamTextDraft({
  dataStream,
  deltaType,
  system,
  prompt,
  providerOptions,
}: StreamDraftProps & {
  providerOptions?: Parameters<typeof streamText>[0]['providerOptions'];
}): Promise<string> {
  let draftContent = '';

  const { fullStream } = streamText({
    model: myProvider.languageModel('artifact-model'),
    system,
    prompt,
    experimental_transform: smoothStream({ chunking: 'word' }),
    providerOptions,
  });

  for await (const delta of fullStream) {
    if (delta.type === 'text-delta') {
      draftContent += delta.text;

      dataStream.write({
        type: deltaType,
        data: delta.text,
        transient: true,
      });
    }
  }

  return draftContent;
}

/*
 * Streams an object holding a single string property (e.g. `code` or `csv`),
 * writing every intermediate value to the data stream.
 */
export async function streamObjectDraft({
  dataStream,
  deltaType,
  system,
  prompt,
  key,
  keyDescription,
}: StreamDraftProps & {
  key: string;
  keyDescription?: string;
}): Promise<string> {
  let draftContent = '';

  const valueSchema = keyDescription
    ? z.string().describe(keyDescription)
    : z.string();

  const { fullStream } = streamObject({
    model: myProvider.languageModel('artifact-model'),
    system,
    prompt,
    schema: z.object({ [key]: valueSchema }),
  });

  for await (const delta of fullStream) {
    if (delta.type === 'object') {
      const value = delta.object?.[key];

      if (value) {
        dataStream.write({
          type: deltaType,
          data: value,
          transient: true,
        });

        draftContent = value;
      }
    }
  }

  return draftContent;
}
