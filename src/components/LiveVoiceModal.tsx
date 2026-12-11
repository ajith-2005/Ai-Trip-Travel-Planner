import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  Bot, 
  User, 
  Radio, 
  Check, 
  RotateCcw,
  PlaneTakeoff,
  AlertCircle
} from 'lucide-react';
import { float32To16BitPCM, arrayBufferToBase64, base64ToFloat32Array } from '../utils/audioService';

interface LiveVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  destination?: string;
  onPlanTripFromVoice?: (transcript: string) => void;
}

interface TranscriptEntry {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const LiveVoiceModal: React.FC<LiveVoiceModalProps> = ({
  isOpen,
  onClose,
  destination = 'India',
  onPlanTripFromVoice
}) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isAiTalking, setIsAiTalking] = useState(false);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([
    {
      role: 'assistant',
      text: `Namaste! I'm your Live AI Travel Concierge powered by gemini-3.8-live. Speak to me naturally to plan journeys, transit routes, budget estimates in Indian Rupees (₹), and secret local spots!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  // Audio Context & WebSocket references
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef(false);
  const transcriptsEndRef = useRef<HTMLDivElement>(null);

  // Keep isMutedRef in sync to avoid stale closure in onaudioprocess
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    transcriptsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  // Start live session when modal opens
  useEffect(() => {
    if (isOpen) {
      startLiveSession();
    } else {
      endLiveSession();
    }

    return () => {
      endLiveSession();
    };
  }, [isOpen]);

  const startLiveSession = async () => {
    try {
      setIsConnecting(true);
      setErrorMessage(null);

      // 1. Request microphone stream
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      mediaStreamRef.current = stream;

      // 2. Initialize Audio Contexts
      // Input: 16kHz for Gemini Live API
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 16000
      });
      inputAudioCtxRef.current = inputCtx;

      // Output: 24kHz for model output playback
      const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 24000
      });
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      // 3. Audio Analyser for visual volume waves
      const analyser = inputCtx.createAnalyser();
      analyser.fftSize = 64;
      analyserRef.current = analyser;

      const source = inputCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      // ScriptProcessor to capture PCM chunks (buffer size 4096 = ~256ms at 16kHz)
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      source.connect(processor);
      processor.connect(inputCtx.destination);

      // 4. Connect WebSocket to server Live API bridge
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live-concierge`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        setIsConnecting(false);
        // Send initial greeting / setup metadata if needed
        ws.send(JSON.stringify({
          type: 'init',
          destination: destination || 'India'
        }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'audio' && msg.audio) {
            setIsAiTalking(true);
            playAudioChunk(msg.audio);
          } else if (msg.type === 'text' && msg.text) {
            setTranscripts(prev => [
              ...prev,
              {
                role: 'assistant',
                text: msg.text,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              }
            ]);
          } else if (msg.type === 'interrupted') {
            // Stop scheduled playback on user barge-in
            stopAllAudioPlayback();
            setIsAiTalking(false);
          } else if (msg.type === 'error') {
            console.warn('Live API warning from server:', msg.error);
            // Don't crash UI, notify user
            if (!isConnected) {
              setErrorMessage(msg.error);
            }
          }
        } catch (e) {
          console.error('Error handling live message:', e);
        }
      };

      ws.onerror = (e) => {
        console.warn('Live WebSocket error:', e);
        setIsConnecting(false);
      };

      ws.onclose = () => {
        setIsConnected(false);
        setIsConnecting(false);
      };

      // 5. Audio capture callback: send 16kHz 16-bit PCM base64
      processor.onaudioprocess = (e) => {
        if (isMutedRef.current || !ws || ws.readyState !== WebSocket.OPEN) {
          return;
        }

        const inputData = e.inputBuffer.getChannelData(0);
        
        // Check if user is actively speaking based on volume threshold
        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          sum += Math.abs(inputData[i]);
        }
        const avg = sum / inputData.length;
        setIsSpeaking(avg > 0.02);

        const pcmBuffer = float32To16BitPCM(inputData);
        const base64 = arrayBufferToBase64(pcmBuffer);

        ws.send(JSON.stringify({
          audio: base64
        }));
      };

      // 6. Visualizer loop
      const updateVolume = () => {
        if (analyserRef.current) {
          const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          setVolumeLevel(avg / 255); // 0.0 to 1.0
        }
        animFrameRef.current = requestAnimationFrame(updateVolume);
      };
      updateVolume();

    } catch (err: any) {
      console.error('Failed to initialize Live session:', err);
      setIsConnecting(false);
      setIsConnected(false);
      setErrorMessage(
        err.name === 'NotAllowedError'
          ? 'Microphone access was denied. Please allow microphone permissions in your browser.'
          : err.message || 'Could not start Live Voice session.'
      );
    }
  };

  const playAudioChunk = (base64Audio: string) => {
    const outputCtx = outputAudioCtxRef.current;
    if (!outputCtx) return;

    if (outputCtx.state === 'suspended') {
      outputCtx.resume();
    }

    try {
      const float32Array = base64ToFloat32Array(base64Audio);
      if (float32Array.length === 0) return;

      const buffer = outputCtx.createBuffer(1, float32Array.length, 24000);
      buffer.getChannelData(0).set(float32Array);

      const source = outputCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(outputCtx.destination);

      const now = outputCtx.currentTime;
      const start = Math.max(now, nextStartTimeRef.current);
      source.start(start);
      nextStartTimeRef.current = start + buffer.duration;

      activeSourcesRef.current.push(source);

      source.onended = () => {
        const index = activeSourcesRef.current.indexOf(source);
        if (index > -1) {
          activeSourcesRef.current.splice(index, 1);
        }
        if (activeSourcesRef.current.length === 0) {
          setIsAiTalking(false);
        }
      };
    } catch (err) {
      console.error('Error playing audio chunk:', err);
    }
  };

  const stopAllAudioPlayback = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch (e) {}
    });
    activeSourcesRef.current = [];
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
    setIsAiTalking(false);
  };

  const endLiveSession = () => {
    stopAllAudioPlayback();

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current && inputAudioCtxRef.current.state !== 'closed') {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current && outputAudioCtxRef.current.state !== 'closed') {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setIsConnected(false);
    setIsConnecting(false);
    setIsSpeaking(false);
    setIsAiTalking(false);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const handleQuickPrompt = (text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      setTranscripts(prev => [
        ...prev,
        {
          role: 'user',
          text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
      wsRef.current.send(JSON.stringify({ text }));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-950 via-slate-900 to-sky-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
                <Radio className="w-5 h-5 animate-pulse" />
              </div>
              {isConnected && (
                <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-slate-900 rounded-full" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-white font-bold text-base sm:text-lg">Live Voice Concierge</h3>
                <span className="px-2 py-0.5 rounded-full text-3xs font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  gemini-3.8-live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Real-time two-way voice conversation • Low latency
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={endLiveSession}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/80 transition cursor-pointer"
              title="Restart session"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/80 transition cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Central Audio Waveform & Status Visualizer */}
        <div className="p-6 bg-slate-950/60 border-b border-slate-800/80 flex flex-col items-center justify-center text-center relative overflow-hidden">
          {/* Ambient Glow */}
          <div 
            className="absolute w-72 h-72 rounded-full blur-3xl pointer-events-none transition-all duration-300 opacity-20"
            style={{
              background: isAiTalking 
                ? 'radial-gradient(circle, #38bdf8 0%, transparent 70%)' 
                : isSpeaking 
                ? 'radial-gradient(circle, #818cf8 0%, transparent 70%)' 
                : 'radial-gradient(circle, #6366f1 0%, transparent 70%)'
            }}
          />

          {/* Interactive Visualizer Orb */}
          <div className="relative mb-4">
            <div 
              className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-transform duration-100 ${
                isAiTalking 
                  ? 'bg-gradient-to-tr from-sky-600 to-cyan-400 ring-8 ring-sky-500/30 shadow-xl shadow-sky-500/40 animate-pulse'
                  : isSpeaking
                  ? 'bg-gradient-to-tr from-indigo-600 to-violet-500 ring-8 ring-indigo-500/30 shadow-xl shadow-indigo-500/40'
                  : 'bg-slate-800 border-2 border-slate-700'
              }`}
              style={{
                transform: `scale(${1 + Math.min(volumeLevel * 0.4, 0.4)})`
              }}
            >
              {isAiTalking ? (
                <Sparkles className="w-10 h-10 text-white animate-spin" />
              ) : isMuted ? (
                <MicOff className="w-10 h-10 text-slate-500" />
              ) : (
                <Mic className="w-10 h-10 text-white" />
              )}
            </div>

            {/* Speaking / Listening Rings */}
            {isConnected && (
              <div className="absolute inset-0 rounded-full border border-sky-400/30 animate-ping pointer-events-none" />
            )}
          </div>

          {/* Status Text */}
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${
                isAiTalking 
                  ? 'bg-cyan-400 animate-pulse' 
                  : isSpeaking 
                  ? 'bg-indigo-400 animate-pulse' 
                  : isConnected 
                  ? 'bg-emerald-400' 
                  : 'bg-amber-400 animate-bounce'
              }`} />
              <span className="text-sm font-semibold text-slate-200">
                {isConnecting
                  ? 'Connecting to Gemini Live API...'
                  : isAiTalking
                  ? 'Gemini Live is speaking...'
                  : isSpeaking
                  ? 'Listening to you...'
                  : isConnected
                  ? 'Listening • Speak whenever you like'
                  : 'Session Disconnected'}
              </span>
            </div>
            <p className="text-2xs text-slate-400">
              Low latency audio streaming • 16kHz input → 24kHz output
            </p>
          </div>

          {errorMessage && (
            <div className="mt-3 px-3 py-1.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-center gap-2 max-w-md">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        {/* Live Conversation Transcript Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-900/50">
          <div className="text-2xs uppercase tracking-wider font-semibold text-slate-400 text-center pb-1">
            Live Speech Transcript
          </div>

          {transcripts.map((entry, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {entry.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5" />
                </div>
              )}
              <div
                className={`p-3 rounded-2xl text-xs sm:text-sm max-w-[85%] leading-relaxed ${
                  entry.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-br-xs'
                    : 'bg-slate-800 text-slate-200 border border-slate-700/80 rounded-bl-xs'
                }`}
              >
                <div className="flex items-center justify-between gap-4 mb-1 text-3xs text-slate-400">
                  <span className="font-semibold text-indigo-300">
                    {entry.role === 'user' ? 'You' : 'Gemini 3.8 Live'}
                  </span>
                  <span>{entry.timestamp}</span>
                </div>
                <p className="whitespace-pre-wrap">{entry.text}</p>
              </div>
              {entry.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-700 text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          ))}

          <div ref={transcriptsEndRef} />
        </div>

        {/* Quick Suggested Travel Questions */}
        <div className="px-4 py-2.5 bg-slate-950/80 border-t border-slate-800">
          <p className="text-3xs uppercase font-semibold text-slate-400 mb-1.5 tracking-wider">
            Quick Inquiries (Tap to ask model):
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {[
              `What is a great 3-day itinerary for ${destination} under ₹25,000?`,
              `How should I travel: train, flight, or road trip?`,
              `What are the must-eat authentic street foods?`,
              `What is the weather like and what clothes should I pack?`
            ].map((q, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleQuickPrompt(q)}
                className="text-2xs px-3 py-1.5 rounded-full bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-white border border-slate-700 whitespace-nowrap transition cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Voice Controls */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition cursor-pointer ${
                isMuted
                  ? 'bg-amber-600/20 text-amber-300 border border-amber-500/40 hover:bg-amber-600/30'
                  : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
              }`}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-emerald-400" />}
              <span>{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
            </button>

            {isAiTalking && (
              <button
                type="button"
                onClick={stopAllAudioPlayback}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 border border-slate-700 transition cursor-pointer"
                title="Interrupt audio playback"
              >
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                <span>Interrupt</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onPlanTripFromVoice && (
              <button
                type="button"
                onClick={() => {
                  const combined = transcripts
                    .map(t => `${t.role === 'user' ? 'Traveler' : 'Concierge'}: ${t.text}`)
                    .join('\n');
                  onPlanTripFromVoice(combined);
                  onClose();
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-lg shadow-sky-600/20 transition cursor-pointer"
              >
                <PlaneTakeoff className="w-4 h-4" />
                <span>Generate Itinerary From Voice</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs sm:text-sm transition cursor-pointer"
            >
              End Call
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
