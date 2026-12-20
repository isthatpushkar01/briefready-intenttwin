import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export function LoginScreen() {
  const { navigate, loginUser, continueAsGuest, showToast } = useApp();
  const [email, setEmail] = useState('maya.lin@studio.dev');
  const [password, setPassword] = useState('password123');
  const [remember, setRemember] = useState(true);
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Please enter your password (at least 6 characters).');
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      loginUser(email.trim());
      showToast('Welcome back. Opening your workspace dashboard...');
      navigate('dashboard');
    }, 350);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-surface">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-6 bg-primary text-on-primary p-12 flex-col justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="inline-flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="4" y="4" width="11" height="14" rx="2.5" stroke="#FFFFFF" strokeWidth="2" />
                <path d="M9 9H12M9 13H11" stroke="#CCFBF1" strokeWidth="2" strokeLinecap="round" />
                <rect x="10" y="7" width="10" height="13" rx="2.5" fill="#0F766E" stroke="#CCFBF1" strokeWidth="1.75" />
                <path d="M13 12L14.5 13.5L17.5 10.5" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="font-display font-bold text-lg text-white">BriefReady – IntentTwin</span>
          </button>

          <h1 className="mt-12 font-display font-bold text-[36px] leading-tight tracking-tight max-w-md [text-wrap:balance]">
            Pick up right where your brief left off.
          </h1>
          <p className="mt-4 text-mint-accent/90 text-base leading-relaxed max-w-md">
            Review saved requirement analyses, resolve open IntentTwin conflicts, and export updated project briefs.
          </p>

          <div className="mt-10 flex flex-col gap-4 max-w-md">
            <div className="p-5 rounded-2xl bg-white/10 border border-white/15">
              <div className="flex items-center justify-between text-xs text-mint-accent mb-2">
                <span>Saved Analysis</span>
                <span>In Progress</span>
              </div>
              <p className="text-sm text-white leading-relaxed">
                “Clinic Appointment Portal — 4 confirmed requirements, 1 IntentTwin conflict awaiting mutual approval.”
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white/10 border border-white/15">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-mint-accent">IntentTwin Sync</span>
                <span className="text-sm font-semibold text-white tabular-nums">80% Aligned</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                <div className="h-full w-4/5 rounded-full bg-mint-accent" />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-mint-accent/90">
                <span>Confirmed Scope: 4 Items</span>
                <span>Pending Approval: 1 Conflict</span>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-mint-accent/80 flex items-center justify-between">
          <span>BriefReady – IntentTwin Workspace</span>
          <span>Guest Mode Available</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md br-fade-up">
          <div className="lg:hidden mb-8">
            <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
              <BrandLogo showTwin />
            </button>
          </div>

          <h2 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">Welcome back</h2>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Log in to access your project history and IntentTwin workspaces.
          </p>

          {error && (
            <div className="mt-5 p-3.5 rounded-xl bg-missing-bg text-on-missing-bg border border-missing/30 flex items-start gap-2.5 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-on-surface mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                className="w-full rounded-xl border border-outline bg-surface-card px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-teal focus:border-primary-teal"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="text-sm font-medium text-on-surface">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => showToast('Password reset link sent (demo preview).', 'info')}
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-outline bg-surface-card px-3.5 py-2.5 pr-10 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-teal focus:border-primary-teal"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-on-surface-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="rounded border-outline-strong text-primary focus:ring-primary-teal"
              />
              Remember me
            </label>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Log In'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-on-surface-muted">
            <span className="h-px flex-1 bg-outline" />
            <span>or</span>
            <span className="h-px flex-1 bg-outline" />
          </div>

          <button
            type="button"
            onClick={() => {
              continueAsGuest();
              navigate('dashboard');
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-surface-card border border-outline text-sm font-semibold text-on-surface hover:bg-surface-subtle transition-colors cursor-pointer"
          >
            Continue as Guest
          </button>

          <p className="mt-6 text-center text-sm text-on-surface-muted">
            New to BriefReady?{' '}
            <button
              type="button"
              onClick={() => navigate('signup')}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Create an account
            </button>
          </p>

          <div className="mt-6 p-3 rounded-xl bg-mint-tint border border-mint-accent flex items-center gap-2 text-xs text-on-mint-accent">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-primary" />
            <span>Guest projects are saved in your browser session with no login required.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
