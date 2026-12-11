import React, { useState, useRef } from 'react';
import { Mic, Square, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { AudioRecorder, transcribeAudioWithGemini } from '../utils/audioService';

interface VoiceMicButtonProps {
  onTranscribeComplete: (text: string) => void;
  prompt?: string;
  className?: string;
  iconOnly?: boolean;
  label?: string;
  title?: string;
}

export const VoiceMicButton: React.FC<VoiceMicButtonProps> = ({
  onTranscribeComplete,
  prompt = 'Transcribe this spoken travel inquiry precisely.',
  className = '',
  iconOnly = false,
  label = 'Voice Dictation',
  title = 'Speak with microphone (transcribed by gemini-3.5-transcribe)'
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<AudioRecorder | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startRecording = async () => {
    try {
      setErrorMsg(null);
      const recorder = new AudioRecorder();
      recorderRef.current = recorder;
      await recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Mic recording error:', err);
      setErrorMsg(
        err.name === 'NotAllowedError'
          ? 'Mic permission denied'
          : 'Failed to access mic'
      );
    }
  };

  const stopRecordingAndTranscribe = async () => {
    if (!recorderRef.current) return;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    try {
      setIsRecording(false);
      setIsTranscribing(true);

      const { blob } = await recorderRef.current.stop();
      recorderRef.current = null;

      // Call API using gemini-3.5-transcribe
      const result = await transcribeAudioWithGemini(blob, prompt);
      if (result.text && result.text.trim()) {
        onTranscribeComplete(result.text.trim());
      }
    } catch (err: any) {
      console.error('Transcription error:', err);
      setErrorMsg(err.message || 'Transcription failed');
      setTimeout(() => setErrorMsg(null), 3000);
    } finally {
      setIsTranscribing(false);
      setRecordingSeconds(0);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isRecording) {
      stopRecordingAndTranscribe();
    } else if (!isTranscribing) {
      startRecording();
    }
  };

  if (iconOnly) {
    return (
      <div className="relative inline-flex items-center">
        <button
          type="button"
          onClick={handleClick}
          disabled={isTranscribing}
          title={title}
          className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
            isRecording
              ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-600/30 ring-2 ring-rose-400'
              : isTranscribing
              ? 'bg-indigo-100 text-indigo-700 cursor-wait'
              : 'text-slate-500 hover:text-sky-600 hover:bg-slate-100'
          } ${className}`}
        >
          {isTranscribing ? (
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          ) : isRecording ? (
            <Square className="w-4 h-4 text-white" />
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        {isRecording && (
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-3xs font-bold bg-rose-600 text-white whitespace-nowrap shadow">
            {recordingSeconds}s • Stop
          </span>
        )}

        {errorMsg && (
          <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded text-3xs font-medium bg-slate-900 text-rose-300 whitespace-nowrap shadow z-20">
            {errorMsg}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleClick}
        disabled={isTranscribing}
        title={title}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
          isRecording
            ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30 ring-2 ring-rose-400 animate-pulse'
            : isTranscribing
            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 cursor-wait'
            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
        } ${className}`}
      >
        {isTranscribing ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            <span>Transcribing with gemini-3.5-transcribe...</span>
          </>
        ) : isRecording ? (
          <>
            <Square className="w-3.5 h-3.5 text-white" />
            <span>Recording ({recordingSeconds}s) • Click to finish</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5 text-sky-600" />
            <span>{label}</span>
          </>
        )}
      </button>

      {errorMsg && (
        <span className="absolute -bottom-8 left-0 px-2 py-1 rounded text-3xs font-medium bg-slate-900 text-rose-300 whitespace-nowrap shadow z-20 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 text-rose-400" />
          {errorMsg}
        </span>
      )}
    </div>
  );
};
