import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE, SESSION_SECONDS, configuredPassword, createSession, passwordMatches, safePath, sessionValid } from './lib/auth';

// No matcher: every request passes through here, including scripts, data and the search index,
// because each of those can carry page content.
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const password = configuredPassword(process.env.DOCS_PASSWORD);
  if (!password) return html(503, 'These docs are locked: DOCS_PASSWORD is not set, or is under 16 characters.');

  if (sessionValid(request.cookies.get(COOKIE)?.value, password, Date.now())) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (pathname === '/login' && request.method === 'POST') {
    const form = await request.formData().catch(() => new FormData());
    if (!passwordMatches(String(form.get('password') ?? ''), password)) {
      await new Promise((done) => setTimeout(done, 1000));
      return html(401, 'That password is not right.', safePath(String(form.get('next') ?? '')));
    }
    const response = NextResponse.redirect(new URL(safePath(String(form.get('next') ?? '')), request.url), 303);
    response.headers.set('cache-control', 'no-store');
    response.cookies.set(COOKIE, createSession(password, Date.now()), {
      httpOnly: true,
      secure: request.nextUrl.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_SECONDS,
    });
    return response;
  }
  return html(401, '', safePath(pathname === '/login' ? '/' : pathname + search));
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function html(status: number, message: string, next?: string): NextResponse {
  const form =
    next === undefined
      ? ''
      : `<form method="post" action="/login"><input type="hidden" name="next" value="${escape(next)}">
<label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus>
<button>Open the docs</button></form>`;
  return new NextResponse(
    `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>ParkiPay docs</title><style>
:root{color-scheme:light dark}body{font:17px/1.5 system-ui;display:grid;place-items:center;min-height:90vh;margin:0}
main{width:min(20rem,88vw)}h1{font-size:1.4rem}input,button{box-sizing:border-box;width:100%;padding:.7rem;margin:.35rem 0;font:inherit;
border:1px solid #8888;border-radius:.5rem}button{background:#087f5b;color:#fff;font-weight:600;border:0}
</style><main><h1>ParkiPay docs</h1>${message ? `<p role="alert">${escape(message)}</p>` : ''}${form}</main></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  );
}
