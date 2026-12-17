export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateString(): string {
  return toLocalDateString(new Date());
}

export function offsetDaysFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateString(date);
}

export function isUpcomingEvent(eventDate: string): boolean {
  if (!eventDate) return true;
  return eventDate >= getTodayDateString();
}

export function isPastEvent(eventDate: string): boolean {
  if (!eventDate) return false;
  return eventDate < getTodayDateString();
}

export function formatEventDate(eventDate: string): string {
  if (!eventDate) return 'Date TBA';
  const parts = eventDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return eventDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatCompactDate(eventDate: string): string {
  if (!eventDate) return 'TBA';
  const parts = eventDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return eventDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatEventTime(eventTime: string, use24Hour = false): string {
  if (!eventTime) return 'Time TBA';
  const [hoursStr, minutesStr] = eventTime.split(':');
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return eventTime;
  if (use24Hour) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function getRelativeDayLabel(eventDate: string): string | null {
  if (!eventDate) return null;
  const parts = eventDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1 && diffDays <= 30) return `In ${diffDays} days`;
  return null;
}

export function getEventYear(eventDate: string): string {
  if (!eventDate || eventDate.length < 4) return 'Unknown';
  return eventDate.slice(0, 4);
}
