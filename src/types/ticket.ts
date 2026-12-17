export enum NavSection {
  Tickets = 'tickets',
  History = 'history',
  Profile = 'profile',
}

export enum ThemeMode {
  Light = 'light',
  Dark = 'dark',
}

export enum TimeFormatPreference {
  TwelveHour = '12h',
  TwentyFourHour = '24h',
}

export interface DisplayPreferences {
  timeFormat: TimeFormatPreference;
}

export interface UploadedFileData {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  /** Data URL persisted in localStorage when within quota, or session-only URL if large */
  dataUrl?: string;
  /** True when the file preview was too large for localStorage and is kept in memory for this session */
  isSessionOnly?: boolean;
}

export interface Ticket {
  id: string;
  eventName: string;
  eventDate: string; // YYYY-MM-DD
  eventTime: string; // HH:MM (24h)
  venue: string;
  city: string;
  ticketType: string;
  ticketHolder: string;
  bookingReference: string;
  coverImageUrl?: string;
  originalFile?: UploadedFileData;
  attended: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  isSample?: boolean;
}

export interface TicketFormValues {
  eventName: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  city: string;
  ticketType: string;
  ticketHolder: string;
  bookingReference: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  isDemoAccount?: boolean;
  authProvider?: 'local' | 'google-placeholder';
}

export interface DemoAccountRecord {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  salt: string;
  passwordVerifier: string;
  isDemoAccount?: boolean;
  authProvider?: 'local' | 'google-placeholder';
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  accountId: string;
  signedInAt: string;
}

export interface StorageSaveResult {
  ok: boolean;
  quotaWarning?: string;
}
