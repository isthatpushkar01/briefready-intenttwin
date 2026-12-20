import { useState } from 'react';
import type { FormEvent } from 'react';
import { LogOut, AlertCircle, Trash2 } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types';

export function SettingsScreen() {
  const { user, updateUserProfile, logoutUser, deleteAccountAndReset, showToast } = useApp();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<UserRole>(user.role);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@')) {
      showToast('Please provide a valid name and email address.', 'error');
      return;
    }
    updateUserProfile({ name: name.trim(), email: email.trim(), role });
    showToast('Profile settings saved.');
  };

  const handleUpdatePassword = (e: FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPwd.length < 8) {
      setPwdError('New password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New passwords do not match.');
      return;
    }
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    showToast('Password updated.');
  };

  return (
    <WorkspaceLayout
      breadcrumb="Settings"
      headerRight={
        <button
          type="button"
          onClick={logoutUser}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-on-surface hover:bg-surface-subtle cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Logout
        </button>
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-6 br-fade-up">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
            Account &amp; Workspace Settings
          </h1>
          <p className="mt-1 text-sm text-on-surface-muted">
            Manage your profile details, security, notification preferences, and privacy controls.
          </p>
        </div>

        {/* Profile Details */}
        <form onSubmit={handleSaveProfile} className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <h2 className="font-display font-bold text-lg text-on-surface">Profile Details</h2>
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
              <label htmlFor="set-email" className="block text-xs font-medium text-on-surface-muted mb-1.5">
                Email Address
              </label>
              <input
                id="set-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal"
              />
            </div>
          </div>
          <div>
            <label htmlFor="set-role" className="block text-xs font-medium text-on-surface-muted mb-1.5">
              Professional Role
            </label>
            <select
              id="set-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full sm:w-64 rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm"
            >
              <option value="Freelancer">Freelancer</option>
              <option value="Developer">Developer</option>
              <option value="Client">Client</option>
              <option value="Agency">Agency</option>
              <option value="Student">Student</option>
              <option value="Project Manager">Project Manager</option>
            </select>
          </div>
          <div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form onSubmit={handleUpdatePassword} className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <h2 className="font-display font-bold text-lg text-on-surface">Change Password</h2>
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
              className="px-5 py-2 rounded-xl border border-outline bg-surface hover:bg-surface-subtle text-sm font-semibold text-on-surface cursor-pointer"
            >
              Update Password
            </button>
          </div>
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
                updateUserProfile({
                  notifications: { ...user.notifications, conflictAlerts: e.target.checked },
                });
                showToast('Notification preference updated.', 'info');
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
                updateUserProfile({
                  notifications: { ...user.notifications, clarificationResponses: e.target.checked },
                });
                showToast('Notification preference updated.', 'info');
              }}
              className="mt-1 h-4 w-4 rounded border-outline-strong text-primary focus:ring-primary-teal"
            />
          </label>
        </div>

        {/* Data Privacy & Delete Account */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          <h2 className="font-display font-bold text-lg text-on-surface">Data Privacy &amp; Account</h2>
          <p className="text-sm text-on-surface-muted leading-relaxed">
            Confidential client details should be removed before AI analysis. Guest projects remain in your browser
            session unless saved to an account.
          </p>

          {!confirmDelete ? (
            <div>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-missing-bg text-on-missing-bg text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Account &amp; Reset Session
              </button>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-missing-bg border border-missing/30 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-on-missing-bg">
                Confirm permanent account deletion? This clears all session briefs and resets samples.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 rounded-lg bg-surface-card text-on-surface text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={deleteAccountAndReset}
                  className="px-3 py-1.5 rounded-lg bg-missing text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
