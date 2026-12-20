import { useState } from 'react';
import { ArrowRight, AlertCircle, ShieldAlert, Trash2, Sparkles } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { useApp } from '../context/AppContext';
import { EXAMPLE_REQUESTS } from '../data/seed';
import type { ProjectType } from '../types';

const EXAMPLE_TYPES: ProjectType[] = [
  'Website Development',
  'Mobile Application',
  'E-commerce Platform',
  'Appointment Booking',
  'Custom Dashboard',
];

export function RequestAnalyzerScreen() {
  const { startAnalysis, analysisState, clearAnalysisError, showToast } = useApp();
  const [title, setTitle] = useState(analysisState.pendingInput?.title || '');
  const [projectType, setProjectType] = useState<ProjectType | 'auto'>(
    analysisState.pendingInput?.projectType || 'auto'
  );
  const [message, setMessage] = useState(analysisState.pendingInput?.message || '');
  const [validationError, setValidationError] = useState('');

  const handleLoadExample = (type: ProjectType) => {
    const example = EXAMPLE_REQUESTS[type];
    setTitle(example.title);
    setProjectType(type);
    setMessage(example.message);
    setValidationError('');
    clearAnalysisError();
    showToast(`Loaded "${type}" example request.`, 'info');
  };

  const handleClear = () => {
    setTitle('');
    setProjectType('auto');
    setMessage('');
    setValidationError('');
    clearAnalysisError();
  };

  const handleSubmit = async () => {
    setValidationError('');
    if (message.trim().length < 15) {
      setValidationError('Please paste a client request (at least 15 characters) before starting analysis.');
      return;
    }
    if (message.length > 5000) {
      setValidationError('Request message exceeds the 5,000-character limit.');
      return;
    }
    await startAnalysis({ title, projectType, message });
  };

  return (
    <WorkspaceLayout breadcrumb="New Project">
      <div className="max-w-4xl mx-auto flex flex-col gap-6 br-fade-up">
        <div>
          <div className="text-xs font-semibold text-primary mb-1">Guest Mode Ready</div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-on-surface tracking-tight">
            Analyze a Client Request
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-on-surface-muted">
            Paste an email, chat message, or project note below. No additional fields are required to start analysis.
          </p>
        </div>

        {/* Example Loader */}
        <div className="p-4 sm:p-5 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-on-surface">Load an illustrative example</span>
            <button
              type="button"
              onClick={() => handleLoadExample('Appointment Booking')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Load Clinic Example
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleLoadExample(type)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  projectType === type && message === EXAMPLE_REQUESTS[type].message
                    ? 'bg-mint-accent/70 border-primary text-on-mint-accent font-semibold'
                    : 'bg-surface border-outline text-on-surface-muted hover:text-on-surface hover:border-outline-strong'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Main Analyzer Form */}
        <div className="p-5 sm:p-6 rounded-2xl bg-surface-card border border-outline flex flex-col gap-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="req-title" className="block text-sm font-medium text-on-surface mb-1.5">
                Project Title <span className="text-on-surface-muted font-normal">(optional)</span>
              </label>
              <input
                id="req-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Northstar Clinic Booking Portal"
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-teal focus:border-primary-teal"
              />
            </div>

            <div>
              <label htmlFor="req-type" className="block text-sm font-medium text-on-surface mb-1.5">
                Project Type <span className="text-on-surface-muted font-normal">(optional)</span>
              </label>
              <select
                id="req-type"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value as ProjectType | 'auto')}
                className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-teal focus:border-primary-teal"
              >
                <option value="auto">Auto-detect from request</option>
                {EXAMPLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="req-message" className="text-sm font-medium text-on-surface">
                Client Request Message
              </label>
              <span
                className={`text-xs tabular-nums ${
                  message.length > 5000 ? 'text-missing font-semibold' : 'text-on-surface-muted'
                }`}
              >
                {message.length.toLocaleString()} / 5,000 characters
              </span>
            </div>
            <textarea
              id="req-message"
              rows={9}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (validationError) setValidationError('');
              }}
              placeholder="Paste the client's email, chat message, or discovery notes here..."
              className={`w-full rounded-xl border bg-surface px-4 py-3 text-sm leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary-teal ${
                validationError ? 'border-missing' : 'border-outline'
              }`}
            />
            {validationError && (
              <p className="mt-2 text-xs text-missing flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {validationError}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-unclear-bg/50 border border-unclear/25 flex items-start gap-2.5 text-xs text-on-unclear-bg">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-unclear" />
            <span>
              <strong>Privacy notice:</strong> Remove confidential personal data, passwords, API keys, or sensitive
              financial details before submitting a request for AI analysis.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Clear Input
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold hover:bg-primary-teal transition-colors cursor-pointer shadow-xs"
            >
              <Sparkles className="w-4 h-4" />
              Analyze Request
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
