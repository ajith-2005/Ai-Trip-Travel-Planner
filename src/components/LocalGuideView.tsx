import React, { useState } from 'react';
import { TripPlan, UsefulPhrase } from '../types';
import { BookOpen, Utensils, Shield, Volume2, Check, Sparkles, AlertTriangle } from 'lucide-react';

interface LocalGuideViewProps {
  trip: TripPlan;
}

export const LocalGuideView: React.FC<LocalGuideViewProps> = ({ trip }) => {
  const [speakingPhrase, setSpeakingPhrase] = useState<string | null>(null);
  const tips = trip.localTips;

  const handleSpeak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    setSpeakingPhrase(text);
    utterance.onend = () => setSpeakingPhrase(null);
    utterance.onerror = () => setSpeakingPhrase(null);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div
        data-testid="local-guide-banner"
        className="bg-gradient-to-r from-sky-800 to-indigo-900 text-white rounded-2xl p-6 sm:p-7 shadow-xs"
      >
        <div className="flex items-center gap-2 text-sky-200 text-xs font-semibold uppercase tracking-wider mb-1">
          <BookOpen className="w-4 h-4" /> Local Cultural & Safety Guide
        </div>
        <h2 className="text-xl sm:text-2xl font-bold">
          Insider Culture & Travel Wisdom for {trip.destination}
        </h2>
        <p className="text-sky-100 text-xs sm:text-sm mt-1 max-w-2xl">
          Respect local customs, stay safe, and enjoy unforgettable authentic flavors with confidence.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Cultural Etiquette */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 mb-4">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-800">Cultural Etiquette & Customs</h3>
              <p className="text-2xs text-slate-400">Do&apos;s and Don&apos;ts for courteous travel</p>
            </div>
          </div>

          <ul className="space-y-3">
            {tips.etiquette?.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-2xs flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Must-Try Foods */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 mb-4">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-800">Must-Try Regional Specialties</h3>
              <p className="text-2xs text-slate-400">Iconic local dishes not to miss</p>
            </div>
          </div>

          <div className="space-y-3">
            {tips.mustTryFoods?.map((food, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-amber-50/50 border border-amber-100 text-xs sm:text-sm text-slate-700">
                <span className="font-semibold text-amber-950 block">{food.split(':')[0]}</span>
                {food.includes(':') && (
                  <span className="text-slate-600 text-xs mt-0.5 block">{food.split(':').slice(1).join(':')}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Safety & Practical Transit Tips */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 mb-4">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-800">Safety & Local Navigation</h3>
              <p className="text-2xs text-slate-400">Emergency & navigation awareness</p>
            </div>
          </div>

          <ul className="space-y-3">
            {tips.safetyTips?.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Essential Local Phrases */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <Volume2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-800">Useful Local Phrases</h3>
                <p className="text-2xs text-slate-400">Click speaker to listen to pronunciation</p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {tips.usefulPhrases?.map((phraseObj, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-sky-50/50 transition"
              >
                <div>
                  <div className="font-bold text-slate-800 text-xs sm:text-sm">
                    {phraseObj.phrase}
                  </div>
                  <div className="text-2xs sm:text-xs text-slate-500">{phraseObj.translation}</div>
                </div>

                {'speechSynthesis' in window && (
                  <button
                    type="button"
                    onClick={() => handleSpeak(phraseObj.phrase)}
                    className={`p-1.5 rounded-lg border transition ${
                      speakingPhrase === phraseObj.phrase
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                    title="Pronounce phrase"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
