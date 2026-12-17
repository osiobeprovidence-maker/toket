import { createSampleTickets } from '../data/sampleTickets';
import {
  DisplayPreferences,
  StorageSaveResult,
  ThemeMode,
  Ticket,
  TimeFormatPreference,
} from '../types/ticket';
import { getUserAuthHeaders, getUserAuthToken } from './authService';

const LEGACY_TICKETS_KEY = 'entry_tickets_v1';
const LEGACY_INITIALIZED_KEY = 'entry_initialized_v1';
const THEME_KEY = 'entry_theme_v1';
const DISPLAY_PREFS_KEY = 'entry_display_prefs_v1';

function getTicketsStorageKey(accountId: string): string {
  return `entry_tickets_v1_${accountId}`;
}

function getInitializedStorageKey(accountId: string): string {
  return `entry_initialized_v1_${accountId}`;
}

// In-memory session fallback for large file previews that exceed browser localStorage quota
const sessionFileCache = new Map<string, string>();
const pdfBlobCache = new Map<string, string>();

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
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file contents.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses large raster images gently so uploaded screenshots/photos fit cleanly
 * within storage limits while keeping QR codes and text sharp.
 */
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
        outputMime === 'image/jpeg'
          ? canvas.toDataURL('image/jpeg', 0.86)
          : canvas.toDataURL('image/png');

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
  return sessionFileCache.get(ticket.originalFile.id) ?? ticket.originalFile.dataUrl;
}

export function getPdfViewerUrl(fileId: string, dataUrl?: string): string | undefined {
  if (!dataUrl) return undefined;
  if (!dataUrl.startsWith('data:application/pdf')) return dataUrl;

  const cached = pdfBlobCache.get(fileId);
  if (cached) return cached;

  try {
    const [, base64] = dataUrl.split(',');
    if (!base64) return dataUrl;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);
    pdfBlobCache.set(fileId, blobUrl);
    return blobUrl;
  } catch {
    return dataUrl;
  }
}

export function loadTickets(accountId: string, seedSamplesIfEmpty = false): Ticket[] {
  const ticketsKey = getTicketsStorageKey(accountId);
  const initKey = getInitializedStorageKey(accountId);

  try {
    if (accountId === 'demo-amara' && !localStorage.getItem(initKey)) {
      const legacyRaw = localStorage.getItem(LEGACY_TICKETS_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed)) {
          localStorage.setItem(initKey, 'true');
          localStorage.setItem(ticketsKey, JSON.stringify(legacyParsed));
          return legacyParsed;
        }
      }
    }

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

export async function syncFetchTicketsFromServer(
  accountId: string
): Promise<{ tickets?: Ticket[]; suspendedError?: string }> {
  if (!getUserAuthToken()) return {};
  try {
    const res = await fetch('/api/tickets', {
      headers: getUserAuthHeaders(),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 403 && data?.code === 'ACCOUNT_SUSPENDED') {
      return { suspendedError: data.error || 'Account suspended by administrator.' };
    }
    if (!res.ok || !Array.isArray(data?.tickets)) return {};

    // Preserve local cached file dataUrls for seeded samples or session-only large previews
    const localCached = loadTickets(accountId, false);
    const localMap = new Map(localCached.map((t) => [t.id, t]));
    const merged: Ticket[] = data.tickets.map((serverTicket: Ticket) => {
      const localMatch = localMap.get(serverTicket.id);
      if (
        serverTicket.originalFile &&
        !serverTicket.originalFile.dataUrl &&
        localMatch?.originalFile?.dataUrl
      ) {
        return {
          ...serverTicket,
          originalFile: {
            ...serverTicket.originalFile,
            dataUrl: localMatch.originalFile.dataUrl,
          },
        };
      }
      return serverTicket;
    });

    saveTickets(accountId, merged);
    return { tickets: merged };
  } catch {
    return {};
  }
}

export async function syncCreateTicketToServer(ticket: Ticket): Promise<void> {
  if (!getUserAuthToken()) return;
  try {
    await fetch('/api/tickets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getUserAuthHeaders(),
      },
      body: JSON.stringify(ticket),
    });
  } catch {
    // Non-blocking sync
  }
}

export async function syncUpdateTicketToServer(ticket: Ticket): Promise<void> {
  if (!getUserAuthToken()) return;
  try {
    await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...getUserAuthHeaders(),
      },
      body: JSON.stringify({
        eventName: ticket.eventName,
        eventDate: ticket.eventDate,
        eventTime: ticket.eventTime,
        venue: ticket.venue,
        city: ticket.city,
        ticketType: ticket.ticketType,
        ticketHolder: ticket.ticketHolder,
        bookingReference: ticket.bookingReference,
        originalFile: ticket.originalFile ?? null,
        attended: ticket.attended,
      }),
    });
  } catch {
    // Non-blocking sync
  }
}

export async function syncDeleteTicketOnServer(ticketId: string): Promise<void> {
  if (!getUserAuthToken()) return;
  try {
    await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
      method: 'DELETE',
      headers: getUserAuthHeaders(),
    });
  } catch {
    // Non-blocking sync
  }
}

export async function reportFailedUploadToServer(params: {
  filename: string;
  mimeType?: string;
  size: number;
  reason: string;
  errorCode: string;
}): Promise<void> {
  if (!getUserAuthToken()) return;
  try {
    await fetch('/api/tickets/report-failure', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getUserAuthHeaders(),
      },
      body: JSON.stringify(params),
    });
  } catch {
    // Non-blocking diagnostic telemetry
  }
}

export function saveTickets(accountId: string, tickets: Ticket[]): StorageSaveResult {
  const ticketsKey = getTicketsStorageKey(accountId);
  const initKey = getInitializedStorageKey(accountId);

  tickets.forEach((ticket) => {
    if (ticket.originalFile?.dataUrl) {
      sessionFileCache.set(ticket.originalFile.id, ticket.originalFile.dataUrl);
    }
  });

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

        if (!ticket.originalFile?.dataUrl) {
          return strippedCover !== ticket.coverImageUrl
            ? { ...ticket, coverImageUrl: strippedCover }
            : ticket;
        }

        if (ticket.originalFile.dataUrl.length > 180_000) {
          return {
            ...ticket,
            coverImageUrl: strippedCover,
            originalFile: {
              ...ticket.originalFile,
              dataUrl: undefined,
              isSessionOnly: true,
            },
          };
        }
        return { ...ticket, coverImageUrl: strippedCover };
      });
      localStorage.setItem(ticketsKey, JSON.stringify(trimmed));
      return {
        ok: true,
        quotaWarning:
          'Browser localStorage is nearly full. Ticket details are saved, and large file previews remain available for this session.',
      };
    } catch {
      return {
        ok: false,
        quotaWarning:
          'Browser localStorage quota exceeded. Changes are active in this session but could not be saved permanently.',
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
  } catch {
    // Ignore
  }
  return [];
}

export function deleteTicketsForAccount(accountId: string): void {
  try {
    localStorage.removeItem(getTicketsStorageKey(accountId));
    localStorage.removeItem(getInitializedStorageKey(accountId));
    if (accountId === 'demo-amara') {
      localStorage.removeItem(LEGACY_TICKETS_KEY);
      localStorage.removeItem(LEGACY_INITIALIZED_KEY);
    }
  } catch {
    // Ignore
  }
}

export function restoreSampleTickets(accountId: string): Ticket[] {
  const samples = createSampleTickets();
  saveTickets(accountId, samples);
  for (const sample of samples) {
    void syncCreateTicketToServer(sample);
  }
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
  } catch {
    // Ignore
  }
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
  } catch {
    // Ignore
  }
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
      if (value) {
        totalBytes += (key.length + value.length) * 2;
      }
    }
    return Math.round(totalBytes / 1024);
  } catch {
    return 0;
  }
}
