export interface Alert {
  title: string;
  message: string;
  url?: string;
  urlTitle?: string;
  /** quiet: no sound. normal. high: bypasses quiet hours. loud: repeats every minute until acknowledged. */
  level: 'quiet' | 'normal' | 'high' | 'loud';
}

export interface ReceiptState {
  acknowledgedAt: number | null;
  expired: boolean;
}

export interface Notifier {
  /** Returns a receipt for a loud alert, otherwise null. Throws if the alert was not accepted. */
  send(alert: Alert): Promise<string | null>;
  receipt(id: string): Promise<ReceiptState>;
  cancel(id: string): Promise<void>;
}

const PRIORITY = { quiet: -1, normal: 0, high: 1, loud: 2 } as const;
const API = 'https://api.pushover.net/1';

export class Pushover implements Notifier {
  private token: string;
  private user: string;
  private fetcher: typeof fetch;

  constructor(keys: { token: string; user: string }, fetcher: typeof fetch = fetch) {
    this.token = keys.token;
    this.user = keys.user;
    this.fetcher = fetcher;
  }

  async send(alert: Alert): Promise<string | null> {
    const body: Record<string, string> = {
      token: this.token,
      user: this.user,
      title: alert.title,
      message: alert.message,
      priority: String(PRIORITY[alert.level]),
    };
    if (alert.url) body.url = alert.url;
    if (alert.urlTitle) body.url_title = alert.urlTitle;
    // Pushover repeats every `retry` seconds for at most `expire` seconds, 3 hours being its limit.
    if (alert.level === 'loud') Object.assign(body, { retry: '60', expire: '10800', sound: 'siren' });
    const reply = await this.call('/messages.json', body);
    return typeof reply.receipt === 'string' ? reply.receipt : null;
  }

  async receipt(id: string): Promise<ReceiptState> {
    const reply = await this.call(`/receipts/${id}.json?token=${this.token}`);
    return {
      acknowledgedAt: reply.acknowledged === 1 ? Number(reply.acknowledged_at) * 1000 : null,
      expired: reply.expired === 1,
    };
  }

  async cancel(id: string): Promise<void> {
    await this.call(`/receipts/${id}/cancel.json`, { token: this.token });
  }

  private async call(path: string, body?: Record<string, string>): Promise<Record<string, unknown>> {
    const response = await this.fetcher(API + path, {
      method: body ? 'POST' : 'GET',
      body: body ? new URLSearchParams(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const reply = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok || reply.status !== 1) {
      throw new Error(`Pushover refused the request: HTTP ${response.status} ${JSON.stringify(reply.errors ?? '')}`);
    }
    return reply;
  }
}
