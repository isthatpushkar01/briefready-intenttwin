import { useState } from 'react';
import type { FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ActionButton, EASE_OUT_EXPO } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function ForgotPasswordScreen() {
  const { navigate, requestPasswordReset } = useApp();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setLoading(false);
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

        <h1 className="font-display font-bold text-2xl text-navy">Reset your password</h1>
        <p className="mt-1.5 text-sm text-on-surface-muted">
          Enter the email associated with your account and we’ll send a secure reset link.
        </p>

        {sent ? (
          <div className="mt-6 p-4 rounded-2xl bg-confirmed-bg border border-confirmed/30 text-on-confirmed-bg flex items-start gap-3 text-sm">
            <CheckCircle2 className="w-5 h-5 text-confirmed shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Reset email sent</div>
              <p className="mt-1 text-xs leading-relaxed">
                Check <strong>{email}</strong> for a password reset link. If it doesn’t appear within a few minutes, check your spam folder.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 flex flex-col gap-4" noValidate>
            {error && (
              <div role="alert" className="p-3.5 rounded-xl bg-missing-bg text-on-missing-bg border border-missing/30 flex items-start gap-2 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-navy mb-1.5">
                Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
              />
            </div>

            <ActionButton
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary transition-colors disabled:opacity-50"
            >
              <Mail className="w-4 h-4" />
              {loading ? 'Sending reset link...' : 'Send Reset Link'}
            </ActionButton>
          </form>
        )}

        <button
          type="button"
          onClick={() => navigate('login')}
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </button>
      </motion.div>
    </div>
  );
}
