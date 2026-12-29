import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Config } from './config.ts';
import type { Engine } from './engine.ts';
import type { Day, Store } from './store.ts';
import { london } from './time.ts';

const digest = (s: string) => createHash('sha256').update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** Links in alerts are signed for one day, so the phone needs no login and the shared token never appears in a URL. */
export function signer(config: Config) {
  const sign = (day: string) => createHmac('sha256', config.token).update(`day:${day}`).digest('base64url');
  return {
    link: (day: string) => `${config.publicUrl}/day/${day}/${sign(day)}`,
    valid: (day: string, signature: string) => same(sign(day), signature),
  };
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const LABEL: Record<Day['status'], string> = {
  none: 'No arrival seen',
  arrived: 'Arrived',
  paying: 'Buying parking now',
  awaiting_approval: 'Waiting for bank approval',
  paid: 'Paid',
  paid_manually: 'Paid by hand',
  failed: 'NOT PAID',
  not_parked: 'Not parked today',
};

function page(config: Config, store: Store, d: Day, isToday: boolean): string {
  const settled = d.status === 'paid' || d.status === 'paid_manually';
  const button = (action: string, text: string) =>
    `<form method="post" action="?do=${action}"><button>${text}</button></form>`;
  const canBuy = isToday && d.submitted_at === null && ['none', 'failed', 'not_parked'].includes(d.status);
  const row = (name: string, value: string | null) => (value ? `<dt>${name}</dt><dd>${escape(value)}</dd>` : '');
  return `<!doctype html><html lang="en-GB"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>ParkiPay ${d.day}</title>
<style>
:root{color-scheme:light dark}body{font:17px/1.45 system-ui;margin:0 auto;max-width:34rem;padding:1.25rem}
h1{font-size:1.6rem;margin:.25rem 0}button,.pay{box-sizing:border-box;display:block;width:100%;padding:.9rem;margin:.6rem 0;
font:600 1rem system-ui;border-radius:.6rem;border:1px solid #8886;text-align:center;text-decoration:none;color:inherit;background:#8882}
.pay{background:#0a6;color:#fff}dt{opacity:.7;font-size:.85rem}dd{margin:0 0 .6rem}li{margin:.2rem 0}img{max-width:100%;border:1px solid #8886}
</style>
<p>${d.day}</p><h1>${LABEL[d.status]}</h1>
${d.error ? `<p>${escape(d.error)}</p>` : ''}
${!settled && d.submitted_at ? '<p><strong>The card may have been charged. Check your bank before paying again.</strong></p>' : ''}
${settled ? '' : `<a class="pay" href="${escape(config.sipUrl)}">Open the SIP payment page</a>`}
${canBuy ? button('buy', config.live ? 'Buy it for me now' : 'Start a dry run (does not pay)') : ''}
${settled ? '' : button('paid', 'I have paid it myself')}
${settled || d.status === 'not_parked' ? '' : button('not-parked', 'I am not parked there')}
<dl>${row('Reference', d.reference)}${row('Price', d.price_pence === null ? null : `£${(d.price_pence / 100).toFixed(2)}`)}
${row('Valid until', d.expires_at === null ? null : london(d.expires_at).time)}</dl>
<h2>Log</h2><ul>${store.logs(d.day).map((l) => `<li>${london(l.at).time} ${escape(l.message)}</li>`).join('')}</ul>
${d.screenshot ? '<h2>Last page reached</h2><img src="?screenshot" alt="Screenshot of the last page reached">' : ''}
</html>`;
}

export function buildServer(config: Config, store: Store, engine: Engine): Server {
  const links = signer(config);

  const send = (res: ServerResponse, code: number, type: string, body: string) => {
    res.writeHead(code, {
      'content-type': type,
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
    });
    res.end(body);
  };
  const json = (res: ServerResponse, code: number, body: unknown) =>
    send(res, code, 'application/json', JSON.stringify(body));

  const handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    req.resume(); // No endpoint reads a body.
    const url = new URL(req.url ?? '/', 'http://local');
    if (url.pathname === '/healthz') return json(res, 200, { ok: true });

    if (url.pathname === '/arrived' || url.pathname === '/status') {
      const given = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '';
      if (!same(given, config.token)) return json(res, 401, { error: 'Wrong or missing token.' });
      if (url.pathname === '/status') {
        return json(res, 200, { mode: config.live ? 'live' : 'dry-run', days: store.recent(14) });
      }
      if (req.method !== 'POST') return json(res, 405, { error: 'Use POST.' });
      return json(res, 202, { ...engine.arrived(), status: engine.today().status });
    }

    const [, day, signature] = /^\/day\/(\d{4}-\d\d-\d\d)\/([\w-]+)$/.exec(url.pathname) ?? [];
    if (!day || !signature || !links.valid(day, signature)) return json(res, 404, { error: 'Not found.' });
    const d = store.find(day);
    if (!d) return json(res, 404, { error: 'Not found.' });
    const isToday = day === engine.today().day;

    // Changes need a button press (POST): a link preview or prefetch must never mark a day as paid.
    if (req.method === 'POST') {
      const action = url.searchParams.get('do');
      if (action === 'paid') await engine.paidManually(day);
      else if (action === 'not-parked') await engine.notParked(day);
      else if (action === 'buy' && isToday) engine.arrived();
      else return json(res, 400, { error: 'Unknown action.' });
      res.writeHead(303, { location: url.pathname });
      res.end();
      return;
    }
    if (url.searchParams.has('screenshot')) {
      const file = d.screenshot ? join(config.dataDir, 'screenshots', d.screenshot) : '';
      if (!file || !existsSync(file)) return json(res, 404, { error: 'Not found.' });
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' });
      createReadStream(file).pipe(res);
      return;
    }
    send(res, 200, 'text/html; charset=utf-8', page(config, store, d, isToday));
  };

  return createServer((req, res) => {
    handle(req, res).catch((error: unknown) => {
      console.error('Request failed', error);
      if (!res.headersSent) json(res, 500, { error: 'Something went wrong.' });
      else res.end();
    });
  });
}
