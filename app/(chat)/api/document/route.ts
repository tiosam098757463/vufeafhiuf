import type { ArtifactKind } from '@/components/artifact';
import {
  deleteDocumentsByIdAfterTimestamp,
  getDocumentsById,
  saveDocument,
} from '@/lib/db/queries';
import { ChatSDKError } from '@/lib/errors';
import {
  requireOwnership,
  requireSearchParam,
  requireSession,
  withRouteErrorHandling,
} from '@/lib/api-utils';

export const GET = withRouteErrorHandling(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const id = requireSearchParam(searchParams, 'id', 'Parameter id is missing');

  const session = await requireSession('unauthorized:document');

  const documents = await getDocumentsById({ id });

  const [document] = documents;

  if (!document) {
    throw new ChatSDKError('not_found:document');
  }

  requireOwnership({
    resourceUserId: document.userId,
    userId: session.user.id,
    forbiddenCode: 'forbidden:document',
  });

  return Response.json(documents, { status: 200 });
});

export const POST = withRouteErrorHandling(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const id = requireSearchParam(searchParams, 'id');

  const session = await requireSession('not_found:document');

  const {
    content,
    title,
    kind,
  }: { content: string; title: string; kind: ArtifactKind } =
    await request.json();

  const documents = await getDocumentsById({ id });

  if (documents.length > 0) {
    const [document] = documents;

    requireOwnership({
      resourceUserId: document.userId,
      userId: session.user.id,
      forbiddenCode: 'forbidden:document',
    });
  }

  const document = await saveDocument({
    id,
    content,
    title,
    kind,
    userId: session.user.id,
  });

  return Response.json(document, { status: 200 });
});

export const DELETE = withRouteErrorHandling(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const id = requireSearchParam(searchParams, 'id');
  const timestamp = requireSearchParam(searchParams, 'timestamp');

  const session = await requireSession('unauthorized:document');

  const documents = await getDocumentsById({ id });

  const [document] = documents;

  requireOwnership({
    resourceUserId: document.userId,
    userId: session.user.id,
    forbiddenCode: 'forbidden:document',
  });

  const documentsDeleted = await deleteDocumentsByIdAfterTimestamp({
    id,
    timestamp: new Date(timestamp),
  });

  return Response.json(documentsDeleted, { status: 200 });
});
