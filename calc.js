// Works in cents to avoid rounding errors.
export function calculatePay({ basic, allowance = 0, deduction = 0, taxPercent = 0 }) {
  const cents = v => Math.round(Number(v) * 100);
  const gross = cents(basic) + cents(allowance);
  const tax = Math.round(gross * Number(taxPercent) / 100);
  const net = gross - tax - cents(deduction);
  return { tax: tax / 100, net: net / 100 };
}
