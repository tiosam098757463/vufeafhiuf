import { signIn } from '@/app/(auth)/auth';
import { isDevelopmentEnvironment } from '@/lib/constants';
import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';

function sanitizeRedirectUrl(redirectUrl: string | null, requestUrl: string) {
  if (!redirectUrl) {
    return '/';
  }

  try {
    const target = new URL(redirectUrl, requestUrl);

    if (target.origin !== new URL(requestUrl).origin) {
      return '/';
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const redirectUrl = sanitizeRedirectUrl(
    searchParams.get('redirectUrl'),
    request.url,
  );

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    secureCookie: !isDevelopmentEnvironment,
  });

  if (token) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return signIn('guest', { redirect: true, redirectTo: redirectUrl });
}
