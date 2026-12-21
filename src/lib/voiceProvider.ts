import type {
  BriefSection,
  BrowserVoiceOption,
  SpeechRecognitionLocale,
  VoiceLanguage,
} from '../types';
import {
  generateBriefAudioSummary,
  transcribeAudioFile,
  type GeneratedAudioSummary,
  type TranscribeResponse,
} from './voiceApi';

// ─── Runtime Capability Detection ────────────────────────────────────────────

export interface BrowserVoiceCapabilities {
  mediaRecorder: boolean;
  getUserMedia: boolean;
  speechRecognition: boolean;
  speechSynthesis: boolean;
  audioContext: boolean;
  inIframe: boolean;
}

export function detectBrowserVoiceCapabilities(): BrowserVoiceCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      mediaRecorder: false,
      getUserMedia: false,
      speechRecognition: false,
      speechSynthesis: false,
      audioContext: false,
      inIframe: false,
    };
  }
  const win = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
    AudioContext?: unknown;
    webkitAudioContext?: unknown;
  };
  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }
  return {
    mediaRecorder: typeof MediaRecorder !== 'undefined',
    getUserMedia: Boolean(navigator.mediaDevices?.getUserMedia),
    speechRecognition: Boolean(win.SpeechRecognition || win.webkitSpeechRecognition),
    speechSynthesis: 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined',
    audioContext: Boolean(win.AudioContext || win.webkitAudioContext),
    inIframe,
  };
}

export function isSpeechRecognitionSupported(): boolean {
  return detectBrowserVoiceCapabilities().speechRecognition;
}

export function isSpeechSynthesisSupported(): boolean {
  return detectBrowserVoiceCapabilities().speechSynthesis;
}

export function openAppInNewTab(): void {
  if (typeof window !== 'undefined') {
    window.open(window.location.href, '_blank', 'noopener,noreferrer');
  }
}

export function localeForVoiceLanguage(lang: VoiceLanguage, override?: SpeechRecognitionLocale): SpeechRecognitionLocale {
  if (override && ['en-IN', 'en-US', 'hi-IN'].includes(override)) return override;
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'hinglish') return 'en-IN';
  return 'en-IN';
}

// ─── Sentence Chunking (avoids Chromium 15s SpeechSynthesis stall) ───────────

export function splitTextIntoSentences(text: string, maxChunkLen = 220): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Split on standard Latin + Devanagari sentence terminators
  const rawParts = clean.match(/[^.!?।]+[.!?।]*/g) || [clean];
  const sentences: string[] = [];

  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxChunkLen) {
      sentences.push(trimmed);
      continue;
    }
    // Break overly long sentences at clause boundaries or spaces
    const words = trimmed.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxChunkLen && current) {
        sentences.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) sentences.push(current);
  }

  return sentences;
}

// ─── Centralized Voice Provider Interface ────────────────────────────────────

export interface SpeakOptions {
  voiceURI?: string;
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  startIndex?: number;
  onStart?: () => void;
  onSentenceChange?: (index: number, total: number, sentence: string) => void;
  onPause?: () => void;
  onResume?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface ListenOptions {
  lang?: SpeechRecognitionLocale;
  continuous?: boolean;
  interimResults?: boolean;
  onTranscript?: (payload: { finalText: string; interimText: string; combined: string }) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface VoiceProviderInterface {
  readonly id: string;
  isAvailable(): boolean;
  startListening(options?: ListenOptions): boolean;
  stopListening(): void;
  transcribeAudio(
    blob: File | Blob,
    fileName: string,
    options?: { language?: VoiceLanguage; signal?: AbortSignal }
  ): Promise<TranscribeResponse>;
  speak(text: string, options?: SpeakOptions): Promise<void>;
  stopSpeaking(): void;
  generateSummary(payload: {
    projectId: string;
    projectName: string;
    briefVersion: number;
    narrationType: 'quick' | 'full';
    language: VoiceLanguage;
    voiceId?: string;
    sections: BriefSection[];
    unresolvedCount: number;
    forceRegenerate?: boolean;
    signal?: AbortSignal;
  }): Promise<GeneratedAudioSummary>;
  getAvailableVoices(): Promise<BrowserVoiceOption[]>;
  cleanup(): void;
}

// ─── Browser SpeechSynthesis Provider (Real Device System Voices) ────────────

export function readRawSystemVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

export function mapSystemVoices(raw: SpeechSynthesisVoice[]): BrowserVoiceOption[] {
  return raw.map((v) => ({
    voiceURI: v.voiceURI,
    name: v.name,
    lang: v.lang,
    localService: Boolean(v.localService),
    isDefault: Boolean(v.default),
  }));
}

export function loadBrowserVoicesAsync(timeoutMs = 1500): Promise<BrowserVoiceOption[]> {
  if (!isSpeechSynthesisSupported()) return Promise.resolve([]);
  const existing = readRawSystemVoices();
  if (existing.length > 0) {
    return Promise.resolve(mapSystemVoices(existing));
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', handleChanged);
      resolve(mapSystemVoices(readRawSystemVoices()));
    };
    const handleChanged = () => {
      if (readRawSystemVoices().length > 0) finish();
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handleChanged);
    window.setTimeout(finish, timeoutMs);
  });
}

function pickBestSystemVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI?: string,
  targetLang = 'en-IN'
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }
  const lowerTarget = targetLang.toLowerCase();
  const exactLang = voices.find((v) => v.lang.toLowerCase() === lowerTarget);
  if (exactLang) return exactLang;

  const prefix = lowerTarget.split('-')[0];
  const prefixMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (prefixMatches.length > 0) {
    // Prefer a local/default voice matching the language prefix
    return prefixMatches.find((v) => v.default) || prefixMatches.find((v) => v.localService) || prefixMatches[0];
  }
  return voices.find((v) => v.default) || voices[0];
}

export class BrowserSpeechSynthesisController {
  private sentences: string[] = [];
  private currentIndex = 0;
  private isPausedFlag = false;
  private activeRunId = 0;
  private keepAliveTimer: number | null = null;
  private activeOptions: SpeakOptions = {};

  private clearKeepAlive() {
    if (this.keepAliveTimer !== null) {
      window.clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  private startKeepAlive() {
    this.clearKeepAlive();
    // Workaround for Chromium pausing long speechSynthesis utterances silently
    this.keepAliveTimer = window.setInterval(() => {
      if (!isSpeechSynthesisSupported()) return;
      if (window.speechSynthesis.speaking && !this.isPausedFlag) {
        try {
          window.speechSynthesis.pause();
          window.speechSynthesis.resume();
        } catch {
          // Ignore browser quirks
        }
      }
    }, 10_000);
  }

  getSentences(): string[] {
    return this.sentences;
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  isPaused(): boolean {
    return this.isPausedFlag;
  }

  isSpeaking(): boolean {
    if (!isSpeechSynthesisSupported()) return false;
    return window.speechSynthesis.speaking || this.isPausedFlag;
  }

  stop() {
    this.activeRunId += 1;
    this.isPausedFlag = false;
    this.clearKeepAlive();
    if (isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  pause() {
    if (!isSpeechSynthesisSupported()) return;
    if (window.speechSynthesis.speaking && !this.isPausedFlag) {
      try {
        window.speechSynthesis.pause();
        this.isPausedFlag = true;
        this.clearKeepAlive();
        this.activeOptions.onPause?.();
      } catch {
        // Ignore
      }
    }
  }

  resume() {
    if (!isSpeechSynthesisSupported()) return;
    if (this.isPausedFlag) {
      try {
        window.speechSynthesis.resume();
        this.isPausedFlag = false;
        this.startKeepAlive();
        this.activeOptions.onResume?.();
      } catch {
        // Fallback: replay current sentence
        this.speakSentence(this.currentIndex, this.activeRunId);
      }
    }
  }

  async speak(text: string, options: SpeakOptions = {}): Promise<void> {
    if (!isSpeechSynthesisSupported()) {
      options.onError?.('Speech playback is not supported in this browser. Read the transcript instead.');
      return;
    }

    this.stop();
    const cleanSentences = splitTextIntoSentences(text);
    if (cleanSentences.length === 0) {
      options.onEnd?.();
      return;
    }

    this.sentences = cleanSentences;
    this.activeOptions = options;
    this.currentIndex = Math.max(0, Math.min(cleanSentences.length - 1, options.startIndex ?? 0));
    const runId = this.activeRunId;

    // Ensure system voices are loaded before selecting
    await loadBrowserVoicesAsync(800);
    if (runId !== this.activeRunId) return;

    options.onStart?.();
    this.startKeepAlive();
    this.speakSentence(this.currentIndex, runId);
  }

  jumpToSentence(index: number) {
    if (this.sentences.length === 0) return;
    const clamped = Math.max(0, Math.min(this.sentences.length - 1, index));
    this.activeRunId += 1;
    const runId = this.activeRunId;
    this.isPausedFlag = false;
    if (isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.currentIndex = clamped;
    this.startKeepAlive();
    this.speakSentence(clamped, runId);
  }

  private speakSentence(index: number, runId: number) {
    if (runId !== this.activeRunId) return;
    if (index >= this.sentences.length) {
      this.clearKeepAlive();
      this.isPausedFlag = false;
      this.activeOptions.onEnd?.();
      return;
    }

    const sentence = this.sentences[index];
    this.currentIndex = index;
    this.activeOptions.onSentenceChange?.(index, this.sentences.length, sentence);

    const utterance = new SpeechSynthesisUtterance(sentence);
    const voices = readRawSystemVoices();
    const targetLang = this.activeOptions.lang || 'en-IN';
    const picked = pickBestSystemVoice(voices, this.activeOptions.voiceURI, targetLang);

    if (picked) {
      utterance.voice = picked;
      utterance.lang = picked.lang;
    } else {
      utterance.lang = targetLang;
    }

    utterance.rate = Math.min(2, Math.max(0.5, Number(this.activeOptions.rate ?? 1)));
    utterance.pitch = Math.min(2, Math.max(0.5, Number(this.activeOptions.pitch ?? 1)));
    utterance.volume = Math.min(1, Math.max(0, Number(this.activeOptions.volume ?? 0.9)));

    utterance.onend = () => {
      if (runId !== this.activeRunId) return;
      this.speakSentence(index + 1, runId);
    };

    utterance.onerror = (ev) => {
      if (runId !== this.activeRunId) return;
      // Ignore intentional cancel/interrupt events
      if (ev.error === 'canceled' || ev.error === 'interrupted') return;
      this.clearKeepAlive();
      this.isPausedFlag = false;
      this.activeOptions.onError?.(
        `Browser voice playback error (${ev.error || 'unknown'}). Read the transcript above or try a different system voice in Settings.`
      );
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      this.clearKeepAlive();
      this.activeOptions.onError?.('Unable to start browser speech playback.');
    }
  }
}

// ─── Browser SpeechRecognition Controller (Live Dictation) ───────────────────

interface MinimalSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string };
  }>;
}

interface MinimalSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error?: string; message?: string }) => void) | null;
  onresult: ((ev: MinimalSpeechRecognitionEvent) => void) | null;
}

type SpeechRecognitionCtor = new () => MinimalSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export class BrowserSpeechRecognitionController {
  private recognition: MinimalSpeechRecognition | null = null;
  private active = false;
  private committedFinal = '';

  isSupported(): boolean {
    return Boolean(getSpeechRecognitionCtor());
  }

  isActive(): boolean {
    return this.active;
  }

  start(options: ListenOptions = {}): boolean {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      options.onError?.('Live dictation is not supported in this browser. Use Record & Transcribe instead.');
      return false;
    }
    this.stop();
    this.committedFinal = '';

    try {
      const rec = new Ctor();
      rec.lang = options.lang || 'en-IN';
      rec.continuous = options.continuous ?? true;
      rec.interimResults = options.interimResults ?? true;

      rec.onstart = () => {
        this.active = true;
        options.onStart?.();
      };

      rec.onresult = (event) => {
        let finalAdded = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalAdded += (finalAdded && !text.startsWith(' ') ? ' ' : '') + text.trim();
          } else {
            interim += (interim && !text.startsWith(' ') ? ' ' : '') + text.trim();
          }
        }
        if (finalAdded) {
          this.committedFinal = [this.committedFinal, finalAdded].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        }
        const combined = [this.committedFinal, interim].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        options.onTranscript?.({
          finalText: this.committedFinal,
          interimText: interim,
          combined,
        });
      };

      rec.onerror = (ev) => {
        const code = ev.error || 'unknown';
        if (code === 'aborted' || code === 'no-speech') return;
        let msg = 'Live dictation stopped unexpectedly. You can continue with Record & Transcribe or type.';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          msg = 'Microphone permission was denied for live dictation. Allow mic access in browser settings or open the app in a separate tab.';
        } else if (code === 'audio-capture') {
          msg = 'No microphone detected for live dictation. Check your audio input device.';
        } else if (code === 'network') {
          msg = 'Browser speech recognition service could not be reached. Use Record & Transcribe (Gemini) instead.';
        }
        options.onError?.(msg);
      };

      rec.onend = () => {
        this.active = false;
        this.recognition = null;
        options.onEnd?.();
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch {
      this.active = false;
      this.recognition = null;
      options.onError?.('Could not start live dictation. Use Record & Transcribe instead.');
      return false;
    }
  }

  stop() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    this.active = false;
  }

  abort() {
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore
      }
      this.recognition = null;
    }
    this.active = false;
    this.committedFinal = '';
  }
}

// ─── Unified Automatic Provider Instance (Zero Mandatory External Keys) ──────

class AutomaticVoiceProvider implements VoiceProviderInterface {
  readonly id = 'gemini-browser';
  private tts = new BrowserSpeechSynthesisController();
  private sttLive = new BrowserSpeechRecognitionController();

  isAvailable(): boolean {
    const caps = detectBrowserVoiceCapabilities();
    return caps.speechSynthesis || caps.speechRecognition || caps.mediaRecorder;
  }

  startListening(options?: ListenOptions): boolean {
    return this.sttLive.start(options);
  }

  stopListening(): void {
    this.sttLive.stop();
  }

  async transcribeAudio(
    blob: File | Blob,
    fileName: string,
    options?: { language?: VoiceLanguage; signal?: AbortSignal }
  ): Promise<TranscribeResponse> {
    return transcribeAudioFile(blob, fileName, {
      language: options?.language,
      diarize: false,
      signal: options?.signal,
    });
  }

  async speak(text: string, options?: SpeakOptions): Promise<void> {
    return this.tts.speak(text, options);
  }

  stopSpeaking(): void {
    this.tts.stop();
  }

  async generateSummary(payload: Parameters<VoiceProviderInterface['generateSummary']>[0]): Promise<GeneratedAudioSummary> {
    return generateBriefAudioSummary(payload);
  }

  async getAvailableVoices(): Promise<BrowserVoiceOption[]> {
    return loadBrowserVoicesAsync();
  }

  cleanup(): void {
    this.stopListening();
    this.stopSpeaking();
  }
}

export const defaultVoiceProvider: VoiceProviderInterface = new AutomaticVoiceProvider();
