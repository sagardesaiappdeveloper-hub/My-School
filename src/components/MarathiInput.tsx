import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { Language } from '../types';
import {
  aiTransliterateMarathi,
  transliterateCompletedWords,
  transliterateFullText,
} from '../utils/marathiTranslit';
import { VoiceInputButton } from './VoiceInputButton';

interface MarathiInputProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  language: Language;
  required?: boolean;
  maxLength?: number;
  className?: string;
  onNotify?: (msg: string) => void;
  defaultTranslit?: boolean;
  allowAiPolish?: boolean;
}

export function MarathiInput({
  id,
  value,
  onChange,
  placeholder,
  language,
  required,
  maxLength,
  className = '',
  onNotify,
  defaultTranslit,
  allowAiPolish = false,
}: MarathiInputProps) {
  const [translitOn, setTranslitOn] = useState<boolean>(
    defaultTranslit !== undefined ? defaultTranslit : language === 'mr'
  );
  const [polishing, setPolishing] = useState(false);

  const handleChange = (raw: string) => {
    if (!translitOn) {
      onChange(raw);
      return;
    }
    onChange(transliterateCompletedWords(raw));
  };

  const handleBlur = () => {
    if (translitOn && /[a-zA-Z]/.test(value)) {
      onChange(transliterateFullText(value));
    }
  };

  const handleAiPolish = async () => {
    if (!value.trim() || polishing) return;
    setPolishing(true);
    try {
      const converted = await aiTransliterateMarathi(value);
      onChange(converted);
    } finally {
      setPolishing(false);
    }
  };

  return (
    <div
      className={`flex items-center gap-1 rounded-xl border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B] ${className}`}
    >
      <input
        id={id}
        type="text"
        required={required}
        maxLength={maxLength}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-base text-[#FAF5E9] placeholder-[#9B8CB3] outline-none sm:text-sm"
      />
      <button
        type="button"
        onClick={() => {
          const next = !translitOn;
          setTranslitOn(next);
          if (next && /[a-zA-Z]/.test(value)) {
            onChange(transliterateFullText(value));
          }
          onNotify?.(
            next
              ? 'मराठी टायपिंग सुरू: इंग्रजीत लिहा (उदा. Namaskar → नमस्कार)'
              : 'इंग्रजी टायपिंग सुरू'
          );
        }}
        title={translitOn ? 'मराठी टायपिंग सुरू (बदलण्यासाठी दाबा)' : 'इंग्रजी टायपिंग सुरू (मराठीसाठी दाबा)'}
        className={`shrink-0 rounded-md px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
          translitOn
            ? 'bg-[#E5B84B] text-[#140924]'
            : 'border border-[#E5B84B]/25 text-[#C7BBD6] hover:text-[#F2CF73]'
        }`}
      >
        {translitOn ? 'अ' : 'A'}
      </button>
      {allowAiPolish && /[a-zA-Z]/.test(value) && (
        <button
          type="button"
          onClick={() => void handleAiPolish()}
          disabled={polishing}
          title="AI अचूक मराठी स्पेलिंग"
          className="shrink-0 rounded-md p-1.5 text-[#F2CF73] hover:bg-[#2B1A4D] disabled:opacity-50 cursor-pointer"
        >
          <Sparkles className={`h-4 w-4 ${polishing ? 'animate-pulse' : ''}`} />
        </button>
      )}
      <VoiceInputButton
        language={language}
        onResult={(text) => onChange(value ? `${value} ${text}` : text)}
        onUnsupported={onNotify}
      />
    </div>
  );
}

interface MarathiTextareaProps {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  language: Language;
  rows?: number;
  maxLength?: number;
  className?: string;
  onNotify?: (msg: string) => void;
  defaultTranslit?: boolean;
}

export function MarathiTextarea({
  id,
  value,
  onChange,
  placeholder,
  language,
  rows = 3,
  maxLength,
  className = '',
  onNotify,
  defaultTranslit,
}: MarathiTextareaProps) {
  const [translitOn, setTranslitOn] = useState<boolean>(
    defaultTranslit !== undefined ? defaultTranslit : language === 'mr'
  );
  const [polishing, setPolishing] = useState(false);

  const handleChange = (raw: string) => {
    if (!translitOn) {
      onChange(raw);
      return;
    }
    onChange(transliterateCompletedWords(raw));
  };

  const handleBlur = () => {
    if (translitOn && /[a-zA-Z]/.test(value)) {
      onChange(transliterateFullText(value));
    }
  };

  const handleAiPolish = async () => {
    if (!value.trim() || polishing) return;
    setPolishing(true);
    try {
      const converted = await aiTransliterateMarathi(value);
      onChange(converted);
    } finally {
      setPolishing(false);
    }
  };

  return (
    <div
      className={`rounded-xl border border-[#E5B84B]/25 bg-[#140924] p-2 focus-within:border-[#E5B84B] ${className}`}
    >
      <textarea
        id={id}
        rows={rows}
        maxLength={maxLength}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        placeholder={placeholder}
        className="w-full resize-y bg-transparent px-2 py-1.5 text-base leading-relaxed text-[#FAF5E9] placeholder-[#9B8CB3] outline-none sm:text-sm"
      />
      <div className="mt-1 flex items-center justify-between border-t border-[#E5B84B]/10 pt-1.5">
        <span className="px-1.5 text-[11px] text-[#9B8CB3]">
          {translitOn ? 'इंग्रजीत लिहा → आपोआप मराठी होईल (उदा. Namaskar → नमस्कार)' : 'English typing active'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !translitOn;
              setTranslitOn(next);
              if (next && /[a-zA-Z]/.test(value)) {
                onChange(transliterateFullText(value));
              }
            }}
            className={`rounded-md px-2 py-1 text-xs font-bold cursor-pointer ${
              translitOn
                ? 'bg-[#E5B84B] text-[#140924]'
                : 'border border-[#E5B84B]/25 text-[#C7BBD6] hover:text-[#F2CF73]'
            }`}
          >
            {translitOn ? 'मराठी अ' : 'EN'}
          </button>
          {/[a-zA-Z]/.test(value) && (
            <button
              type="button"
              onClick={() => void handleAiPolish()}
              disabled={polishing}
              title="AI मराठी रूपांतर"
              className="rounded-md p-1.5 text-[#F2CF73] hover:bg-[#2B1A4D] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className={`h-4 w-4 ${polishing ? 'animate-pulse' : ''}`} />
            </button>
          )}
          <VoiceInputButton
            language={language}
            onResult={(text) => onChange(value ? `${value} ${text}` : text)}
            onUnsupported={onNotify}
          />
        </div>
      </div>
    </div>
  );
}
