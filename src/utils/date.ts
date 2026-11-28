/**
 * Local business date helpers so daily/weekly/monthly/yearly reports
 * consistently evaluate in the shop's local calendar timezone.
 */

export function getLocalBusinessDate(timestamp = Date.now()): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalBusinessDate(dt.getTime());
}

export function formatDisplayDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month}, ${hours}:${mins}`;
}

export function formatHeaderDate(timestamp = Date.now()): string {
  const d = new Date(timestamp);
  const weekday = d.toLocaleString('en-US', { weekday: 'short' });
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  const year = d.getFullYear();
  return `${weekday}, ${day} ${month} ${year}`;
}

export function formatFullDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type DatePeriodPreset = 'today' | 'week' | 'month' | 'year' | 'custom';

export function getDateRangeForPreset(
  preset: DatePeriodPreset,
  customStart?: string,
  customEnd?: string,
): { start: string; end: string } {
  const now = new Date();
  const today = getLocalBusinessDate(now.getTime());

  if (preset === 'today') {
    return { start: today, end: today };
  }
  if (preset === 'week') {
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    return { start: addDaysToDateKey(today, diffToMonday), end: today };
  }
  if (preset === 'month') {
    const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    return { start, end: today };
  }
  if (preset === 'year') {
    return { start: `${now.getFullYear()}-01-01`, end: today };
  }
  return {
    start: customStart || today,
    end: customEnd || today,
  };
}
