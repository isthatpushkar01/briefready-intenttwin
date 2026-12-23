import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { LogOut, AlertCircle, Trash2, Upload, X, ShieldCheck, Mail, Volume2, Play, Headphones, RefreshCw, CheckCircle2 } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { DayNightSwitch } from '../components/DayNightSwitch';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { useVoice } from '../context/VoiceContext';
import { deleteCachedRecording } from '../lib/voiceApi';
import { deleteAllUserVoiceData } from '../lib/firestoreRepo';
import type { SpeechRecognitionLocale, UserRole, VoiceLanguage } from '../types';

function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Unable to process image in browser.'));
        const ratio = Math.max(size / img.width, size / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 110000) {
          reject(new Error('Compressed avatar is still too large. Choose a simpler image.'));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsScreen() {
  const {
    user,
    updateUserProfile,
    changeAccountPassword,
    requestEmailChange,
    logoutUser,
    deleteAccountCompletely,
    showToast,
  } = useApp();
  const { theme, reducedAnimations, setReducedAnimations } = useTheme();
  const {
    health,
    capabilities,
    availableVoices,
    refreshBrowserVoices,
    preferences,
    updatePreferences,
    speakTextOnce,
  } = useVoice();

  const [refreshingVoices, setRefreshingVoices] = useState(false);
  const [clearingVoiceData, setClearingVoiceData] = useState(false);

  const [name, setName] = useState(user?.name || '');
  const [role, setRole] = useState<UserRole>(user?.role || 'Freelancer');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [emailPwd, setEmailPwd] = useState('');
  const [emailError, setEmailError] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePwd, setDeletePwd] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setRole(user.role);
    }
  }, [user?.uid, user?.name, user?.role]);

  // Persist theme preference changes triggered via DayNightSwitch (skip initial mount)
  const initialThemeRef = useRef(theme);
  useEffect(() => {
    if (initialThemeRef.current === theme) return;
    initialThemeRef.current = theme;
    if (!user || user.themePreference === theme) return;
    void updateUserProfile({ themePreference: theme }).catch(() => {});
  }, [theme, user, updateUserProfile]);

  const handleRefreshVoices = async () => {
    setRefreshingVoices(true);
    try {
      const list = await refreshBrowserVoices();
      showToast(`Detected ${list.length} system voice${list.length === 1 ? '' : 's'}.`, 'info');
    } finally {
      setRefreshingVoices(false);
    }
  };

  const handlePreviewVoice = () => {
    const sample =
      preferences.language === 'hi'
        ? 'नमस्ते, मैं क्लारा हूँ, आपकी प्रोजेक्ट ब्रीफिंग असिस्टेंट।'
        : preferences.language === 'hinglish'
          ? 'Hi, main Clara hoon. Main aapke client requirements clarify karne mein madad karungi.'
          : "Hi, I'm Clara, your AI briefing assistant. I'll help clarify requirements before you build.";
    void speakTextOnce(sample, 'interactive');
  };

  const handleDeleteVoiceData = async () => {
    if (!user?.uid || clearingVoiceData) return;
    setClearingVoiceData(true);
    try {
      const removed = await deleteAllUserVoiceData(user.uid);
      await deleteCachedRecording('all');
      showToast(`Deleted ${removed} saved voice record${removed === 1 ? '' : 's'} and cleared audio cache.`, 'info');
    } catch {
      showToast('Could not clear all voice data. Please retry.', 'error');
    } finally {
      setClearingVoiceData(false);
    }
  };

  if (!user) return null;

  const hasPasswordProvider = user.providerIds.includes('password');
  const initials = (user.name || 'BR')
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Please enter your full name.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateUserProfile({ name: name.trim(), role });
      showToast('Profile settings saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (PNG, JPG, WebP).', 'error');
      return;
    }
    try {
      const dataUrl = await compressAvatarToDataUrl(file);
      await updateUserProfile({ avatarDataUrl: dataUrl });
      showToast('Avatar updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to upload avatar.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      await updateUserProfile({ avatarDataUrl: '' });
      showToast('Avatar removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove avatar.', 'error');
    }
  };

  const handleEmailChange = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError('');
    if (!newEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      setEmailError('Enter a valid new email address.');
      return;
    }
    if (!emailPwd) {
      setEmailError('Enter your current password to confirm this change.');
      return;
    }
    setSavingEmail(true);
    try {
      await requestEmailChange(emailPwd, newEmail.trim());
      setNewEmail('');
      setEmailPwd('');
      showToast('Verification link sent to your new email address.');
    } catch (err) {
      setEmailError(err instanceof Error ? err.message : 'Unable to request email change.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPwd) {
      setPwdError('Enter your current password.');
      return;
    }
    if (newPwd.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await changeAccountPassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      showToast('Password updated successfully.');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError('');
    setDeleting(true);
    try {
      await deleteAccountCompletely(hasPasswordProvider ? deletePwd : undefined);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
      setDeleting(false);
    }
  };

  return (
    <WorkspaceLayout
      breadcrumb="Settings"
      headerRight={
        <button
          type="button"
          onClick={() => void logoutUser()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-6 br-fade-up">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
            Account &amp; Workspace Settings
          </h1>
          <p className="mt-1 text-sm text-on-surface-muted">
            Manage your profile details, avatar, appearance, security, and notification preferences.
          </p>
        </div>

        {/* Profile Details + Avatar */}
        <form onSubmit={(e) => void handleSaveProfile(e)} className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display font-bold text-lg text-on-surface">Profile Details</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-confirmed">
              <ShieldCheck className="w-3.5 h-3.5" />
              {user.emailVerified ? 'Verified Account' : 'Awaiting Email Verification'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {user.avatarDataUrl ? (
              <img
                src={user.avatarDataUrl}
                alt={user.name}
                className="w-16 h-16 rounded-2xl object-cover border border-outline shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-navy to-primary text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleAvatarUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Avatar
              </button>
              {user.avatarDataUrl && (
                <button
                  type="button"
                  onClick={() => void handleRemoveAvatar()}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-missing hover:bg-missing-bg/60 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
              <span className="text-[11px] text-on-surface-muted">Resized to 128×128 JPEG automatically.</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-name" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Full Name
              </label>
              <input
                id="set-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
            <div>
              <label htmlFor="set-role" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Professional Role
              </label>
              <select
                id="set-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm"
              >
                <option value="Freelancer">Freelancer</option>
                <option value="Developer">Developer</option>
                <option value="Client">Client</option>
                <option value="Agency">Agency</option>
                <option value="Student">Student</option>
                <option value="Project Manager">Project Manager</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-on-surface-muted">
              Current email: <strong className="text-navy">{user.email}</strong>
            </span>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>

        {/* Appearance & Motion */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-lg text-on-surface">Appearance</h2>
              <p className="text-xs text-on-surface-muted mt-0.5">
                Toggle between light and dark workspace mode. Saved to your account automatically.
              </p>
            </div>
            <DayNightSwitch size={11} />
          </div>

          <div className="h-px bg-outline" />

          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-on-surface">Reduced Animations</div>
              <div className="text-xs text-on-surface-muted mt-0.5">
                Minimize motion, parallax, spotlight, and transition effects across BriefReady.
              </div>
            </div>
            <input
              type="checkbox"
              checked={reducedAnimations}
              onChange={(e) => {
                setReducedAnimations(e.target.checked);
                showToast(
                  e.target.checked ? 'Reduced animations enabled.' : 'Full animations restored.',
                  'info'
                );
              }}
              className="mt-1 h-4 w-4 rounded border-outline-strong text-primary focus:ring-primary-teal cursor-pointer"
            />
          </label>
        </div>

        {/* Verified Email Update */}
        <form onSubmit={(e) => void handleEmailChange(e)} className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" />
            <h2 className="font-display font-bold text-lg text-on-surface">Update Email Address</h2>
          </div>
          {!hasPasswordProvider ? (
            <p className="text-xs text-on-surface-muted">
              Your account uses Google Sign-In. Manage your primary email address directly in your Google Account settings.
            </p>
          ) : (
            <>
              {emailError && (
                <div className="p-3 rounded-xl bg-missing-bg text-on-missing-bg text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {emailError}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="New email address"
                  className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm"
                />
                <input
                  type="password"
                  value={emailPwd}
                  onChange={(e) => setEmailPwd(e.target.value)}
                  placeholder="Current password"
                  className="rounded-xl border border-outline bg-surface px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={savingEmail}
                  className="px-4 py-2 rounded-xl border border-outline bg-surface hover:bg-surface-subtle text-xs font-semibold text-navy cursor-pointer disabled:opacity-60"
                >
                  {savingEmail ? 'Sending verification...' : 'Send Email Change Verification'}
                </button>
              </div>
            </>
          )}
        </form>

        {/* Change Password */}
        <form onSubmit={(e) => void handleUpdatePassword(e)} className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <h2 className="font-display font-bold text-lg text-on-surface">Change Password</h2>
          {!hasPasswordProvider ? (
            <p className="text-xs text-on-surface-muted">
              Password changes are managed by Google because you signed in with Google.
            </p>
          ) : (
            <>
              {pwdError && (
                <div className="p-3 rounded-xl bg-missing-bg text-on-missing-bg text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {pwdError}
                </div>
              )}
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-on-surface-muted mb-1">Current Password</label>
                  <input
                    type="password"
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface-muted mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface-muted mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-5 py-2 rounded-xl border border-outline bg-surface hover:bg-surface-subtle text-sm font-semibold text-on-surface cursor-pointer disabled:opacity-60"
                >
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </>
          )}
        </form>

        {/* Notifications */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <h2 className="font-display font-bold text-lg text-on-surface">Notification Preferences</h2>
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-on-surface">IntentTwin Conflict Alerts</div>
              <div className="text-xs text-on-surface-muted">
                Notify when client and developer expectations diverge.
              </div>
            </div>
            <input
              type="checkbox"
              checked={user.notifications.conflictAlerts}
              onChange={(e) => {
                void updateUserProfile({ conflictAlerts: e.target.checked })
                  .then(() => showToast('Notification preference saved.', 'info'))
                  .catch(() => showToast('Could not save notification preference.', 'error'));
              }}
              className="mt-1 h-4 w-4 rounded border-outline-strong text-primary focus:ring-primary-teal"
            />
          </label>
          <div className="h-px bg-outline" />
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-on-surface">Clarification Responses</div>
              <div className="text-xs text-on-surface-muted">
                Notify when a stakeholder answers a pending clarification question.
              </div>
            </div>
            <input
              type="checkbox"
              checked={user.notifications.clarificationResponses}
              onChange={(e) => {
                void updateUserProfile({ clarificationResponses: e.target.checked })
                  .then(() => showToast('Notification preference saved.', 'info'))
                  .catch(() => showToast('Could not save notification preference.', 'error'));
              }}
              className="mt-1 h-4 w-4 rounded border-outline-strong text-primary focus:ring-primary-teal"
            />
          </label>
        </div>

        {/* Voice & Audio (Clara — Gemini + Browser Voice) */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-primary" />
              <h2 className="font-display font-bold text-lg text-on-surface">Voice &amp; Audio (Clara)</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-confirmed-bg text-on-confirmed-bg">
              <CheckCircle2 className="w-3 h-3" />
              {health.geminiConfigured ? 'Gemini + Browser Voice Ready' : 'Browser Voice Active'}
            </span>
          </div>

          {/* Active provider capability badges */}
          <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-surface border border-outline">
              <div className="font-semibold text-navy">Audio Transcription</div>
              <div className="text-[11px] text-on-surface-muted mt-0.5">
                {health.geminiTranscriptionAvailable ? 'Gemini (Active)' : 'Browser Fallback'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-outline">
              <div className="font-semibold text-navy">Voice Playback (TTS)</div>
              <div className="text-[11px] text-on-surface-muted mt-0.5">
                {capabilities.speechSynthesis ? `Browser Voices (${availableVoices.length})` : 'Not Supported'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface border border-outline">
              <div className="font-semibold text-navy">Live Dictation</div>
              <div className="text-[11px] text-on-surface-muted mt-0.5">
                {capabilities.speechRecognition ? 'Browser Speech API' : 'Use Record & Transcribe'}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="voice-select" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                System Voice (Device SpeechSynthesis)
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="voice-select"
                  value={preferences.ttsVoiceUri || ''}
                  onChange={(e) => {
                    const uri = e.target.value;
                    const selected = availableVoices.find((v) => v.voiceURI === uri);
                    void updatePreferences({
                      ttsVoiceUri: uri,
                      voiceName: selected?.name || 'System Default Voice',
                    })
                      .then(() => showToast('Voice preference saved.', 'info'))
                      .catch(() => showToast('Could not save voice preference.', 'error'));
                  }}
                  disabled={!capabilities.speechSynthesis}
                  className="flex-1 min-w-0 rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy disabled:opacity-60"
                >
                  <option value="">System Default Voice</option>
                  {availableVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleRefreshVoices()}
                  title="Refresh device voices"
                  aria-label="Refresh device voices"
                  className="p-2 rounded-xl border border-outline bg-surface hover:bg-surface-subtle text-navy cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingVoices ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  disabled={!capabilities.speechSynthesis}
                  onClick={handlePreviewVoice}
                  title="Preview selected voice"
                  aria-label="Preview selected voice"
                  className="p-2 rounded-xl border border-outline bg-surface hover:bg-surface-subtle text-primary cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                </button>
              </div>
              {capabilities.speechSynthesis && availableVoices.length === 0 && (
                <p className="mt-1 text-[11px] text-on-surface-muted">
                  No voices listed yet. Click Refresh or check your browser&apos;s speech settings.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="voice-lang" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Preferred Assistant Language
              </label>
              <select
                id="voice-lang"
                value={preferences.language}
                onChange={(e) => {
                  void updatePreferences({ language: e.target.value as VoiceLanguage })
                    .then(() => showToast('Language preference saved.', 'info'))
                    .catch(() => showToast('Could not save language preference.', 'error'));
                }}
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="hinglish">Hinglish (Mixed Hindi-English)</option>
              </select>
            </div>

            <div>
              <label htmlFor="speech-locale" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Live Dictation &amp; Speech Locale
              </label>
              <select
                id="speech-locale"
                value={preferences.speechLang || 'en-IN'}
                onChange={(e) => {
                  void updatePreferences({ speechLang: e.target.value as SpeechRecognitionLocale })
                    .then(() => showToast('Speech locale saved.', 'info'))
                    .catch(() => showToast('Could not save speech locale.', 'error'));
                }}
                className="w-full rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy"
              >
                <option value="en-IN">English (India · en-IN)</option>
                <option value="en-US">English (US · en-US)</option>
                <option value="hi-IN">Hindi (India · hi-IN)</option>
              </select>
            </div>

            <div>
              <label htmlFor="voice-speed" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Default Playback Speed: <strong className="text-navy">{preferences.playbackSpeed}x</strong>
              </label>
              <input
                id="voice-speed"
                type="range"
                min={0.75}
                max={2}
                step={0.25}
                value={preferences.playbackSpeed}
                onChange={(e) => void updatePreferences({ playbackSpeed: Number(e.target.value) })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div>
              <label htmlFor="voice-pitch" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Speech Pitch: <strong className="text-navy">{(preferences.pitch ?? 1).toFixed(1)}</strong>
              </label>
              <input
                id="voice-pitch"
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={preferences.pitch ?? 1}
                onChange={(e) => void updatePreferences({ pitch: Number(e.target.value) })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>

            <div>
              <label htmlFor="voice-vol" className="flex items-center gap-1.5 text-xs font-medium text-on-surface-muted mb-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                Default Volume: <strong className="text-navy">{Math.round(preferences.volume * 100)}%</strong>
              </label>
              <input
                id="voice-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={preferences.volume}
                onChange={(e) => void updatePreferences({ volume: Number(e.target.value) })}
                className="w-full accent-primary cursor-pointer"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-1">
            {[
              {
                key: 'enableAssistant' as const,
                title: 'Enable Clara Voice Assistant',
                desc: 'Show the floating Clara launcher inside authenticated workspace pages.',
              },
              {
                key: 'enableSpokenClarification' as const,
                title: 'Enable Spoken Clarification',
                desc: 'Allow Clara to ask open clarification questions aloud when you initiate a session.',
              },
              {
                key: 'showLiveTranscript' as const,
                title: 'Show Live Transcript',
                desc: 'Display real-time text transcripts alongside audio interactions.',
              },
              {
                key: 'retainAudio' as const,
                title: 'Retain Audio Metadata',
                desc: 'Off by default. Raw mic recordings are discarded after transcription.',
              },
            ].map((item) => (
              <label key={item.key} className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-semibold text-on-surface">{item.title}</div>
                  <div className="text-xs text-on-surface-muted">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={preferences[item.key]}
                  onChange={(e) => {
                    void updatePreferences({ [item.key]: e.target.checked })
                      .then(() => showToast('Voice preference saved.', 'info'))
                      .catch(() => showToast('Could not save voice preference.', 'error'));
                  }}
                  className="mt-1 h-4 w-4 rounded border-outline-strong text-primary focus:ring-primary-teal"
                />
              </label>
            ))}
          </div>

          <div className="pt-2 border-t border-outline flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-on-surface-muted">
              No auto-play and no automatic microphone activation are ever enabled.
            </span>
            <button
              type="button"
              disabled={clearingVoiceData}
              onClick={() => void handleDeleteVoiceData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-missing/35 bg-missing-bg/60 text-on-missing-bg text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {clearingVoiceData ? 'Clearing...' : 'Delete Saved Voice Data'}
            </button>
          </div>
        </div>

        {/* Data Privacy & Delete Account */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <h2 className="font-display font-bold text-lg text-on-surface">Data Privacy &amp; Account Deletion</h2>
          <p className="text-sm text-on-surface-muted leading-relaxed">
            Remove confidential personal details before submitting messages for AI analysis. Deleting your account
            permanently removes your profile and all projects you own.
          </p>

          {!confirmDelete ? (
            <div>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-missing-bg text-on-missing-bg text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete My Account
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-missing-bg border border-missing/30 flex flex-col gap-3">
              <span className="text-xs font-medium text-on-missing-bg">
                Confirm permanent account deletion? All owned projects and records will be removed.
              </span>
              {deleteError && (
                <div className="text-xs text-missing font-semibold">{deleteError}</div>
              )}
              {hasPasswordProvider && (
                <input
                  type="password"
                  value={deletePwd}
                  onChange={(e) => setDeletePwd(e.target.value)}
                  placeholder="Enter your current password to confirm"
                  className="max-w-xs rounded-lg border border-missing/40 bg-surface-card px-3 py-1.5 text-xs text-navy"
                />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    setDeleteError('');
                    setDeletePwd('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-surface-card text-on-surface text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleDeleteAccount()}
                  className="px-3 py-1.5 rounded-lg bg-missing text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
