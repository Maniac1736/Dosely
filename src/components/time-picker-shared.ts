/** Now, rounded up to the next quarter hour, as "HH:MM": where a new time starts. */
export function nextQuarterHour(now = new Date()): string {
  const minutes = Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 15) * 15;
  const m = minutes % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
