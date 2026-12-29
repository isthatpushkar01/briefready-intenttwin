import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  AnimatedButton,
  DocumentScanner,
  EASE_OUT_EXPO,
  FloatingElement,
} from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function SignUpScreen() {
  const { navigate, signupWithEmail, loginWithGoogle, enterDemoWorkspace, demoBusy, demoError } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
    const colors = ['bg-outline', 'bg-missing', 'bg-unclear', 'bg-sky-accent', 'bg-confirmed'];
    return { score, label: password ? labels[score] : '', color: colors[score] };
  }, [password]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErrors.fullName = 'Please enter your full name.';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (password.length < 8) nextErrors.password = 'Password must be at least 8 characters.';
    if (confirmPassword !== password) nextErrors.confirmPassword = 'Passwords do not match.';
    if (!acceptedTerms) nextErrors.terms = 'Please accept the terms to create an account.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await signupWithEmail(fullName.trim(), email.trim(), password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create your account.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setAuthError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-surface">
      {/* Left Animated Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-navy-deep via-navy to-primary-dark text-white p-12 flex-col justify-between">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-mint-accent/18 blur-3xl br-blob-drift" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-sky-accent/15 blur-3xl br-blob-drift-slow" />

        <div className="relative z-10">
          <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
            <BrandLogo showTwin dark />
          </button>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="mt-12 font-display font-extrabold text-[38px] leading-[1.1] tracking-tight max-w-md [text-wrap:balance]"
          >
            Clarity before the first commit.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="mt-4 text-slate-300 text-base leading-relaxed max-w-md"
          >
            Create your workspace to transform real client messages into evidence-backed briefs and uncover expectation conflicts early.
          </motion.p>

          <div className="mt-10 flex flex-col gap-4 max-w-md">
            <FloatingElement distance={5} duration={5.4}>
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
              >
                <DocumentScanner className="p-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                  <div className="flex items-center justify-between text-xs text-mint-accent mb-2">
                    <span>Raw Client Message</span>
                    <span>Unstructured</span>
                  </div>
                  <p className="text-sm text-white">
                    “We need a client portal with file uploads and notifications ready for next month.”
                  </p>
                </DocumentScanner>
              </motion.div>
            </FloatingElement>

            <FloatingElement distance={4} duration={6.2} delay={0.5}>
              <motion.div
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, delay: 0.14, ease: EASE_OUT_EXPO }}
                className="p-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15"
              >
                <div className="flex items-center justify-between text-xs text-mint-accent mb-3">
                  <span>Structured Project Brief</span>
                  <span>Evidence-Backed</span>
                </div>
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white">File Upload Portal</span>
                    <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white">Target Launch Date</span>
                    <span className="text-amber-300 font-semibold">Unclear</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white">Notification Channels</span>
                    <span className="text-rose-300 font-semibold">To be confirmed</span>
                  </div>
                </div>
              </motion.div>
            </FloatingElement>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300 flex items-center justify-between">
          <span>Team Fusion · BriefReady – IntentTwin</span>
          <span>Authenticated Cloud Workspace</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
          className="w-full max-w-md bg-white border border-outline rounded-3xl p-7 sm:p-9 shadow-[var(--shadow-soft)]"
        >
          <div className="lg:hidden mb-6">
            <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
              <BrandLogo showTwin />
            </button>
          </div>

          <h2 className="font-display font-bold text-2xl sm:text-3xl text-navy">Create your account</h2>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Start organizing real briefs and aligning expectations with IntentTwin.
          </p>

          {authError && (
            <div role="alert" className="mt-5 p-3.5 rounded-xl bg-missing-bg text-on-missing-bg border border-missing/30 flex items-start gap-2.5 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="mt-5">
            <button
              type="button"
              disabled={googleLoading || loading}
              onClick={() => void handleGoogleSignUp()}
              className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white border border-outline text-sm font-semibold text-navy hover:bg-surface-subtle transition-colors cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              {googleLoading ? 'Creating account...' : 'Sign up with Google'}
            </button>
          </div>

          <div className="my-4 flex items-center gap-3 text-xs text-on-surface-muted">
            <span className="h-px flex-1 bg-outline" />
            <span>or create with email</span>
            <span className="h-px flex-1 bg-outline" />
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3.5" noValidate>
            <div>
              <label htmlFor="signup-name" className="block text-xs font-semibold text-navy mb-1">
                Full Name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  errors.fullName ? 'border-missing' : 'border-outline focus:border-primary'
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.fullName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-semibold text-navy mb-1">
                Email Address
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  errors.email ? 'border-missing' : 'border-outline focus:border-primary'
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-semibold text-navy mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ characters with letters and numbers"
                  className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                    errors.password ? 'border-missing' : 'border-outline focus:border-primary'
                  }`}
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
              {password && (
                <div className="mt-1.5">
                  <div className="flex gap-1 h-1.5">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div key={lvl} className="flex-1 rounded-full bg-outline overflow-hidden">
                        <motion.div
                          initial={false}
                          animate={{ scaleX: lvl <= strength.score ? 1 : 0 }}
                          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                          style={{ transformOrigin: '0% 50%' }}
                          className={`h-full w-full ${strength.color}`}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="text-[11px] text-on-surface-muted mt-0.5">
                    Strength: <span className="font-semibold text-navy">{strength.label}</span>
                  </div>
                </div>
              )}
              {errors.password && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.password}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-confirm" className="block text-xs font-semibold text-navy mb-1">
                Confirm Password
              </label>
              <input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  errors.confirmPassword ? 'border-missing' : 'border-outline focus:border-primary'
                }`}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.confirmPassword}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2 text-xs text-on-surface-muted cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 rounded border-outline-strong text-primary focus:ring-primary"
              />
              <span>I agree to store my account and project briefs securely for workspace access.</span>
            </label>
            {errors.terms && (
              <p className="text-xs text-missing flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.terms}
              </p>
            )}

            <AnimatedButton
              type="submit"
              loading={loading}
              disabled={googleLoading}
              className="mt-1 w-full py-3 px-4 rounded-xl text-sm"
            >
              <span>{loading ? 'Creating account...' : 'Create Account'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </AnimatedButton>
          </form>

          <p className="mt-5 text-center text-xs text-on-surface-muted">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('login')}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Sign in
            </button>
            <span className="mx-2 text-outline-strong">·</span>
            <button
              type="button"
              disabled={demoBusy} onClick={() => void enterDemoWorkspace('analyzer')}
              className="font-semibold text-navy hover:text-primary hover:underline cursor-pointer"
            >
              {demoBusy ? 'Opening workspace…' : 'Try Demo Workspace'}
            </button>{demoError && <span role="alert" className="block w-full text-sm text-red-600 py-2">{demoError}</span>}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
