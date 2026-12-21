import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import {
  extensionForMime,
  getSupportedAudioMimeType,
  isRecordingSupported,
  mapMicError,
  stopMediaStream,
} from '../lib/audioUtils';
import {
  BrowserSpeechRecognitionController,
  localeForVoiceLanguage,
} from '../lib/voiceProvider';
import { transcribeAudioFile } from '../lib/voiceApi';
import { useVoice } from '../context/VoiceContext';

interface InlineVoiceInputProps {
  ownerKey: string;
  label?: string;
  onTranscript: (text: string) => void;
  onError?: (msg: string) => void;
}

export function InlineVoiceInput({
  ownerKey,
  label = 'Dictate',
  onTranscript,
  onError,
}: InlineVoiceInputProps) {
  const { capabilities, preferences, claimMicOwner, releaseMicOwner } = useVoice();
  const [state, setState] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const liveRef = useRef<BrowserSpeechRecognitionController>(new BrowserSpeechRecognitionController());
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const latestLiveTextRef = useRef('');

  const stopCleanup = () => {
    if (liveRef.current.isActive()) {
      liveRef.current.abort();
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    recorderRef.current = null;
    releaseMicOwner(ownerKey);
  };

  useEffect(() => {
    return () => {
      stopCleanup();
    };
  }, []);

  const startMediaRecorderFallback = async () => {
    if (!isRecordingSupported()) {
      releaseMicOwner(ownerKey);
      onError?.('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = getSupportedAudioMimeType();
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recorderRef.current = rec;
      chunksRef.current = [];

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      rec.onstop = async () => {
        const finalMime = rec.mimeType || mime || 'audio/webm';
        stopCleanup();
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size < 350) {
          setState('idle');
          onError?.('Recording was too short or silent.');
          return;
        }
        setState('transcribing');
        try {
          const result = await transcribeAudioFile(
            blob,
            `inline-${Date.now()}.${extensionForMime(finalMime)}`,
            { language: preferences.language, diarize: false }
          );
          if (result.text.trim()) {
            onTranscript(result.text.trim());
          }
        } catch (err) {
          onError?.(err instanceof Error ? err.message : 'Transcription failed.');
        } finally {
          setState('idle');
        }
      };

      rec.start(200);
      setState('recording');
    } catch (err) {
      stopCleanup();
      setState('idle');
      onError?.(mapMicError(err));
    }
  };

  const handleToggle = async () => {
    if (state === 'recording') {
      if (liveRef.current.isActive()) {
        liveRef.current.stop();
        return;
      }
      recorderRef.current?.stop();
      return;
    }

    if (!claimMicOwner(ownerKey)) return;

    // Prefer instant browser live dictation when available, otherwise record & transcribe via Gemini
    if (capabilities.speechRecognition) {
      latestLiveTextRef.current = '';
      const locale = localeForVoiceLanguage(preferences.language, preferences.speechLang);
      const started = liveRef.current.start({
        lang: locale,
        continuous: true,
        interimResults: true,
        onStart: () => {
          setState('recording');
        },
        onTranscript: ({ combined }) => {
          latestLiveTextRef.current = combined;
        },
        onError: (msg) => {
          releaseMicOwner(ownerKey);
          setState('idle');
          if (/network|not supported/i.test(msg)) {
            void startMediaRecorderFallback();
          } else {
            onError?.(msg);
          }
        },
        onEnd: () => {
          releaseMicOwner(ownerKey);
          setState('idle');
          const text = latestLiveTextRef.current.trim();
          latestLiveTextRef.current = '';
          if (text) {
            onTranscript(text);
          }
        },
      });
      if (started) return;
    }

    await startMediaRecorderFallback();
  };

  return (
    <button
      type="button"
      disabled={state === 'transcribing'}
      onClick={() => void handleToggle()}
      title={state === 'recording' ? 'Stop dictation' : label}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer shrink-0 ${
        state === 'recording'
          ? 'bg-missing text-white border-missing animate-pulse'
          : 'bg-surface-card border-outline text-navy hover:border-primary/50 hover:text-primary'
      } disabled:opacity-50`}
    >
      {state === 'transcribing' ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : state === 'recording' ? (
        <Square className="w-3 h-3 fill-current" />
      ) : (
        <Mic className="w-3.5 h-3.5 text-primary" />
      )}
      <span>
        {state === 'transcribing' ? 'Transcribing...' : state === 'recording' ? 'Stop' : label}
      </span>
    </button>
  );
}
