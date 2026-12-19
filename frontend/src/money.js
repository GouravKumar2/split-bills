// The API uses integer paise. These helpers convert for display and input.

// 90000 -> "₹900.00",  -2500 -> "-₹25.00",  123456789 -> "₹12,34,567.89"
export function formatRupees(paise) {
  const sign = paise < 0 ? '-' : '';
  const rupees = (Math.abs(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return sign + '₹' + rupees;
}

// "900" or "900.5" or "900.50" -> 90000 / 90050 / 90050. Returns null if invalid.
// Done with string maths (not parseFloat * 100) to avoid floating point errors.
export function rupeesToPaise(text) {
  const clean = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [rupees, decimals = ''] = clean.split('.');
  return Number(rupees) * 100 + Number(decimals.padEnd(2, '0'));
}
