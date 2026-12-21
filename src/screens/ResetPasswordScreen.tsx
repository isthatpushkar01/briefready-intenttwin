import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ActionButton, EASE_OUT_EXPO } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function ResetPasswordScreen() {
  const { navigate, routeParams, verifyResetCode, completePasswordReset } = useApp();
  const oobCode =
    routeParams.get('oobCode') || new URLSearchParams(window.location.search).get('oobCode') || '';

  const [checking, setChecking] = useState(Boolean(oobCode));
  const [accountEmail, setAccountEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!oobCode) {
      setError('No password reset token found in this link. Please request a new reset email.');
      setChecking(false);
      return;
    }
    let mounted = true;
    verifyResetCode(oobCode)
      .then((email) => {
        if (mounted) {
          setAccountEmail(email);
          setChecking(false);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'This reset link is invalid or expired.');
          setChecking(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [oobCode, verifyResetCode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await completePasswordReset(oobCode, newPassword);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
        className="w-full max-w-md bg-white border border-outline rounded-3xl p-8 shadow-[var(--shadow-soft)]"
      >
        <button type="button" onClick={() => navigate('landing')} className="mb-6 cursor-pointer">
          <BrandLogo showTwin />
        </button>

        <h1 className="font-display font-bold text-2xl text-navy">Choose a new password</h1>
        {accountEmail && (
          <p className="mt-1 text-xs text-on-surface-muted">
            Account: <strong className="text-navy">{accountEmail}</strong>
          </p>
        )}

        {checking ? (
          <p className="mt-6 text-sm text-on-surface-muted">Verifying your reset link...</p>
        ) : done ? (
          <div className="mt-6 flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-confirmed-bg border border-confirmed/30 text-on-confirmed-bg flex items-start gap-3 text-sm">
              <CheckCircle2 className="w-5 h-5 text-confirmed shrink-0 mt-0.5" />
              <span>Your password has been updated. You can now sign in with your new password.</span>
            </div>
            <ActionButton
              onClick={() => navigate('login')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary"
            >
              Sign In
              <ArrowRight className="w-4 h-4" />
            </ActionButton>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-4" noValidate>
            {error && (
              <div role="alert" className="p-3.5 rounded-xl bg-missing-bg text-on-missing-bg border border-missing/30 flex items-start gap-2 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {oobCode && accountEmail && (
              <>
                <div>
                  <label htmlFor="new-pwd" className="block text-xs font-semibold text-navy mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-pwd"
                      type={showPwd ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 pr-10 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-on-surface-muted hover:text-navy cursor-pointer"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirm-new-pwd" className="block text-xs font-semibold text-navy mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-new-pwd"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <ActionButton
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary disabled:opacity-50"
                >
                  {submitting ? 'Updating password...' : 'Save New Password'}
                </ActionButton>
              </>
            )}

            <button
              type="button"
              onClick={() => navigate('forgot-password')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer text-left"
            >
              Request a new reset link
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
}
