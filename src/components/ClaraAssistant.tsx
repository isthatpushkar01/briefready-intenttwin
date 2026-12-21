import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  RotateCcw,
  Minimize2,
  X,
  MessageSquare,
  Send,
  CheckCircle2,
  SkipForward,
  HelpCircle,
  BookOpenCheck,
  Hand,
  AlertCircle,
  Sparkles,
  Power,
  Pause,
  Play,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { ClaraOrb } from './ClaraOrb';
import { useVoice } from '../context/VoiceContext';
import { useApp } from '../context/AppContext';

export function ClaraAssistant() {
  const { user, activeProject } = useApp();
  const {
    capabilities,
    activeProviderLabel,
    preferences,
    isOpen,
    isMinimized,
    mode,
    claraState,
    statusMessage,
    errorMessage,
    textMode,
    setTextMode,
    isMuted,
    toggleMute,
    isSpeechPaused,
    liveTranscript,
    isLiveDictating,
    audioLevel,
    audioBins,
    messages,
    canReplay,
    openClara,
    closeClara,
    minimizeClara,
    endConversation,
    openInNewTab,
    startListeningTurn,
    stopListeningAndSend,
    cancelListening,
    interruptSpeech,
    pauseSpeech,
    resumeSpeech,
    replayLastResponse,
    sendTextTurn,
    skipCurrentQuestion,
    markDontKnowYet,
    confirmProposedDecision,
    dismissProposedDecision,
  } = useVoice();

  const [textDraft, setTextDraft] = useState('');
  const [editingDecisionId, setEditingDecisionId] = useState<string | null>(null);
  const [decisionDraft, setDecisionDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isOpen, liveTranscript]);

  if (!user || !preferences.enableAssistant) return null;

  const totalQuestions = activeProject?.clarifications.length || 0;
  const answeredQuestions = activeProject?.clarifications.filter((q) => q.answered).length || 0;
  const openQuestions = totalQuestions - answeredQuestions;

  const handleSendText = async () => {
    const clean = textDraft.trim();
    if (!clean) return;
    setTextDraft('');
    await sendTextTurn(clean, !textMode);
  };

  const panelVisible = isOpen && !isMinimized;
  const showOpenTabLink = Boolean(
    capabilities.inIframe && errorMessage && /permission|denied|microphone|tab/i.test(errorMessage)
  );

  return (
    <>
      {/* Floating Clara launcher button (clears mobile bottom nav cleanly) */}
      {!panelVisible && (
        <motion.button
          type="button"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => openClara({ mode: 'assistant', greet: true })}
          aria-label="Open Clara AI Briefing Assistant"
          className="no-print fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 group flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-navy text-white border border-primary/40 shadow-[0_12px_32px_rgba(13,27,42,0.28)] cursor-pointer"
        >
          <span className="relative w-9 h-9 rounded-full bg-gradient-to-br from-primary via-teal-400 to-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
            {claraState === 'speaking' || claraState === 'listening' ? (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-navy animate-pulse" />
            ) : null}
          </span>
          <div className="text-left leading-tight">
            <div className="font-display font-bold text-xs">Clara</div>
            <div className="text-[10px] text-white/75">
              {openQuestions > 0 ? `${openQuestions} open` : 'Voice Assistant'}
            </div>
          </div>
        </motion.button>
      )}

      {/* Desktop floating panel / Mobile bottom sheet */}
      <AnimatePresence>
        {panelVisible && (
          <motion.section
            role="dialog"
            aria-label="Clara — Your AI Briefing Assistant"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="no-print fixed inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-6 sm:right-6 z-50 w-full sm:w-[400px] max-h-[85vh] sm:max-h-[680px] rounded-t-3xl sm:rounded-3xl bg-surface-card border border-outline shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <header className="px-4 py-3.5 border-b border-outline bg-surface flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-sm text-navy">Clara</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-mint-soft text-on-mint-accent capitalize">
                    {mode}
                  </span>
                </div>
                <p className="text-[11px] text-on-surface-muted truncate">
                  Your AI Briefing Assistant
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleMute}
                  title={isMuted ? 'Unmute Clara' : 'Mute Clara'}
                  aria-label={isMuted ? 'Unmute Clara' : 'Mute Clara'}
                  className="p-2 rounded-lg text-on-surface-muted hover:text-navy hover:bg-surface-subtle cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-4 h-4 text-missing" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setTextMode(!textMode)}
                  title={textMode ? 'Switch to Voice mode' : 'Switch to Text mode'}
                  aria-label={textMode ? 'Switch to Voice mode' : 'Switch to Text mode'}
                  className={`p-2 rounded-lg cursor-pointer ${
                    textMode ? 'bg-primary/12 text-primary' : 'text-on-surface-muted hover:text-navy hover:bg-surface-subtle'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={minimizeClara}
                  title="Minimize Clara"
                  aria-label="Minimize Clara"
                  className="p-2 rounded-lg text-on-surface-muted hover:text-navy hover:bg-surface-subtle cursor-pointer"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={endConversation}
                  title="End Conversation"
                  aria-label="End Conversation"
                  className="p-2 rounded-lg text-on-surface-muted hover:text-missing hover:bg-missing-bg/60 cursor-pointer"
                >
                  <Power className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Real progress bar when active project has clarifications */}
            {activeProject && totalQuestions > 0 && (
              <div className="px-4 py-2 bg-mint-tint/40 border-b border-outline/80 flex items-center justify-between gap-3 text-[11px] shrink-0">
                <span className="font-semibold text-navy tabular-nums">
                  {answeredQuestions} of {totalQuestions} clarification questions answered
                </span>
                <div className="w-24 h-1.5 rounded-full bg-outline overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${Math.round((answeredQuestions / totalQuestions) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Orb & Status */}
            <div className="px-4 pt-4 pb-2.5 flex flex-col items-center gap-1 border-b border-outline/60 shrink-0 bg-gradient-to-b from-surface to-surface-card">
              <ClaraOrb state={claraState} audioLevel={audioLevel} audioBins={audioBins} size="md" />
              <div className="text-xs font-semibold text-navy">{statusMessage}</div>
              <div className="text-[10px] font-medium text-on-surface-muted">
                {textMode ? 'Text mode active' : activeProviderLabel}
                {isLiveDictating ? ' · Live Dictation' : ''}
              </div>
            </div>

            {/* Conversation Transcript */}
            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3 min-h-[160px]">
              {messages.length === 0 ? (
                <div className="text-center text-xs text-on-surface-muted py-6 leading-relaxed">
                  Tap the microphone below or type a message to begin. Clara will never invent requirements or approve decisions without your confirmation.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-navy text-white rounded-br-sm'
                          : 'bg-surface border border-outline text-navy rounded-bl-sm'
                      }`}
                    >
                      {m.text}
                    </div>

                    {/* Explicit confirmation card for proposed decisions */}
                    {m.proposedDecision && (
                      <div className="w-[92%] p-3 rounded-2xl bg-mint-soft/75 border border-primary/40 flex flex-col gap-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-navy">
                            {m.confirmed ? 'Saved Decision' : 'Confirm Proposed Decision'}
                          </span>
                          {m.confirmed && <CheckCircle2 className="w-4 h-4 text-confirmed" />}
                        </div>
                        {editingDecisionId === m.id ? (
                          <textarea
                            rows={2}
                            value={decisionDraft}
                            onChange={(e) => setDecisionDraft(e.target.value)}
                            className="w-full rounded-lg border border-primary bg-surface-card px-2.5 py-1.5 text-xs text-navy"
                          />
                        ) : (
                          <p className="text-navy leading-snug">{m.proposedDecision}</p>
                        )}
                        {!m.confirmed && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const text = editingDecisionId === m.id ? decisionDraft : m.proposedDecision;
                                setEditingDecisionId(null);
                                void confirmProposedDecision(m.id, text);
                              }}
                              className="px-3 py-1 rounded-lg bg-primary text-white text-[11px] font-semibold hover:bg-primary-dark cursor-pointer"
                            >
                              Confirm &amp; Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingDecisionId === m.id) {
                                  setEditingDecisionId(null);
                                } else {
                                  setEditingDecisionId(m.id);
                                  setDecisionDraft(m.proposedDecision || '');
                                }
                              }}
                              className="px-2.5 py-1 rounded-lg bg-surface-card border border-outline text-navy text-[11px] font-semibold cursor-pointer"
                            >
                              {editingDecisionId === m.id ? 'Cancel Edit' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => dismissProposedDecision(m.id)}
                              className="px-2 py-1 text-[11px] text-on-surface-muted hover:text-navy cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick reply chips */}
                    {m.role === 'assistant' && m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-w-[92%]">
                        {m.suggestedFollowUps.map((chip, cIdx) => (
                          <button
                            key={cIdx}
                            type="button"
                            onClick={() => void sendTextTurn(chip, !textMode)}
                            className="px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-mint-soft text-[10px] font-semibold text-navy border border-outline cursor-pointer"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {/* Live interim speech transcript preview */}
              {liveTranscript && (
                <div className="flex flex-col items-end">
                  <div className="max-w-[88%] px-3.5 py-2 rounded-2xl rounded-br-sm border border-dashed border-primary/50 bg-mint-tint/45 text-xs text-navy italic">
                    {liveTranscript}
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="p-2.5 rounded-xl bg-missing-bg border border-missing/30 text-on-missing-bg text-[11px] flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-missing" />
                    <span className="leading-snug">{errorMessage}</span>
                  </div>
                  {showOpenTabLink && (
                    <button
                      type="button"
                      onClick={openInNewTab}
                      className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-outline text-[10px] font-semibold text-navy hover:border-primary cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" /> Open in separate tab
                    </button>
                  )}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick actions row */}
            {activeProject && (
              <div className="px-3 py-1.5 border-t border-outline/60 bg-surface flex items-center gap-1.5 overflow-x-auto shrink-0">
                <button
                  type="button"
                  onClick={() => void skipCurrentQuestion()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-outline text-[10px] font-semibold text-navy hover:bg-surface-subtle whitespace-nowrap cursor-pointer"
                >
                  <SkipForward className="w-3 h-3" /> Skip
                </button>
                <button
                  type="button"
                  onClick={() => void markDontKnowYet()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-outline text-[10px] font-semibold text-navy hover:bg-surface-subtle whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3" /> I don&apos;t know yet
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openClara({
                      mode: 'readback',
                      autoPrompt:
                        'Please read back my confirmed project requirements, key deliverables, any explicitly stated deadlines or budgets, and list what is still unconfirmed.',
                    })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-outline text-[10px] font-semibold text-navy hover:bg-surface-subtle whitespace-nowrap cursor-pointer"
                >
                  <BookOpenCheck className="w-3 h-3" /> Read Back
                </button>
              </div>
            )}

            {/* Controls + Text Input */}
            <div className="p-3 border-t border-outline bg-surface-card flex flex-col gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {claraState === 'listening' ? (
                  <>
                    <button
                      type="button"
                      onClick={cancelListening}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-outline text-xs font-semibold text-on-surface-muted hover:text-navy cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={stopListeningAndSend}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-missing text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" /> Stop &amp; Send
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void startListeningTurn({ useLiveDictation: false })}
                      disabled={claraState === 'processing' || claraState === 'connecting'}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      Speak to Clara
                    </button>
                    {capabilities.speechRecognition && claraState !== 'speaking' && !isSpeechPaused && (
                      <button
                        type="button"
                        onClick={() => void startListeningTurn({ useLiveDictation: true })}
                        disabled={claraState === 'processing' || claraState === 'connecting'}
                        title="Live browser dictation"
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-outline text-xs font-semibold text-navy hover:border-primary/50 hover:text-primary disabled:opacity-50 cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5" /> Live
                      </button>
                    )}
                    {claraState === 'speaking' && (
                      <>
                        <button
                          type="button"
                          onClick={pauseSpeech}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" /> Pause
                        </button>
                        <button
                          type="button"
                          onClick={interruptSpeech}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-unclear-bg text-on-unclear-bg text-xs font-semibold cursor-pointer"
                        >
                          <Hand className="w-3.5 h-3.5" /> Stop
                        </button>
                      </>
                    )}
                    {isSpeechPaused && (
                      <>
                        <button
                          type="button"
                          onClick={resumeSpeech}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-primary/15 text-primary text-xs font-semibold cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" /> Resume
                        </button>
                        <button
                          type="button"
                          onClick={interruptSpeech}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-outline text-xs font-semibold text-navy cursor-pointer"
                        >
                          Stop
                        </button>
                      </>
                    )}
                    {canReplay && claraState !== 'speaking' && !isSpeechPaused && (
                      <button
                        type="button"
                        onClick={() => void replayLastResponse()}
                        title="Replay last response"
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-outline text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Replay
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendText();
                    }
                  }}
                  placeholder="Or type your message to Clara..."
                  className="flex-1 rounded-xl border border-outline bg-surface px-3 py-2 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-primary/35"
                />
                <button
                  type="button"
                  disabled={!textDraft.trim() || claraState === 'processing'}
                  onClick={() => void handleSendText()}
                  aria-label="Send message to Clara"
                  className="p-2 rounded-xl bg-navy text-white hover:bg-primary disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={closeClara}
                className="sr-only"
              >
                Close panel
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}
