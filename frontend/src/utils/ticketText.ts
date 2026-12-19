import type { TicketFormValues } from '../types/ticket';

export function emptyTicketValues(): TicketFormValues {
  return { eventName: '', eventDate: '', eventTime: '', venue: '', city: '', ticketType: '', ticketHolder: '', bookingReference: '' };
}

export function parseTicketText(text: string): TicketFormValues {
  const values = emptyTicketValues();
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const labels: [keyof TicketFormValues, RegExp][] = [
    ['eventName', /^(?:event(?:\s*name)?|show|concert)\s*[:#-]\s*(.*)$/i],
    ['venue', /^(?:venue|location|address)\s*[:#-]\s*(.*)$/i],
    ['city', /^city\s*[:#-]\s*(.*)$/i],
    ['ticketType', /^(?:ticket\s*(?:type|category)|category|class|admission)\s*[:#-]\s*(.*)$/i],
    ['ticketHolder', /^(?:ticket\s*holder|holder|attendee|name)\s*[:#-]\s*(.*)$/i],
    ['bookingReference', /^(?:booking\s*(?:reference|ref|id)|reference|ref|order\s*(?:id|number|no\.?))\s*[:#-]\s*(.*)$/i],
    ['eventDate', /^(?:event\s*)?date\s*[:#-]\s*(.*)$/i],
    ['eventTime', /^(?:event\s*)?time\s*[:#-]\s*(.*)$/i],
  ];
  for (const line of lines) {
    for (const [key, pattern] of labels) {
      const match = line.match(pattern);
      if (!match || !match[1].trim()) continue;
      const raw = match[1].trim();
      if (key === 'eventDate') {
        const iso = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
        const date = new Date(raw);
        if (iso) values[key] = iso[0];
        else if (/[a-z]{3}/i.test(raw) && !Number.isNaN(date.getTime())) {
          values[key] = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
        }
      } else if (key === 'eventTime') {
        const time = raw.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/i);
        if (time) {
          let hour = Number(time[1]);
          if (time[3]) hour = hour % 12 + (time[3].toLowerCase() === 'pm' ? 12 : 0);
          if (hour < 24 && Number(time[2]) < 60) values[key] = `${String(hour).padStart(2,'0')}:${time[2]}`;
        }
      } else values[key] = raw;
    }
  }
  return values;
}
