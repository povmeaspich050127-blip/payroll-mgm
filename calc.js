// Amounts are in USD; Cambodian tax and NSSF are worked out in riel (KHR).
export function parseBrackets(text) {
  const rows = String(text).split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [from, rate] = l.split(',').map(Number);
    return { from, rate };
  });
  const ok = rows.length && rows[0].from === 0 && rows.every((r, i) =>
    Number.isFinite(r.from) && Number.isFinite(r.rate) && r.rate >= 0 && r.rate <= 100 &&
    (i === 0 || r.from > rows[i - 1].from));
  if (!ok) throw new Error('Tax brackets: one "from,rate" per line, starting at 0, increasing');
  return rows;
}

export function calculatePay({ basic, allowance = 0, deduction = 0, overtimeHours = 0,
                               unpaidDays = 0, dependents = 0, settings: s }) {
  const c = v => Math.round(Number(v) * 100);           // dollars -> cents
  const daily = Number(basic) / s.working_days;
  const overtime = c(overtimeHours * daily / 8 * s.ot_multiplier);
  const absence = c(unpaidDays * daily);
  const gross = c(basic) + c(allowance) + overtime - absence;

  const fx = Number(s.fx_rate);
  const wageKhr = Math.min(Math.max(gross / 100 * fx, s.nssf_min), s.nssf_max);
  const nssf = Math.round(wageKhr * s.nssf_percent / 100 / fx * 100);   // pension, employee share

  // NSSF does not reduce the salary-tax base; only dependents do.
  const taxable = Math.max(0, gross / 100 * fx - dependents * s.dependent_deduction);
  let taxKhr = 0;
  s.brackets.forEach((b, i) => {
    const top = i + 1 < s.brackets.length ? s.brackets[i + 1].from : Infinity;
    taxKhr += Math.max(0, Math.min(taxable, top) - b.from) * b.rate / 100;
  });
  const tax = Math.round(taxKhr / fx * 100);
  const net = gross - nssf - tax - c(deduction);
  return { overtime_pay: overtime / 100, absence_deduction: absence / 100,
           nssf: nssf / 100, tax: tax / 100, net: net / 100 };
}
