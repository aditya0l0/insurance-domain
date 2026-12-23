/**
 * Pure string + BigInt decimal utilities (zero IEEE-754 float coercion).
 * Enforces Constitutional Rule 1 across all monetary and rate inputs/displays.
 */

function splitDecimalParts(raw) {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  const match = /^(\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) return null;

  return {
    intPart: match[1],
    fracPart: match[2] || '',
  };
}

/**
 * Validates a non-negative decimal string with bounded integer and fractional digits.
 */
export function isValidDecimal(
  raw,
  { maxIntegerDigits = 10, maxFractionDigits = 2, allowZero = true } = {}
) {
  const parts = splitDecimalParts(raw);
  if (!parts) return false;
  if (parts.fracPart.length > maxFractionDigits) return false;

  const normalizedInt = parts.intPart.replace(/^0+(?=\d)/, '');
  if (normalizedInt.length > maxIntegerDigits) return false;

  if (!allowZero) {
    const scaled = toScaledBigInt(raw, maxFractionDigits);
    if (scaled === null || scaled <= 0n) return false;
  }

  return true;
}

/**
 * Parses a valid non-negative decimal string into a scaled BigInt integer.
 * Returns null if invalid or if fractional digits exceed `scale`.
 */
export function toScaledBigInt(raw, scale = 2) {
  const parts = splitDecimalParts(raw);
  if (!parts || parts.fracPart.length > scale) return null;

  const normalizedInt = parts.intPart.replace(/^0+(?=\d)/, '');
  const paddedFrac = parts.fracPart.padEnd(scale, '0');
  return BigInt(normalizedInt + paddedFrac);
}

/**
 * Normalizes a non-negative decimal string (or numeric mock value) to exact `scale` decimal places
 * without IEEE-754 floating-point coercion.
 */
export function normalizeDecimalString(raw, scale = 2) {
  const parts = splitDecimalParts(raw);
  if (!parts || parts.fracPart.length > scale) {
    return null;
  }

  const normalizedInt = parts.intPart.replace(/^0+(?=\d)/, '');
  const paddedFrac = parts.fracPart.padEnd(scale, '0');
  return scale > 0 ? `${normalizedInt}.${paddedFrac}` : normalizedInt;
}

/**
 * Compares two non-negative decimal strings exactly.
 * Returns -1 if a < b, 0 if a == b, 1 if a > b, or null if either value is invalid.
 */
export function compareDecimalStrings(a, b, scale = 2) {
  const scaledA = toScaledBigInt(a, scale);
  const scaledB = toScaledBigInt(b, scale);
  if (scaledA === null || scaledB === null) return null;
  if (scaledA < scaledB) return -1;
  if (scaledA > scaledB) return 1;
  return 0;
}

function formatIndianIntegerGrouping(intStr) {
  if (intStr.length <= 3) return intStr;
  const lastThree = intStr.slice(-3);
  const rest = intStr.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRest},${lastThree}`;
}

/**
 * Formats a non-negative decimal string as exact 2-decimal Indian Rupee currency (e.g. ₹1,00,000.00).
 * Safely guards null/undefined/blank inputs without calling Number().
 */
export function formatCurrencyInr(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return '—';
  }
  const normalized = normalizeDecimalString(value, 2);
  if (!normalized) {
    return `₹${String(value).trim()}`;
  }
  const [intPart, fracPart] = normalized.split('.');
  return `₹${formatIndianIntegerGrouping(intPart)}.${fracPart}`;
}

/**
 * Formats a percentage decimal string to exact 2 decimal places with trailing '%' (e.g. 8.50%).
 */
export function formatPercentString(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return '—';
  }
  const normalized = normalizeDecimalString(value, 2);
  if (!normalized) {
    return `${String(value).trim()}%`;
  }
  return `${normalized}%`;
}
