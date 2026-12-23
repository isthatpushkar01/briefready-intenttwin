import { motion } from 'framer-motion';
import {
  RotateCcw,
  ArrowLeft,
  XCircle,
  FilePlus2,
  CloudCheck,
  HardDrive,
  CloudOff,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import {
  AnimatedButton,
  DocumentScanner,
  EASE_OUT_EXPO,
  EmptyStateIllustration,
} from '../components/MotionPrimitives';
import { SpeedLoader } from '../components/SpeedLoader';
import { useApp } from '../context/AppContext';

export function ProcessingScreen() {
  const { analysisState, retryAnalysis, cancelAnalysis, navigate } = useApp();

  const isPending = analysisState.status === 'processing';
  const isError = analysisState.status === 'error';
  const isIdle = analysisState.status === 'idle';
  const title = analysisState.pendingInput?.title?.trim() || 'Client Project Request';
  const preservedMessage = analysisState.pendingInput?.message || '';
  const hasCachedResult = Boolean(analysisState.cachedResult);

  const stageLabel =
    analysisState.stage === 'saving_draft'
      ? 'Saving draft project to cloud…'
      : analysisState.stage === 'saving_results'
        ? 'Saving structured brief to cloud…'
        : 'Analyzing your request…';

  // Truthful stage pipeline (no fabricated percentages or artificial delays)
  const stageIndex =
    analysisState.stage === 'saving_draft'
      ? 0
      : analysisState.stage === 'saving_results'
        ? 2
        : 1;

  const pipelineSteps = [
    { label: 'Save draft', detail: 'Cloud backup' },
    { label: 'Extract scope', detail: 'AI analysis' },
    { label: 'Save brief', detail: 'Structured output' },
  ];

  const saveStatusMeta =
    analysisState.saveStatus === 'cloud'
      ? {
          label: 'Saved to cloud',
          className: 'text-confirmed',
          Icon: CloudCheck,
        }
      : analysisState.saveStatus === 'local'
        ? {
            label: 'Draft saved on this device',
            className: 'text-unclear',
            Icon: HardDrive,
          }
        : {
            label: 'Not saved to cloud',
            className: 'text-missing',
            Icon: CloudOff,
          };

  const StatusIcon = saveStatusMeta.Icon;

  return (
    <WorkspaceLayout breadcrumb="Analyzing Request">
      <div
        className="max-w-3xl mx-auto flex flex-col gap-6 py-2"
        aria-busy={isPending}
      >
        {isPending && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="p-6 sm:p-8 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-elevated)] flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-display font-bold text-primary mb-1">
                  Live server-side analysis
                </div>
                <h1 className="font-display font-bold text-xl sm:text-2xl text-navy break-words">
                  {title}
                </h1>
              </div>

              <button
                type="button"
                onClick={cancelAnalysis}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface text-xs font-semibold text-on-surface-muted hover:text-navy hover:bg-surface-subtle cursor-pointer shrink-0 transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>

            {/* Connected truthful stage nodes */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {pipelineSteps.map((step, idx) => {
                const done = idx < stageIndex;
                const active = idx === stageIndex;
                return (
                  <div
                    key={step.label}
                    className={`p-3 rounded-2xl border transition-all flex items-center gap-2.5 ${
                      active
                        ? 'bg-mint-soft border-primary/40 text-navy shadow-xs'
                        : done
                          ? 'bg-confirmed-bg/45 border-confirmed/30 text-on-confirmed-bg'
                          : 'bg-surface border-outline text-on-surface-muted'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-confirmed shrink-0" />
                    ) : active ? (
                      <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border-2 border-outline-strong shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-display font-bold truncate">{step.label}</div>
                      <div className="text-[10px] opacity-80 truncate">{step.detail}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Dedicated, centered, relative, isolated, overflow-hidden Uiverse SpeedLoader stage (preserved intact) */}
            <SpeedLoader statusText={stageLabel} />

            {/* Scanning beam around preserved submitted request */}
            {preservedMessage && (
              <DocumentScanner className="p-4 rounded-2xl border border-primary/25 bg-surface">
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span className="font-semibold text-navy">Submitted Request</span>
                  <span className={`inline-flex items-center gap-1 font-semibold ${saveStatusMeta.className}`}>
                    <StatusIcon className="w-3.5 h-3.5" />
                    {saveStatusMeta.label}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-on-surface-muted leading-relaxed whitespace-pre-line line-clamp-6">
                  {preservedMessage}
                </p>
              </DocumentScanner>
            )}

            {/* Incoming skeleton section preview cards */}
            <div className="grid sm:grid-cols-3 gap-2.5" aria-hidden="true">
              {['Confirmed items', 'Unclear phrasing', 'Missing decisions'].map((label) => (
                <div key={label} className="p-3 rounded-xl border border-outline bg-surface/60 space-y-2">
                  <div className="text-[10px] font-semibold text-on-surface-muted">{label}</div>
                  <div className="h-2.5 w-3/4 rounded-md br-shimmer" />
                  <div className="h-2 w-1/2 rounded-md br-shimmer" />
                </div>
              ))}
            </div>

            <p className="text-xs text-on-surface-muted text-center">
              Results open immediately when the server completes and saves your request. No progress is fabricated.
            </p>
          </motion.section>
        )}

        {isError && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="flex flex-col gap-5"
          >
            <div className="p-6 sm:p-8 rounded-3xl bg-surface-card border border-missing/30 shadow-[var(--shadow-soft)] flex flex-col items-start">
              <div className="mb-4">
                <EmptyStateIllustration variant="warning" />
              </div>
              <h1 className="font-display font-bold text-xl sm:text-2xl text-navy">
                {hasCachedResult ? 'Analysis generated, save failed' : 'Analysis could not be completed'}
              </h1>
              <p className="mt-2 text-sm text-on-surface-muted leading-relaxed">
                {analysisState.errorMessage ||
                  'The request could not be completed. Your original client input has been preserved below.'}
              </p>
              {analysisState.errorCode && (
                <p className="mt-2 text-[11px] font-mono text-on-surface-muted">
                  Reference code: {analysisState.errorCode}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <AnimatedButton
                  disabled={isPending}
                  onClick={() => void retryAnalysis()}
                  className="px-5 py-2.5 rounded-xl text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{hasCachedResult ? 'Retry Saving Results' : 'Retry Analysis'}</span>
                </AnimatedButton>
                <AnimatedButton
                  variant="secondary"
                  onClick={() => navigate('analyzer')}
                  className="px-5 py-2.5 rounded-xl text-sm"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Edit Original Input</span>
                </AnimatedButton>
              </div>
            </div>

            {preservedMessage && (
              <div className="p-5 rounded-2xl bg-surface-card border border-outline">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                  <span className="font-semibold text-navy">Preserved Client Request</span>
                  <span className={`inline-flex items-center gap-1 font-semibold ${saveStatusMeta.className}`}>
                    <StatusIcon className="w-3.5 h-3.5" />
                    {saveStatusMeta.label}
                  </span>
                </div>
                <p className="text-sm text-on-surface-muted leading-relaxed whitespace-pre-line">
                  {preservedMessage}
                </p>
              </div>
            )}
          </motion.div>
        )}

        {isIdle && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="p-8 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] text-center flex flex-col items-center gap-4"
          >
            <EmptyStateIllustration variant="document" />
            <h1 className="font-display font-bold text-xl text-navy">
              No analysis is currently running
            </h1>
            <p className="text-sm text-on-surface-muted max-w-md">
              Paste a client email or project note in the Request Analyzer to extract evidence-backed requirements.
            </p>
            <AnimatedButton
              onClick={() => navigate('analyzer')}
              className="px-5 py-2.5 rounded-xl text-sm"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Go to Request Analyzer</span>
            </AnimatedButton>
          </motion.div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
