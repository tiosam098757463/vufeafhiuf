import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/app/(auth)/auth';
import { generateUUID } from '@/lib/utils';

const ALLOWED_TYPES = {
  'image/jpeg': { extension: 'jpg', signature: [0xff, 0xd8, 0xff] },
  'image/png': { extension: 'png', signature: [0x89, 0x50, 0x4e, 0x47] },
} as const;

type AllowedType = keyof typeof ALLOWED_TYPES;

// Use Blob instead of File since File is not available in Node.js environment
const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= 5 * 1024 * 1024, {
      message: 'File size should be less than 5MB',
    })
    // Update the file type based on the kind of files you want to accept
    .refine((file) => Object.keys(ALLOWED_TYPES).includes(file.type), {
      message: 'File type should be JPEG or PNG',
    }),
});

function hasMatchingSignature(bytes: Uint8Array, mediaType: AllowedType) {
  const { signature } = ALLOWED_TYPES[mediaType];

  return signature.every((byte, index) => bytes[index] === byte);
}

export async function POST(request: Request) {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (request.body === null) {
    return new Response('Request body is empty', { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as Blob;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const validatedFile = FileSchema.safeParse({ file });

    if (!validatedFile.success) {
      const errorMessage = validatedFile.error.errors
        .map((error) => error.message)
        .join(', ');

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    const mediaType = file.type as AllowedType;
    const fileBuffer = await file.arrayBuffer();

    if (!hasMatchingSignature(new Uint8Array(fileBuffer), mediaType)) {
      return NextResponse.json(
        { error: 'File content does not match its declared type' },
        { status: 400 },
      );
    }

    try {
      /*
       * The filename is never taken from the request: a user controlled name
       * allows overwriting blobs that belong to other users.
       */
      const pathname = `uploads/${session.user.id}/${generateUUID()}.${
        ALLOWED_TYPES[mediaType].extension
      }`;

      const data = await put(pathname, fileBuffer, {
        access: 'public',
        contentType: mediaType,
      });

      return NextResponse.json(data);
    } catch (error) {
      return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    }
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 },
    );
  }
}
