const config = require('../config');

/** Normalize to E.164 digits without "+". Returns null if invalid. */
function normalizePhone(input, cc = config.defaultCountryCode) {
  if (input == null) return null;
  let s = String(input).trim();
  if (!s) return null;
  // Excel may give numbers like 9.87654321E9
  if (/e\+?\d+$/i.test(s) && !isNaN(Number(s))) s = Number(s).toFixed(0);
  let digits = s.replace(/[^\d]/g, '');
  if (s.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1); // 0XXXXXXXXXX
  if (digits.length === 10) digits = cc + digits;
  if (digits.length < 11 || digits.length > 15) return null;
  if (digits.startsWith('91') && digits.length === 12 && !/^[6-9]/.test(digits.slice(2))) return null;
  return digits;
}

function formatPhone(d) {
  if (!d) return '';
  if (d.startsWith('91') && d.length === 12) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return '+' + d;
}
module.exports = { normalizePhone, formatPhone };
