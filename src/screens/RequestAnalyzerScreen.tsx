import { useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  ShieldAlert,
  Trash2,
  Sparkles,
  ClipboardPaste,
  Keyboard,
  Mic,
  UploadCloud,
  Globe,
  FileText,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { AnimatedButton, SPRING_GENTLE } from '../components/MotionPrimitives';
import { VoiceRecorderCard } from '../components/VoiceRecorderCard';
import { AudioUploadCard } from '../components/AudioUploadCard';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { saveVoiceTranscript } from '../lib/firestoreRepo';
import { EXAMPLE_REQUESTS } from '../data/seed';
import type { ProjectType, SpeakerSegment, VoiceLanguage } from '../types';

const EXAMPLE_TYPES: Array<{ id: ProjectType; label: string }> = [
  { id: 'Website Development', label: 'Website development' },
  { id: 'Mobile Application', label: 'Mobile application' },
  { id: 'E-commerce Platform', label: 'E-commerce platform' },
  { id: 'UI/UX Design', label: 'UI/UX design' },
  { id: 'Custom Dashboard', label: 'Business dashboard' },
  { id: 'Appointment Booking', label: 'Appointment booking' },
];

type InputMode = 'type' | 'record' | 'upload';

export function RequestAnalyzerScreen() {
  const { user, startAnalysis, analysisState, clearAnalysisError, showToast } = useApp();
  const { preferences } = useVoice();

  const [inputMode, setInputMode] = useState<InputMode>('type');
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>(preferences.language || 'en');
  const [title, setTitle] = useState(analysisState.pendingInput?.title || '');
  const [projectType, setProjectType] = useState<ProjectType | 'auto'>(
    analysisState.pendingInput?.projectType || 'auto'
  );
  const [message, setMessage] = useState(analysisState.pendingInput?.message || '');
  const [originalTranscript, setOriginalTranscript] = useState<string | null>(null);
  const [transcriptSource, setTranscriptSource] = useState<'recording' | 'upload' | null>(null);
  const [transcriptMeta, setTranscriptMeta] = useState<{
    speakers: SpeakerSegment[];
    durationSec: number;
    mimeType: string;
    fileName: string;
    languageCode: string;
  } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLoadExample = (type: ProjectType) => {
    const example = EXAMPLE_REQUESTS[type];
    setTitle(example.title);
    setProjectType(type);
    setMessage(example.message);
    setOriginalTranscript(null);
    setTranscriptSource(null);
    setTranscriptMeta(null);
    setInputMode('type');
    setValidationError('');
    clearAnalysisError();
    showToast(`Loaded illustrative "${type}" sample.`, 'info');
  };

  const handleTranscribed = (
    source: 'recording' | 'upload',
    res: {
      originalText: string;
      speakers: SpeakerSegment[];
      durationSec: number;
      mimeType: string;
      fileName: string;
      languageCode: string;
    }
  ) => {
    setOriginalTranscript(res.originalText);
    setTranscriptSource(source);
    setTranscriptMeta({
      speakers: res.speakers,
      durationSec: res.durationSec,
      mimeType: res.mimeType,
      fileName: res.fileName,
      languageCode: res.languageCode,
    });
    setMessage(res.originalText.slice(0, 5000));
    setValidationError('');
    showToast('Transcript ready — please review and edit if needed before analyzing.');
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        showToast('Clipboard is empty.', 'info');
        return;
      }
      setMessage(text.slice(0, 5000));
      setValidationError('');
      showToast('Pasted from clipboard.');
    } catch {
      showToast('Clipboard access blocked — paste directly with Ctrl/Cmd + V.', 'info');
    }
  };

  const handleClear = () => {
    setTitle('');
    setProjectType('auto');
    setMessage('');
    setOriginalTranscript(null);
    setTranscriptSource(null);
    setTranscriptMeta(null);
    setShowOriginal(false);
    setValidationError('');
    clearAnalysisError(true);
  };

  const isAnalyzing = submitting || analysisState.status === 'processing';

  const handleSubmit = async () => {
    if (isAnalyzing) return;
    setValidationError('');
    if (message.trim().length < 15) {
      setValidationError('Please enter or transcribe a client request (at least 15 characters) before starting analysis.');
      return;
    }
    if (message.length > 5000) {
      setValidationError('Request message exceeds the 5,000-character limit.');
      return;
    }
    setSubmitting(true);
    try {
      // Save approved voice transcript preserving original separately from edited text
      if (user?.uid && originalTranscript && transcriptSource && transcriptMeta) {
        void saveVoiceTranscript({
          userId: user.uid,
          projectId: '',
          source: transcriptSource,
          language: transcriptMeta.languageCode || voiceLang,
          originalTranscript,
          editedTranscript: message.trim(),
          fileName: transcriptMeta.fileName,
          mimeType: transcriptMeta.mimeType,
          durationSec: transcriptMeta.durationSec,
          speakers: transcriptMeta.speakers,
        }).catch(() => {});
      }
      await startAnalysis({ title, projectType, message });
    } finally {
      setSubmitting(false);
    }
  };

  const charPct = Math.min(100, Math.round((message.length / 5000) * 100));

  return (
    <WorkspaceLayout breadcrumb="New Project">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div>
          <div className="text-xs font-display font-bold text-primary mb-1">
            AI Requirement Analyzer · Text, Voice &amp; Audio Upload
          </div>
          <h1 className="font-display font-extrabold text-[clamp(1.75rem,3.4vw,2.4rem)] text-navy tracking-tight">
            What does your client need?
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-on-surface-muted max-w-2xl">
            Paste a message, record your client&apos;s brief live, or upload a call recording. Review your transcript before BriefReady extracts evidence-backed requirements.
          </p>
        </div>

        {/* Sample Selector */}
        <div className="p-4 sm:p-5 rounded-2xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-display font-bold text-navy">
              Illustrative Sample Requests
            </span>
            <span className="text-[11px] text-on-surface-muted">
              Clearly labelled demo inputs — or use your own text/voice below
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_TYPES.map((item) => {
              const active = projectType === item.id && message === EXAMPLE_REQUESTS[item.id].message;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLoadExample(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-navy text-white border-navy shadow-xs'
                      : 'bg-surface border-outline text-on-surface-muted hover:text-navy hover:border-primary/40'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Gradient Border Input Frame */}
        <div className="p-[1.5px] rounded-3xl br-gradient-border shadow-[var(--shadow-elevated)]">
          <div className="p-5 sm:p-7 rounded-[22px] bg-surface-card flex flex-col gap-5">
            {/* Segmented Mode Control + Language selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-2xl bg-surface border border-outline">
                {[
                  { id: 'type' as InputMode, label: 'Type Requirements', icon: Keyboard },
                  { id: 'record' as InputMode, label: 'Record Voice', icon: Mic },
                  { id: 'upload' as InputMode, label: 'Upload Audio', icon: UploadCloud },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = inputMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInputMode(tab.id)}
                      className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-on-surface-muted hover:text-navy'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="analyzer-mode-pill"
                          transition={SPRING_GENTLE}
                          className="absolute inset-0 rounded-xl bg-navy shadow-xs"
                        />
                      )}
                      <Icon className="relative z-10 w-3.5 h-3.5" />
                      <span className="relative z-10 hidden sm:inline">{tab.label}</span>
                      <span className="relative z-10 sm:hidden">{tab.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>

              {inputMode !== 'type' && (
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-muted">
                  <Globe className="w-3.5 h-3.5 text-primary" />
                  <select
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value as VoiceLanguage)}
                    aria-label="Transcription language"
                    className="rounded-xl border border-outline bg-surface px-2.5 py-1.5 text-xs font-semibold text-navy"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="hinglish">Hinglish (Mixed)</option>
                  </select>
                </label>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="req-title" className="block text-xs font-semibold text-navy mb-1.5">
                  Project Title <span className="text-on-surface-muted font-normal">(optional)</span>
                </label>
                <input
                  id="req-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Northstar Clinic Booking Portal"
                  className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/35 focus:border-primary transition-all"
                />
              </div>

              <div>
                <label htmlFor="req-type" className="block text-xs font-semibold text-navy mb-1.5">
                  Project Category <span className="text-on-surface-muted font-normal">(optional)</span>
                </label>
                <select
                  id="req-type"
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value as ProjectType | 'auto')}
                  className="w-full rounded-xl border border-outline bg-surface px-3.5 py-2.5 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-primary/35 focus:border-primary"
                >
                  <option value="auto">Auto-detect from request</option>
                  {EXAMPLE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {inputMode === 'record' && (
              <VoiceRecorderCard
                language={voiceLang}
                onTranscribed={(res) => handleTranscribed('recording', res)}
              />
            )}

            {inputMode === 'upload' && (
              <AudioUploadCard
                language={voiceLang}
                onTranscribed={(res) => handleTranscribed('upload', res)}
              />
            )}

            {/* Review & Edit Request Message (always visible so voice/upload transcripts are reviewed before Analyze) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="req-message" className="text-xs font-semibold text-navy">
                  {originalTranscript ? 'Reviewed Transcript (editable before analysis)' : 'Client Request Message'}
                </label>
                <div className="flex items-center gap-3">
                  {originalTranscript && (
                    <button
                      type="button"
                      onClick={() => setShowOriginal((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {showOriginal ? 'Hide original' : 'View original transcript'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handlePasteClipboard()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    Paste
                  </button>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      message.length > 5000 ? 'text-missing font-bold' : 'text-on-surface-muted'
                    }`}
                  >
                    {message.length.toLocaleString()} / 5,000
                  </span>
                </div>
              </div>

              {showOriginal && originalTranscript && (
                <div className="mb-2.5 p-3.5 rounded-xl bg-mint-tint/40 border border-mint-accent/60 text-xs text-navy leading-relaxed">
                  <div className="font-display font-bold text-primary mb-1">
                    Original Unedited Transcript (preserved)
                  </div>
                  {originalTranscript}
                </div>
              )}

              <textarea
                id="req-message"
                rows={9}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (validationError) setValidationError('');
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
                placeholder={
                  inputMode === 'type'
                    ? "Paste the client's email, chat message, or discovery notes here... (Ctrl/Cmd + Enter to analyze)"
                    : 'Your transcribed text will appear here for review before analysis...'
                }
                className={`w-full rounded-2xl border bg-surface px-4 py-3.5 text-sm leading-relaxed text-navy focus:outline-none focus:ring-2 focus:ring-primary/35 resize-y transition-all ${
                  validationError ? 'border-missing' : 'border-outline focus:border-primary'
                }`}
              />

              {/* Subtle animated character bar */}
              <div className="mt-2 h-1 w-full rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    message.length > 4800 ? 'bg-unclear' : 'bg-primary'
                  }`}
                  style={{ width: `${charPct}%` }}
                />
              </div>

              {validationError && (
                <p className="mt-2 text-xs text-missing flex items-center gap-1.5 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {validationError}
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-unclear-bg/45 border border-unclear/25 flex items-start gap-2.5 text-xs text-on-unclear-bg">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-unclear" />
              <span>
                <strong>Privacy notice:</strong> Remove confidential personal data, passwords, API keys, or sensitive financial details before submitting a request or recording for AI analysis.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-on-surface-muted hover:text-navy hover:bg-surface-subtle transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Clear Input
              </button>

              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-[11px] font-mono text-on-surface-muted">
                  ⌘ / Ctrl + Enter
                </span>
                <AnimatedButton
                  loading={isAnalyzing}
                  onClick={() => void handleSubmit()}
                  className="group px-6 py-3 rounded-2xl text-sm"
                >
                  {!isAnalyzing && <Sparkles className="w-4 h-4" />}
                  <span>{isAnalyzing ? 'Analyzing Request...' : 'Analyze Request'}</span>
                  {!isAnalyzing && (
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  )}
                </AnimatedButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
}

