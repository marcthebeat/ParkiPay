import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Config } from '../src/config.ts';
import type { PurchaseHooks } from '../src/engine.ts';
import { sipPurchase } from '../src/sip.ts';
import { london } from '../src/time.ts';
import { testConfig } from './helpers.ts';

/** A stand-in with the SIP form's real field IDs. "localhost" plays SIP and "127.0.0.1" plays Worldpay. */
const fake = {
  hours: '10 Hours', price: 750, amount: '7.50', plate: 'AB12CDE', types: false, cardChoice: false,
  outcome: 'Payment successful', reference: 'WP-987', cardHost: '127.0.0.1', nothingForSale: false,
};
const defaults = { ...fake };
let payments: URLSearchParams[] = [];
let entered = '';

const server = createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const url = new URL(req.url ?? '/', 'http://x');
  const port = (server.address() as AddressInfo).port;
  res.setHeader('content-type', 'text/html');
  const [y, m, d] = london(Date.now()).day.split('-');

  if (url.pathname === '/Park.aspx' && req.method === 'GET') {
    const done = url.searchParams.has('done');
    res.end(`<form method="post" action="/Park.aspx"><div id="step1" ${done ? 'hidden' : ''}>
      ${['txtArrivalDay', 'txtArrivalMonth', 'txtArrivalYear', 'ContentPlaceHolder_txtArrivalHour', 'ContentPlaceHolder_txtArrivalMinutes', 'txtLicencePlate', 'ContentPlaceHolder_txtPbpID'].map((id) => `<input id="${id}" name="${id}">`).join('')}
      <button type="button" id="ContentPlaceHolder_btnMoveToConfirm" onclick="next()">Confirm</button></div>
      <div id="divTariffTypeWrapper" hidden><div class="typeSelectorBigButton" onclick="prices()">Tickets</div><div class="typeSelectorBigButton">Weekly</div></div>
      <div id="ContentPlaceHolder_pnlNoDataAvailable" hidden>There is no buyable ticket</div>
      <div id="divTicketPrices" hidden>
        <div class="divRadioButton"><input type="radio" name="p" id="a" value="300"><label for="a">&nbsp; 2 Hours</label></div>
        <div class="divRadioButton"><input type="radio" name="p" id="b" value="${fake.price}"><label for="b">&nbsp; ${fake.hours}</label></div>
        <div id="divDateMovedWarning" hidden>moved</div><button id="btnOpenPayment">Confirm</button></div></form>
      <div id="ContentPlaceHolder_divTicketPaymentResult" ${done ? '' : 'hidden'}><span id="ContentPlaceHolder_lblResulHead">${fake.outcome}</span>
        <span id="ContentPlaceHolder_lblResult"></span> Payment ID: <span id="ContentPlaceHolder_lblOrderID">${fake.reference}</span>
        <p>${fake.plate} at The Square from ${d}/${m}/${y}</p></div>
      <script>const show=(id)=>document.getElementById(id).hidden=false;
      function next(){step1.hidden=true;setTimeout(()=>${fake.nothingForSale} ? show('ContentPlaceHolder_pnlNoDataAvailable') : ${fake.types} ? show('divTariffTypeWrapper') : prices(),50)}
      function prices(){show('divTicketPrices')}</script>`);
  } else if (url.pathname === '/Park.aspx') {
    entered = body;
    res.end(`<form id="frmPaymentForm" action="http://${fake.cardHost}:${port}/card" method="post" style="display:none">
      <input type="hidden" name="amount" value="${fake.amount}"><input type="submit" id="btnStartWorldPayPayment"></form>`);
  } else if (url.pathname === '/card') {
    const fields = `<form method="post" action="/pay"><input name="cardNoInput"><select name="cardExp.month"><option value="09">09</select>
      <select name="cardExp.year"><option value="2030">2030</select><input name="cardCVV"><input name="name"><input type="submit" name="op-PMMakePayment" value="Pay"></form>`;
    res.end(`<p>Total £${(fake.price / 100).toFixed(2)}</p>${fake.cardChoice && !body.includes('op-DPChoose') ? '<form method="post"><input type="submit" name="op-DPChoose-VISA^SSL" value="Visa"></form>' : fields}`);
  } else if (url.pathname === '/pay') {
    payments.push(new URLSearchParams(body));
    res.writeHead(303, { location: `http://localhost:${port}/Park.aspx?done=1` }).end();
  } else res.writeHead(404).end();
});

let config: Config;
const dir = mkdtempSync(join(tmpdir(), 'parkipay-'));
before(async () => {
  await new Promise<void>((r) => server.listen(0, r));
  config = testConfig({ SIP_ORIGIN: `http://localhost:${(server.address() as AddressInfo).port}` });
});
after(() => server.close());

async function run(change: Partial<typeof fake> = {}, extra: Partial<Config> = {}) {
  Object.assign(fake, defaults, change);
  payments = [];
  const events: string[] = [];
  const hooks: PurchaseHooks = {
    beforeSubmit: (p) => events.push(`submit ${p} after ${payments.length}`),
    awaitingApproval: () => events.push('approval'),
    log: (m) => events.push(m),
    screenshot: (f) => events.push(`shot ${f}`),
  };
  const result = await sipPurchase({ ...config, ...extra }, dir)('2027-01-04', hooks).then(
    (confirmation) => ({ confirmation, error: '' }),
    (e: Error) => ({ confirmation: null, error: e.message }),
  );
  return { ...result, events };
}

test('buys the 10 hour ticket, recording the submission before it is sent', async () => {
  const r = await run();
  assert.equal(r.error, '');
  assert.equal(r.confirmation?.reference, 'WP-987');
  assert.equal(r.confirmation?.pricePence, 750);
  assert.ok(r.events.includes('submit 750 after 0'));
  assert.equal(payments.length, 1);
  assert.equal(payments[0]?.get('cardNoInput'), '4242424242424242');
  assert.equal(payments[0]?.get('cardExp.year'), '2030');
  const form = new URLSearchParams(entered);
  assert.equal(form.get('txtLicencePlate'), 'AB12CDE');
  assert.equal(form.get('ContentPlaceHolder_txtPbpID'), '12345');
  assert.equal(form.get('txtArrivalYear'), london(Date.now()).day.slice(0, 4));
  assert.ok(readdirSync(dir).length > 0);
});

test('copes with a choice of ticket type and of card type', async () => {
  const r = await run({ types: true, cardChoice: true });
  assert.equal(r.error, '');
  assert.equal(payments.length, 1);
});

test('a dry run stops at the pay button', async () => {
  const r = await run({}, { live: false });
  assert.match(r.error, /Dry run/);
  assert.equal(payments.length, 0);
  assert.ok(!r.events.some((e) => e.startsWith('submit')));
});

const refusals: [string, Partial<typeof fake>, RegExp][] = [
  ['a price over the ceiling', { price: 1001 }, /over the £10\.00 ceiling/],
  ['a missing tariff', { hours: '100 Hours' }, /Expected one 10 hour ticket.*2 Hours, 100 Hours/],
  ['nothing for sale', { nothingForSale: true }, /SIP refused: There is no buyable ticket/],
  ['a checkout amount that differs', { amount: '7' }, /not the ticket price/],
  ['a card page on an unknown site', { cardHost: 'evil.localhost' }, /unexpected site/],
];
for (const [name, change, expected] of refusals) {
  test(`never pays with ${name}`, async () => {
    const r = await run(change);
    assert.match(r.error, expected);
    assert.equal(payments.length, 0);
    assert.ok(!r.events.some((e) => e.startsWith('submit')));
  });
}

test('a paid page that is wrong is not accepted', async () => {
  assert.match((await run({ plate: 'ZZ99ZZZ' })).error, /WP-987 was given, but .* registration/);
  assert.match((await run({ outcome: 'Payment declined' })).error, /declined/);
  assert.match((await run({ reference: '' })).error, /no payment ID/);
});
