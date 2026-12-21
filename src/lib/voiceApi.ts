import { auth } from './firebase';
import type {
  BriefSection,
  ClarificationQuestion,
  RequirementItem,
  SpeakerSegment,
  VoiceHealthStatus,
  VoiceLanguage,
  VoiceOption,
  VoiceSessionMode,
} from '../types';

export class VoiceApiError extends Error {
  code?: string;
  status: number;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'VoiceApiError';
    this.status = status;
    this.code = code;
  }
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new VoiceApiError('Please sign in to use Clara voice features.', 401, 'AUTH_REQUIRED');
  }
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

async function parseError(res: Response, fallback: string): Promise<VoiceApiError> {
  const data = await res.json().catch(() => ({}));
  return new VoiceApiError(
    typeof data?.error === 'string' && data.error ? data.error : fallback,
    res.status,
    typeof data?.code === 'string' ? data.code : undefined
  );
}

const DEFAULT_HEALTH: VoiceHealthStatus = {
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

export async function fetchVoiceHealth(): Promise<VoiceHealthStatus> {
  try {
    const res = await fetch('/api/voice/health');
    if (!res.ok) return DEFAULT_HEALTH;
    const data = (await res.json()) as Partial<VoiceHealthStatus>;
    return {
      ...DEFAULT_HEALTH,
      ...data,
    };
  } catch {
    return DEFAULT_HEALTH;
  }
}

export async function fetchVoices(): Promise<{
  voices: VoiceOption[];
  defaultVoiceId: string;
  provider?: string;
  message?: string;
}> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/voice/voices', { headers });
  if (!res.ok) throw await parseError(res, 'Could not load optional external voices.');
  return (await res.json()) as {
    voices: VoiceOption[];
    defaultVoiceId: string;
    provider?: string;
    message?: string;
  };
}

export interface TranscribeResponse {
  text: string;
  languageCode: string;
  speakers: SpeakerSegment[];
  durationSec: number;
  fileName: string;
  mimeType: string;
  model: string;
  provider?: 'gemini' | 'elevenlabs';
}

export async function transcribeAudioFile(
  file: File | Blob,
  fileName: string,
  options?: { language?: VoiceLanguage; diarize?: boolean; provider?: 'auto' | 'gemini' | 'elevenlabs'; signal?: AbortSignal }
): Promise<TranscribeResponse> {
  const headers = await getAuthHeader();
  const form = new FormData();
  form.append('audio', file, fileName);
  form.append('language', options?.language || 'en');
  form.append('diarize', String(options?.diarize ?? false));
  form.append('provider', options?.provider || 'auto');

  const res = await fetch('/api/voice/transcribe', {
    method: 'POST',
    headers,
    body: form,
    signal: options?.signal,
  });
  if (!res.ok) throw await parseError(res, 'Audio transcription failed. Please try again.');
  return (await res.json()) as TranscribeResponse;
}

export interface VoiceSessionInit {
  agentAvailable: boolean;
  signedUrl?: string;
  pipeline: 'elevenlabs-agent' | 'gemini-browser-voice';
  systemPrompt?: string;
}

export async function initVoiceSession(
  mode: VoiceSessionMode,
  language: VoiceLanguage
): Promise<VoiceSessionInit> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/voice/session', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, language }),
  });
  if (!res.ok) throw await parseError(res, 'Could not start Clara voice session.');
  return (await res.json()) as VoiceSessionInit;
}

export interface ClarifyTurnResult {
  reply: string;
  nextQuestion: string;
  relatedReqId: string;
  relatedClarificationId: string;
  proposedDecision: string;
  needsConfirmation: boolean;
  suggestedFollowUps: string[];
}

export async function sendClaraClarifyTurn(payload: {
  userMessage: string;
  language: VoiceLanguage;
  mode: VoiceSessionMode;
  history: Array<{ role: 'user' | 'assistant' | 'system'; text: string }>;
  projectContext?: {
    projectName: string;
    projectType: string;
    clientMessage: string;
    requirements: RequirementItem[];
    clarifications: ClarificationQuestion[];
  };
  signal?: AbortSignal;
}): Promise<ClarifyTurnResult> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/voice/clarify', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userMessage: payload.userMessage,
      language: payload.language,
      mode: payload.mode,
      history: payload.history,
      projectContext: payload.projectContext,
    }),
    signal: payload.signal,
  });
  if (!res.ok) throw await parseError(res, 'Clara could not process that message.');
  return (await res.json()) as ClarifyTurnResult;
}

export async function confirmAnswerApi(payload: {
  projectId: string;
  clarificationId: string;
  confirmedAnswer: string;
}): Promise<{ ok: boolean }> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/voice/confirm-answer', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await parseError(res, 'Could not confirm clarification answer.');
  return (await res.json()) as { ok: boolean };
}

export interface GeneratedAudioSummary {
  cacheKey: string;
  provider: 'browser-tts' | 'elevenlabs';
  hasAudioFile: boolean;
  voiceId: string;
  voiceName: string;
  narrationType: 'quick' | 'full';
  language: VoiceLanguage;
  briefVersion: number;
  narrationText: string;
  sentences: string[];
  durationSec: number;
  audioBase64: string;
  contentType: string;
  cached: boolean;
}

export async function generateBriefAudioSummary(payload: {
  projectId: string;
  projectName: string;
  briefVersion: number;
  narrationType: 'quick' | 'full' | 'readback';
  language: VoiceLanguage;
  voiceId?: string;
  sections: BriefSection[];
  unresolvedCount: number;
  useElevenLabs?: boolean;
  forceRegenerate?: boolean;
  signal?: AbortSignal;
}): Promise<GeneratedAudioSummary> {
  const headers = await getAuthHeader();
  const res = await fetch('/api/voice/generate-summary', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: payload.signal,
  });
  if (!res.ok) throw await parseError(res, 'Could not generate project brief summary.');
  return (await res.json()) as GeneratedAudioSummary;
}

export async function deleteCachedRecording(idOrAll: string): Promise<void> {
  const headers = await getAuthHeader();
  await fetch(`/api/voice/recordings/${encodeURIComponent(idOrAll)}`, {
    method: 'DELETE',
    headers,
  }).catch(() => {});
}
