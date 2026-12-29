import type { Config } from './config.ts';
import { redactor } from './config.ts';
import type { Alert, Notifier } from './pushover.ts';
import type { Day, Store } from './store.ts';
import { HOUR, MINUTE, london } from './time.ts';

export interface Confirmation {
  reference: string;
  pricePence: number;
  /** From the confirmation page when it shows one. */
  expiresAt: number | null;
}

export interface PurchaseHooks {
  /** Must be called, and must return, before card details are submitted. */
  beforeSubmit(pricePence: number): void;
  awaitingApproval(): void;
  log(message: string): void;
  /** Called with the file name of the latest screenshot. */
  screenshot(file: string): void;
}

/** Resolves only when the confirmation page has been read and checked. Every other outcome throws. */
export type Purchase = (day: string, hooks: PurchaseHooks) => Promise<Confirmation>;

const NOT_PAID_AFTER = 10 * MINUTE;
const PAUSE_AFTER_ACK = 15 * MINUTE;
const EXPIRY_WARNING = 20 * MINUTE;

export interface ArrivalResult {
  started: boolean;
  message: string;
}

export class Engine {
  private config: Config;
  private store: Store;
  private notifier: Notifier;
  private purchase: Purchase;
  private links: (day: string) => string;
  private now: () => number;
  private redact: (text: string) => string;
  private ticking = false;
  /** The purchase in progress, if any. */
  running: Promise<void> | null = null;

  constructor(deps: {
    config: Config;
    store: Store;
    notifier: Notifier;
    purchase: Purchase;
    links: (day: string) => string;
    now?: () => number;
  }) {
    this.config = deps.config;
    this.store = deps.store;
    this.notifier = deps.notifier;
    this.purchase = deps.purchase;
    this.links = deps.links;
    this.now = deps.now ?? Date.now;
    this.redact = redactor(deps.config);
  }

  today(): Day {
    return this.store.get(london(this.now()).day);
  }

  /** A purchase cut off by a restart is never resumed: whether the card was charged is unknown. */
  recover(): void {
    for (const d of this.store.interrupted()) {
      this.fail(d.day, 'The service restarted during the purchase.');
    }
  }

  arrived(): ArrivalResult {
    const now = this.now();
    const d = this.today();
    if (d.status === 'paid' || d.status === 'paid_manually') {
      this.note(d.day, 'Arrival ignored: today is already paid.');
      return { started: false, message: `Already paid today. Reference ${d.reference ?? 'recorded by hand'}.` };
    }
    if (this.running || ['arrived', 'paying', 'awaiting_approval'].includes(d.status)) {
      this.note(d.day, 'Arrival ignored: a purchase is already running.');
      return { started: false, message: 'A purchase is already running.' };
    }
    if (d.submitted_at !== null) {
      this.note(d.day, 'Arrival ignored: card details were already submitted once today.');
      return { started: false, message: 'Payment was already attempted today and is not confirmed. Check it by hand.' };
    }
    this.store.update(d.day, { status: 'arrived', arrived_at: d.arrived_at ?? now, error: null });
    this.note(d.day, 'Arrived.');
    this.running = this.run(d.day).finally(() => {
      this.running = null;
    });
    return { started: true, message: this.config.live ? 'Buying parking now.' : 'Dry run: parking will NOT be bought.' };
  }

  async paidManually(day: string): Promise<void> {
    const d = this.store.get(day);
    if (d.status === 'paid' || d.status === 'paid_manually') return;
    const now = this.now();
    this.store.update(day, {
      status: 'paid_manually',
      paid_at: now,
      expires_at: now + this.config.tariffHours * HOUR,
      error: null,
    });
    this.note(day, 'Recorded as paid by hand.');
    await this.silence(day);
  }

  async notParked(day: string): Promise<void> {
    const d = this.store.get(day);
    if (d.status === 'paid' || d.status === 'paid_manually') return;
    this.store.update(day, { status: 'not_parked', error: null });
    this.note(day, 'Recorded as not parked today.');
    await this.silence(day);
  }

  /** The watchdog. Safe to call as often as liked; one check failing does not stop the others. */
  async tick(): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      for (const check of [() => this.checkUnpaid(), () => this.checkNoArrival(), () => this.checkExpiry()]) {
        try {
          await check();
        } catch (error) {
          this.report('Watchdog check failed, will retry', error);
        }
      }
    } finally {
      this.ticking = false;
    }
  }

  private async run(day: string): Promise<void> {
    this.store.update(day, { status: 'paying' });
    // The page flow can outlive a "Paid manually" tap, so it may only move a day that is still its own.
    const mine = () => ['paying', 'awaiting_approval'].includes(this.store.get(day).status);
    try {
      const c = await this.purchase(day, {
        beforeSubmit: (pricePence) => {
          if (!mine()) throw new Error('The day was settled by hand, so nothing was submitted.');
          this.store.update(day, { submitted_at: this.now(), price_pence: pricePence });
          this.note(day, `Submitting card details for £${(pricePence / 100).toFixed(2)}.`);
        },
        awaitingApproval: () => {
          if (!mine()) return;
          this.store.update(day, { status: 'awaiting_approval' });
          this.note(day, 'Waiting for the bank or the confirmation page.');
          this.tell(day, {
            title: 'Approve the parking payment',
            message: 'If your bank is asking, approve it now. It times out in 5 minutes.',
            level: 'high',
          });
        },
        log: (message) => this.note(day, message),
        screenshot: (file) => this.store.update(day, { screenshot: file }),
      });
      const now = this.now();
      const expires = c.expiresAt ?? now + this.config.tariffHours * HOUR;
      this.store.update(day, {
        status: 'paid',
        paid_at: now,
        expires_at: expires,
        reference: c.reference,
        price_pence: c.pricePence,
        error: null,
      });
      this.note(day, `Paid. Reference ${c.reference}.`);
      await this.silence(day);
      this.tell(day, {
        title: 'Parking paid',
        message: `Reference ${c.reference}. £${(c.pricePence / 100).toFixed(2)}, until ${london(expires).time}.`,
        level: 'quiet',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (mine()) {
        this.fail(day, message);
        await this.tick();
      } else {
        this.note(day, `The purchase stopped after the day was settled by hand: ${message}`);
      }
    }
  }

  private fail(day: string, reason: string): void {
    const error = this.redact(reason).slice(0, 500);
    this.store.update(day, { status: 'failed', error });
    this.note(day, `Failed: ${error}`);
  }

  private async checkUnpaid(): Promise<void> {
    const now = this.now();
    const d = this.today();
    const overdue =
      d.status === 'failed' ||
      (['arrived', 'paying', 'awaiting_approval'].includes(d.status) &&
        d.arrived_at !== null &&
        now - d.arrived_at >= NOT_PAID_AFTER);
    if (!overdue) return;

    if (d.alert_receipt) {
      const state = await this.notifier.receipt(d.alert_receipt);
      const paused = state.acknowledgedAt !== null && now - state.acknowledgedAt < PAUSE_AFTER_ACK;
      const stillRinging = state.acknowledgedAt === null && !state.expired;
      if (paused || stillRinging) return;
    }
    const warning =
      d.submitted_at !== null
        ? ' The card may have been charged, so check your bank before paying again.'
        : '';
    const receipt = await this.notifier.send({
      title: 'PARKING NOT PAID',
      message: `${d.error ?? 'No confirmation 10 minutes after arrival.'}${warning}`,
      url: this.links(d.day),
      urlTitle: 'Pay now, or record it as paid',
      level: 'loud',
    });
    this.store.update(d.day, { alert_receipt: receipt, alert_sent_at: now });
    this.note(d.day, 'Sent the "Not paid" alert.');
    // Settled by hand while the alert was on its way out.
    if (['paid', 'paid_manually', 'not_parked'].includes(this.store.get(d.day).status)) await this.silence(d.day);
  }

  private async checkNoArrival(): Promise<void> {
    const now = this.now();
    const { time, weekday } = london(now);
    if (!this.config.workingDays.includes(weekday) || time < this.config.noArrivalTime) return;
    const d = this.today();
    if (d.status !== 'none' || d.no_arrival_alerted_at !== null) return;
    await this.notifier.send({
      title: 'Is the car in the car park?',
      message: 'No arrival has been seen today. Tap to buy parking, or to say you are not parked.',
      url: this.links(d.day),
      urlTitle: 'Answer',
      level: 'high',
    });
    this.store.update(d.day, { no_arrival_alerted_at: now });
    this.note(d.day, 'Sent the "No arrival seen" prompt.');
  }

  private async checkExpiry(): Promise<void> {
    const now = this.now();
    for (const d of this.store.expiring(now, now + EXPIRY_WARNING)) {
      await this.notifier.send({
        title: 'Parking is about to expire',
        message: `The session ends at ${london(d.expires_at ?? now).time}.`,
        url: this.links(d.day),
        urlTitle: 'Details',
        level: 'high',
      });
      this.store.update(d.day, { expiry_alerted_at: now });
      this.note(d.day, 'Sent the "Expiring" reminder.');
    }
  }

  private async silence(day: string): Promise<void> {
    const receipt = this.store.get(day).alert_receipt;
    if (!receipt) return;
    try {
      await this.notifier.cancel(receipt);
      this.store.update(day, { alert_receipt: null });
    } catch (error) {
      this.report('Could not cancel the loud alert; acknowledge it on the phone', error);
    }
  }

  /** For messages that are useful but that nothing depends on. The loud alert never goes through here. */
  private tell(day: string, alert: Alert): void {
    this.notifier
      .send({ url: this.links(day), urlTitle: 'Details', ...alert })
      .catch((error: unknown) => this.report(`Could not send "${alert.title}"`, error));
  }

  private note(day: string, message: string): void {
    const text = this.redact(message);
    this.store.log(day, this.now(), text);
    console.log(`${new Date(this.now()).toISOString()} [${day}] ${text}`);
  }

  private report(what: string, error: unknown): void {
    this.note(london(this.now()).day, `${what}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
