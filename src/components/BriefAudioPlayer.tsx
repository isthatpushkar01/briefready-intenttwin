import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Download,
  Volume2,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Headphones,
  FileText,
  RefreshCw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { base64ToBlob } from '../lib/audioUtils';
import { generateBriefAudioSummary } from '../lib/voiceApi';
import { fetchAudioSummaries, saveAudioSummaryMeta } from '../lib/firestoreRepo';
import {
  BrowserSpeechSynthesisController,
  localeForVoiceLanguage,
  splitTextIntoSentences,
} from '../lib/voiceProvider';
import { useVoice } from '../context/VoiceContext';
import type { AudioSummaryRecord, BriefSection } from '../types';

interface BriefAudioPlayerProps {
  projectId: string;
  ownerId: string;
  projectName: string;
  briefVersion: number;
  sections: BriefSection[];
  unresolvedCount: number;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function BriefAudioPlayer({
  projectId,
  ownerId,
  projectName,
  briefVersion,
  sections,
  unresolvedCount,
}: BriefAudioPlayerProps) {
  const { capabilities, preferences, stopAllAudioPlayback } = useVoice();

  const [mode, setMode] = useState<'quick' | 'full' | 'readback'>('quick');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);

  const [savedSummaries, setSavedSummaries] = useState<AudioSummaryRecord[]>([]);
  const [activeMeta, setActiveMeta] = useState<AudioSummaryRecord | null>(null);
  const [narrationText, setNarrationText] = useState('');
  const [sentences, setSentences] = useState<string[]>([]);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);

  // Only populated when an optional provider returns a real MP3 file
  const [hasAudioFile, setHasAudioFile] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [playbackState, setPlaybackState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [speed, setSpeed] = useState(preferences.playbackSpeed || 1);
  const [pitch, setPitch] = useState(preferences.pitch ?? 1);
  const [volume, setVolume] = useState(preferences.volume ?? 0.9);

  const ttsRef = useRef<BrowserSpeechSynthesisController>(new BrowserSpeechSynthesisController());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setSpeed(preferences.playbackSpeed || 1);
    setPitch(preferences.pitch ?? 1);
    setVolume(preferences.volume ?? 0.9);
  }, [preferences.playbackSpeed, preferences.pitch, preferences.volume]);

  useEffect(() => {
    let active = true;
    void fetchAudioSummaries(projectId)
      .then((list) => {
        if (!active) return;
        setSavedSummaries(list);
        const match = list.find(
          (s) => s.narrationType === (mode === 'readback' ? 'full' : mode) && s.language === preferences.language
        );
        if (match) {
          setActiveMeta(match);
          if (match.narrationText) {
            setNarrationText(match.narrationText);
            setSentences(splitTextIntoSentences(match.narrationText));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    ttsRef.current.stop();
    setPlaybackState('idle');
    setActiveSentenceIdx(0);
    setHasAudioFile(false);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    const match = savedSummaries.find(
      (s) => mode !== 'readback' && s.narrationType === mode && s.language === preferences.language
    );
    setActiveMeta(match || null);
    if (match?.narrationText) {
      setNarrationText(match.narrationText);
      setSentences(splitTextIntoSentences(match.narrationText));
    } else {
      setNarrationText('');
      setSentences([]);
    }
  }, [mode, preferences.language]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      ttsRef.current.stop();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
      audioRef.current.volume = volume;
    }
  }, [speed, volume]);

  const startBrowserNarration = async (textToSpeak: string, startIndex = 0) => {
    if (!capabilities.speechSynthesis) {
      setError('Browser speech playback is not supported in this browser. Read the transcript below.');
      return;
    }
    stopAllAudioPlayback();
    setError(null);
    const targetLang = localeForVoiceLanguage(preferences.language, preferences.speechLang);
    await ttsRef.current.speak(textToSpeak, {
      voiceURI: preferences.ttsVoiceUri || undefined,
      lang: targetLang,
      rate: speed,
      pitch,
      volume,
      startIndex,
      onStart: () => setPlaybackState('playing'),
      onSentenceChange: (idx) => setActiveSentenceIdx(idx),
      onPause: () => setPlaybackState('paused'),
      onResume: () => setPlaybackState('playing'),
      onEnd: () => {
        setPlaybackState('idle');
        setActiveSentenceIdx(0);
      },
      onError: (msg) => {
        setPlaybackState('idle');
        setError(msg);
      },
    });
  };

  const handleGenerateAndPrepare = async (forceRegenerate = false, autoPlay = false) => {
    if (sections.length === 0) {
      setError('Add at least one section to your brief before generating narration.');
      return;
    }
    ttsRef.current.stop();
    stopAllAudioPlayback();
    setError(null);
    setGenerating(true);

    try {
      const result = await generateBriefAudioSummary({
        projectId,
        projectName,
        briefVersion,
        narrationType: mode,
        language: preferences.language,
        voiceId: preferences.voiceId,
        sections,
        unresolvedCount,
        forceRegenerate,
      });

      const resolvedSentences =
        result.sentences && result.sentences.length > 0
          ? result.sentences
          : splitTextIntoSentences(result.narrationText);

      setNarrationText(result.narrationText);
      setSentences(resolvedSentences);
      setActiveSentenceIdx(0);
      setPlaybackState('idle');

      if (result.hasAudioFile && result.audioBase64) {
        const blob = base64ToBlob(result.audioBase64, result.contentType || 'audio/mpeg');
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        setHasAudioFile(true);
      } else {
        setHasAudioFile(false);
        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
          setAudioUrl(null);
        }
      }

      if (mode !== 'readback') {
        const saved = await saveAudioSummaryMeta({
          projectId,
          ownerId,
          briefVersion: result.briefVersion,
          narrationType: mode,
          voiceId: result.voiceId || 'browser-default',
          voiceName: result.voiceName || 'Browser Speech Synthesis',
          language: result.language,
          narrationText: result.narrationText,
          durationSec: result.durationSec,
          cacheKey: result.cacheKey,
        }).catch(() => null);

        if (saved) {
          setActiveMeta(saved);
          setSavedSummaries((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
        }
      }

      if (autoPlay && !result.hasAudioFile) {
        await startBrowserNarration(result.narrationText, 0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate narration script.');
    } finally {
      setGenerating(false);
    }
  };

  const handlePlayPause = () => {
    if (hasAudioFile && audioRef.current) {
      if (audioRef.current.paused) {
        void audioRef.current.play().catch(() => setError('Playback was blocked. Click Play again.'));
      } else {
        audioRef.current.pause();
      }
      return;
    }

    if (!narrationText) {
      void handleGenerateAndPrepare(false, true);
      return;
    }

    if (playbackState === 'playing') {
      ttsRef.current.pause();
    } else if (playbackState === 'paused') {
      ttsRef.current.resume();
    } else {
      void startBrowserNarration(narrationText, activeSentenceIdx);
    }
  };

  const handleStop = () => {
    if (hasAudioFile && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    ttsRef.current.stop();
    setPlaybackState('idle');
    setActiveSentenceIdx(0);
  };

  const handleJumpSentence = (delta: number) => {
    if (sentences.length === 0) return;
    const nextIdx = Math.max(0, Math.min(sentences.length - 1, activeSentenceIdx + delta));
    setActiveSentenceIdx(nextIdx);
    if (playbackState === 'playing' || playbackState === 'paused') {
      ttsRef.current.jumpToSentence(nextIdx);
      setPlaybackState('playing');
    } else {
      void startBrowserNarration(narrationText, nextIdx);
    }
  };

  const isOutdated = Boolean(
    mode !== 'readback' && activeMeta && (activeMeta.outdated || activeMeta.briefVersion < briefVersion)
  );
  const progressPct =
    sentences.length > 0 ? Math.min(100, Math.round(((activeSentenceIdx + 1) / sentences.length) * 100)) : 0;

  return (
    <div className="no-print p-5 rounded-3xl bg-surface-card border border-outline shadow-[var(--shadow-soft)] flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-bold text-sm text-navy">Listen to Project Brief</h2>
            <p className="text-[11px] text-on-surface-muted">
              Grounded narration script generated by Gemini · Spoken via your browser&apos;s built-in voice
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-surface border border-outline">
          <button
            type="button"
            onClick={() => setMode('quick')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'quick' ? 'bg-navy text-white shadow-xs' : 'text-on-surface-muted hover:text-navy'
            }`}
          >
            Quick Summary
          </button>
          <button
            type="button"
            onClick={() => setMode('full')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'full' ? 'bg-navy text-white shadow-xs' : 'text-on-surface-muted hover:text-navy'
            }`}
          >
            Full Brief
          </button>
          <button
            type="button"
            onClick={() => setMode('readback')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === 'readback' ? 'bg-navy text-white shadow-xs' : 'text-on-surface-muted hover:text-navy'
            }`}
          >
            Read Back Requirements
          </button>
        </div>
      </div>

      {isOutdated && (
        <div className="p-3 rounded-xl bg-unclear-bg/60 border border-unclear/35 flex flex-wrap items-center justify-between gap-2 text-xs text-on-unclear-bg">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertTriangle className="w-4 h-4 text-unclear shrink-0" />
            Brief was updated (v{briefVersion}). Saved narration (v{activeMeta?.briefVersion}) is outdated.
          </span>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateAndPrepare(true, false)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-navy text-white text-[11px] font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Regenerate
          </button>
        </div>
      )}

      {!narrationText ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-on-surface-muted">
            {mode === 'quick'
              ? 'Creates a concise 30–60s executive summary from saved brief facts.'
              : mode === 'full'
                ? 'Creates a complete walkthrough covering every confirmed and TBC section.'
                : 'Reads back confirmed requirements, deliverables, deadlines, and open items.'}
          </span>
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateAndPrepare(false, true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {generating
              ? 'Preparing Script...'
              : mode === 'quick'
                ? 'Generate & Listen'
                : mode === 'full'
                  ? 'Narrate Full Brief'
                  : 'Read Back Now'}
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-surface border border-outline flex flex-col gap-3">
          {hasAudioFile && audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              onPlay={() => setPlaybackState('playing')}
              onPause={() => setPlaybackState('paused')}
              onEnded={() => setPlaybackState('idle')}
            />
          )}

          {/* Sentence progress bar */}
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono tabular-nums text-on-surface-muted whitespace-nowrap">
              {sentences.length > 0 ? `${activeSentenceIdx + 1} / ${sentences.length}` : '0 / 0'}
            </span>
            <div className="flex-1 h-1.5 rounded-full bg-outline/60 overflow-hidden">
              <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="text-[10px] font-semibold text-on-surface-muted whitespace-nowrap">
              {hasAudioFile ? 'Audio File' : 'Browser Voice'}
            </span>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePlayPause}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-navy text-white hover:bg-primary cursor-pointer"
                aria-label={playbackState === 'playing' ? 'Pause' : 'Play'}
              >
                {playbackState === 'playing' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={handleStop}
                title="Stop playback"
                aria-label="Stop playback"
                className="p-2 rounded-lg border border-outline bg-surface-card text-navy hover:bg-surface-subtle cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
              {!hasAudioFile && (
                <>
                  <button
                    type="button"
                    disabled={activeSentenceIdx === 0}
                    onClick={() => handleJumpSentence(-1)}
                    title="Previous sentence"
                    aria-label="Previous sentence"
                    className="p-2 rounded-lg border border-outline bg-surface-card text-navy hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeSentenceIdx >= sentences.length - 1}
                    onClick={() => handleJumpSentence(1)}
                    title="Next sentence"
                    aria-label="Next sentence"
                    className="p-2 rounded-lg border border-outline bg-surface-card text-navy hover:bg-surface-subtle disabled:opacity-40 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveSentenceIdx(0);
                  void startBrowserNarration(narrationText, 0);
                }}
                title="Restart narration"
                aria-label="Restart narration"
                className="p-2 rounded-lg border border-outline bg-surface-card text-navy hover:bg-surface-subtle cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <select
                value={speed}
                aria-label="Playback speed"
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="px-2 py-1.5 rounded-lg border border-outline bg-surface-card text-[11px] font-semibold text-navy"
              >
                {SPEED_OPTIONS.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}x
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!hasAudioFile && (
                <label className="hidden md:flex items-center gap-1.5 text-[10px] font-semibold text-on-surface-muted">
                  Pitch
                  <input
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.1}
                    value={pitch}
                    aria-label="Speech pitch"
                    onChange={(e) => setPitch(Number(e.target.value))}
                    className="w-14 accent-primary cursor-pointer"
                  />
                </label>
              )}
              <div className="hidden sm:flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-on-surface-muted" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  aria-label="Volume"
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-14 accent-primary cursor-pointer"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowTranscript((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline bg-surface-card text-[11px] font-semibold text-navy hover:bg-surface-subtle cursor-pointer"
              >
                <FileText className="w-3 h-3" /> Transcript
              </button>
              {/* Only offer download when a real audio file exists (never fake MP3 downloads) */}
              {hasAudioFile && audioUrl && (
                <a
                  href={audioUrl}
                  download={`${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${mode}-v${briefVersion}.mp3`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline bg-surface-card text-[11px] font-semibold text-navy hover:bg-surface-subtle"
                >
                  <Download className="w-3 h-3" /> MP3
                </a>
              )}
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerateAndPrepare(true, false)}
                title="Regenerate narration script"
                className="p-1.5 rounded-lg border border-outline bg-surface-card text-navy hover:bg-surface-subtle cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Highlighted sentence-by-sentence transcript */}
      {showTranscript && sentences.length > 0 && (
        <div className="p-4 rounded-2xl bg-surface border border-outline text-xs leading-relaxed text-navy flex flex-col gap-2 max-h-56 overflow-y-auto">
          <div className="font-display font-bold text-primary">
            Narration Script (v{briefVersion} · Click any sentence to jump)
          </div>
          <div className="flex flex-wrap gap-1">
            {sentences.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveSentenceIdx(idx);
                  void startBrowserNarration(narrationText, idx);
                }}
                className={`text-left px-1.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                  idx === activeSentenceIdx && playbackState !== 'idle'
                    ? 'bg-mint-soft text-navy font-semibold ring-1 ring-primary/40'
                    : 'hover:bg-surface-subtle text-navy/85'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-missing-bg border border-missing/30 text-on-missing-bg text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-missing" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
