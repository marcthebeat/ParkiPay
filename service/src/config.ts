export interface Card {
  number: string;
  expiryMonth: string; // MM
  expiryYear: string; // YY
  cvc: string;
  name: string;
  postcode: string;
}

export interface Config {
  port: number;
  dataDir: string;
  publicUrl: string;
  token: string;
  live: boolean;
  sipOrigin: string;
  locationId: string;
  /** The purchase form for this car park, also linked from alerts. */
  sipUrl: string;
  /** Which ticket type to pick, when the car park offers several. */
  ticketType: string;
  siteName: string;
  registration: string;
  email: string;
  tariffHours: number;
  ceilingPence: number;
  card: Card;
  pushover: { token: string; user: string };
  workingDays: number[];
  noArrivalTime: string;
}

type Env = Record<string, string | undefined>;

/** Reads every setting once at start. Reports all problems together, by name only, never by value. */
export function loadConfig(env: Env): Config {
  const problems: string[] = [];
  const read = (name: string, ok: RegExp, hint: string, fallback?: string): string => {
    const value = (env[name] ?? '').trim() || fallback;
    if (value === undefined) problems.push(`${name} is missing (${hint})`);
    else if (!ok.test(value)) problems.push(`${name} is not valid (${hint})`);
    return value ?? '';
  };

  const mode = read('MODE', /^(dry-run|live)$/, 'dry-run or live', 'dry-run');
  const expiry = read('CARD_EXPIRY', /^(0[1-9]|1[0-2])\/\d{2}$/, 'MM/YY');
  const locationId = read('SIP_LOCATION_ID', /^\d{3,10}$/, 'the location ID on the tariff sign');
  const sipOrigin = read('SIP_ORIGIN', /^https?:\/\/[^/]+$/, 'https://host', 'https://payment.sipcarparks.co.uk');
  const config: Config = {
    port: Number(read('PORT', /^\d+$/, 'a port number', '8080')),
    dataDir: read('DATA_DIR', /./, 'a folder', './data'),
    publicUrl: read('PUBLIC_URL', /^https?:\/\/[^/]+$/, 'https://host, no trailing slash'),
    token: read('SERVICE_TOKEN', /^\S{32,}$/, 'at least 32 characters'),
    live: mode === 'live',
    sipOrigin,
    locationId,
    sipUrl: `${sipOrigin}/Park.aspx?PBP=${locationId}`,
    ticketType: read('TICKET_TYPE', /./, 'the wording of the ticket type button', 'Tickets'),
    siteName: read('SITE_NAME', /./, 'words the confirmation must show', 'The Square'),
    registration: read('VEHICLE_REG', /^[A-Za-z0-9 ]{2,8}$/, 'the number plate').replace(/\s/g, '').toUpperCase(),
    email: read('CONTACT_EMAIL', /^\S+@\S+$/, 'where SIP sends the receipt'),
    tariffHours: Number(read('TARIFF_HOURS', /^\d{1,2}$/, 'whole hours', '10')),
    ceilingPence: Number(read('PRICE_CEILING_PENCE', /^\d+$/, 'pence', '1000')),
    card: {
      number: read('CARD_NUMBER', /^[\d ]{13,23}$/, 'the long card number').replace(/\s/g, ''),
      expiryMonth: expiry.slice(0, 2),
      expiryYear: expiry.slice(3),
      cvc: read('CARD_CVC', /^\d{3,4}$/, '3 or 4 digits'),
      name: read('CARD_NAME', /./, 'name on the card'),
      postcode: read('CARD_POSTCODE', /./, 'billing postcode'),
    },
    pushover: {
      token: read('PUSHOVER_TOKEN', /^\w+$/, 'application token'),
      user: read('PUSHOVER_USER', /^\w+$/, 'user key'),
    },
    workingDays: read('WORKING_DAYS', /^[1-7](,[1-7])*$/, '1 is Monday, for example 1,2,3,4,5', '1,2,3,4,5')
      .split(',')
      .map(Number),
    noArrivalTime: read('NO_ARRIVAL_TIME', /^([01]\d|2[0-3]):[0-5]\d$/, 'HH:MM, London time', '09:30'),
  };
  if (problems.length > 0) throw new Error(`Configuration problems:\n- ${problems.join('\n- ')}`);
  return config;
}

/** Removes secrets from text before it is stored, logged or sent. */
export function redactor(config: Config): (text: string) => string {
  const { card, token, pushover } = config;
  const spaced = card.number.replace(/(.{4})(?=.)/g, '$1 ');
  const secrets = [card.number, spaced, token, pushover.token, pushover.user];
  return (text) => {
    let out = text;
    for (const s of secrets) out = out.replaceAll(s, '[redacted]');
    // A security code is short, so only a stand-alone match is treated as one.
    return out.replace(new RegExp(`(?<!\\d)${card.cvc}(?!\\d)`, 'g'), '[redacted]');
  };
}
