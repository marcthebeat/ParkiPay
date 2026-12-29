import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Locator, type Page } from 'playwright';
import type { Config } from './config.ts';
import type { Confirmation, Purchase, PurchaseHooks } from './engine.ts';
import { HOUR, MINUTE, london } from './time.ts';

/**
 * Everything ParkiPay knows about the SIP site lives in this file.
 *
 * The SIP form (Park.aspx) was read on 29 December 2026 and its field IDs are exact.
 * The Worldpay card page could not be reached then, so its fields are matched by several
 * likely names. If one is missing, the script stops and logs the names that are there.
 */

const STEP = 20_000;
const APPROVAL = 5 * MINUTE;
const WHOLE_RUN = 9 * MINUTE;

const SIP = {
  day: '#txtArrivalDay',
  month: '#txtArrivalMonth',
  year: '#txtArrivalYear',
  hour: '#ContentPlaceHolder_txtArrivalHour',
  minute: '#ContentPlaceHolder_txtArrivalMinutes',
  plate: '#txtLicencePlate',
  location: '#ContentPlaceHolder_txtPbpID',
  next: '#ContentPlaceHolder_btnMoveToConfirm',
  ticketType: '#divTariffTypeWrapper .typeSelectorBigButton',
  prices: '#divTicketPrices',
  price: '#divTicketPrices .divRadioButton',
  dateMoved: '#divDateMovedWarning',
  nothingForSale: '#ContentPlaceHolder_pnlNoDataAvailable',
  alert: '#spnAlertBoxWithText',
  checkout: '#btnOpenPayment',
  worldpayForm: '#frmPaymentForm',
  worldpayButton: '#btnStartWorldPayPayment',
  result: '#ContentPlaceHolder_divTicketPaymentResult',
  resultHead: '#ContentPlaceHolder_lblResulHead',
  resultText: '#ContentPlaceHolder_lblResult',
  paymentId: '#ContentPlaceHolder_lblOrderID',
};

const CARD = {
  // Shown first on some Worldpay set-ups: one button for each kind of card.
  choice: 'input[name^="op-DPChoose"], button[name^="op-DPChoose"]',
  number: 'input[name="cardNoInput"], input[name="cardNo"], input[name="cardNumber"], input[autocomplete="cc-number"]',
  cvc: 'input[name="cardCVV"], input[name="cvc"], input[name="securityCode"], input[autocomplete="cc-csc"]',
  month: '[name="cardExp.month"], [name="expiryMonth"], [name="expiryDate.expiryMonth"], [autocomplete="cc-exp-month"]',
  year: '[name="cardExp.year"], [name="expiryYear"], [name="expiryDate.expiryYear"], [autocomplete="cc-exp-year"]',
  name: 'input[name="name"], input[name="cardholderName"], input[autocomplete="cc-name"]',
  postcode: 'input[name="postcode"], input[autocomplete="postal-code"]',
  email: 'input[name="email"], input[type="email"]',
  pay: '[name="op-PMMakePayment"], #submitButton, button[type="submit"], input[type="submit"]',
};

export function sipPurchase(config: Config, screenshotDir: string): Purchase {
  return async (day, hooks) => {
    mkdirSync(screenshotDir, { recursive: true });
    const browser = await chromium.launch();
    let deadline: NodeJS.Timeout | undefined;
    try {
      // The form compares the arrival time with the browser's clock, so the browser must be on London time.
      const context = await browser.newContext({
        locale: 'en-GB',
        timezoneId: 'Europe/London',
        viewport: { width: 1000, height: 1300 },
      });
      const page = await context.newPage();
      page.setDefaultTimeout(STEP);
      const tooLong = new Promise<never>((_, reject) => {
        deadline = setTimeout(() => reject(new Error('The purchase took too long.')), WHOLE_RUN);
      });
      const work = buy(config, page, hooks);
      try {
        return await Promise.race([work, tooLong]);
      } catch (error) {
        hooks.log(`Stopped at ${new URL(page.url()).host}. Fields there: ${await fieldNames(page)}`);
        throw error;
      } finally {
        work.catch(() => {}); // If the deadline won, closing the browser ends this one.
        await capture(config, page, screenshotDir, day, hooks);
      }
    } finally {
      clearTimeout(deadline);
      await browser.close();
    }
  };
}

async function buy(config: Config, page: Page, hooks: PurchaseHooks): Promise<Confirmation> {
  const start = Math.floor(Date.now() / MINUTE) * MINUTE;
  const pricePence = await choosePrice(config, page, hooks, start);
  await openCardPage(config, page, pricePence);
  hooks.log('Reached the card page.');
  await fillCard(config, page, pricePence);

  if (!config.live) throw new Error('Dry run: everything worked up to the pay button. Nothing was bought.');

  const pay = await first(page, CARD.pay, 'pay button');
  hooks.beforeSubmit(pricePence); // Must stay directly before the click.
  await pay.click();
  hooks.awaitingApproval();
  const reference = await readConfirmation(config, page, start);
  return { reference, pricePence, expiresAt: start + config.tariffHours * HOUR };
}

async function choosePrice(config: Config, page: Page, hooks: PurchaseHooks, start: number): Promise<number> {
  await page.goto(config.sipUrl, { waitUntil: 'load' });
  const { day, time } = london(start);
  const values: [string, string][] = [
    [SIP.day, day.slice(8)],
    [SIP.month, day.slice(5, 7)],
    [SIP.year, day.slice(0, 4)],
    [SIP.hour, time.slice(0, 2)],
    [SIP.minute, time.slice(3)],
    [SIP.plate, config.registration],
    [SIP.location, config.locationId],
  ];
  for (const [field, value] of values) await page.locator(field).fill(value);
  await page.locator(SIP.next).click();

  const types = page.locator(SIP.ticketType);
  const prices = page.locator(SIP.prices);
  const refused = page.locator(SIP.nothingForSale).or(page.locator(SIP.alert)).filter({ visible: true });
  await prices.or(types.first()).or(refused).filter({ visible: true }).first().waitFor();
  await stopIfRefused(refused);

  if (await types.first().isVisible()) {
    const names = (await types.allInnerTexts()).map((t) => t.trim());
    const index = names.findIndex((n) => n.toLowerCase() === config.ticketType.toLowerCase());
    if (index < 0) throw new Error(`No ticket type called "${config.ticketType}". On offer: ${names.join(', ')}.`);
    await types.nth(index).click();
    await prices.or(refused).filter({ visible: true }).first().waitFor();
    await stopIfRefused(refused);
  }

  const labels = (await page.locator(SIP.price).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  const wanted = new RegExp(`^${config.tariffHours} hours?$`, 'i');
  const matches = labels.flatMap((label, i) => (wanted.test(label) ? [i] : []));
  const chosen = matches[0];
  if (chosen === undefined || matches.length > 1) {
    throw new Error(`Expected one ${config.tariffHours} hour ticket. On offer: ${labels.join(', ') || 'nothing'}.`);
  }
  const radio = page.locator(SIP.price).nth(chosen).locator('input[type="radio"]');
  await radio.check();
  const pricePence = Number(await radio.getAttribute('value'));
  if (!Number.isInteger(pricePence) || pricePence <= 0) throw new Error('Could not read the ticket price.');
  hooks.log(`${labels[chosen]} costs £${(pricePence / 100).toFixed(2)}.`);
  if (pricePence > config.ceilingPence) {
    throw new Error(
      `£${(pricePence / 100).toFixed(2)} is over the £${(config.ceilingPence / 100).toFixed(2)} ceiling. Nothing was bought.`,
    );
  }
  if (await page.locator(SIP.dateMoved).isVisible()) {
    throw new Error('SIP would start this ticket on a different day. Nothing was bought.');
  }
  return pricePence;
}

async function stopIfRefused(refused: Locator): Promise<void> {
  const shown = refused.first();
  if (await shown.isVisible()) {
    throw new Error(`SIP refused: ${(await shown.innerText()).replace(/\s+/g, ' ').trim()}`);
  }
}

const onSip = (config: Config, page: Page) => new URL(page.url()).origin === config.sipOrigin;

async function openCardPage(config: Config, page: Page, pricePence: number): Promise<void> {
  await Promise.all([page.waitForEvent('load'), page.locator(SIP.checkout).click()]);
  if (onSip(config, page)) {
    // SIP hands over to Worldpay with a hidden form. Its own script presses this hidden button.
    const amount = Number(await page.locator(`${SIP.worldpayForm} [name="amount"]`).getAttribute('value'));
    if (Math.round(amount * 100) !== pricePence) {
      throw new Error(`SIP's checkout amount (${amount}) is not the ticket price. Nothing was bought.`);
    }
    await page.locator(SIP.worldpayButton).evaluate((button: HTMLElement) => button.click());
    await page.waitForURL((url) => url.origin !== config.sipOrigin);
  }
}

async function fillCard(config: Config, page: Page, pricePence: number): Promise<void> {
  const { card } = config;
  const { hostname, protocol } = new URL(page.url());
  const trusted = hostname === 'worldpay.com' || hostname.endsWith('.worldpay.com');
  // The card is only ever typed into Worldpay. Tests use a stand-in on a loopback address.
  if (!(trusted && protocol === 'https:') && !(hostname === '127.0.0.1' && config.sipOrigin.startsWith('http:'))) {
    throw new Error(`The card page is on an unexpected site, ${hostname}. No card details were entered.`);
  }

  const number = page.locator(CARD.number).filter({ visible: true });
  const choices = page.locator(CARD.choice).filter({ visible: true });
  await number.or(choices).first().waitFor();
  if (!(await number.first().isVisible())) {
    const names = await choices.evaluateAll((all) => all.map((e) => e.getAttribute('name') ?? ''));
    const kind = card.number.startsWith('4') ? /VISD|VISA/ : /DMC|ECMC|MAST/;
    const index = names.findIndex((n) => kind.test(n));
    if (index < 0) throw new Error(`No button for this kind of card. On offer: ${names.join(', ')}.`);
    await choices.nth(index).click();
    await number.first().waitFor();
  }

  const shown = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  if (!new RegExp(`(?<![\\d.,])${(pricePence / 100).toFixed(2).replace('.', '\\.')}(?!\\d)`).test(shown)) {
    throw new Error('The card page does not show the ticket price. No card details were entered.');
  }

  await number.first().fill(card.number);
  await fillEither(await first(page, CARD.month, 'expiry month'), [card.expiryMonth, String(Number(card.expiryMonth))]);
  await fillEither(await first(page, CARD.year, 'expiry year'), [`20${card.expiryYear}`, card.expiryYear]);
  await (await first(page, CARD.cvc, 'security code')).fill(card.cvc);
  // Not every set-up asks for these.
  for (const [selector, value] of [[CARD.name, card.name], [CARD.postcode, card.postcode], [CARD.email, config.email]] as const) {
    const field = page.locator(selector).filter({ visible: true }).first();
    if (await field.isVisible()) await field.fill(value);
  }
}

/** Fills a text box with the first form that fits, or picks whichever form a drop-down has. */
async function fillEither(field: Locator, forms: string[]): Promise<void> {
  if ((await field.evaluate((e) => e.tagName)) !== 'SELECT') {
    const max = Number((await field.getAttribute('maxlength')) ?? 4);
    return field.fill(forms.find((f) => f.length <= max) ?? forms[0] ?? '');
  }
  const options = await field.locator('option').evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value));
  const value = options.find((o) => forms.includes(o));
  if (value === undefined) throw new Error('The card expiry date is not in the list on the card page.');
  await field.selectOption(value);
}

async function first(page: Page, selector: string, what: string): Promise<Locator> {
  const found = page.locator(selector).filter({ visible: true }).first();
  await found.waitFor().catch(() => {
    throw new Error(`Could not find the ${what} on the card page.`);
  });
  return found;
}

async function readConfirmation(config: Config, page: Page, start: number): Promise<string> {
  await page
    .waitForFunction(
      ([origin, result]) => {
        const panel = location.origin === origin ? document.querySelector<HTMLElement>(result) : null;
        return panel !== null && panel.offsetParent !== null;
      },
      [config.sipOrigin, SIP.result] as const,
      { timeout: APPROVAL, polling: 500 },
    )
    .catch(() => {
      throw new Error('No confirmation page within 5 minutes. The payment may not have been approved.');
    });

  const outcome = `${await page.locator(SIP.resultHead).innerText()} ${await page.locator(SIP.resultText).innerText()}`;
  if (/declin|fail|cancel|refus|error|unsuccess|not (been )?(paid|successful)/i.test(outcome)) {
    throw new Error(`SIP says: ${outcome.replace(/\s+/g, ' ').trim()}`);
  }
  const reference = (await page.locator(SIP.paymentId).innerText()).trim();
  if (!reference) throw new Error('The confirmation page has no payment ID.');

  const text = (await page.locator(SIP.result).innerText()).toUpperCase();
  const [year = '', month = '', date = ''] = london(start).day.split('-');
  const missing = [
    ['registration', text.replace(/\s/g, '').includes(config.registration)],
    ['car park', text.includes(config.siteName.toUpperCase()) || text.includes(config.locationId)],
    ['date', [`${date}/${month}/${year}`, `${date}/${month}/${year.slice(2)}`, `${date}-${month}-${year}`, `${year}-${month}-${date}`].some((d) => text.includes(d))],
  ].flatMap(([what, ok]) => (ok ? [] : [what]));
  if (missing.length > 0) {
    throw new Error(`Payment ID ${reference} was given, but the confirmation does not show the right ${missing.join(' or ')}.`);
  }
  return reference;
}

/** Names only, never values. Enough to repair the selectors from the day page. */
async function fieldNames(page: Page): Promise<string> {
  try {
    const names = await page.locator('input:visible, select:visible, button:visible').evaluateAll((all) =>
      all.map((e) => e.getAttribute('name') ?? e.id).filter(Boolean),
    );
    return [...new Set(names)].join(', ').slice(0, 800) || 'none';
  } catch {
    return 'could not be read';
  }
}

async function capture(config: Config, page: Page, dir: string, day: string, hooks: PurchaseHooks): Promise<void> {
  const file = `${day}-${Date.now()}.png`;
  try {
    // Off the SIP site every field is covered, because it may hold card details.
    const mask = onSip(config, page) ? [] : page.frames().map((f) => f.locator('input, select'));
    await page.screenshot({ path: join(dir, file), fullPage: true, mask, timeout: 10_000 });
    hooks.screenshot(file);
  } catch (error) {
    hooks.log(`Could not take a screenshot: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
  }
}
