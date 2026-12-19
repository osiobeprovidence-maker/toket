import type { TicketFormValues } from '../types/ticket';

export function emptyTicketValues(): TicketFormValues {
  return { eventName: '', eventDate: '', eventTime: '', venue: '', city: '', ticketType: '', ticketHolder: '', bookingReference: '' };
}

const labels: [keyof TicketFormValues, RegExp][] = [
  ['eventName', /^(?:event(?:\s*name|\s*title)?|show|concert)$/i],
  ['venue', /^(?:venue|location|address)$/i],
  ['city', /^(?:city|town)$/i],
  ['ticketType', /^(?:ticket\s*(?:type|category|class)|category|class|admission)$/i],
  ['ticketHolder', /^(?:ticket\s*holder|holder|attendee(?:\s*name)?|name)$/i],
  ['bookingReference', /^(?:booking\s*(?:reference|ref\.?|id|number|no\.?)|(?:ticket|order|confirmation)\s*(?:reference|ref\.?|id|number|no\.?)|reference(?:\s*(?:number|no\.?))?|ref\.?|pnr)$/i],
  ['eventDate', /^(?:event\s*)?date$/i],
  ['eventTime', /^(?:(?:event\s*)?time|doors(?:\s*open)?)$/i],
];

function normalize(key: keyof TicketFormValues, raw: string): string {
  if (key === 'eventDate') {
    const iso = raw.match(/\b\d{4}-\d{2}-\d{2}\b/);
    if (iso) return iso[0];
    if (/[a-z]{3}/i.test(raw) && /\b\d{4}\b/.test(raw)) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
    }
    return '';
  }
  if (key === 'eventTime') {
    const t = raw.match(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/i);
    if (!t) return '';
    let h = Number(t[1]);
    if (t[3]) h = h % 12 + (t[3].toLowerCase() === 'pm' ? 12 : 0);
    return h < 24 && Number(t[2]) < 60 ? String(h).padStart(2,'0') + ':' + t[2] : '';
  }
  return raw;
}

export function parseTicketText(text: string): TicketFormValues {
  const values = emptyTicketValues();
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const identify = (line: string) => labels.find(([, re]) => re.test(line));
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/\s*[:=]\s*/, 2);
    const match = identify(parts[0]);
    if (!match) continue;
    const [key] = match;
    const raw = parts[1] || (lines[i+1] && !identify(lines[i+1]) && !lines[i+1].includes(':') ? lines[i+1] : '');
    if (raw && !values[key]) values[key] = normalize(key, raw.trim());
  }
  if (!values.eventDate) {
    const d = text.match(/\b(?:\d{1,2}\s+[a-z]{3,9}\s+\d{4}|[a-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2})\b/i);
    if (d) values.eventDate = normalize('eventDate', d[0]);
  }
  if (!values.eventTime) {
    const t = text.match(/\b\d{1,2}:\d{2}\s*(?:am|pm)?\b/i);
    if (t) values.eventTime = normalize('eventTime', t[0]);
  }
  if (!values.ticketType) {
    const t = text.match(/\b(?:General Admission|VIP(?: Access| Pass)?|Early Bird|Backstage Pass)\b/i);
    if (t) values.ticketType = t[0];
  }
  return values;
}
