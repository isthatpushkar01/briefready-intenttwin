import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { useApp } from './AppContext';
import {
  createVoiceSession,
  DEFAULT_VOICE_PREFERENCES,
  endVoiceSession,
  fetchVoicePreferences,
  saveVoiceMessage,
  saveVoicePreferences,
} from '../lib/firestoreRepo';
import {
  createAudioLevelMonitor,
  extensionForMime,
  getSupportedAudioMimeType,
  isRecordingSupported,
  mapMicError,
  stopMediaStream,
} from '../lib/audioUtils';
import {
  confirmAnswerApi,
  fetchVoiceHealth,
  sendClaraClarifyTurn,
  transcribeAudioFile,
} from '../lib/voiceApi';
import {
  BrowserSpeechRecognitionController,
  BrowserSpeechSynthesisController,
  detectBrowserVoiceCapabilities,
  loadBrowserVoicesAsync,
  localeForVoiceLanguage,
  mapSystemVoices,
  openAppInNewTab,
  readRawSystemVoices,
  type BrowserVoiceCapabilities,
} from '../lib/voiceProvider';
import type {
  BrowserVoiceOption,
  ClaraState,
  VoiceHealthStatus,
  VoicePreferences,
  VoiceSessionMode,
} from '../types';

export interface ClaraChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: number;
  proposedDecision?: string;
  relatedReqId?: string;
  relatedClarificationId?: string;
  confirmed?: boolean;
  suggestedFollowUps?: string[];
}

interface VoiceContextValue {
  health: VoiceHealthStatus;
  capabilities: BrowserVoiceCapabilities;
  availableVoices: BrowserVoiceOption[];
  refreshBrowserVoices: () => Promise<BrowserVoiceOption[]>;
  activeProviderLabel: string;
  preferences: VoicePreferences;
  updatePreferences: (patch: Partial<VoicePreferences>) => Promise<void>;

  isOpen: boolean;
  isMinimized: boolean;
  mode: VoiceSessionMode;
  claraState: ClaraState;
  statusMessage: string;
  errorMessage: string | null;
  textMode: boolean;
  setTextMode: (v: boolean) => void;
  isMuted: boolean;
  toggleMute: () => void;
  isSpeechPaused: boolean;
  liveTranscript: string;
  isLiveDictating: boolean;

  audioLevel: number;
  audioBins: number[];
  messages: ClaraChatMessage[];
  canReplay: boolean;
  activeClarificationIndex: number;

  openClara: (opts?: { mode?: VoiceSessionMode; autoPrompt?: string; greet?: boolean }) => void;
  closeClara: () => void;
  minimizeClara: () => void;
  endConversation: () => void;
  openInNewTab: () => void;

  startListeningTurn: (opts?: { useLiveDictation?: boolean }) => Promise<void>;
  stopListeningAndSend: () => void;
  cancelListening: () => void;
  interruptSpeech: () => void;
  pauseSpeech: () => void;
  resumeSpeech: () => void;
  replayLastResponse: () => Promise<void>;
  sendTextTurn: (text: string, speakReply?: boolean) => Promise<void>;
  skipCurrentQuestion: () => Promise<void>;
  markDontKnowYet: () => Promise<void>;
  confirmProposedDecision: (msgId: string, editedText?: string) => Promise<void>;
  dismissProposedDecision: (msgId: string) => void;
  speakTextOnce: (text: string, quality?: 'interactive' | 'narration') => Promise<void>;

  // Global mic conflict guard so inline recorders & Clara never capture simultaneously
  activeMicOwner: string | null;
  claimMicOwner: (owner: string) => boolean;
  releaseMicOwner: (owner: string) => void;
  stopAllAudioPlayback: () => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

const INITIAL_HEALTH: VoiceHealthStatus = {
  geminiConfigured: false,
  geminiTranscriptionAvailable: false,
  geminiConversationAvailable: false,
  geminiSummaryAvailable: false,
  elevenLabsConfigured: false,
  agentConfigured: false,
  defaultVoiceConfigured: false,
  defaultPipeline: 'browser-voice-only',
  sttProvider: 'browser-only',
  ttsDefaultProvider: 'browser',
};

export function VoiceProvider({ children }: { children: ReactNode }) {
  const { user, activeProject, route, answerClarification, showToast } = useApp();

  const [health, setHealth] = useState<VoiceHealthStatus>(INITIAL_HEALTH);
  const [capabilities, setCapabilities] = useState<BrowserVoiceCapabilities>(() =>
    detectBrowserVoiceCapabilities()
  );
  const [availableVoices, setAvailableVoices] = useState<BrowserVoiceOption[]>([]);

  const [preferences, setPreferences] = useState<VoicePreferences>(() =>
    DEFAULT_VOICE_PREFERENCES(user?.uid || 'anon')
  );

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [mode, setMode] = useState<VoiceSessionMode>('assistant');
  const [claraState, setClaraState] = useState<ClaraState>('idle');
  const [statusMessage, setStatusMessage] = useState('Ready when you are');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [textMode, setTextMode] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [isLiveDictating, setIsLiveDictating] = useState(false);

  const [audioLevel, setAudioLevel] = useState(0);
  const [audioBins, setAudioBins] = useState<number[]>([]);
  const [messages, setMessages] = useState<ClaraChatMessage[]>([]);
  const [canReplay, setCanReplay] = useState(false);
  const [activeMicOwner, setActiveMicOwner] = useState<string | null>(null);
  const [activeClarificationIndex, setActiveClarificationIndex] = useState(0);

  const sessionIdRef = useRef<string | null>(null);
  const ttsRef = useRef<BrowserSpeechSynthesisController>(new BrowserSpeechSynthesisController());
  const sttLiveRef = useRef<BrowserSpeechRecognitionController>(new BrowserSpeechRecognitionController());
  const lastSpokenTextRef = useRef<string>('');
  const liveTranscriptRef = useRef<string>('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopMonitorRef = useRef<(() => void) | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cancelledRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  // Load health status & browser voice capabilities
  useEffect(() => {
    setCapabilities(detectBrowserVoiceCapabilities());
    void fetchVoiceHealth().then(setHealth);
  }, []);

  // Load real browser system voices asynchronously and listen for voiceschanged
  const refreshBrowserVoices = useCallback(async (): Promise<BrowserVoiceOption[]> => {
    const loaded = await loadBrowserVoicesAsync(1500);
    setAvailableVoices(loaded);
    return loaded;
  }, []);

  useEffect(() => {
    void refreshBrowserVoices();
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const handleChanged = () => {
      setAvailableVoices(mapSystemVoices(readRawSystemVoices()));
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handleChanged);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', handleChanged);
    };
  }, [refreshBrowserVoices]);

  // Load user voice preferences when authenticated
  useEffect(() => {
    if (!user?.uid) {
      setPreferences(DEFAULT_VOICE_PREFERENCES('anon'));
      return;
    }
    let active = true;
    void fetchVoicePreferences(user.uid)
      .then((prefs) => {
        if (active) setPreferences(prefs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const activeProviderLabel = useMemo(() => {
    if (health.geminiTranscriptionAvailable || health.geminiConfigured) {
      return 'Gemini + Browser Voice';
    }
    if (capabilities.speechSynthesis || capabilities.speechRecognition) {
      return 'Browser Voice';
    }
    return 'Text Mode';
  }, [health.geminiTranscriptionAvailable, health.geminiConfigured, capabilities.speechSynthesis, capabilities.speechRecognition]);

  const stopAllAudioPlayback = useCallback(() => {
    ttsRef.current.stop();
    setIsSpeechPaused(false);
    setAudioLevel(0);
    setAudioBins([]);
    setClaraState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const releaseMicResources = useCallback(() => {
    if (sttLiveRef.current.isActive()) {
      sttLiveRef.current.abort();
    }
    setIsLiveDictating(false);
    if (stopMonitorRef.current) {
      stopMonitorRef.current();
      stopMonitorRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    recorderRef.current = null;
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    chunksRef.current = [];
    setAudioLevel(0);
    setAudioBins([]);
    setActiveMicOwner((curr) => (curr === 'clara' ? null : curr));
  }, []);

  // Clean up mic & audio on logout
  useEffect(() => {
    if (!user) {
      releaseMicResources();
      stopAllAudioPlayback();
      setIsOpen(false);
      setMessages([]);
      setLiveTranscript('');
      liveTranscriptRef.current = '';
      if (sessionIdRef.current) {
        void endVoiceSession(sessionIdRef.current, 'ended');
        sessionIdRef.current = null;
      }
    }
  }, [user, releaseMicResources, stopAllAudioPlayback]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      releaseMicResources();
      stopAllAudioPlayback();
    };
  }, [releaseMicResources, stopAllAudioPlayback]);

  // Stop listening cleanly when navigating away mid-recording
  useEffect(() => {
    if (claraState === 'listening') {
      cancelledRef.current = true;
      releaseMicResources();
      setClaraState('paused');
      setStatusMessage('Listening paused after switching pages');
    }
  }, [route]);

  const claimMicOwner = useCallback(
    (owner: string) => {
      if (activeMicOwner && activeMicOwner !== owner) {
        showToast('Finish or stop the active recording before starting another.', 'info');
        return false;
      }
      // Never allow TTS to play while capturing microphone input
      stopAllAudioPlayback();
      setActiveMicOwner(owner);
      return true;
    },
    [activeMicOwner, stopAllAudioPlayback, showToast]
  );

  const releaseMicOwner = useCallback((owner: string) => {
    setActiveMicOwner((curr) => (curr === owner ? null : curr));
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<VoicePreferences>) => {
      if (!user?.uid) return;
      const updated = await saveVoicePreferences(user.uid, patch);
      setPreferences(updated);
    },
    [user?.uid]
  );

  const appendMessage = useCallback(
    (msg: Omit<ClaraChatMessage, 'id' | 'timestamp'>): ClaraChatMessage => {
      const full: ClaraChatMessage = {
        ...msg,
        id: `cm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev.slice(-40), full]);
      if (user?.uid && sessionIdRef.current) {
        void saveVoiceMessage({
          sessionId: sessionIdRef.current,
          userId: user.uid,
          projectId: activeProject?.id || '',
          role: full.role,
          text: full.text,
          language: preferences.language,
          relatedReqId: full.relatedReqId,
          proposedDecision: full.proposedDecision,
          confirmed: full.confirmed,
        }).catch(() => {});
      }
      return full;
    },
    [user?.uid, activeProject?.id, preferences.language]
  );

  const speakWithBrowser = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      if (!capabilities.speechSynthesis) {
        setClaraState('idle');
        setStatusMessage('Reply shown in text (browser speech playback unavailable)');
        return;
      }
      // Always stop active microphone capture before speaking
      if (activeMicOwner === 'clara') {
        releaseMicResources();
      }
      stopAllAudioPlayback();
      lastSpokenTextRef.current = clean;
      setCanReplay(true);
      setErrorMessage(null);
      setIsSpeechPaused(false);

      const targetLang = localeForVoiceLanguage(preferences.language, preferences.speechLang);

      await ttsRef.current.speak(clean, {
        voiceURI: preferences.ttsVoiceUri || undefined,
        lang: targetLang,
        rate: preferences.playbackSpeed,
        pitch: preferences.pitch ?? 1,
        volume: preferences.volume,
        onStart: () => {
          setClaraState('speaking');
          setStatusMessage('Clara is speaking...');
          setIsSpeechPaused(false);
        },
        onPause: () => {
          setIsSpeechPaused(true);
          setClaraState('paused');
          setStatusMessage('Speech paused');
        },
        onResume: () => {
          setIsSpeechPaused(false);
          setClaraState('speaking');
          setStatusMessage('Clara is speaking...');
        },
        onEnd: () => {
          setIsSpeechPaused(false);
          setClaraState('idle');
          setStatusMessage('Ready when you are');
        },
        onError: (msg) => {
          setIsSpeechPaused(false);
          setClaraState('error');
          setErrorMessage(msg);
          setStatusMessage('Playback unavailable');
        },
      });
    },
    [
      capabilities.speechSynthesis,
      activeMicOwner,
      releaseMicResources,
      stopAllAudioPlayback,
      preferences.language,
      preferences.speechLang,
      preferences.ttsVoiceUri,
      preferences.playbackSpeed,
      preferences.pitch,
      preferences.volume,
    ]
  );

  const speakTextOnce = useCallback(
    async (text: string, _quality: 'interactive' | 'narration' = 'interactive') => {
      const clean = text.trim();
      if (!clean) return;
      if (!capabilities.speechSynthesis) {
        setErrorMessage('Browser speech playback is not supported here. Read the transcript on screen instead.');
        setClaraState('error');
        setIsOpen(true);
        setIsMinimized(false);
        return;
      }
      if (isMuted) {
        setIsMuted(false);
      }
      await speakWithBrowser(clean);
    },
    [capabilities.speechSynthesis, isMuted, speakWithBrowser]
  );

  const runClaraTurn = useCallback(
    async (userText: string, speakReply = true, overrideMode?: VoiceSessionMode) => {
      const clean = userText.trim();
      if (!clean) return;
      const effectiveMode = overrideMode || mode;
      setErrorMessage(null);
      setLiveTranscript('');
      liveTranscriptRef.current = '';
      appendMessage({ role: 'user', text: clean });
      setClaraState('processing');
      setStatusMessage('Thinking...');

      if (abortRef.current) abortRef.current.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const turn = await sendClaraClarifyTurn({
          userMessage: clean,
          language: preferences.language,
          mode: effectiveMode,
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          projectContext: activeProject
            ? {
                projectName: activeProject.name,
                projectType: activeProject.type,
                clientMessage: activeProject.clientMessage,
                requirements: activeProject.requirements,
                clarifications: activeProject.clarifications,
              }
            : undefined,
          signal: ctrl.signal,
        });

        const spokenBody = [turn.reply, turn.nextQuestion && turn.nextQuestion !== turn.reply ? turn.nextQuestion : '']
          .filter(Boolean)
          .join(' ');

        appendMessage({
          role: 'assistant',
          text: spokenBody || turn.reply,
          proposedDecision: turn.proposedDecision || undefined,
          relatedReqId: turn.relatedReqId || undefined,
          relatedClarificationId: turn.relatedClarificationId || undefined,
          confirmed: false,
          suggestedFollowUps: turn.suggestedFollowUps,
        });

        const shouldSpeak =
          speakReply &&
          !isMuted &&
          !textMode &&
          preferences.enableSpokenClarification &&
          capabilities.speechSynthesis &&
          Boolean(spokenBody);

        if (shouldSpeak) {
          await speakWithBrowser(spokenBody);
        } else {
          lastSpokenTextRef.current = spokenBody || turn.reply;
          setCanReplay(Boolean(lastSpokenTextRef.current && capabilities.speechSynthesis));
          setClaraState('idle');
          setStatusMessage('Ready when you are');
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setClaraState('error');
        setErrorMessage(err instanceof Error ? err.message : 'Unable to reach Clara right now.');
        setStatusMessage('Something went wrong');
      }
    },
    [
      mode,
      preferences.language,
      preferences.enableSpokenClarification,
      messages,
      activeProject,
      isMuted,
      textMode,
      capabilities.speechSynthesis,
      appendMessage,
      speakWithBrowser,
    ]
  );

  const sendTextTurn = useCallback(
    async (text: string, speakReply = !textMode) => {
      await runClaraTurn(text, speakReply);
    },
    [runClaraTurn, textMode]
  );

  const ensureSession = useCallback(
    async (targetMode: VoiceSessionMode) => {
      if (!user?.uid || sessionIdRef.current) return;
      try {
        const s = await createVoiceSession({
          userId: user.uid,
          projectId: activeProject?.id || '',
          mode: targetMode,
          language: preferences.language,
        });
        sessionIdRef.current = s.id;
      } catch {
        // Non-fatal
      }
    },
    [user?.uid, activeProject?.id, preferences.language]
  );

  const openClara = useCallback(
    (opts?: { mode?: VoiceSessionMode; autoPrompt?: string; greet?: boolean }) => {
      const targetMode = opts?.mode || 'assistant';
      setMode(targetMode);
      setIsOpen(true);
      setIsMinimized(false);
      setErrorMessage(null);
      void ensureSession(targetMode);

      if (opts?.autoPrompt) {
        void runClaraTurn(opts.autoPrompt, !textMode && !isMuted, targetMode);
      } else if (opts?.greet && messages.length === 0) {
        const unresolved = activeProject?.clarifications.filter((q) => !q.answered) || [];
        const intro =
          targetMode === 'clarification' && unresolved.length > 0
            ? `Hi, I'm Clara, your AI briefing assistant. You have ${unresolved.length} open clarification question${unresolved.length === 1 ? '' : 's'} for "${activeProject?.name}". Let's start with one: ${unresolved[0].question}`
            : `Hi, I'm Clara, your AI briefing assistant. I can help you capture requirements, clarify ambiguities, or read back your brief. Press the microphone or type below to start.`;
        appendMessage({ role: 'assistant', text: intro });
        lastSpokenTextRef.current = intro;
        setCanReplay(capabilities.speechSynthesis);
        if (targetMode === 'clarification' && unresolved.length > 0) {
          setActiveClarificationIndex(0);
        }
      }
    },
    [
      ensureSession,
      runClaraTurn,
      textMode,
      isMuted,
      messages.length,
      activeProject,
      appendMessage,
      capabilities.speechSynthesis,
    ]
  );

  const closeClara = useCallback(() => {
    setIsMinimized(true);
    setIsOpen(false);
  }, []);

  const minimizeClara = useCallback(() => {
    setIsMinimized(true);
  }, []);

  const endConversation = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    cancelledRef.current = true;
    releaseMicResources();
    stopAllAudioPlayback();
    if (sessionIdRef.current) {
      void endVoiceSession(sessionIdRef.current, 'ended');
      sessionIdRef.current = null;
    }
    setMessages([]);
    setLiveTranscript('');
    liveTranscriptRef.current = '';
    setClaraState('idle');
    setStatusMessage('Conversation ended');
    setErrorMessage(null);
    setIsOpen(false);
    setIsMinimized(false);
  }, [releaseMicResources, stopAllAudioPlayback]);

  const startListeningTurn = useCallback(
    async (opts?: { useLiveDictation?: boolean }) => {
      if (!claimMicOwner('clara')) return;

      setErrorMessage(null);
      setLiveTranscript('');
      liveTranscriptRef.current = '';
      cancelledRef.current = false;

      // Mode 1: Live Browser SpeechRecognition when explicitly requested and supported
      if (opts?.useLiveDictation && capabilities.speechRecognition) {
        setClaraState('connecting');
        setStatusMessage('Starting live dictation...');
        const locale = localeForVoiceLanguage(preferences.language, preferences.speechLang);
        const started = sttLiveRef.current.start({
          lang: locale,
          continuous: true,
          interimResults: true,
          onStart: () => {
            setIsLiveDictating(true);
            setClaraState('listening');
            setStatusMessage('Listening live... tap Stop when finished');
          },
          onTranscript: ({ combined }) => {
            liveTranscriptRef.current = combined;
            setLiveTranscript(combined);
          },
          onError: (msg) => {
            releaseMicResources();
            setClaraState('error');
            setErrorMessage(msg);
          },
          onEnd: () => {
            setIsLiveDictating(false);
            setActiveMicOwner((curr) => (curr === 'clara' ? null : curr));
            if (cancelledRef.current) {
              setClaraState('idle');
              setStatusMessage('Cancelled');
              return;
            }
            const captured = liveTranscriptRef.current.trim();
            if (captured) {
              void runClaraTurn(captured, true);
            } else {
              setClaraState((prev) => (prev === 'listening' ? 'idle' : prev));
              setStatusMessage('No speech detected. Try again or type below.');
            }
          },
        });
        if (!started) {
          releaseMicResources();
          setClaraState('error');
        }
        return;
      }

      // Mode 2: Reliable MediaRecorder + Gemini server-side transcription (works across Chrome/Edge/Firefox/Safari)
      if (!isRecordingSupported()) {
        releaseMicResources();
        setErrorMessage('Audio recording is not supported in this browser. Switch to text mode or upload an audio file.');
        setClaraState('error');
        return;
      }

      if (!health.geminiTranscriptionAvailable && !health.geminiConfigured) {
        // Fallback automatically to live browser dictation if Gemini transcription is unavailable
        if (capabilities.speechRecognition) {
          releaseMicResources();
          void startListeningTurn({ useLiveDictation: true });
          return;
        }
        releaseMicResources();
        setErrorMessage('Server transcription is currently unavailable. Type your message below or upload a transcript.');
        setClaraState('error');
        return;
      }

      setClaraState('connecting');
      setStatusMessage('Connecting microphone...');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const mimeType = getSupportedAudioMimeType();
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        recorderRef.current = recorder;
        chunksRef.current = [];

        stopMonitorRef.current = createAudioLevelMonitor(stream, (lvl, bins) => {
          setAudioLevel(lvl);
          setAudioBins(bins);
        });

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          const finalMime = recorder.mimeType || mimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: finalMime });
          releaseMicResources();

          if (cancelledRef.current) {
            setClaraState('idle');
            setStatusMessage('Recording cancelled');
            return;
          }
          if (blob.size < 400) {
            setClaraState('error');
            setErrorMessage('Recording was too short or silent. Please hold a bit longer and try again.');
            return;
          }
          setClaraState('processing');
          setStatusMessage('Transcribing with Gemini...');
          try {
            const fileName = `clara-turn.${extensionForMime(finalMime)}`;
            const result = await transcribeAudioFile(blob, fileName, {
              language: preferences.language,
              diarize: false,
            });
            await runClaraTurn(result.text, true);
          } catch (err) {
            setClaraState('error');
            setErrorMessage(err instanceof Error ? err.message : 'Transcription failed. Retry or use text mode.');
          }
        };

        recorder.start(250);
        setClaraState('listening');
        setStatusMessage('Listening... tap Stop when finished');
      } catch (err) {
        releaseMicResources();
        setClaraState('error');
        setErrorMessage(mapMicError(err));
      }
    },
    [
      claimMicOwner,
      capabilities.speechRecognition,
      preferences.language,
      preferences.speechLang,
      health.geminiTranscriptionAvailable,
      health.geminiConfigured,
      releaseMicResources,
      runClaraTurn,
    ]
  );

  const stopListeningAndSend = useCallback(() => {
    if (isLiveDictating || sttLiveRef.current.isActive()) {
      sttLiveRef.current.stop();
      return;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  }, [isLiveDictating]);

  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    liveTranscriptRef.current = '';
    setLiveTranscript('');
    releaseMicResources();
    setClaraState('idle');
    setStatusMessage('Cancelled');
  }, [releaseMicResources]);

  const interruptSpeech = useCallback(() => {
    stopAllAudioPlayback();
    setStatusMessage('Interrupted — ready for your next question');
  }, [stopAllAudioPlayback]);

  const pauseSpeech = useCallback(() => {
    ttsRef.current.pause();
  }, []);

  const resumeSpeech = useCallback(() => {
    ttsRef.current.resume();
  }, []);

  const replayLastResponse = useCallback(async () => {
    const text = lastSpokenTextRef.current;
    if (!text) return;
    await speakWithBrowser(text);
  }, [speakWithBrowser]);

  const skipCurrentQuestion = useCallback(async () => {
    const unresolved = activeProject?.clarifications.filter((q) => !q.answered) || [];
    if (unresolved.length <= 1) {
      await runClaraTurn('Let us skip that question for now and summarize what remains.', !textMode);
      return;
    }
    const nextIdx = (activeClarificationIndex + 1) % unresolved.length;
    setActiveClarificationIndex(nextIdx);
    const nextQ = unresolved[nextIdx];
    const skipMsg = `Skipped for now. Next open question: ${nextQ.question}`;
    appendMessage({
      role: 'assistant',
      text: skipMsg,
      relatedClarificationId: nextQ.id,
    });
    lastSpokenTextRef.current = skipMsg;
    setCanReplay(capabilities.speechSynthesis);
    if (!textMode && !isMuted && preferences.enableSpokenClarification && capabilities.speechSynthesis) {
      await speakWithBrowser(skipMsg);
    }
  }, [
    activeProject,
    activeClarificationIndex,
    runClaraTurn,
    textMode,
    isMuted,
    preferences.enableSpokenClarification,
    capabilities.speechSynthesis,
    appendMessage,
    speakWithBrowser,
  ]);

  const markDontKnowYet = useCallback(async () => {
    await runClaraTurn("I don't know yet — keep that marked as to be confirmed and move to the next question.", !textMode);
  }, [runClaraTurn, textMode]);

  const confirmProposedDecision = useCallback(
    async (msgId: string, editedText?: string) => {
      const target = messages.find((m) => m.id === msgId);
      if (!target?.proposedDecision || !activeProject) return;
      const finalDecision = (editedText ?? target.proposedDecision).trim();
      if (!finalDecision) return;

      const targetClarId =
        target.relatedClarificationId ||
        activeProject.clarifications.find((q) => !q.answered)?.id ||
        '';

      if (targetClarId) {
        try {
          await confirmAnswerApi({
            projectId: activeProject.id,
            clarificationId: targetClarId,
            confirmedAnswer: finalDecision,
          });
          await answerClarification(targetClarId, finalDecision);
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to save confirmed answer.', 'error');
          return;
        }
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, confirmed: true, proposedDecision: finalDecision } : m))
      );
      setClaraState('success');
      setStatusMessage('Confirmed and saved');
      showToast('Decision confirmed and saved to Clarification Center.');
      window.setTimeout(() => {
        setClaraState((curr) => (curr === 'success' ? 'idle' : curr));
      }, 1800);
    },
    [messages, activeProject, answerClarification, showToast]
  );

  const dismissProposedDecision = useCallback((msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, proposedDecision: undefined } : m))
    );
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) stopAllAudioPlayback();
      return next;
    });
  }, [stopAllAudioPlayback]);

  return (
    <VoiceContext.Provider
      value={{
        health,
        capabilities,
        availableVoices,
        refreshBrowserVoices,
        activeProviderLabel,
        preferences,
        updatePreferences,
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
        activeClarificationIndex,
        openClara,
        closeClara,
        minimizeClara,
        endConversation,
        openInNewTab: openAppInNewTab,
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
        speakTextOnce,
        activeMicOwner,
        claimMicOwner,
        releaseMicOwner,
        stopAllAudioPlayback,
      }}
    >
      {children}
    </VoiceContext.Provider>
  );
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) {
    throw new Error('useVoice must be used inside VoiceProvider');
  }
  return ctx;
}
