import { useMemo, useState } from 'react';
import {
  Lock,
  Eye,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Scale,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';

export function IntentTwinScreen() {
  const {
    activeProject,
    activeScenarioId,
    setActiveScenarioId,
    submitScenarioTurn,
    revealScenario,
    resetScenario,
    navigate,
  } = useApp();

  const scenarios = activeProject.scenarios;
  const initialIdx = Math.max(
    0,
    scenarios.findIndex((s) => s.id === activeScenarioId)
  );
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const scenario = scenarios[selectedIdx] || scenarios[0];

  const [step, setStep] = useState<'client' | 'dev' | 'reveal'>(() =>
    scenario?.revealed ? 'reveal' : scenario?.clientAnswer ? 'dev' : 'client'
  );

  const summary = useMemo(() => {
    let matching = 0;
    let conflicts = 0;
    let unanswered = 0;
    for (const s of scenarios) {
      if (s.revealed && s.clientAnswer && s.devAnswer) {
        if (s.clientAnswer === s.devAnswer || s.resolved) matching += 1;
        else conflicts += 1;
      } else {
        unanswered += 1;
      }
    }
    return { matching, conflicts, unanswered };
  }, [scenarios]);

  if (!scenario) {
    return (
      <WorkspaceLayout breadcrumb="IntentTwin Alignment">
        <div className="p-10 rounded-2xl bg-surface-card border border-outline text-center">
          <h1 className="font-display font-bold text-xl text-on-surface">No IntentTwin scenarios yet</h1>
          <p className="mt-2 text-sm text-on-surface-muted">
            Analyze a client request first to generate blind-review alignment scenarios.
          </p>
          <button
            type="button"
            onClick={() => navigate('analyzer')}
            className="mt-4 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
          >
            Analyze a Request
          </button>
        </div>
      </WorkspaceLayout>
    );
  }

  const switchScenario = (idx: number) => {
    setSelectedIdx(idx);
    const next = scenarios[idx];
    setActiveScenarioId(next.id);
    if (next.revealed) setStep('reveal');
    else if (next.clientAnswer && !next.devAnswer) setStep('dev');
    else setStep('client');
  };

  const clientOpt = scenario.options.find((o) => o.id === scenario.clientAnswer);
  const devOpt = scenario.options.find((o) => o.id === scenario.devAnswer);
  const isConflict =
    Boolean(scenario.clientAnswer && scenario.devAnswer && scenario.clientAnswer !== scenario.devAnswer) &&
    !scenario.resolved;

  return (
    <WorkspaceLayout
      breadcrumb="IntentTwin Alignment"
      headerRight={
        <button
          type="button"
          onClick={() => {
            setActiveScenarioId(scenario.id);
            navigate('conflicts');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-teal cursor-pointer whitespace-nowrap"
        >
          <Scale className="w-3.5 h-3.5" />
          Conflict Resolution
        </button>
      }
    >
      <div className="flex flex-col gap-6 br-fade-up">
        {/* Header & Tally */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-primary font-semibold mb-1">
              Independent Blind Review · Same-Device Sequential Review Mode
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
              IntentTwin Workspace
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">{activeProject.name}</p>
          </div>

          <div className="flex items-center gap-5 p-3.5 px-5 rounded-2xl bg-surface-card border border-outline shrink-0 tabular-nums">
            <div>
              <div className="text-[11px] text-on-confirmed-bg font-medium">Matching</div>
              <div className="font-display font-bold text-xl text-on-surface">{summary.matching}</div>
            </div>
            <div className="w-px h-8 bg-outline" />
            <div>
              <div className="text-[11px] text-on-conflict-bg font-medium">Conflicts</div>
              <div className="font-display font-bold text-xl text-on-surface">{summary.conflicts}</div>
            </div>
            <div className="w-px h-8 bg-outline" />
            <div>
              <div className="text-[11px] text-on-surface-muted font-medium">Unanswered</div>
              <div className="font-display font-bold text-xl text-on-surface">{summary.unanswered}</div>
            </div>
          </div>
        </div>

        {/* Scenario Selector Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {scenarios.map((s, idx) => {
            const active = idx === selectedIdx;
            const sConflict = s.revealed && s.clientAnswer && s.devAnswer && s.clientAnswer !== s.devAnswer && !s.resolved;
            const sMatch = s.revealed && (s.resolved || (s.clientAnswer && s.clientAnswer === s.devAnswer));
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => switchScenario(idx)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-card border-outline text-on-surface hover:border-outline-strong'
                }`}
              >
                <span>
                  {idx + 1}. {s.category.split('·').pop()?.trim() || `Scenario ${idx + 1}`}
                </span>
                {sConflict && <AlertTriangle className="w-3.5 h-3.5 text-rose-300" />}
                {sMatch && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
              </button>
            );
          })}
        </div>

        {/* 3-Step Sequential Turn Stepper */}
        <div className="p-1.5 rounded-2xl bg-surface-subtle grid grid-cols-3 gap-1.5">
          {([
            { id: 'client', label: '1. Client Turn' },
            { id: 'dev', label: '2. Developer Turn' },
            { id: 'reveal', label: '3. Reveal Comparison' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setStep(t.id)}
              className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                step === t.id
                  ? 'bg-surface-card text-primary shadow-xs'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scenario Prompt Card */}
        <div className="p-6 rounded-2xl bg-surface-card border border-outline">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-on-surface-muted mb-1">
                Original Requirement Under Review · {scenario.category}
              </div>
              <p className="text-sm text-on-surface-muted italic">{scenario.quote}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetScenario(scenario.id);
                setStep('client');
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-muted hover:text-on-surface cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <h2 className="mt-4 font-display font-bold text-lg sm:text-xl text-on-surface">
            Scenario Prompt: {scenario.question}
          </h2>
        </div>

        {/* Active Turn Panels */}
        {step !== 'reveal' ? (
          <div className="grid lg:grid-cols-12 gap-5">
            {/* Active Participant Form */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-base text-on-surface">
                    {step === 'client' ? 'Client Perspective' : 'Developer Perspective'}
                  </h3>
                  <p className="text-xs text-on-surface-muted">
                    {step === 'client'
                      ? `${activeProject.senderName} — Choose what you expect to happen.`
                      : 'Lead Developer — Choose how you plan to build this behavior.'}
                  </p>
                </div>
                <span className="text-xs font-semibold text-primary">
                  {(step === 'client' ? scenario.clientAnswer : scenario.devAnswer) ? 'Submitted' : 'Your Turn'}
                </span>
              </div>

              <div className="flex flex-col gap-3">
                {scenario.options.map((opt) => {
                  const currentSelection = step === 'client' ? scenario.clientAnswer : scenario.devAnswer;
                  const selected = currentSelection === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => submitScenarioTurn(scenario.id, step, opt.id)}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-mint-tint border-primary ring-1 ring-primary'
                          : 'bg-surface border-outline hover:border-outline-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-display font-semibold text-sm text-on-surface">
                          {opt.label}
                        </span>
                        <span className="text-[11px] font-semibold text-primary bg-mint-accent/60 px-2 py-0.5 rounded-full shrink-0">
                          {opt.previewBadge}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-on-surface-muted">{opt.previewDesc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                {step === 'client' ? (
                  <button
                    type="button"
                    onClick={() => setStep('dev')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal cursor-pointer"
                  >
                    Seal &amp; Hand Off to Developer
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!scenario.clientAnswer || !scenario.devAnswer}
                    onClick={() => {
                      revealScenario(scenario.id);
                      setStep('reveal');
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal disabled:opacity-40 cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    Reveal Side-by-Side Comparison
                  </button>
                )}
              </div>
            </div>

            {/* Sealed Other Participant Panel */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-surface-subtle/60 border border-outline flex flex-col items-center justify-center text-center gap-3 min-h-[260px]">
              <div className="w-12 h-12 rounded-2xl bg-surface-card border border-outline flex items-center justify-center text-on-surface-muted">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="font-display font-bold text-base text-on-surface">
                {step === 'client' ? 'Developer Panel Hidden' : 'Client Answer Sealed'}
              </h3>
              <p className="text-xs text-on-surface-muted max-w-xs leading-relaxed">
                {step === 'client'
                  ? 'Hidden during Client Turn so each participant answers independently without bias.'
                  : 'Hidden during Developer Turn so the developer answers independently without anchoring bias.'}
              </p>
            </div>
          </div>
        ) : (
          /* Reveal Comparison View */
          <div className="flex flex-col gap-5">
            {isConflict ? (
              <div className="p-5 rounded-2xl bg-conflict-bg border border-missing/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-on-conflict-bg shrink-0 mt-0.5" />
                  <div>
                    <div className="font-display font-bold text-base text-on-conflict-bg">
                      Conflict Detected
                    </div>
                    <p className="text-sm text-on-conflict-bg/90 mt-0.5">
                      Meaningful difference detected. IntentTwin never auto-picks a winner — align together before
                      building.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveScenarioId(scenario.id);
                    navigate('conflicts');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-on-conflict-bg text-white text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open Conflict Resolution
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-confirmed-bg border border-confirmed/25 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-confirmed shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-base text-on-confirmed-bg">
                    {scenario.resolved ? 'Aligned & Mutually Approved' : 'Matching Expectations'}
                  </div>
                  <p className="text-sm text-on-confirmed-bg/90 mt-0.5">
                    {scenario.clientAnswer && scenario.devAnswer
                      ? 'Both client and developer selected the same behavior for this scenario.'
                      : 'Complete both Client and Developer turns to unlock comparison.'}
                  </p>
                </div>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-5">
              <div className="p-6 rounded-2xl bg-surface-card border border-outline">
                <div className="text-xs font-medium text-on-surface-muted mb-2">
                  Client Perspective · {activeProject.senderName}
                </div>
                <div className="font-display font-bold text-lg text-on-surface">
                  {clientOpt ? clientOpt.label : 'Not yet submitted'}
                </div>
                {clientOpt && (
                  <div className="mt-4 p-4 rounded-xl bg-surface border border-outline">
                    <div className="text-xs font-semibold text-primary">{clientOpt.previewTitle}</div>
                    <p className="mt-1 text-xs text-on-surface-muted">{clientOpt.previewDesc}</p>
                  </div>
                )}
              </div>

              <div className="p-6 rounded-2xl bg-surface-card border border-outline">
                <div className="text-xs font-medium text-on-surface-muted mb-2">
                  Developer Perspective · Lead Developer
                </div>
                <div className="font-display font-bold text-lg text-on-surface">
                  {devOpt ? devOpt.label : 'Not yet submitted'}
                </div>
                {devOpt && (
                  <div className="mt-4 p-4 rounded-xl bg-surface border border-outline">
                    <div className="text-xs font-semibold text-primary">{devOpt.previewTitle}</div>
                    <p className="mt-1 text-xs text-on-surface-muted">{devOpt.previewDesc}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
