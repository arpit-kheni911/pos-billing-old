/** Round money to 2 decimals. */
export const roundMoney = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Remaining due with signed waived_off_amount.
 * waived = settlement − due at settle time (+ overpay, − shortfall).
 * remaining = total − paid + waived
 */
export function remainingDue(
  total: number,
  paid: number,
  waived = 0,
): number {
  return Math.max(0, roundMoney(Number(total) - Number(paid) + Number(waived)));
}

/** Format signed waived for UI: +2.00 / -8.00 / 0.00 */
export function formatSignedMoney(value: number): string {
  const n = roundMoney(value);
  const abs = Math.abs(n).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (n > 0.001) return `+${abs}`;
  if (n < -0.001) return `-${abs}`;
  return abs;
}
