import React, { useState, useRef } from 'react';
import { 
  X, 
  Mic, 
  Square, 
  Upload, 
  FileAudio, 
  Sparkles, 
  Copy, 
  Check, 
  PlaneTakeoff, 
  Loader2, 
  Volume2, 
  RefreshCw,
  Info
} from 'lucide-react';
import { AudioRecorder, transcribeAudioWithGemini } from '../utils/audioService';

interface AudioTranscriberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlanTripFromTranscript: (transcript: string) => void;
}

export const AudioTranscriberModal: React.FC<AudioTranscriberModalProps> = ({
  isOpen,
  onClose,
  onPlanTripFromTranscript
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribedText, setTranscribedText] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const recorderRef = useRef<AudioRecorder | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleStartRecord = async () => {
    try {
      setStatusMessage(null);
      const recorder = new AudioRecorder();
      recorderRef.current = recorder;
      await recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error('Failed to start recording:', err);
      setStatusMessage('Microphone access denied. Please allow microphone permissions.');
    }
  };

  const handleStopRecord = async () => {
    if (!recorderRef.current) return;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    try {
      setIsRecording(false);
      setIsTranscribing(true);
      setStatusMessage('Transcribing speech using model gemini-3.5-transcribe...');

      const { blob } = await recorderRef.current.stop();
      recorderRef.current = null;
      setAudioBlob(blob);
      setAudioUrl(URL.createObjectURL(blob));

      const result = await transcribeAudioWithGemini(blob);
      setTranscribedText(result.text || 'No speech detected in audio.');
      setStatusMessage(null);
    } catch (err: any) {
      console.error('Transcription error:', err);
      setStatusMessage(err.message || 'Transcription failed.');
    } finally {
      setIsTranscribing(false);
      setRecordingSeconds(0);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsTranscribing(true);
      setStatusMessage(`Uploading & transcribing "${file.name}" with gemini-3.5-transcribe...`);
      setAudioBlob(file);
      setAudioUrl(URL.createObjectURL(file));

      const result = await transcribeAudioWithGemini(file);
      setTranscribedText(result.text || 'No text detected in audio file.');
      setStatusMessage(null);
    } catch (err: any) {
      console.error('File transcription error:', err);
      setStatusMessage(err.message || 'Failed to transcribe audio file.');
    } finally {
      setIsTranscribing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleCopy = () => {
    if (!transcribedText) return;
    navigator.clipboard.writeText(transcribedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const samplePrompts = [
    "Plan a 4-day trip to Jaipur and Udaipur for a couple with a moderate budget of 35000 rupees. We love palaces, street food, and photography.",
    "I want to take a bike trip from Bengaluru to Munnar in winter. What route and scenic stops do you recommend?",
    "Suggest a family holiday to Goa for 5 days with quiet beaches and seafood restaurants."
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-sky-300">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg">Voice Audio Transcriber</h3>
                <span className="px-2 py-0.5 rounded-full text-3xs font-bold uppercase tracking-wider bg-sky-500/20 text-sky-200 border border-sky-400/30">
                  gemini-3.5-transcribe
                </span>
              </div>
              <p className="text-xs text-sky-200/80">
                Dictate your travel thoughts or upload voice notes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Record / Upload Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Record Mic Card */}
            <div className="p-4 rounded-2xl border-2 border-slate-200 hover:border-sky-500 bg-slate-50 transition flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-sky-100 flex items-center justify-center text-sky-600">
                {isRecording ? (
                  <div className="relative flex items-center justify-center">
                    <span className="absolute w-12 h-12 bg-rose-500/30 rounded-full animate-ping" />
                    <Square className="w-6 h-6 text-rose-600 fill-rose-600" />
                  </div>
                ) : (
                  <Mic className="w-6 h-6" />
                )}
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-800">
                  {isRecording ? `Recording... (${recordingSeconds}s)` : 'Speak with Microphone'}
                </h4>
                <p className="text-2xs text-slate-500">
                  {isRecording ? 'Click stop to transcribe' : 'Dictate your destination & budget'}
                </p>
              </div>
              <button
                type="button"
                onClick={isRecording ? handleStopRecord : handleStartRecord}
                disabled={isTranscribing}
                className={`w-full py-2.5 px-4 rounded-xl font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-2 ${
                  isRecording
                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-md animate-pulse'
                    : 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span>Stop Recording</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <span>Start Recording</span>
                  </>
                )}
              </button>
            </div>

            {/* Upload File Card */}
            <div className="p-4 rounded-2xl border-2 border-slate-200 hover:border-indigo-500 bg-slate-50 transition flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                <FileAudio className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-800">Upload Audio File</h4>
                <p className="text-2xs text-slate-500">MP3, WAV, WEBM, M4A up to 25MB</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
                id="audio-file-upload"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isTranscribing || isRecording}
                className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs bg-slate-800 hover:bg-slate-900 text-white shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Select Audio File</span>
              </button>
            </div>
          </div>

          {/* Status / Loading indicator */}
          {isTranscribing && (
            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs flex items-center gap-3 animate-pulse">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600 shrink-0" />
              <div>
                <div className="font-bold">Transcribing Audio...</div>
                <div className="text-2xs text-indigo-600">Powered by model: gemini-3.5-transcribe</div>
              </div>
            </div>
          )}

          {statusMessage && !isTranscribing && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Audio Player preview if available */}
          {audioUrl && (
            <div className="p-3 rounded-2xl bg-slate-100 border border-slate-200 flex items-center gap-3">
              <Volume2 className="w-4 h-4 text-slate-600 shrink-0" />
              <audio src={audioUrl} controls className="w-full h-8" />
            </div>
          )}

          {/* Transcribed Text Area */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                <span>Transcribed Speech Output:</span>
              </label>
              {transcribedText && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-2xs font-semibold text-slate-600 hover:text-sky-600 transition cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy Text'}</span>
                </button>
              )}
            </div>

            <textarea
              rows={4}
              value={transcribedText}
              onChange={(e) => setTranscribedText(e.target.value)}
              placeholder="Your transcribed travel request will appear here... You can edit or refine it before generating your itinerary."
              className="w-full p-3.5 rounded-2xl border border-slate-200 bg-white text-slate-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 leading-relaxed shadow-xs"
            />
          </div>

          {/* Sample voice inquiries */}
          <div className="space-y-1.5">
            <div className="text-3xs uppercase font-semibold text-slate-400">
              Need inspiration? Try speaking something like:
            </div>
            <div className="space-y-1">
              {samplePrompts.map((p, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setTranscribedText(p)}
                  className="w-full text-left p-2 rounded-xl text-2xs bg-slate-50 hover:bg-sky-50 hover:text-sky-800 text-slate-600 border border-slate-200/70 transition cursor-pointer truncate"
                >
                  "{p}"
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setTranscribedText('');
              setAudioBlob(null);
              setAudioUrl(null);
            }}
            className="px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!transcribedText.trim()}
              onClick={() => {
                onPlanTripFromTranscript(transcribedText);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-sky-600/20 transition disabled:opacity-50 cursor-pointer"
            >
              <PlaneTakeoff className="w-4 h-4" />
              <span>Generate Trip From Voice</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
