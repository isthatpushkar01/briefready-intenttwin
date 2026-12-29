import { useState } from 'react';
import type { FormEvent } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, AlertCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  AnimatedButton,
  DocumentScanner,
  EASE_OUT_EXPO,
  FloatingElement,
} from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';

export function LoginScreen() {
  const { navigate, loginWithEmail, loginWithGoogle, enterDemoWorkspace, demoBusy, demoError, intendedRoute } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please enter your password (at least 6 characters).');
      return;
    }
    setLoading(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-surface">
      {/* Left Animated Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-gradient-to-br from-navy-deep via-navy to-primary-dark text-white p-12 flex-col justify-between">
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-primary-bright/22 blur-3xl br-blob-drift" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-sky-accent/18 blur-3xl br-blob-drift-slow" />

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
            Pick up right where your brief left off.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="mt-4 text-slate-300 text-base leading-relaxed max-w-md"
          >
            Sign in to access your private evidence-backed analyses, resolve IntentTwin mismatches, and export kickoff briefs.
          </motion.p>

          <div className="mt-10 flex flex-col gap-4 max-w-md">
            <FloatingElement distance={5} duration={5.2}>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.14, ease: EASE_OUT_EXPO }}
              >
                <DocumentScanner className="p-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                  <div className="flex items-center justify-between text-xs text-mint-accent mb-2">
                    <span className="font-semibold">Private Workspace</span>
                    <span>Account Protected</span>
                  </div>
                  <p className="text-sm text-white leading-relaxed">
                    Every project brief, clarification answer, and blind stakeholder response is isolated to authorized collaborators.
                  </p>
                </DocumentScanner>
              </motion.div>
            </FloatingElement>

            <FloatingElement distance={4} duration={6} delay={0.6}>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, delay: 0.24, ease: EASE_OUT_EXPO }}
                className="p-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15"
              >
                <div className="flex items-center justify-between text-xs mb-2.5">
                  <span className="font-semibold text-mint-accent">IntentTwin Alignment</span>
                  <span className="text-white font-semibold">Client ↔ Developer</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-lg bg-navy-deep/45 border border-teal-200/30 text-[11px] font-medium">Sealed</span>
                  <svg className="flex-1 h-3" viewBox="0 0 120 12" fill="none" aria-hidden="true">
                    <path d="M6 6H114" stroke="#5EEAD4" strokeWidth="2" strokeLinecap="round" className="br-flow-dash" />
                    <circle cx="6" cy="6" r="2.5" fill="#5EEAD4" />
                    <circle cx="114" cy="6" r="2.5" fill="#67E8F9" />
                  </svg>
                  <span className="px-2.5 py-1 rounded-lg bg-navy-deep/45 border border-sky-200/30 text-[11px] font-medium">Verified</span>
                </div>
              </motion.div>
            </FloatingElement>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300 flex items-center justify-between">
          <span>Team Fusion · BriefReady – IntentTwin</span>
          <span>Authenticated Workspace</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
          className="w-full max-w-md bg-surface-card border border-outline rounded-3xl p-7 sm:p-9 shadow-[var(--shadow-soft)]"
        >
          <div className="lg:hidden mb-6">
            <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
              <BrandLogo showTwin />
            </button>
          </div>

          <h2 className="font-display font-bold text-2xl sm:text-3xl text-navy">Sign in</h2>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            {intendedRoute
              ? 'Please sign in to continue to your workspace.'
              : 'Access your projects and IntentTwin alignment sessions.'}
          </p>

          {error && (
            <div role="alert" className="mt-5 p-3.5 rounded-xl bg-missing-bg text-on-missing-bg border border-missing/30 flex items-start gap-2.5 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-5 text-center">
            <button
              type="button"
              disabled={demoBusy || googleLoading || loading}
              onClick={() => void enterDemoWorkspace('analyzer')}
              className="w-full py-3 rounded-xl bg-mint-tint border border-primary/30 text-navy font-semibold text-sm cursor-pointer disabled:opacity-50"
            >
              {demoBusy ? 'Opening workspace…' : 'Try Demo Workspace'}
            </button>
            <p className="mt-1.5 text-xs text-on-surface-muted">Private demo session. No email or password required.</p>
            {demoError && <span role="alert" className="block text-sm text-red-600 py-2">{demoError}</span>}
          </div>

          {/* Google Sign-In */}
          <div className="mt-6">
            <button
              type="button"
              disabled={demoBusy || googleLoading || loading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-surface-card border border-outline text-sm font-semibold text-navy hover:bg-surface-subtle active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              {googleLoading ? 'Signing in with Google...' : 'Continue with Google'}
            </button>
          </div>

          <div className="my-5 flex items-center gap-3 text-xs text-on-surface-muted">
            <span className="h-px flex-1 bg-outline" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-outline" />
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-navy mb-1.5">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="text-xs font-semibold text-navy">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => navigate('forgot-password')}
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 pr-10 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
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

            <AnimatedButton
              type="submit"
              loading={loading}
              disabled={googleLoading}
              className="mt-1 w-full py-3 px-4 rounded-xl text-sm"
            >
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </AnimatedButton>
          </form>

          <p className="mt-6 text-center text-xs text-on-surface-muted">
            New to BriefReady?{' '}
            <button
              type="button"
              onClick={() => navigate('signup')}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Create an account
            </button>
          </p>

          <div className="mt-6 pt-4 border-t border-outline flex items-start gap-2 text-[11px] text-on-surface-muted">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-primary" />
            <span>
              Protected by authenticated cloud sessions. Projects and stakeholder approvals are private to each project’s members.
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
