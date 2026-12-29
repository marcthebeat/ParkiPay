import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Status =
  | 'none'
  | 'arrived'
  | 'paying'
  | 'awaiting_approval'
  | 'paid'
  | 'paid_manually'
  | 'failed'
  | 'not_parked';

export interface Day {
  day: string;
  status: Status;
  arrived_at: number | null;
  /** Set just before card details are submitted. While set, no automatic purchase may start. */
  submitted_at: number | null;
  paid_at: number | null;
  expires_at: number | null;
  reference: string | null;
  price_pence: number | null;
  error: string | null;
  screenshot: string | null;
  alert_receipt: string | null;
  alert_sent_at: number | null;
  no_arrival_alerted_at: number | null;
  expiry_alerted_at: number | null;
}

export interface LogEntry {
  at: number;
  message: string;
}

const COLUMNS = [
  'status', 'arrived_at', 'submitted_at', 'paid_at', 'expires_at', 'reference', 'price_pence', 'error',
  'screenshot', 'alert_receipt', 'alert_sent_at', 'no_arrival_alerted_at', 'expiry_alerted_at',
] as const;

export class Store {
  private db: DatabaseSync;

  constructor(dataDir: string) {
    if (dataDir !== ':memory:') mkdirSync(dataDir, { recursive: true });
    this.db = new DatabaseSync(dataDir === ':memory:' ? dataDir : join(dataDir, 'parkipay.db'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      CREATE TABLE IF NOT EXISTS days (
        day TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'none',
        arrived_at INTEGER, submitted_at INTEGER, paid_at INTEGER, expires_at INTEGER,
        reference TEXT, price_pence INTEGER, error TEXT, screenshot TEXT,
        alert_receipt TEXT, alert_sent_at INTEGER, no_arrival_alerted_at INTEGER, expiry_alerted_at INTEGER
      ) STRICT;
      CREATE TABLE IF NOT EXISTS log (day TEXT NOT NULL, at INTEGER NOT NULL, message TEXT NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS log_day ON log (day, at);
    `);
  }

  get(day: string): Day {
    this.db.prepare('INSERT OR IGNORE INTO days (day) VALUES (?)').run(day);
    return this.db.prepare('SELECT * FROM days WHERE day = ?').get(day) as unknown as Day;
  }

  find(day: string): Day | undefined {
    return this.db.prepare('SELECT * FROM days WHERE day = ?').get(day) as unknown as Day | undefined;
  }

  update(day: string, change: Partial<Omit<Day, 'day'>>): void {
    this.get(day);
    const keys = COLUMNS.filter((c) => c in change);
    if (keys.length === 0) return;
    this.db
      .prepare(`UPDATE days SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE day = ?`)
      .run(...keys.map((k) => change[k] ?? null), day);
  }

  /** Days left mid-purchase, which after a restart can only mean the process died. */
  interrupted(): Day[] {
    return this.db
      .prepare("SELECT * FROM days WHERE status IN ('arrived', 'paying', 'awaiting_approval')")
      .all() as unknown as Day[];
  }

  /** Sessions ending by `before` that have had no reminder. Not limited to today: a late session ends after midnight. */
  expiring(now: number, before: number): Day[] {
    return this.db
      .prepare(
        `SELECT * FROM days WHERE status IN ('paid', 'paid_manually') AND expiry_alerted_at IS NULL
         AND expires_at > ? AND expires_at <= ?`,
      )
      .all(now, before) as unknown as Day[];
  }

  recent(limit: number): Day[] {
    return this.db.prepare('SELECT * FROM days ORDER BY day DESC LIMIT ?').all(limit) as unknown as Day[];
  }

  log(day: string, at: number, message: string): void {
    this.db.prepare('INSERT INTO log (day, at, message) VALUES (?, ?, ?)').run(day, at, message);
  }

  logs(day: string): LogEntry[] {
    return this.db.prepare('SELECT at, message FROM log WHERE day = ? ORDER BY at, rowid').all(day) as unknown as LogEntry[];
  }

  close(): void {
    this.db.close();
  }
}
