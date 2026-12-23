import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Settings, History, CalendarDays, Monitor, AlertCircle, CheckCircle2, Clock, Edit3, Eye, EyeOff, KeyRound, LifeBuoy, LogOut, Moon, RotateCcw, Sun, Trash2, X, Camera, CalendarCog } from 'lucide-react';
import { DisplayPreferences, ThemeMode, TimeFormatPreference, UserProfile } from '../types/ticket';
import { getEstimatedStorageUsageKB } from '../services/walletStorage';
import { AuthResult, changeAccountPassword, clearAccountAvatar, evaluatePasswordStrength, fetchMySupportRequests, hasPasswordConfigured, isValidEmail, MIN_PASSWORD_LENGTH, submitUserSupportRequest, updateAccountAvatar, UserSupportRequestItem } from '../services/authService';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { LogoutConfirmDialog } from './LogoutConfirmDialog';
import { ChangeProfilePictureModal } from './ChangeProfilePictureModal';
import { AccountPasswordSettings } from './auth/AccountPasswordSettings';
import { AdminAccessButton } from './admin/SecureAdminConsole';
import { eventEnabled } from './events/EventExperience';
import { auth } from '../firebase/config';
import { ProfileInvitation } from './events/SharedExperience';
import { SettingsExtras } from './SettingsExtras';
import { EventPreferences } from './events/EventPreferences';

interface ProfileViewProps {
  settingsPage: boolean;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  onOpenActivity: () => void;
  profile: UserProfile;
  theme: ThemeMode;
  displayPreferences: DisplayPreferences;
  totalTickets: number;
  upcomingTickets: number;
  attendedTickets: number;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeDisplayPreferences: (prefs: DisplayPreferences) => void;
  onUpdateProfile: (updates: { name: string; email: string }) => Promise<AuthResult> | AuthResult;
  onLogout: () => void;
  onDeleteAccount: () => void;
  onRestoreSamples: () => void;
  onReturnHome?: () => void;
  onOpenAdmin: () => void;
  onAvatarChange: (avatarUrl: string) => void;
}

interface DeleteAccountDialogProps {
  profile: UserProfile;
  totalTickets: number;
  onCancel: () => void;
  onConfirmDelete: () => void;
}

function DeleteAccountDialog({ profile, totalTickets, onCancel, onConfirmDelete }: DeleteAccountDialogProps) {
  useModalBehavior(onCancel);
  const [confirmText, setConfirmText] = useState('');

  const canDelete = confirmText === 'DELETE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="delete-account-title" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="w-full max-w-md rounded-3xl border border-red-200/80 dark:border-red-500/25 bg-white dark:bg-[#14171E] p-6 sm:p-7 animate-fade-slide-up">
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 shrink-0"><Trash2 className="h-5 w-5" aria-hidden="true" /></div>
          <button type="button" onClick={onCancel} aria-label="Close delete account confirmation" className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-xl text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer"><X className="h-4 w-4" aria-hidden="true" /></button>
        </div>

        <h2 id="delete-account-title" className="font-display mt-4 text-xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">Delete your account?</h2>

        <p className="mt-2 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
          This will permanently remove your tocket account and its associated data from this browser prototype.
        </p>

        <div className="mt-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-3.5 text-xs leading-relaxed text-[#646870] dark:text-[#9499A6] space-y-1.5">
          <p className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">{profile.name} ({profile.email})</p>
          <p>This action cannot be undone. Your local profile, session, and {totalTickets === 1 ? '1 saved ticket' : `${totalTickets} saved tickets`} will be deleted from this browser.</p>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (canDelete) onConfirmDelete(); }} className="mt-5 space-y-4">
          <div>
            <label htmlFor="delete-confirm-input" className="block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5">Type <span className="font-mono font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">DELETE</span> to confirm</label>
            <input id="delete-confirm-input" type="text" autoComplete="off" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" className="w-full min-h-[44px] rounded-xl border border-black/[0.12] dark:border-white/[0.14] bg-white dark:bg-[#101319] px-3.5 py-2.5 font-mono text-sm text-[#0A0A0B] dark:text-[#F5F6F8] placeholder:text-[#646870]/50 focus:border-red-600 dark:focus:border-red-400 focus:outline-none" />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button type="button" onClick={onCancel} className="min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer">Cancel</button>
            <button type="submit" disabled={!canDelete} className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2 text-sm font-semibold text-white transition-colors cursor-pointer">Delete Account</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SettingsView({
  profile, onOpenProfile, theme, displayPreferences, totalTickets, upcomingTickets, attendedTickets,
  onChangeTheme, onChangeDisplayPreferences, onUpdateProfile, onLogout, onDeleteAccount, onRestoreSamples, onReturnHome, onOpenAdmin, onAvatarChange,
}: ProfileViewProps) {
  useEffect(()=>{ const id=window.location.hash.slice(1); if(id) requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView()); },[]);
  const [isEditing, setIsEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [emailInput, setEmailInput] = useState(profile.email);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [confirmRestore, setConfirmRestore] = useState(false);

  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isChangeProfilePictureOpen, setIsChangeProfilePictureOpen] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);


  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportCategory, setSupportCategory] = useState('upload_issue');
  const [supportDescription, setSupportDescription] = useState('');
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSuccess, setSupportSuccess] = useState<string | null>(null);
  const [mySupportRequests, setMySupportRequests] = useState<UserSupportRequestItem[]>([]);

  useEffect(() => {
    let active = true;
    void fetchMySupportRequests().then((items) => { if (active) setMySupportRequests(items); });
    return () => { active = false; };
  }, [profile.id]);

  const storageKB = getEstimatedStorageUsageKB(profile.id);
  const passwordExists = hasPasswordConfigured(profile.id);
  const passwordStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const strengthBarColor =
    passwordStrength.score >= 4 ? 'bg-emerald-600 dark:bg-emerald-400'
    : passwordStrength.score === 3 ? 'bg-[#1A56DB] dark:bg-[#3B82F6]'
    : passwordStrength.score === 2 ? 'bg-amber-500' : 'bg-red-500';

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    if (!nameInput.trim()) { setProfileError('Please enter your full name.'); return; }
    if (!isValidEmail(emailInput)) { setProfileError('Please enter a valid email address.'); return; }

    const result = await onUpdateProfile({ name: nameInput.trim(), email: emailInput.trim().toLowerCase() });
    if (!result.ok) { setProfileError(result.error ?? 'Could not update profile.'); return; }
    setIsEditing(false);
  };

  const handleChangeProfilePicture = async (file: File) => {
    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      const result = await updateAccountAvatar(file);
      if (!result.ok) {
        setAvatarError(result.error ?? 'Could not upload profile picture.');
        return;
      }
      setIsChangeProfilePictureOpen(false);
    } catch {
      setAvatarError('Could not upload profile picture.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveProfilePicture = async () => {
    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      const result = await clearAccountAvatar();
      if (!result.ok) {
        setAvatarError(result.error ?? 'Could not remove profile picture.');
        return;
      }
      setIsChangeProfilePictureOpen(false);
    } catch {
      setAvatarError('Could not remove profile picture.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSupportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSupportError(null);
    setSupportSuccess(null);
    if (!supportSubject.trim() || !supportDescription.trim()) { setSupportError('Enter a subject and details so our support team can help.'); return; }

    setSupportSubmitting(true);
    try {
      const res = await submitUserSupportRequest({ subject: supportSubject.trim(), category: supportCategory, description: supportDescription.trim() });
      if (!res.ok) { setSupportError(res.error ?? 'Could not send support request.'); return; }
      setSupportSubject('');
      setSupportDescription('');
      setSupportSuccess('Support request received.');
      const updated = await fetchMySupportRequests();
      setMySupportRequests(updated);
    } finally { setSupportSubmitting(false); }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordExists && !currentPassword) { setPasswordError('Enter your current password.'); return; }
    if (newPassword.length < MIN_PASSWORD_LENGTH) { setPasswordError(`New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`); return; }
    if (newPassword !== confirmNewPassword) { setPasswordError('New passwords do not match.'); return; }

    setIsSavingPassword(true);
    try {
      const result = await changeAccountPassword({ accountId: profile.id, currentPassword, newPassword });
      if (!result.ok) { setPasswordError(result.error ?? 'Could not update password.'); return; }
      setCurrentPassword(''); setNewPassword(''); setConfirmNewPassword(''); setPasswordSuccess('Local prototype password updated.');
    } finally { setIsSavingPassword(false); }
  };

  return (
    <div className="animate-fade-in max-w-2xl">
      <header className="pb-6 border-b border-black/[0.06] dark:border-white/[0.07]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1.5 text-sm opacity-70">Manage your account and preferences.</p>
        <button onClick={onOpenProfile} className="mt-4 text-sm text-blue-600">← Back to profile</button>
        <nav aria-label="Settings categories" className="mt-4 flex flex-wrap gap-2">{[['Account','account-section-heading'],['Appearance','preferences-section-heading'],['Privacy','privacy-settings'],['Notifications','notification-settings'],['Content preferences','content-settings'],['Security','security-settings'],['Accessibility','accessibility-settings'],['Help & support','support-section-heading'],['Account management','account-actions-heading']].map(([name,id])=><a key={id} href={'#'+id} className="rounded-full border border-black/10 dark:border-white/15 px-3 py-2 text-xs">{name}</a>)}</nav>
      </header>

      <div className="mt-8 space-y-8">
        <section aria-labelledby="account-section-heading" className="space-y-3">
          <h2 id="account-section-heading" className="text-xs font-semibold uppercase tracking-wider text-[#646870] dark:text-[#9499A6]">Account</h2>

          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-5 sm:p-6">
            {!isEditing ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative">
                    <img
                      src={profile.avatarUrl || '/src/assets/images/profile_avatar_user_1797503799438.jpg'}
                      alt={profile.name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 rounded-full object-cover border border-black/10 dark:border-white/15 shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => setIsChangeProfilePictureOpen(true)}
                      className="absolute -right-1 -bottom-1 flex items-center justify-center w-8 h-8 rounded-full bg-[#1A56DB] text-white shadow-sm hover:bg-[#1E40AF] cursor-pointer"
                      aria-label="Change profile picture"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] truncate">{profile.name}</h3>
                    <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6] truncate">{profile.email}</p>
                    <p className="mt-1 text-xs text-[#646870] dark:text-[#9499A6]">{profile.isDemoAccount ? 'Sample wallet · Local browser prototype' : profile.authProvider === 'google-placeholder' ? 'Google placeholder · Local browser prototype' : 'Personal wallet · Local browser prototype'}</p>
                  </div>
                </div>

                <button type="button" onClick={() => { setNameInput(profile.name); setEmailInput(profile.email); setProfileError(null); setIsEditing(true); }} className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 cursor-pointer"><Edit3 className="h-4 w-4" aria-hidden="true" /><span>Edit profile</span></button>
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
                <div className="flex items-center gap-4 pb-2">
                  <img src={profile.avatarUrl} alt={profile.name} referrerPolicy="no-referrer" className="h-12 w-12 rounded-full object-cover border border-black/10 dark:border-white/15 shrink-0" />
                  <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">Edit profile details</p>
                </div>

                {profileError && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 py-2.5 text-xs text-red-700 dark:text-red-300"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{profileError}</span></div>
                )}

                <div>
                  <label htmlFor="profile-name" className={labelBase}>Full name</label>
                  <input id="profile-name" type="text" required value={nameInput} onChange={(e) => setNameInput(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none" />
                </div>

                <div>
                  <label htmlFor="profile-email" className={labelBase}>Email address</label>
                  <input id="profile-email" type="email" required value={emailInput} onChange={(e) => setEmailInput(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none" />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button type="button" onClick={() => { setIsEditing(false); setProfileError(null); }} className="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] cursor-pointer">Cancel</button>
                  <button type="submit" className="min-h-[44px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer">Save profile</button>
                </div>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.07] grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-[#646870] dark:text-[#9499A6]">Saved tickets</p>
                <p className="font-display mt-1 text-2xl font-bold tabular-nums text-[#0A0A0B] dark:text-[#F5F6F8]">{totalTickets}</p>
              </div>
              <div>
                <p className="text-xs text-[#646870] dark:text-[#9499A6]">Upcoming</p>
                <p className="font-display mt-1 text-2xl font-bold tabular-nums text-[#0A0A0B] dark:text-[#F5F6F8]">{upcomingTickets}</p>
              </div>
              <div>
                <p className="text-xs text-[#646870] dark:text-[#9499A6]">Attended</p>
                <p className="font-display mt-1 text-2xl font-bold tabular-nums text-[#0A0A0B] dark:text-[#F5F6F8]">{attendedTickets}</p>
              </div>
            </div>
          </div>
        </section>


        {eventEnabled && <><div id="privacy-settings"><EventPreferences mode="Privacy"/></div><div id="notification-settings"><EventPreferences mode="Notifications"/></div><div id="content-settings"><EventPreferences mode="Content"/></div><a className="inline-block rounded-xl border border-black/15 dark:border-white/15 px-4 py-2 text-sm" href="/event-studio">Organizer event studio</a></>}
        <section aria-labelledby="preferences-section-heading" className="space-y-3">
          <h2 id="preferences-section-heading" className="text-xs font-semibold uppercase tracking-wider text-[#646870] dark:text-[#9499A6]">Preferences</h2>

          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] divide-y divide-black/[0.06] dark:divide-white/[0.07]">
            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">Theme</h3>
                <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">Choose light, dark or your device theme.</p>
              </div>
              <div role="group" aria-label="Theme selection" className="inline-flex items-center gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1 self-start sm:self-auto">
                <button type="button" onClick={() => onChangeTheme(ThemeMode.Light)} aria-pressed={theme === ThemeMode.Light} className={`min-h-[44px] inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${theme === ThemeMode.Light ? 'bg-white text-[#0A0A0B] shadow-xs' : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}><Sun className="h-3.5 w-3.5" aria-hidden="true" /><span>Light</span></button>
                <button type="button" onClick={()=>onChangeTheme(ThemeMode.System)} aria-pressed={theme===ThemeMode.System} className="min-h-[44px] rounded-lg px-3 text-xs"><Monitor className="inline h-3.5 w-3.5 mr-1"/>System</button>
                <button type="button" onClick={() => onChangeTheme(ThemeMode.Dark)} aria-pressed={theme === ThemeMode.Dark} className={`min-h-[44px] inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${theme === ThemeMode.Dark ? 'bg-[#1E222D] text-[#F5F6F8] shadow-xs' : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}><Moon className="h-3.5 w-3.5" aria-hidden="true" /><span>Dark</span></button>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">Time display</h3>
                <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">Choose how event start times appear on cards and passes.</p>
              </div>
              <div role="group" aria-label="Time format preference" className="inline-flex items-center gap-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1 self-start sm:self-auto">
                <button type="button" onClick={() => onChangeDisplayPreferences({ ...displayPreferences, timeFormat: TimeFormatPreference.TwelveHour })} aria-pressed={displayPreferences.timeFormat === TimeFormatPreference.TwelveHour} className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${displayPreferences.timeFormat === TimeFormatPreference.TwelveHour ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs' : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}><Clock className="h-3.5 w-3.5" aria-hidden="true" /><span>12-hour</span></button>
                <button type="button" onClick={() => onChangeDisplayPreferences({ ...displayPreferences, timeFormat: TimeFormatPreference.TwentyFourHour })} aria-pressed={displayPreferences.timeFormat === TimeFormatPreference.TwentyFourHour} className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${displayPreferences.timeFormat === TimeFormatPreference.TwentyFourHour ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs' : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'}`}><span>24-hour</span></button>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">Local browser storage</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#646870] dark:text-[#9499A6]">Browser storage currently uses ~{storageKB} KB. Signed-in tickets also sync to your account.</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {!confirmRestore ? (
                  <button type="button" onClick={() => setConfirmRestore(true)} className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /><span>Load sample tickets</span></button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => { onRestoreSamples(); setConfirmRestore(false); }} className="min-h-[44px] rounded-xl bg-[#0A0A0B] dark:bg-[#F5F6F8] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0A0A0B] cursor-pointer">Confirm load samples</button>
                    <button type="button" onClick={() => setConfirmRestore(false)} className="min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium text-[#646870] dark:text-[#9499A6] cursor-pointer">Cancel</button>
                  </div>
                )}

                {onReturnHome && (
                  <button type="button" onClick={onReturnHome} className="min-h-[44px] inline-flex items-center rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-xs font-medium text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors cursor-pointer">Public homepage</button>
                )}
              </div>
            </div>
          </div>
        </section>

            <div id="security-settings" className="space-y-3"><SettingsExtras category="Security"/><AccountPasswordSettings/></div>
        <div id="accessibility-settings"><SettingsExtras category="Accessibility"/></div>
        <section aria-labelledby="support-section-heading" className="space-y-3">
          <h2 id="support-section-heading" className="text-xs font-semibold uppercase tracking-wider text-[#646870] dark:text-[#9499A6]">Support & help</h2><SettingsExtras category="Help"/>

          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">Need help with a ticket upload?</h3>
                <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">Send a question or upload issue report to the tocket support queue.</p>
              </div>
              <button type="button" onClick={() => { setIsSupportOpen((prev) => !prev); setSupportError(null); setSupportSuccess(null); }} className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"><LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" /><span>{isSupportOpen ? 'Close form' : 'Contact support'}</span></button>
            </div>

            {isSupportOpen && (
              <form onSubmit={handleSupportSubmit} noValidate className="mt-5 pt-5 border-t border-black/[0.06] dark:border-white/[0.07] space-y-4 animate-fade-in">
                {supportError && (
                  <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 py-2.5 text-xs text-red-700 dark:text-red-300"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{supportError}</span></div>
                )}
                {supportSuccess && (
                  <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-200"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{supportSuccess}</span></div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="support-subject" className={labelBase}>Subject</label>
                    <input id="support-subject" type="text" value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} placeholder="e.g. PDF pass failed preview check" className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none" />
                  </div>
                  <div>
                    <label htmlFor="support-category" className={labelBase}>Topic</label>
                    <select id="support-category" value={supportCategory} onChange={(e) => setSupportCategory(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none">
                      <option value="upload_issue">Upload issue</option>
                      <option value="file_retrieval">File retrieval</option>
                      <option value="account_access">Account access</option>
                      <option value="privacy">Privacy</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="support-description" className={labelBase}>Details</label>
                  <textarea id="support-description" rows={3} value={supportDescription} onChange={(e) => setSupportDescription(e.target.value)} placeholder="Describe what happened without sharing private ticket barcodes or sensitive pass codes." className="w-full rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#101319] px-3.5 py-2.5 text-sm text-[#0A0A0B] dark:text-[#F5F6F8] focus:border-[#1A56DB] dark:focus:border-[#3B82F6] focus:outline-none" />
                </div>

                <div className="flex justify-end">
                  <button type="submit" disabled={supportSubmitting} className="min-h-[44px] rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer">{supportSubmitting ? 'Sending...' : 'Submit request'}</button>
                </div>
              </form>
            )}

            {mySupportRequests.length > 0 && (
              <div className="mt-5 pt-4 border-t border-black/[0.06] dark:border-white/[0.07] space-y-2.5">
                <p className="text-xs font-semibold text-[#646870] dark:text-[#9499A6]">Your recent requests</p>
                <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {mySupportRequests.slice(0, 4).map((req) => (
                    <div key={req.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8] truncate">{req.subject}</p>
                        <p className="text-[11px] text-[#646870] dark:text-[#9499A6]">{new Date(req.created_at).toLocaleDateString()}</p>
                      </div>
                      <span className="font-medium capitalize text-[#646870] dark:text-[#9499A6] shrink-0">{req.status.replace('_', ' ')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="account-actions-heading" className="space-y-3">
          <h2 id="account-actions-heading" className="text-xs font-semibold uppercase tracking-wider text-[#646870] dark:text-[#9499A6]">Account actions</h2>

          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] divide-y divide-black/[0.06] dark:divide-white/[0.07]">


            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">Log out</h3>
                <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">End your active session and return to the tocket homepage.</p>
              </div>
              <button type="button" onClick={() => setIsLogoutDialogOpen(true)} className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-black/[0.12] dark:border-white/[0.14] px-4 py-2 text-xs font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"><LogOut className="h-3.5 w-3.5" aria-hidden="true" /><span>Log out</span></button>
            </div>

            <div className="rounded-2xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/[0.04] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-red-700 dark:text-red-400">Delete account</h3>
                <p className="mt-0.5 text-sm text-[#646870] dark:text-[#9499A6]">Permanently delete your account and associated wallet data.</p>
              </div>
              <button type="button" onClick={() => setIsDeleteDialogOpen(true)} className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-300 dark:border-red-500/35 bg-white dark:bg-[#14171E] px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /><span>Delete account</span></button>
            </div>
          </div>
        </section>
      </div>

      {isLogoutDialogOpen && (
        <LogoutConfirmDialog profileName={profile.name} onCancel={() => setIsLogoutDialogOpen(false)} onConfirm={() => { setIsLogoutDialogOpen(false); onLogout(); }} />
      )}

      {isDeleteDialogOpen && (
        <DeleteAccountDialog profile={profile} totalTickets={totalTickets} onCancel={() => setIsDeleteDialogOpen(false)} onConfirmDelete={() => { setIsDeleteDialogOpen(false); onDeleteAccount(); }} />
      )}

      {isChangeProfilePictureOpen && (
        <ChangeProfilePictureModal
          profile={profile}
          onSuccess={(avatarUrl) => {
            onAvatarChange(avatarUrl);
            setIsChangeProfilePictureOpen(false);
          }}
          onClose={() => setIsChangeProfilePictureOpen(false)}
        />
      )}
    </div>
  );
}

const labelBase = 'block text-xs font-medium text-[#646870] dark:text-[#9499A6] mb-1.5';

export function ProfileView(props:ProfileViewProps) {
  const [avatarOpen,setAvatarOpen]=useState(false);
  if (props.settingsPage) return <SettingsView {...props}/>;
  const {profile,onOpenSettings,onOpenActivity,onAvatarChange}=props;
  return <div className="max-w-2xl space-y-6">
    <header className="flex items-start justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-blue-600">Your account</p><h1 className="mt-2 text-3xl font-bold">Profile</h1></div>
      <button aria-label="Open settings" onClick={onOpenSettings} className="rounded-xl border border-black/10 dark:border-white/15 p-3"><Settings className="h-5 w-5"/></button>
    </header>
    <section className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#14171E] p-5 sm:p-7">
      <div className="flex items-center gap-4"><button onClick={()=>setAvatarOpen(true)} aria-label="Change profile picture"><img src={profile.avatarUrl} alt="" className="h-20 w-20 rounded-full object-cover border border-black/10"/></button>
      <div className="min-w-0"><h2 className="text-xl font-bold break-words">{profile.name} {auth.currentUser?.emailVerified && <span className="ml-1 text-xs font-medium text-blue-600">✓ Email verified</span>}</h2><p className="text-sm opacity-70 break-all">{profile.email}</p>
      <button onClick={onOpenSettings} className="mt-2 text-sm font-semibold text-blue-600">Edit account</button></div></div>
      <div className="mt-6 grid grid-cols-3 gap-3 border-t border-black/10 dark:border-white/10 pt-5">{[['Tickets',props.totalTickets],['Upcoming',props.upcomingTickets],['Attended',props.attendedTickets]].map(([label,n])=><div key={label}><p className="text-xl font-bold">{n}</p><p className="text-xs opacity-70">{label}</p></div>)}</div>
    </section>
    <div className="grid gap-3 sm:grid-cols-2">
      <button onClick={onOpenActivity} className="flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/10 p-4 text-left"><History className="text-blue-600"/><span><strong>Activity Centre</strong><small className="block opacity-70">History and moments</small></span></button>
      <button onClick={onOpenActivity} className="flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/10 p-4 text-left"><CalendarDays className="text-blue-600"/><span><strong>Attendance</strong><small className="block opacity-70">Your past events</small></span></button>
      <button onClick={onOpenSettings} className="flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/10 p-4 text-left"><span className="font-semibold">Safety & security</span></button>
      <a href="/event-studio" className="flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/10 p-4 text-left hover:bg-black/5 dark:hover:bg-white/5"><CalendarCog className="shrink-0 text-blue-600"/><span><strong>Organizer event studio</strong><small className="block opacity-70">Manage your events and guides</small></span></a>
      <button onClick={()=>window.dispatchEvent(new Event('tocket:whats-new'))} className="flex items-center gap-3 rounded-2xl border border-black/10 dark:border-white/10 p-4 text-left hover:bg-black/5 dark:hover:bg-white/5"><AlertCircle className="shrink-0 text-blue-600"/><span><strong>What’s new</strong><small className="block opacity-70">Read the latest updates</small></span></button>
    </div>
    {eventEnabled && <ProfileInvitation/>}
    <AdminAccessButton onOpen={props.onOpenAdmin}/>
    {avatarOpen && <ChangeProfilePictureModal profile={profile} onSuccess={url=>{onAvatarChange(url);setAvatarOpen(false)}} onClose={()=>setAvatarOpen(false)}/>}
  </div>;
}
