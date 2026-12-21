import { AlertCircle, RotateCcw, ArrowLeft, XCircle, FilePlus2, CloudCheck, HardDrive, CloudOff } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { ActionButton } from '../components/MotionPrimitives';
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
          <section className="p-6 sm:p-8 rounded-3xl bg-white border border-outline shadow-[var(--shadow-elevated)] flex flex-col gap-5">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface text-xs font-semibold text-on-surface-muted hover:text-navy hover:bg-surface-subtle cursor-pointer shrink-0"
              >
                <XCircle className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>

            {/* Dedicated, centered, relative, isolated, overflow-hidden Uiverse SpeedLoader stage */}
            <SpeedLoader statusText={stageLabel} />

            {preservedMessage && (
              <div className="p-4 rounded-2xl border border-outline bg-surface">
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
              </div>
            )}

            <p className="text-xs text-on-surface-muted text-center">
              Results open immediately when the server completes and saves your request. No progress is fabricated.
            </p>
          </section>
        )}

        {isError && (
          <div className="flex flex-col gap-5">
            <div className="p-6 sm:p-8 rounded-3xl bg-white border border-missing/30 shadow-[var(--shadow-soft)]">
              <div className="w-12 h-12 rounded-2xl bg-missing-bg text-missing flex items-center justify-center mb-4">
                <AlertCircle className="w-6 h-6" />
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
                <ActionButton
                  disabled={isPending}
                  onClick={() => void retryAnalysis()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-semibold hover:bg-primary"
                >
                  <RotateCcw className="w-4 h-4" />
                  {hasCachedResult ? 'Retry Saving Results' : 'Retry Analysis'}
                </ActionButton>
                <ActionButton
                  onClick={() => navigate('analyzer')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-outline text-sm font-semibold text-navy hover:bg-surface-subtle"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Edit Original Input
                </ActionButton>
              </div>
            </div>

            {preservedMessage && (
              <div className="p-5 rounded-2xl bg-white border border-outline">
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
          </div>
        )}

        {isIdle && (
          <div className="p-8 rounded-3xl bg-white border border-outline shadow-[var(--shadow-soft)] text-center flex flex-col items-center gap-4">
            <h1 className="font-display font-bold text-xl text-navy">
              No analysis is currently running
            </h1>
            <p className="text-sm text-on-surface-muted max-w-md">
              Paste a client email or project note in the Request Analyzer to extract evidence-backed requirements.
            </p>
            <ActionButton
              onClick={() => navigate('analyzer')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-dark"
            >
              <FilePlus2 className="w-4 h-4" />
              Go to Request Analyzer
            </ActionButton>
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
