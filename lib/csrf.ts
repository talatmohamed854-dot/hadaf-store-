import { NextRequest } from 'next/server';
/** Cookie-authenticated state-changing requests must come from this site (Origin/Host match). */
export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return request.headers.get('sec-fetch-site') !== 'cross-site';
  try { return new URL(origin).host === request.headers.get('host'); } catch { return false; }
}
