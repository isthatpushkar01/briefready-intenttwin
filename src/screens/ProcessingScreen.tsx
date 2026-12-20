import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Loader2, AlertCircle, RotateCcw, ArrowLeft } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';

const STEPS = [
  'Reading project request',
  'Extracting explicit requirements',
  'Verifying source evidence',
  'Identifying ambiguous expressions',
  'Finding missing decisions',
  'Generating clarification questions',
];

export function ProcessingScreen() {
  const { analysisState, retryAnalysis, navigate } = useApp();
  const [stepIdx, setStepIdx] = useState(0);

  const isError = analysisState.status === 'error';
  const title = analysisState.pendingInput?.title || 'Client Project Request';
  const preservedMessage =
    analysisState.pendingInput?.message ||
    '“Build a modern website with appointment booking and deliver it quickly. Patients should be able to select a practitioner, pick an open time slot, and enter their contact details.”';

  useEffect(() => {
    if (isError) return;
    setStepIdx(0);
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev < STEPS.length - 1 ? prev + 1 : prev));
    }, 1100);
    return () => window.clearInterval(timer);
  }, [isError, analysisState.status]);

  return (
    <WorkspaceLayout breadcrumb="Analyzing Request">
      <div className="max-w-2xl mx-auto flex flex-col gap-6 py-4 br-fade-up">
        <div className="p-6 sm:p-8 rounded-2xl bg-surface-card border border-outline shadow-xs">
          {!isError ? (
            <>
              <div className="flex items-center gap-3 mb-2">
                <Loader2 className="w-5 h-5 text-primary animate-spin shrink-0" />
                <span className="text-xs font-semibold text-primary">
                  Analyzing with Gemini · Verifying Evidence
                </span>
              </div>
              <h1 className="font-display font-bold text-2xl text-on-surface">
                Analyzing {title}
              </h1>
              <p className="mt-1.5 text-sm text-on-surface-muted">
                Extracting explicit requirements and verifying source phrases against your original request.
              </p>

              {/* Indeterminate progress bar */}
              <div className="mt-6 h-2 w-full rounded-full bg-surface-subtle overflow-hidden relative">
                <div className="h-full w-2/5 rounded-full bg-primary br-progress-indeterminate" />
              </div>

              {/* Checklist */}
              <ul className="mt-6 flex flex-col gap-3">
                {STEPS.map((label, i) => {
                  const done = i < stepIdx;
                  const active = i === stepIdx;
                  return (
                    <li
                      key={label}
                      className={`flex items-center gap-3 text-sm transition-colors ${
                        done
                          ? 'text-on-surface font-medium'
                          : active
                            ? 'text-primary font-semibold'
                            : 'text-on-surface-muted'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-confirmed shrink-0" />
                      ) : active ? (
                        <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-outline-strong shrink-0" />
                      )}
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div>
              <div className="w-11 h-11 rounded-xl bg-missing-bg text-missing flex items-center justify-center mb-4">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h1 className="font-display font-bold text-xl sm:text-2xl text-on-surface">
                AI analysis service unavailable
              </h1>
              <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
                {analysisState.errorMessage ||
                  'The request could not be completed due to a temporary API error. Your original client input has been preserved safely below.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void retryAnalysis()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Retry Analysis
                </button>
                <button
                  type="button"
                  onClick={() => navigate('analyzer')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-card border border-outline text-sm font-semibold text-on-surface hover:bg-surface-subtle transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Edit Original Input
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Preserved Client Request */}
        <div className="p-5 rounded-2xl bg-surface-card border border-outline">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-on-surface">Preserved Client Request</span>
            <span className="text-confirmed font-medium">Input Saved</span>
          </div>
          <p className="text-sm text-on-surface-muted leading-relaxed whitespace-pre-line">
            {preservedMessage}
          </p>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
