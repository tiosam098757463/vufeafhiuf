import { getSuggestionsByDocumentId } from '@/lib/db/queries';
import {
  requireOwnership,
  requireSearchParam,
  requireSession,
  withRouteErrorHandling,
} from '@/lib/api-utils';

export const GET = withRouteErrorHandling(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const documentId = requireSearchParam(searchParams, 'documentId');

  const session = await requireSession('unauthorized:suggestions');

  const suggestions = await getSuggestionsByDocumentId({
    documentId,
  });

  const [suggestion] = suggestions;

  if (!suggestion) {
    return Response.json([], { status: 200 });
  }

  requireOwnership({
    resourceUserId: suggestion.userId,
    userId: session.user.id,
    forbiddenCode: 'forbidden:api',
  });

  return Response.json(suggestions, { status: 200 });
});
