import type { ReactNode } from 'react';
import { toast } from 'sonner';
import type {
  ArtifactAction,
  ArtifactToolbarItem,
} from '@/components/create-artifact';
import { CopyIcon, RedoIcon, UndoIcon } from '@/components/icons';

export const viewPreviousVersionAction: ArtifactAction = {
  icon: <UndoIcon size={18} />,
  description: 'View Previous version',
  onClick: ({ handleVersionChange }) => {
    handleVersionChange('prev');
  },
  isDisabled: ({ currentVersionIndex }) => currentVersionIndex === 0,
};

export const viewNextVersionAction: ArtifactAction = {
  icon: <RedoIcon size={18} />,
  description: 'View Next version',
  onClick: ({ handleVersionChange }) => {
    handleVersionChange('next');
  },
  isDisabled: ({ isCurrentVersion }) => isCurrentVersion,
};

export const versionNavigationActions: Array<ArtifactAction> = [
  viewPreviousVersionAction,
  viewNextVersionAction,
];

export function createCopyToClipboardAction({
  description,
  successMessage = 'Copied to clipboard!',
  getText = (content) => content,
}: {
  description: string;
  successMessage?: string;
  getText?: (content: string) => string;
}): ArtifactAction {
  return {
    icon: <CopyIcon size={18} />,
    description,
    onClick: ({ content }) => {
      navigator.clipboard.writeText(getText(content));
      toast.success(successMessage);
    },
  };
}

export function createPromptToolbarItem({
  icon,
  description,
  prompt,
}: {
  icon: ReactNode;
  description: string;
  prompt: string;
}): ArtifactToolbarItem {
  return {
    icon,
    description,
    onClick: ({ sendMessage }) => {
      sendMessage({
        role: 'user',
        parts: [{ type: 'text', text: prompt }],
      });
    },
  };
}
