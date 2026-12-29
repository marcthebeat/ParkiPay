import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Engine, type Purchase } from '../src/engine.ts';
import { Store } from '../src/store.ts';
import { HOUR, MINUTE } from '../src/time.ts';
import { FakeNotifier, testConfig } from './helpers.ts';

const MONDAY_8AM = Date.parse('2027-01-04T08:00:00Z');
const DAY = '2027-01-04';

function setup(purchase: Purchase, start = MONDAY_8AM) {
  const clock = { now: start };
  const store = new Store(':memory:');
  const notifier = new FakeNotifier();
  let calls = 0;
  const engine = new Engine({
    config: testConfig(),
    store,
    notifier,
    purchase: (day, hooks) => {
      calls++;
      return purchase(day, hooks);
    },
    links: (day) => `https://x/${day}`,
    now: () => clock.now,
  });
  return { clock, store, notifier, engine, calls: () => calls };
}

const pays: Purchase = async (_day, h) => {
  h.beforeSubmit(720);
  return { reference: 'SIP123', pricePence: 720, expiresAt: null };
};
const LOUD = 'PARKING NOT PAID';

test('an arrival buys one session and sends one quiet message', async () => {
  const s = setup(pays);
  assert.equal(s.engine.arrived().started, true);
  await s.engine.running;
  const d = s.store.get(DAY);
  assert.equal(d.status, 'paid');
  assert.equal(d.reference, 'SIP123');
  assert.equal(d.expires_at, MONDAY_8AM + 10 * HOUR);
  assert.deepEqual(s.notifier.titles(), ['Parking paid']);
  assert.equal(s.notifier.sent[0]?.level, 'quiet');
});

test('firing the trigger twice buys once, during and after the purchase', async () => {
  const s = setup(pays);
  s.engine.arrived();
  assert.equal(s.engine.arrived().started, false);
  await s.engine.running;
  assert.equal(s.engine.arrived().started, false);
  assert.equal(s.calls(), 1);
});

test('a failure before submitting alerts at once and may be tried again', async () => {
  const s = setup(async () => {
    throw new Error('Tariff missing');
  });
  s.engine.arrived();
  await s.engine.running;
  assert.equal(s.store.get(DAY).status, 'failed');
  assert.deepEqual(s.notifier.titles(), [LOUD]);
  assert.match(s.notifier.sent[0]?.message ?? '', /Tariff missing/);
  assert.doesNotMatch(s.notifier.sent[0]?.message ?? '', /may have been charged/);
  assert.equal(s.engine.arrived().started, true);
  await s.engine.running;
});

test('a failure after submitting is never retried and warns about a possible charge', async () => {
  const s = setup(async (_d, h) => {
    h.beforeSubmit(720);
    throw new Error('No confirmation');
  });
  s.engine.arrived();
  await s.engine.running;
  assert.match(s.notifier.sent.at(-1)?.message ?? '', /may have been charged/);
  assert.equal(s.engine.arrived().started, false);
  assert.equal(s.calls(), 1);
});

test('a restart mid-purchase fails the day and does not buy again', async () => {
  const s = setup(pays);
  s.store.update(DAY, { status: 'awaiting_approval', arrived_at: MONDAY_8AM, submitted_at: MONDAY_8AM });
  s.engine.recover();
  await s.engine.tick();
  assert.equal(s.store.get(DAY).status, 'failed');
  assert.deepEqual(s.notifier.titles(), [LOUD]);
  assert.equal(s.engine.arrived().started, false);
  assert.equal(s.calls(), 0);
});

test('a purchase still hanging at 10 minutes raises the alert', async () => {
  const s = setup(() => new Promise(() => {}));
  s.engine.arrived();
  s.clock.now += 9 * MINUTE;
  await s.engine.tick();
  assert.deepEqual(s.notifier.titles(), []);
  s.clock.now += MINUTE;
  await s.engine.tick();
  assert.deepEqual(s.notifier.titles(), [LOUD]);
});

test('the alert is not repeated while ringing, pauses on acknowledge, then comes back', async () => {
  const s = setup(pays);
  s.store.update(DAY, { status: 'failed', error: 'x', arrived_at: MONDAY_8AM });
  await s.engine.tick();
  await s.engine.tick();
  assert.equal(s.notifier.sent.length, 1);
  s.notifier.state = { acknowledgedAt: s.clock.now, expired: false };
  s.clock.now += 14 * MINUTE;
  await s.engine.tick();
  assert.equal(s.notifier.sent.length, 1);
  s.clock.now += MINUTE;
  await s.engine.tick();
  assert.equal(s.notifier.sent.length, 2);
});

test('an alert Pushover did not accept is sent again on the next tick', async () => {
  const s = setup(pays);
  s.store.update(DAY, { status: 'failed', error: 'x' });
  s.notifier.down = true;
  await s.engine.tick();
  s.notifier.down = false;
  await s.engine.tick();
  assert.deepEqual(s.notifier.titles(), [LOUD]);
});

test('paid by hand cancels the alert and stops it for the day', async () => {
  const s = setup(pays);
  s.store.update(DAY, { status: 'failed', error: 'x' });
  await s.engine.tick();
  await s.engine.paidManually(DAY);
  assert.deepEqual(s.notifier.cancelled, ['r1']);
  s.clock.now += HOUR;
  await s.engine.tick();
  assert.equal(s.notifier.sent.length, 1);
});

test('settling by hand mid-purchase stops the card being submitted', async () => {
  let go = () => {};
  const s = setup(async (_d, h) => {
    await new Promise<void>((r) => (go = r));
    h.beforeSubmit(720);
    return { reference: 'NO', pricePence: 720, expiresAt: null };
  });
  s.engine.arrived();
  await s.engine.paidManually(DAY);
  go();
  await s.engine.running;
  const d = s.store.get(DAY);
  assert.equal(d.status, 'paid_manually');
  assert.equal(d.submitted_at, null);
});

test('no arrival by the set time prompts once, on working days only', async () => {
  const s = setup(pays);
  s.clock.now = Date.parse('2027-01-04T09:29:00Z');
  await s.engine.tick();
  assert.equal(s.notifier.sent.length, 0);
  s.clock.now += MINUTE;
  await s.engine.tick();
  await s.engine.tick();
  assert.deepEqual(s.notifier.titles(), ['Is the car in the car park?']);

  const weekend = setup(pays, Date.parse('2027-01-09T12:00:00Z'));
  await weekend.engine.tick();
  assert.equal(weekend.notifier.sent.length, 0);
});

test('the expiry reminder is sent once, 20 minutes before, even after midnight', async () => {
  const s = setup(pays, Date.parse('2027-01-04T15:00:00Z'));
  s.engine.arrived();
  await s.engine.running;
  s.clock.now = Date.parse('2027-01-05T00:39:00Z');
  await s.engine.tick();
  assert.equal(s.notifier.sent.length, 1);
  s.clock.now += MINUTE;
  await s.engine.tick();
  await s.engine.tick();
  assert.deepEqual(s.notifier.titles(), ['Parking paid', 'Parking is about to expire']);
});

test('card details never reach the log, the stored error or an alert', async () => {
  const s = setup(async () => {
    throw new Error('fill("4242424242424242") fill("4242 4242 4242 4242") fill("737") failed');
  });
  s.engine.arrived();
  await s.engine.running;
  const all = JSON.stringify([s.store.get(DAY), s.store.logs(DAY), s.notifier.sent]);
  assert.doesNotMatch(all, /4242|737/);
});
