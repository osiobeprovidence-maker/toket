import { TicketFormValues } from '../types/ticket';
import { offsetDaysFromToday } from './dateUtils';

function toTitleCase(input: string): string {
  return input
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function generateSampleReference(seedText: string): string {
  const letters = seedText.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'TKT';
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `ENT-${letters.padEnd(3, 'X')}-${digits}`;
}

/**
 * Generates editable sample ticket fields to simulate document extraction
 * in this frontend-only prototype. Does NOT perform actual OCR.
 */
export function simulateTicketExtraction(
  filename: string,
  defaultHolderName: string
): TicketFormValues {
  const baseName = filename
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(ticket|pass|pdf|img|screenshot|scan|receipt|qr|copy|final)\b/gi, '')
    .trim();

  const lower = filename.toLowerCase();

  let eventName = baseName.length >= 3 ? toTitleCase(baseName) : 'Live Sessions Lagos';
  let venue = 'Federal Palace Ballroom';
  let city = 'Lagos';
  let ticketType = 'General Admission';
  let eventTime = '19:30';

  if (lower.includes('vip')) {
    ticketType = 'VIP Access';
  } else if (lower.includes('early')) {
    ticketType = 'Early Bird';
  } else if (lower.includes('backstage')) {
    ticketType = 'Backstage Pass';
  }

  if (lower.includes('london') || lower.includes('o2')) {
    venue = 'The O2 Arena';
    city = 'London';
  } else if (lower.includes('jazz') || lower.includes('soul')) {
    eventName = baseName.length >= 3 ? toTitleCase(baseName) : 'Midnight Jazz Collective';
    venue = 'Terra Kulture Arena';
    eventTime = '20:00';
  } else if (lower.includes('fest')) {
    venue = 'Landmark Beachfront';
    eventTime = '16:00';
  }

  return {
    eventName,
    eventDate: offsetDaysFromToday(21),
    eventTime,
    venue,
    city,
    ticketType,
    ticketHolder: defaultHolderName || 'Guest Holder',
    bookingReference: generateSampleReference(eventName),
  };
}
