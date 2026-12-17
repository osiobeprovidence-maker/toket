import { createSampleTickets } from '../data/sampleTickets';
import {
  DisplayPreferences,
  StorageSaveResult,
  ThemeMode,
  Ticket,
  TimeFormatPreference,
} from '../types/ticket';

const TICKETS_KEY = 'entry_tickets_v1';
const INITIALIZED_KEY = 'entry_initialized_v1';
const THEME_KEY = 'entry_theme_v1';
const DISPLAY_PREFS_KEY = 'entry_display_prefs_v1';
const ACCOUNTS_KEY = 'entry_accounts_v1';
const SESSION_KEY = 'entry_session_v1';

function getTicketsStorageKey(accountId: string): string {
  return `entry_tickets_v1_${accountId}`;
}

function getInitializedStorageKey(accountId: string): string {
  return `entry_initialized_v1_${accountId}`;
}

export const ACCEPTED_FILE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
export const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export function isSupportedTicketFile(file: File): boolean {
  const nameLower = file.name.toLowerCase();
  const hasValidExt = ACCEPTED_FILE_EXTENSIONS.some((ext) => nameLower.endsWith(ext));
  const hasValidMime = ACCEPTED_MIME_TYPES.includes(file.type);
  return hasValidExt || hasValidMime;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read file contents.'));
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function prepareFileForStorage(file: File): Promise<{
  dataUrl: string;
  size: number;
  mimeType: string;
}> {
  const rawDataUrl = await readFileAsDataUrl(file);

  if (
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf') ||
    file.size <= 750 * 1024
  ) {
    return {
      dataUrl: rawDataUrl,
      size: file.size,
      mimeType:
        file.type ||
        (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawDataUrl, size: file.size, mimeType: file.type });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      const compressedUrl =
        outputMime === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.86) : canvas.toDataURL('image/png');
      if (compressedUrl.length < rawDataUrl.length) {
        resolve({
          dataUrl: compressedUrl,
          size: Math.round((compressedUrl.length * 3) / 4),
          mimeType: outputMime,
        });
      } else {
        resolve({ dataUrl: rawDataUrl, size: file.size, mimeType: file.type });
      }
    };
    img.onerror = () => {
      resolve({ dataUrl: rawDataUrl, size: file.size, mimeType: file.type });
    };
    img.src = rawDataUrl;
  });
}

export function getResolvedFileUrl(ticket: Ticket): string | undefined {
  if (!ticket.originalFile) return undefined;
  return ticket.originalFile.dataUrl;
}

export function getPdfViewerUrl(fileId: string, dataUrl?: string): string | undefined {
  if (!dataUrl) return undefined;
  return dataUrl;
}

export function loadTickets(accountId: string, seedSamplesIfEmpty = false): Ticket[] {
  const ticketsKey = getTicketsStorageKey(accountId);
  const initKey = getInitializedStorageKey(accountId);

  try {
    const initialized = localStorage.getItem(initKey);
    const raw = localStorage.getItem(ticketsKey);

    if (!initialized && !raw) {
      const initial = seedSamplesIfEmpty ? createSampleTickets() : [];
      localStorage.setItem(initKey, 'true');
      localStorage.setItem(ticketsKey, JSON.stringify(initial));
      return initial;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return seedSamplesIfEmpty ? createSampleTickets() : [];
  }
}

export function saveTickets(accountId: string, tickets: Ticket[]): StorageSaveResult {
  const ticketsKey = getTicketsStorageKey(accountId);
  const initKey = getInitializedStorageKey(accountId);

  try {
    localStorage.setItem(initKey, 'true');
    localStorage.setItem(ticketsKey, JSON.stringify(tickets));
    return { ok: true };
  } catch {
    try {
      const trimmed = tickets.map((ticket) => {
        const strippedCover =
          ticket.coverImageUrl?.startsWith('data:') && ticket.coverImageUrl.length > 180_000
            ? undefined
            : ticket.coverImageUrl;
        return { ...ticket, coverImageUrl: strippedCover };
      });
      localStorage.setItem(ticketsKey, JSON.stringify(trimmed));
      return {
        ok: true,
        quotaWarning: 'Browser localStorage is nearly full. Ticket details saved; large previews may be limited.',
      };
    } catch {
      return {
        ok: false,
        quotaWarning: 'Browser localStorage quota exceeded. Changes active this session but not saved permanently.',
      };
    }
  }
}

export function initializeEmptyWallet(accountId: string): Ticket[] {
  const ticketsKey = getTicketsStorageKey(accountId);
  const initKey = getInitializedStorageKey(accountId);
  try {
    localStorage.setItem(initKey, 'true');
    localStorage.setItem(ticketsKey, JSON.stringify([]));
  } catch {}
  return [];
}

export function deleteTicketsForAccount(accountId: string): void {
  try {
    localStorage.removeItem(getTicketsStorageKey(accountId));
    localStorage.removeItem(getInitializedStorageKey(accountId));
  } catch {}
}

export function restoreSampleTickets(accountId: string): Ticket[] {
  const samples = createSampleTickets();
  saveTickets(accountId, samples);
  return samples;
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === ThemeMode.Dark || saved === ThemeMode.Light) return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return ThemeMode.Dark;
    }
    return ThemeMode.Light;
  } catch {
    return ThemeMode.Light;
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}

export function loadDisplayPreferences(): DisplayPreferences {
  try {
    const raw = localStorage.getItem(DISPLAY_PREFS_KEY);
    if (!raw) return { timeFormat: TimeFormatPreference.TwelveHour };
    const parsed = JSON.parse(raw);
    return {
      timeFormat:
        parsed.timeFormat === TimeFormatPreference.TwentyFourHour
          ? TimeFormatPreference.TwentyFourHour
          : TimeFormatPreference.TwelveHour,
    };
  } catch {
    return { timeFormat: TimeFormatPreference.TwelveHour };
  }
}

export function saveDisplayPreferences(prefs: DisplayPreferences): void {
  try {
    localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function getEstimatedStorageUsageKB(accountId?: string): number {
  try {
    let totalBytes = 0;
    const keys = [THEME_KEY, DISPLAY_PREFS_KEY];
    if (accountId) {
      keys.push(getTicketsStorageKey(accountId), getInitializedStorageKey(accountId));
    }
    for (const key of keys) {
      const value = localStorage.getItem(key);
      if (value) totalBytes += (key.length + value.length) * 2;
    }
    return Math.round(totalBytes / 1024);
  } catch {
    return 0;
  }
}
