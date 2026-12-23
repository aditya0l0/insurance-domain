/**
 * Returns a local-timezone ISO date string (YYYY-MM-DD), avoiding UTC drift
 * between 00:00 and 05:29 IST when using toISOString().
 */
export function getLocalIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
