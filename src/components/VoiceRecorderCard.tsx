import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Pause,
  Play,
  Trash2,
  RotateCcw,
  Loader2,
  AlertCircle,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Radio,
  ExternalLink,
} from 'lucide-react';
import {
  createAudioLevelMonitor,
  extensionForMime,
  formatBytes,
  formatDuration,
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
import type { SpeakerSegment, SpeechRecognitionLocale, VoiceLanguage } from '../types';

interface VoiceRecorderCardProps {
  language: VoiceLanguage;
  onTranscribed: (result: {
    originalText: string;
    speakers: SpeakerSegment[];
    durationSec: number;
    mimeType: string;
    fileName: string;
    languageCode: string;
  }) => void;
}

const LOCALE_OPTIONS: Array<{ value: SpeechRecognitionLocale; label: string }> = [
  { value: 'en-IN', label: 'English (India)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'hi-IN', label: 'Hindi (India)' },
];

export function VoiceRecorderCard({ language, onTranscribed }: VoiceRecorderCardProps) {
  const { capabilities, preferences, openInNewTab, claimMicOwner, releaseMicOwner } = useVoice();

  const [captureMode, setCaptureMode] = useState<'record' | 'live'>('record');
  const [dictationLocale, setDictationLocale] = useState<SpeechRecognitionLocale>(
    () => localeForVoiceLanguage(language, preferences.speechLang)
  );

  // Record & Transcribe (Gemini) state
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'ready' | 'transcribing' | 'error'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioBins, setAudioBins] = useState<number[]>(new Array(16).fill(0));
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  // Live Dictation (Browser SpeechRecognition) state
  const [liveListening, setLiveListening] = useState(false);
  const [liveFinal, setLiveFinal] = useState('');
  const [liveInterim, setLiveInterim] = useState('');

  const recorderRef = useRef<MediaRecorder | null>(null);
  const liveCtrlRef = useRef<BrowserSpeechRecognitionController>(new BrowserSpeechRecognitionController());
  const streamRef = useRef<MediaStream | null>(null);
  const stopMonitorRef = useRef<(() => void) | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const recordedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    recordedUrlRef.current = recordedUrl;
  }, [recordedUrl]);

  useEffect(() => {
    setDictationLocale(localeForVoiceLanguage(language, preferences.speechLang));
  }, [language, preferences.speechLang]);

  const cleanupRecording = () => {
    if (liveCtrlRef.current.isActive()) {
      liveCtrlRef.current.abort();
    }
    setLiveListening(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (stopMonitorRef.current) {
      stopMonitorRef.current();
      stopMonitorRef.current = null;
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    recorderRef.current = null;
    releaseMicOwner('analyzer-recorder');
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupRecording();
      if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
    };
  }, []);

  const startTimer = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
  };

  const handleStartRecord = async () => {
    if (!privacyAccepted) {
      setError('Please acknowledge the microphone privacy notice before starting.');
      return;
    }
    if (!isRecordingSupported()) {
      setError('This browser does not support audio recording. Use Live Dictation, Upload Audio, or Type Requirements.');
      setStatus('error');
      return;
    }
    if (!claimMicOwner('analyzer-recorder')) return;

    setError(null);
    cancelledRef.current = false;
    chunksRef.current = [];

    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      setRecordedMime(mimeType || 'audio/webm');

      stopMonitorRef.current = createAudioLevelMonitor(stream, (_lvl, bins) => {
        setAudioBins(bins.length >= 16 ? bins.slice(0, 16) : [...bins, ...new Array(16 - bins.length).fill(0)]);
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        cleanupRecording();
        setAudioBins(new Array(16).fill(0));
        if (cancelledRef.current) {
          setRecordedBlob(null);
          setStatus('idle');
          setElapsedSec(0);
          return;
        }
        const blob = new Blob(chunksRef.current, { type: finalMime });
        if (blob.size < 400) {
          setError('Recording appears empty or too short. Please try again.');
          setStatus('error');
          return;
        }
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setRecordedMime(finalMime);
        setStatus('ready');
      };

      recorder.start(250);
      setElapsedSec(0);
      setStatus('recording');
      startTimer();
    } catch (err) {
      cleanupRecording();
      setError(mapMicError(err));
      setStatus('error');
    }
  };

  const handlePauseResume = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording' && typeof rec.pause === 'function') {
      rec.pause();
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setStatus('paused');
    } else if (rec.state === 'paused' && typeof rec.resume === 'function') {
      rec.resume();
      startTimer();
      setStatus('recording');
    }
  };

  const handleStop = () => {
    cancelledRef.current = false;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleCancelOrReset = () => {
    cancelledRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      cleanupRecording();
    }
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setRecordedBlob(null);
    setElapsedSec(0);
    setError(null);
    setAudioBins(new Array(16).fill(0));
    setStatus('idle');
  };

  const handleTranscribe = async () => {
    if (!recordedBlob) return;
    setError(null);
    setStatus('transcribing');
    try {
      const ext = extensionForMime(recordedMime);
      const fileName = `client-recording-${Date.now()}.${ext}`;
      const result = await transcribeAudioFile(recordedBlob, fileName, {
        language,
        diarize: true,
      });
      onTranscribed({
        originalText: result.text,
        speakers: result.speakers,
        durationSec: result.durationSec || elapsedSec,
        mimeType: result.mimeType || recordedMime,
        fileName: result.fileName || fileName,
        languageCode: result.languageCode || language,
      });
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to transcribe audio. Please retry.');
      setStatus('ready');
    }
  };

  // Live Browser Dictation handlers
  const handleToggleLive = () => {
    if (liveListening) {
      liveCtrlRef.current.stop();
      setLiveListening(false);
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      releaseMicOwner('analyzer-recorder');
      return;
    }

    if (!privacyAccepted) {
      setError('Please acknowledge the microphone privacy notice before starting.');
      return;
    }
    if (!capabilities.speechRecognition) {
      setError('Live dictation is not supported in this browser. Switch to Record & Transcribe (Gemini).');
      return;
    }
    if (!claimMicOwner('analyzer-recorder')) return;

    setError(null);
    setElapsedSec(0);
    const started = liveCtrlRef.current.start({
      lang: dictationLocale,
      continuous: true,
      interimResults: true,
      onStart: () => {
        setLiveListening(true);
        startTimer();
      },
      onTranscript: ({ finalText, interimText }) => {
        setLiveFinal(finalText);
        setLiveInterim(interimText);
      },
      onError: (msg) => {
        setError(msg);
        setLiveListening(false);
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        releaseMicOwner('analyzer-recorder');
      },
      onEnd: () => {
        setLiveListening(false);
        setLiveInterim('');
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        releaseMicOwner('analyzer-recorder');
      },
    });
    if (!started) {
      releaseMicOwner('analyzer-recorder');
    }
  };

  const handleUseLiveTranscript = () => {
    const combined = [liveFinal, liveInterim].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    if (!combined) {
      setError('Speak first or enter text before using the transcript.');
      return;
    }
    if (liveListening) {
      liveCtrlRef.current.stop();
    }
    onTranscribed({
      originalText: combined,
      speakers: [],
      durationSec: elapsedSec,
      mimeType: 'text/live-dictation',
      fileName: `live-dictation-${Date.now()}.txt`,
      languageCode: dictationLocale,
    });
  };

  const liveCombinedPreview = [liveFinal, liveInterim].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  const showOpenTabLink = Boolean(
    capabilities.inIframe && error && /permission|denied|microphone|tab/i.test(error)
  );

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-outline flex flex-col gap-4">
      {/* Privacy Notice before recording */}
      <label className="p-3.5 rounded-xl bg-mint-tint/45 border border-mint-accent/60 flex items-start gap-2.5 text-xs text-navy cursor-pointer">
        <input
          type="checkbox"
          checked={privacyAccepted}
          onChange={(e) => {
            setPrivacyAccepted(e.target.checked);
            if (e.target.checked && error?.includes('privacy')) setError(null);
          }}
          className="mt-0.5 rounded border-outline-strong text-primary"
        />
        <span className="leading-relaxed">
          <ShieldCheck className="inline w-3.5 h-3.5 text-primary mr-1 -mt-0.5" />
          <strong>Microphone privacy notice:</strong> Recorded audio is transcribed securely with Gemini and raw audio is <strong>not saved</strong> by default after transcription. Live dictation uses your browser&apos;s built-in speech recognition. Avoid speaking passwords or sensitive personal data.
        </span>
      </label>

      {/* Capture mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-card border border-outline">
          <button
            type="button"
            onClick={() => {
              if (liveListening) handleToggleLive();
              setCaptureMode('record');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              captureMode === 'record'
                ? 'bg-navy text-white shadow-xs'
                : 'text-on-surface-muted hover:text-navy'
            }`}
          >
            <Mic className="w-3.5 h-3.5" /> Record &amp; Transcribe
          </button>
          <button
            type="button"
            onClick={() => {
              if (status === 'recording' || status === 'paused') handleCancelOrReset();
              setCaptureMode('live');
              setError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              captureMode === 'live'
                ? 'bg-navy text-white shadow-xs'
                : 'text-on-surface-muted hover:text-navy'
            }`}
          >
            <Radio className="w-3.5 h-3.5" /> Live Dictation
          </button>
        </div>

        {captureMode === 'live' && (
          <select
            value={dictationLocale}
            onChange={(e) => setDictationLocale(e.target.value as SpeechRecognitionLocale)}
            aria-label="Live dictation language"
            className="px-2.5 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy"
          >
            {LOCALE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {captureMode === 'record' ? (
        <div className="py-5 px-4 rounded-2xl bg-surface-card border border-outline flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold">
            {status === 'recording' ? (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-missing animate-pulse" />
                <span className="text-missing">Recording live</span>
              </>
            ) : status === 'paused' ? (
              <span className="text-unclear">Recording paused</span>
            ) : status === 'transcribing' ? (
              <span className="text-primary">Transcribing with Gemini...</span>
            ) : status === 'ready' ? (
              <span className="text-confirmed inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Recording ready to review &amp; transcribe
              </span>
            ) : (
              <span className="text-on-surface-muted">Ready to capture client requirements</span>
            )}
          </div>

          {/* Real-time waveform */}
          <div className="h-12 flex items-center justify-center gap-1.5" aria-hidden="true">
            {audioBins.map((val, i) => (
              <span
                key={i}
                style={{
                  height: `${status === 'recording' ? Math.max(6, Math.round(6 + val * 40)) : 6}px`,
                }}
                className={`w-1.5 rounded-full transition-[height] duration-75 ${
                  status === 'recording' ? 'bg-primary' : 'bg-outline-strong/45'
                }`}
              />
            ))}
          </div>

          <div className="font-mono text-2xl font-bold text-navy tabular-nums">
            {formatDuration(elapsedSec)}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {status === 'idle' || status === 'error' ? (
              <button
                type="button"
                onClick={() => void handleStartRecord()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary text-white text-sm font-semibold hover:bg-primary-dark shadow-[var(--shadow-glow-teal)] cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Start Recording
              </button>
            ) : status === 'recording' || status === 'paused' ? (
              <>
                <button
                  type="button"
                  onClick={handlePauseResume}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                >
                  {status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {status === 'paused' ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-missing text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop Recording
                </button>
                <button
                  type="button"
                  onClick={handleCancelOrReset}
                  className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold text-on-surface-muted hover:text-navy cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </>
            ) : status === 'ready' || status === 'transcribing' ? (
              <>
                <button
                  type="button"
                  disabled={status === 'transcribing'}
                  onClick={() => void handleTranscribe()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary disabled:opacity-50 cursor-pointer"
                >
                  {status === 'transcribing' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {status === 'transcribing' ? 'Transcribing...' : 'Transcribe Recording'}
                </button>
                <button
                  type="button"
                  disabled={status === 'transcribing'}
                  onClick={handleCancelOrReset}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-outline bg-surface text-xs font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Re-record
                </button>
              </>
            ) : null}
          </div>

          {/* Playback preview */}
          {recordedUrl && recordedBlob && (
            <div className="w-full max-w-md pt-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] text-on-surface-muted">
                <span>Preview ({recordedMime.split(';')[0]})</span>
                <span className="font-mono">{formatBytes(recordedBlob.size)}</span>
              </div>
              <audio controls src={recordedUrl} className="w-full h-9" />
            </div>
          )}
        </div>
      ) : (
        <div className="py-5 px-4 rounded-2xl bg-surface-card border border-outline flex flex-col gap-4">
          {!capabilities.speechRecognition ? (
            <div className="p-3 rounded-xl bg-unclear-bg/55 border border-unclear/30 text-on-unclear-bg text-xs">
              Live dictation is not supported in this browser (try Chrome or Edge). Use <strong>Record &amp; Transcribe</strong> instead — it works across browsers via Gemini.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {liveListening ? (
                    <>
                      <span className="w-2.5 h-2.5 rounded-full bg-missing animate-pulse" />
                      <span className="text-missing">Listening live ({dictationLocale})</span>
                    </>
                  ) : (
                    <span className="text-on-surface-muted">
                      Browser live dictation ({dictationLocale})
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs font-bold text-navy tabular-nums">
                  {formatDuration(elapsedSec)}
                </span>
              </div>

              <div className="min-h-[96px] p-3.5 rounded-xl bg-surface border border-outline text-sm text-navy leading-relaxed">
                {liveCombinedPreview ? (
                  <>
                    <span>{liveFinal}</span>
                    {liveInterim && (
                      <span className="text-on-surface-muted italic">
                        {liveFinal ? ' ' : ''}
                        {liveInterim}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-on-surface-muted text-xs">
                    Click Start Dictation and speak clearly. Finalized and interim words appear here in real time.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleToggleLive}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    liveListening
                      ? 'bg-missing text-white hover:opacity-90'
                      : 'bg-primary text-white hover:bg-primary-dark'
                  }`}
                >
                  {liveListening ? <Square className="w-3.5 h-3.5 fill-current" /> : <Radio className="w-3.5 h-3.5" />}
                  {liveListening ? 'Stop Dictation' : 'Start Dictation'}
                </button>
                <button
                  type="button"
                  disabled={!liveCombinedPreview}
                  onClick={handleUseLiveTranscript}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary disabled:opacity-40 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Use Transcript
                </button>
                {liveCombinedPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setLiveFinal('');
                      setLiveInterim('');
                      setElapsedSec(0);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl text-xs font-semibold text-on-surface-muted hover:text-navy cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-missing-bg border border-missing/30 text-on-missing-bg text-xs flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-missing" />
            <span>{error}</span>
          </div>
          {showOpenTabLink && (
            <button
              type="button"
              onClick={openInNewTab}
              className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card border border-outline text-[11px] font-semibold text-navy hover:border-primary cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" /> Open in separate tab
            </button>
          )}
        </div>
      )}
    </div>
  );
}
