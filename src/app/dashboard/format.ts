const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });

export const fullINR = (amount: number) => rupees.format(amount || 0);

export function compactINR(amount: number) {
  if (!amount) return "₹0";
  if (Math.abs(amount) >= 1e7) return `₹${short.format(amount / 1e7)} Cr`;
  if (Math.abs(amount) >= 1e5) return `₹${short.format(amount / 1e5)} L`;
  return fullINR(amount);
}

export const count = (value: number | null | undefined) => (value ?? 0).toLocaleString("en-IN");

/** The calendar day in India as YYYY-MM-DD, whatever the computer's time zone is. */
export const indiaDay = (date: Date) => isoDay.format(date);

/** Formats a YYYY-MM-DD day without moving it to another time zone. */
export const dayLabel = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
