import { Artifact } from '@/components/create-artifact';
import { LineChartIcon, SparklesIcon } from '@/components/icons';
import {
  createCopyToClipboardAction,
  createPromptToolbarItem,
  versionNavigationActions,
} from '@/lib/artifacts/client-actions';
import { SpreadsheetEditor } from '@/components/sheet-editor';
import { parse, unparse } from 'papaparse';

type Metadata = any;

export const sheetArtifact = new Artifact<'sheet', Metadata>({
  kind: 'sheet',
  description: 'Useful for working with spreadsheets',
  initialize: async () => {},
  onStreamPart: ({ setArtifact, streamPart }) => {
    if (streamPart.type === 'data-sheetDelta') {
      setArtifact((draftArtifact) => ({
        ...draftArtifact,
        content: streamPart.data,
        isVisible: true,
        status: 'streaming',
      }));
    }
  },
  content: ({
    content,
    currentVersionIndex,
    isCurrentVersion,
    onSaveContent,
    status,
  }) => {
    return (
      <SpreadsheetEditor
        content={content}
        currentVersionIndex={currentVersionIndex}
        isCurrentVersion={isCurrentVersion}
        saveContent={onSaveContent}
        status={status}
      />
    );
  },
  actions: [
    ...versionNavigationActions,
    createCopyToClipboardAction({
      description: 'Copy as .csv',
      successMessage: 'Copied csv to clipboard!',
      getText: (content) => {
        const parsed = parse<string[]>(content, { skipEmptyLines: true });

        const nonEmptyRows = parsed.data.filter((row) =>
          row.some((cell) => cell.trim() !== ''),
        );

        return unparse(nonEmptyRows);
      },
    }),
  ],
  toolbar: [
    createPromptToolbarItem({
      icon: <SparklesIcon />,
      description: 'Format and clean data',
      prompt: 'Can you please format and clean the data?',
    }),
    createPromptToolbarItem({
      icon: <LineChartIcon />,
      description: 'Analyze and visualize data',
      prompt:
        'Can you please analyze and visualize the data by creating a new code artifact in python?',
    }),
  ],
});
