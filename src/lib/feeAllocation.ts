/**
 * Fee ledger rules shared by the payment API and the collect-fee screen, so the
 * preview an operator sees is exactly what gets saved and printed.
 *
 * A student's `fees` JSON holds years; each year holds fee heads ("components")
 * with a charged `amount` and the total `paid` so far. Older records keep four
 * fixed slots (tuition / exam / transport / other) instead of components.
 */

export interface FeeHeadPayment {
  code?: string;
  name: string;
  /** Amount being paid now. */
  amount: number;
  /** Full charge for the head. Only used when the year does not have it yet. */
  charge?: number;
  isAddon?: boolean;
}

export interface FeePaymentInput {
  year: number;
  amount: number;
  /** When present, the payment goes to exactly these heads and nowhere else. */
  allocations?: FeeHeadPayment[];
  addonItems?: { code?: string; name?: string; title?: string; category?: string; amount: number }[];
  category?: string;
  categoryName?: string;
}

export interface ReceiptRow {
  particulars: string;
  category: string;
  year: number;
  due: number;
  /** Total paid against this head so far, including this receipt. */
  paid: number;
  /** Paid by this receipt alone. Absent on receipts made before this field existed. */
  paidNow: number;
  balance: number;
  isAddon: boolean;
  /** The head was first charged by this receipt. */
  isNew?: boolean;
}

/** A payment the operator has to correct; the message is safe to show. */
export class FeePaymentError extends Error {}

const LEGACY_LABELS: Record<string, string> = {
  tuition: "Tuition Fee",
  exam: "Exam Fee",
  transport: "Transport Fee",
  other: "Other Fee"
};

const num = (v: any) => Number(v) || 0;
const round = (v: number) => Math.round(v * 100) / 100;
const rupees = (v: number) => `₹${round(v).toLocaleString("en-IN")}`;
const squash = (s: any) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** "Admission Fee", "admission_fee" and "admission" are the same head. */
export function feeHeadKey(s: any): string {
  const flat = squash(s);
  return flat.replace(/fees?$/, "") || flat;
}

const compName = (c: any) => c?.category || c?.title || c?.name || "Fee Item";
const hasComponents = (y: any) => Array.isArray(y?.components) && y.components.length > 0;
const findHead = (year: any, ...names: any[]) => {
  const keys = names.map(feeHeadKey).filter(Boolean);
  return (year.components || []).find((c: any) => keys.includes(feeHeadKey(compName(c))));
};

/** True once any year has fee heads or a non-zero legacy slot. */
export function hasFeeData(years: any): boolean {
  return Array.isArray(years) && years.some((y: any) =>
    hasComponents(y) || Object.keys(LEGACY_LABELS).some(k => num(y?.[k]?.total) > 0 || num(y?.[k]?.paid) > 0)
  );
}

/**
 * Fee years for a student who has none yet, taken from the course. Mirrors what
 * the student account statement displays for such a student.
 */
export function yearsFromCourse(template: any, courseTuition: number, duration: number): any[] {
  const tpl = Array.isArray(template) ? template : [];
  const count = Math.max(tpl.length, duration || 1);
  const perYear = duration > 0 ? Math.round(num(courseTuition) / duration) : num(courseTuition);
  return Array.from({ length: count }, (_, idx) => {
    const yt = tpl.find((t: any) => Number(t.year) === idx + 1) || tpl[idx];
    const components = hasComponents(yt)
      ? yt.components.map((c: any) => ({
          category: compName(c),
          amount: num(c.amount),
          paid: 0,
          isMandatory: c.isMandatory !== false,
          frequency: c.frequency || "Annual"
        }))
      : perYear > 0
        ? [{ category: "Tuition Fee", amount: perYear, paid: 0, frequency: "Annual" }]
        : [];
    return { year: idx + 1, components };
  });
}

function ensureComponents(year: any) {
  if (hasComponents(year)) return;
  year.components = [];
  for (const [slot, label] of Object.entries(LEGACY_LABELS)) {
    const s = year[slot];
    if (s && (num(s.total) > 0 || num(s.paid) > 0)) {
      year.components.push({ category: label, title: label, amount: num(s.total), paid: num(s.paid), frequency: "Annual" });
      year.fromLegacySlots = true;
    }
  }
}

/** Some screens still read the four fixed slots, so keep them in step. */
function syncLegacySlots(year: any) {
  if (!year.fromLegacySlots) return;
  for (const [slot, label] of Object.entries(LEGACY_LABELS)) {
    const comp = findHead(year, label);
    if (comp && year[slot]) year[slot] = { ...year[slot], total: num(comp.amount), paid: num(comp.paid) };
  }
}

export function feeTotals(years: any[]) {
  let total = 0;
  let paid = 0;
  (years || []).forEach((y: any) => {
    const items = hasComponents(y)
      ? y.components.map((c: any) => [num(c.amount), num(c.paid)])
      : Object.keys(LEGACY_LABELS).map(k => [num(y[k]?.total), num(y[k]?.paid)]);
    const gross = items.reduce((s: number, i: number[]) => s + i[0], 0);
    total += Math.max(0, gross - num(y.discount));
    paid += items.reduce((s: number, i: number[]) => s + i[1], 0);
  });
  total = round(total);
  paid = round(paid);
  const status = paid >= total && total > 0 ? "paid" : paid > 0 ? "partial" : "unpaid";
  return { total, paid, balance: Math.max(0, round(total - paid)), status };
}

/**
 * Applies a payment to `fees` in place and returns the receipt rows: every head
 * of the paid year, plus any later-year head that received part of the money.
 */
export function applyFeePayment(fees: any, input: FeePaymentInput): ReceiptRow[] {
  const yearNo = Number(input.year) || 1;
  const amount = round(num(input.amount));
  if (!Array.isArray(fees.years)) fees.years = [];
  if (!fees.years.some((y: any) => Number(y.year) === yearNo)) {
    fees.years.push({ year: yearNo, components: [] });
  }
  fees.years.sort((a: any, b: any) => a.year - b.year);
  const startIdx = fees.years.findIndex((y: any) => Number(y.year) === yearNo);
  const target = fees.years[startIdx];
  ensureComponents(target);

  const paidNow = new Map<any, number>();
  const created = new Set<any>();
  const addons = new Set<any>();
  const pay = (comp: any, value: number) => {
    comp.paid = round(num(comp.paid) + value);
    paidNow.set(comp, round((paidNow.get(comp) || 0) + value));
  };
  const dueOf = (comp: any) => Math.max(0, round(num(comp.amount) - num(comp.paid)));

  for (const item of input.addonItems || []) {
    const name = String(item.name || item.title || item.category || "Add-on").trim();
    const charge = round(num(item.amount));
    if (charge <= 0) continue;
    let comp = findHead(target, name, item.code);
    if (comp) {
      comp.amount = Math.max(num(comp.paid), charge);
    } else {
      comp = { category: name, title: name, amount: charge, paid: 0, frequency: "One Time" };
      target.components.push(comp);
      created.add(comp);
    }
    comp.isAddon = true;
    addons.add(comp);
  }

  const heads = (input.allocations || []).filter(a => a && num(a.amount) !== 0);
  if (heads.length > 0) {
    if (heads.some(h => !(num(h.amount) > 0) || !String(h.name || "").trim())) {
      throw new FeePaymentError("Each selected fee head needs a name and an amount above zero.");
    }
    const sum = round(heads.reduce((s, h) => s + num(h.amount), 0));
    if (sum !== amount) {
      throw new FeePaymentError(`The selected heads add up to ${rupees(sum)} but the payment is ${rupees(amount)}.`);
    }
    const netDueBefore = (y: any) =>
      round(y.components.reduce((s: number, c: any) => s + num(c.amount) - num(c.paid), 0) - num(y.discount));

    const targets = heads.map(h => {
      const name = String(h.name).trim();
      const value = round(num(h.amount));
      let comp = findHead(target, name, h.code);
      if (!comp) {
        comp = { category: name, title: name, amount: Math.max(round(num(h.charge)), value), paid: 0, frequency: "One Time" };
        if (h.isAddon) comp.isAddon = true;
        target.components.push(comp);
        created.add(comp);
      }
      return { comp, value, name };
    });
    const netDue = netDueBefore(target);
    if (sum > netDue && num(target.discount) > 0) {
      throw new FeePaymentError(`Only ${rupees(Math.max(0, netDue))} is due for Year ${yearNo} after the ${rupees(num(target.discount))} discount.`);
    }
    for (const { comp, value, name } of targets) {
      if (value > dueOf(comp)) {
        throw new FeePaymentError(`${name} has only ${rupees(dueOf(comp))} due, so ${rupees(value)} cannot be collected against it.`);
      }
      pay(comp, value);
    }
  } else {
    let remaining = amount;
    const fill = (comp: any) => {
      const value = Math.min(remaining, dueOf(comp));
      if (value > 0) {
        pay(comp, value);
        remaining = round(remaining - value);
      }
    };

    // Add-ons were picked for this collection, so they are settled first. Then
    // the chosen head, the rest of the year, and finally the following years.
    addons.forEach(fill);
    const wanted = squash(input.categoryName || input.category || "tuition");
    const exact = findHead(target, input.categoryName, input.category);
    const chosen = exact || target.components.find((c: any) => {
      const n = squash(compName(c));
      return n && wanted && (n.includes(wanted) || wanted.includes(n));
    });
    const from = chosen ? target.components.indexOf(chosen) : 0;
    [...target.components.slice(from), ...target.components.slice(0, from)].forEach(fill);
    for (const later of fees.years.slice(startIdx + 1)) {
      if (remaining <= 0) break;
      ensureComponents(later);
      later.components.forEach(fill);
    }

    // More than every remaining due: keep it on the chosen head so it is never lost.
    if (remaining > 0) {
      let comp = chosen;
      if (!comp) {
        const code = input.category || "tuition";
        const name = input.categoryName || LEGACY_LABELS[code] || code.charAt(0).toUpperCase() + code.slice(1);
        comp = { category: name, title: name, amount: 0, paid: 0, frequency: "One Time" };
        target.components.push(comp);
        created.add(comp);
      }
      pay(comp, remaining);
      comp.amount = Math.max(num(comp.amount), comp.paid);
    }
  }

  const rows: ReceiptRow[] = [];
  for (const y of fees.years.slice(startIdx)) {
    for (const c of y.components || []) {
      const now = paidNow.get(c) || 0;
      if (y !== target && now === 0) continue;
      const name = compName(c);
      rows.push({
        particulars: y === target ? name : `${name} (Year ${y.year})`,
        category: name,
        year: y.year,
        due: round(num(c.amount)),
        paid: round(num(c.paid)),
        paidNow: now,
        balance: dueOf(c),
        isAddon: Boolean(c.isAddon),
        ...(created.has(c) ? { isNew: true } : {})
      });
    }
    syncLegacySlots(y);
  }
  return rows;
}

/** True when a receipt recorded how much went to each head. */
export const hasHeadPayments = (breakup: any): boolean =>
  Array.isArray(breakup) && breakup.some((b: any) => b && b.paidNow !== undefined);

/** Undoes a payment made by `applyFeePayment`, using its saved receipt rows. */
export function reverseFeePayment(fees: any, rows: any[]) {
  for (const row of rows) {
    const year = (fees.years || []).find((y: any) => Number(y.year) === Number(row.year));
    const comp = year && findHead(year, row.category);
    if (!comp) continue;
    comp.paid = Math.max(0, round(num(comp.paid) - num(row.paidNow)));
    // A head this receipt introduced goes away with it, unless paid since.
    if (row.isNew && comp.paid === 0) {
      year.components = year.components.filter((c: any) => c !== comp);
    }
    syncLegacySlots(year);
  }
}
