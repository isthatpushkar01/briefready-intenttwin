import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { UploadCloud, FileAudio, Trash2, Sparkles, Loader2, AlertCircle, Users } from 'lucide-react';
import { formatBytes } from '../lib/audioUtils';
import { transcribeAudioFile } from '../lib/voiceApi';
import type { SpeakerSegment, VoiceLanguage } from '../types';

const ACCEPTED_EXTS = ['.mp3', '.wav', '.m4a', '.webm', '.ogg', '.aac', '.flac'];
const MAX_BYTES = 20 * 1024 * 1024;

interface AudioUploadCardProps {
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

export function AudioUploadCard({ language, onTranscribed }: AudioUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speakers, setSpeakers] = useState<SpeakerSegment[]>([]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const acceptFile = (next: File | undefined) => {
    if (!next) return;
    setError(null);
    setSpeakers([]);
    const lowerName = next.name.toLowerCase();
    const extOk = ACCEPTED_EXTS.some((ext) => lowerName.endsWith(ext));
    if (!extOk && !next.type.startsWith('audio/')) {
      setError('Unsupported audio format. Please upload MP3, WAV, M4A, WebM, OGG, AAC, or FLAC.');
      return;
    }
    if (next.size > MAX_BYTES) {
      setError('File exceeds the 20 MB limit. Compress or trim the recording and retry.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(URL.createObjectURL(next));
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    acceptFile(e.target.files?.[0]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleRemove = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFile(null);
    setSpeakers([]);
    setError(null);
  };

  const handleTranscribe = async () => {
    if (!file) return;
    setError(null);
    setTranscribing(true);
    try {
      const result = await transcribeAudioFile(file, file.name, {
        language,
        diarize: true,
      });
      setSpeakers(result.speakers);
      onTranscribed({
        originalText: result.text,
        speakers: result.speakers,
        durationSec: result.durationSec,
        mimeType: result.mimeType || file.type,
        fileName: result.fileName || file.name,
        languageCode: result.languageCode || language,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to transcribe this file. Please retry.');
    } finally {
      setTranscribing(false);
    }
  };

  const updateSpeakerRole = (speakerName: string, roleLabel: SpeakerSegment['roleLabel']) => {
    setSpeakers((prev) =>
      prev.map((s) => (s.speaker === speakerName ? { ...s, roleLabel } : s))
    );
  };

  const uniqueSpeakers = Array.from(new Set(speakers.map((s) => s.speaker)));

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-surface border border-outline flex flex-col gap-4">
      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          className={`p-8 rounded-2xl border-2 border-dashed transition-all text-center cursor-pointer ${
            dragging
              ? 'border-primary bg-mint-soft/40'
              : 'border-outline-strong bg-surface-card hover:border-primary/60'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_EXTS.join(',')}
            onChange={handleInputChange}
            className="hidden"
          />
          <UploadCloud className="w-9 h-9 text-primary mx-auto mb-2.5" />
          <p className="font-display font-bold text-sm text-navy">
            Drop a client call recording here, or click to browse
          </p>
          <p className="mt-1 text-xs text-on-surface-muted">
            Supports MP3, WAV, M4A, WebM, OGG, FLAC · Max 20 MB · Transcribed via Gemini
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-mint-soft text-primary flex items-center justify-center shrink-0">
                <FileAudio className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm text-navy truncate">{file.name}</div>
                <div className="text-[11px] text-on-surface-muted font-mono">
                  {formatBytes(file.size)} · {file.type || 'audio'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={transcribing}
                onClick={() => void handleTranscribe()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-navy text-white text-xs font-semibold hover:bg-primary disabled:opacity-50 cursor-pointer"
              >
                {transcribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {transcribing ? 'Transcribing...' : 'Transcribe Audio'}
              </button>
              <button
                type="button"
                disabled={transcribing}
                onClick={handleRemove}
                aria-label="Remove audio file"
                className="p-2 rounded-xl text-on-surface-muted hover:text-missing hover:bg-missing-bg/60 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
          {previewUrl && <audio controls src={previewUrl} className="w-full h-9" />}
        </div>
      )}

      {/* Neutral speaker diarization role assignment (never assumes Client vs Developer) */}
      {speakers.length > 0 && (
        <div className="p-4 rounded-2xl bg-surface-card border border-outline flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-navy">
              <Users className="w-3.5 h-3.5 text-primary" />
              Detected Speakers (assign roles manually)
            </span>
            <span className="text-[10px] text-on-surface-muted">Neutral labels until you confirm roles</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {uniqueSpeakers.map((spk) => {
              const currRole = speakers.find((s) => s.speaker === spk)?.roleLabel || 'Unassigned';
              return (
                <label key={spk} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface border border-outline text-xs">
                  <span className="font-semibold text-navy">{spk}:</span>
                  <select
                    value={currRole}
                    onChange={(e) => updateSpeakerRole(spk, e.target.value as SpeakerSegment['roleLabel'])}
                    className="bg-transparent text-xs text-primary font-semibold focus:outline-none"
                  >
                    <option value="Unassigned">Unassigned</option>
                    <option value="Client">Client</option>
                    <option value="Developer">Developer</option>
                    <option value="Project Manager">Project Manager</option>
                    <option value="Stakeholder">Stakeholder</option>
                  </select>
                </label>
              );
            })}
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
