import { loadConfig, type Config } from '../src/config.ts';
import type { Alert, Notifier, ReceiptState } from '../src/pushover.ts';

export const ENV = {
  PUBLIC_URL: 'https://api.example.test',
  SERVICE_TOKEN: 'test-token-test-token-test-token-1',
  SIP_LOCATION_ID: '12345',
  VEHICLE_REG: 'ab12 cde',
  CONTACT_EMAIL: 'driver@example.test',
  CARD_NUMBER: '4242 4242 4242 4242',
  CARD_EXPIRY: '09/30',
  CARD_CVC: '737',
  CARD_NAME: 'T Driver',
  CARD_POSTCODE: 'BH1 1AA',
  PUSHOVER_TOKEN: 'apptoken',
  PUSHOVER_USER: 'userkey',
  MODE: 'live',
};

export const testConfig = (extra: Record<string, string> = {}): Config => loadConfig({ ...ENV, ...extra });

export class FakeNotifier implements Notifier {
  sent: Alert[] = [];
  cancelled: string[] = [];
  state: ReceiptState = { acknowledgedAt: null, expired: false };
  down = false;

  async send(alert: Alert): Promise<string | null> {
    if (this.down) throw new Error('push service down');
    this.sent.push(alert);
    return alert.level === 'loud' ? `r${this.sent.length}` : null;
  }
  async receipt(): Promise<ReceiptState> {
    return this.state;
  }
  async cancel(id: string): Promise<void> {
    this.cancelled.push(id);
  }
  titles(): string[] {
    return this.sent.map((a) => a.title);
  }
}
