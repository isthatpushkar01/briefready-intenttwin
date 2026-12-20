import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export function SignUpScreen() {
  const { navigate, signupUser, continueAsGuest, showToast } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!fullName.trim()) nextErrors.fullName = 'Please enter your full name.';
    if (!email.includes('@')) nextErrors.email = 'Please enter a valid email address.';
    if (password.length < 8) nextErrors.password = 'Password must be at least 8 characters.';
    if (confirmPassword !== password) nextErrors.confirmPassword = 'Passwords do not match.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      signupUser(fullName.trim(), email.trim());
      showToast('Account created. Welcome to BriefReady!');
      navigate('onboarding');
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
            Clarity before the first commit.
          </h1>
          <p className="mt-4 text-mint-accent/90 text-base leading-relaxed max-w-md">
            Save your analyzed briefs, track unresolved decisions, and share IntentTwin reviews with clients.
          </p>

          <div className="mt-10 flex flex-col gap-4 max-w-md">
            <div className="p-5 rounded-2xl bg-white/10 border border-white/15">
              <div className="flex items-center justify-between text-xs text-mint-accent mb-2">
                <span>Raw Client Message</span>
                <span>Unstructured</span>
              </div>
              <p className="text-sm text-white leading-relaxed">
                “We need a client portal with file uploads and notifications ready for next month.”
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white/10 border border-white/15">
              <div className="flex items-center justify-between text-xs text-mint-accent mb-3">
                <span>Structured Project Brief</span>
                <span>Evidence-Backed</span>
              </div>
              <div className="flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-white">File Upload Portal</span>
                  <span className="text-mint-accent text-xs font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white">Target Launch Date</span>
                  <span className="text-amber-200 text-xs font-medium">Unclear</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-white">Notification Channels</span>
                  <span className="text-rose-200 text-xs font-medium">To be confirmed</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-mint-accent/80 flex items-center justify-between">
          <span>BriefReady – IntentTwin</span>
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

          <h2 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">Create your account</h2>
          <p className="mt-1.5 text-sm text-on-surface-muted">
            Start organizing project briefs and aligning expectations with IntentTwin.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
            <div>
              <label htmlFor="signup-name" className="block text-sm font-medium text-on-surface mb-1.5">
                Full Name
              </label>
              <input
                id="signup-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Maya Lin"
                className={`w-full rounded-xl border bg-surface-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal ${
                  errors.fullName ? 'border-missing' : 'border-outline'
                }`}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.fullName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-sm font-medium text-on-surface mb-1.5">
                Email Address
              </label>
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maya@studio.dev"
                className={`w-full rounded-xl border bg-surface-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal ${
                  errors.email ? 'border-missing' : 'border-outline'
                }`}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-sm font-medium text-on-surface mb-1.5">
                Password
              </label>
              <input
                id="signup-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Use 8+ characters with letters and numbers"
                className={`w-full rounded-xl border bg-surface-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal ${
                  errors.password ? 'border-missing' : 'border-outline'
                }`}
              />
              {errors.password && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.password}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="signup-confirm" className="block text-sm font-medium text-on-surface mb-1.5">
                Confirm Password
              </label>
              <input
                id="signup-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full rounded-xl border bg-surface-card px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-teal ${
                  errors.confirmPassword ? 'border-missing' : 'border-outline'
                }`}
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-missing flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.confirmPassword}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Create Account'}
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
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('login')}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Log in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
