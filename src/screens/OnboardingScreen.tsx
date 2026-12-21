import { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  GitCompareArrows,
  FileEdit,
  Briefcase,
  Code2,
  UserCheck,
  Building2,
  GraduationCap,
  ClipboardList,
  Check,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types';

const ROLES: Array<{ id: UserRole; desc: string; icon: typeof Briefcase }> = [
  { id: 'Freelancer', desc: 'Scope client projects clearly before quoting.', icon: Briefcase },
  { id: 'Developer', desc: 'Catch edge cases and technical assumptions early.', icon: Code2 },
  { id: 'Client', desc: 'Express product expectations in plain language.', icon: UserCheck },
  { id: 'Agency', desc: 'Standardize intake briefs across delivery teams.', icon: Building2 },
  { id: 'Student', desc: 'Align hackathon or capstone team expectations.', icon: GraduationCap },
  { id: 'Project Manager', desc: 'Track open decisions and stakeholder sign-off.', icon: ClipboardList },
];

export function OnboardingScreen() {
  const { navigate, user, updateUserProfile, showToast } = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [savingRole, setSavingRole] = useState<UserRole | null>(null);

  const selectedRole: UserRole = user?.role || 'Freelancer';

  const handleSelectRole = async (role: UserRole) => {
    setSavingRole(role);
    try {
      await updateUserProfile({ role });
      showToast(`Role set to ${role}.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save role.', 'error');
    } finally {
      setSavingRole(null);
    }
  };

  const handleFinish = async (target: 'analyzer' | 'dashboard') => {
    try {
      await updateUserProfile({ onboardingCompleted: true });
    } catch {
      // Non-fatal navigation
    }
    navigate(target);
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Top Bar */}
      <header className="h-16 bg-surface-card border-b border-outline px-4 sm:px-8 flex items-center justify-between gap-4">
        <button type="button" onClick={() => void handleFinish('dashboard')} className="cursor-pointer">
          <BrandLogo showTwin />
        </button>
        <button
          type="button"
          onClick={() => void handleFinish('analyzer')}
          className="text-sm font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer whitespace-nowrap"
        >
          Skip &amp; Analyze Request
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-3xl bg-surface-card border border-outline rounded-2xl p-6 sm:p-10 shadow-xs br-fade-up">
          {/* Progress */}
          <div className="flex items-center justify-between mb-6">
            <span className="text-xs font-semibold text-primary">
              Step {step} of 3 — Optional Setup
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`h-1.5 w-8 rounded-full transition-colors ${
                    n <= step ? 'bg-primary' : 'bg-outline'
                  }`}
                />
              ))}
            </div>
          </div>

          {step === 1 && (
            <div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
                Welcome to BriefReady
              </h1>
              <p className="mt-2 text-base text-on-surface-muted max-w-2xl">
                Transform scattered client messages into structured, evidence-backed briefs — and surface hidden
                expectation conflicts before development begins.
              </p>

              <div className="mt-8 grid sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-surface border border-outline">
                  <ShieldCheck className="w-5 h-5 text-primary mb-3" />
                  <h2 className="font-display font-semibold text-base text-on-surface">Evidence First</h2>
                  <p className="mt-1.5 text-sm text-on-surface-muted leading-relaxed">
                    Separates Confirmed facts, Unclear phrases, and Missing decisions without inventing scope.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-surface border border-outline">
                  <GitCompareArrows className="w-5 h-5 text-primary mb-3" />
                  <h2 className="font-display font-semibold text-base text-on-surface">IntentTwin Alignment</h2>
                  <p className="mt-1.5 text-sm text-on-surface-muted leading-relaxed">
                    Client and developer answer scenarios independently via invite links to catch mismatches early.
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-surface border border-outline">
                  <FileEdit className="w-5 h-5 text-primary mb-3" />
                  <h2 className="font-display font-semibold text-base text-on-surface">Editable Briefs</h2>
                  <p className="mt-1.5 text-sm text-on-surface-muted leading-relaxed">
                    Review, refine, version, and export a clean project brief ready for kickoff.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
                Select your professional role
              </h1>
              <p className="mt-2 text-sm text-on-surface-muted">
                This saves to your profile and helps tailor workspace labels. You can change it anytime in Settings.
              </p>

              <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {ROLES.map((item) => {
                  const Icon = item.icon;
                  const active = selectedRole === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={savingRole !== null}
                      onClick={() => void handleSelectRole(item.id)}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 disabled:opacity-70 ${
                        active
                          ? 'bg-mint-tint border-primary ring-1 ring-primary'
                          : 'bg-surface border-outline hover:border-outline-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`w-5 h-5 ${active ? 'text-primary' : 'text-on-surface-muted'}`} />
                        {active && <Check className="w-4 h-4 text-primary" />}
                      </div>
                      <div className="font-display font-semibold text-sm text-on-surface">{item.id}</div>
                      <div className="text-xs text-on-surface-muted leading-relaxed">{item.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <div className="text-xs font-medium text-primary mb-2">Role: {selectedRole}</div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface">
                Your workspace is ready
              </h1>
              <p className="mt-2 text-base text-on-surface-muted max-w-xl">
                Jump straight into the Request Analyzer with your own client message, or open your personal dashboard.
              </p>

              <div className="mt-8 grid sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => void handleFinish('analyzer')}
                  className="p-6 rounded-2xl bg-primary text-on-primary text-left hover:bg-primary-teal transition-colors cursor-pointer"
                >
                  <div className="font-display font-bold text-lg">Analyze a Client Request</div>
                  <p className="mt-2 text-sm text-mint-accent leading-relaxed">
                    Paste a real email, note, or message to extract evidence-backed requirements with live AI analysis.
                  </p>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold">
                    Open Request Analyzer
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleFinish('dashboard')}
                  className="p-6 rounded-2xl bg-surface border border-outline text-left hover:border-outline-strong transition-colors cursor-pointer"
                >
                  <div className="font-display font-bold text-lg text-on-surface">Open Workspace Dashboard</div>
                  <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
                    View your saved projects, requirement counts, pending clarifications, and readiness overview.
                  </p>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                    Go to Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 pt-6 border-t border-outline flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s))}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleFinish('dashboard')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-subtle text-on-surface text-sm font-semibold hover:bg-outline transition-colors cursor-pointer"
              >
                Finish Setup
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
