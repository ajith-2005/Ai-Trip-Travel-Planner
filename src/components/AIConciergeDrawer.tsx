import React, { useState, useRef, useEffect } from 'react';
import { TripPlan } from '../types';
import { Sparkles, Send, X, Bot, User, Trash2, Compass, Radio } from 'lucide-react';
import { VoiceMicButton } from './VoiceMicButton';
import { apiUrl } from '../utils/auth';

interface AIConciergeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  trip: TripPlan;
  onOpenLiveVoice?: () => void;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export const AIConciergeDrawer: React.FC<AIConciergeDrawerProps> = ({ isOpen, onClose, trip, onOpenLiveVoice }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Hello! I'm your personal AI Concierge for ${trip.destination}. I know your full ${trip.daysCount}-day itinerary. Ask me for cafe suggestions, transit navigation, dress codes, or backup plans anytime!`
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const quickQuestions = [
    `Best coffee spots near my Day 1 itinerary?`,
    `What should I wear considering the weather?`,
    `What is a great rainy day alternative?`,
    `How do I get around cheaply in ${trip.destination.split(',')[0]}?`
  ];

  const handleSend = async (messageText?: string) => {
    const textToSend = messageText || input;
    if (!textToSend.trim() || loading) return;

    const userMsg: Message = { role: 'user', content: textToSend };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/chat-concierge'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: trip.destination,
          message: textToSend,
          itineraryContext: {
            daysCount: trip.daysCount,
            travelStyle: trip.travelStyle,
            budget: trip.budgetLevel,
            pace: trip.pace,
            days: trip.days.map(d => ({
              day: d.dayNumber,
              theme: d.theme,
              spots: d.activities.map(a => a.title)
            }))
          }
        })
      });

      const data = await response.json();
      const reply = data.reply || `Enjoy exploring ${trip.destination}!`;
      setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I ran into an issue connecting to the travel guide service. Please try again shortly!'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 md:w-[420px] bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-300">
      {/* Header */}
      <div className="p-4 bg-gradient-to-r from-indigo-900 to-slate-900 text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm">AI Travel Concierge</h3>
            <p className="text-2xs text-indigo-200 truncate max-w-[200px]">{trip.destination}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {onOpenLiveVoice && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLiveVoice();
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/30 hover:bg-indigo-500/50 text-indigo-200 text-xs font-semibold border border-indigo-400/30 transition cursor-pointer"
              title="Start Live Voice call with gemini-3.8-live"
            >
              <Radio className="w-3.5 h-3.5 text-indigo-300 animate-pulse" />
              <span>Voice Call</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMessages([messages[0]])}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
            title="Clear Chat"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5" />
              </div>
            )}
            <div
              className={`p-3 rounded-2xl text-xs sm:text-sm max-w-[82%] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-sky-600 text-white rounded-br-xs'
                  : 'bg-white text-slate-800 border border-slate-200 shadow-2xs rounded-bl-xs'
              }`}
            >
              {msg.content}
            </div>
            {msg.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-slate-700 text-white flex items-center justify-center text-xs shrink-0 mt-0.5">
                <User className="w-3.5 h-3.5" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
            <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-spin" />
            </div>
            <span>Concierge is looking up recommendations...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompt Chips */}
      <div className="p-2.5 border-t border-slate-100 bg-white">
        <p className="text-2xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 px-1">
          Quick Inquiries
        </p>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {quickQuestions.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSend(q)}
              className="text-2xs px-2.5 py-1 rounded-full bg-slate-100 hover:bg-sky-50 hover:text-sky-700 text-slate-600 whitespace-nowrap transition border border-slate-200"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about your trip..."
          className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
        <VoiceMicButton
          iconOnly
          prompt="Transcribe this traveler's question for the concierge accurately."
          title="Speak your question (transcribed by gemini-3.5-transcribe)"
          onTranscribeComplete={(text) => {
            setInput(text);
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="p-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white transition disabled:opacity-50 cursor-pointer shadow-xs"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
