import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import type { Language } from '../types';
import { getAuthJsonHeaders } from '../utils/firebase';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

interface VoiceInputButtonProps {
  language: Language;
  onResult: (spokenText: string) => void;
  digitsOnly?: boolean;
  disabled?: boolean;
  className?: string;
  onUnsupported?: (msg: string) => void;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.slice(result.indexOf(',') + 1) : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read audio clip'));
    reader.readAsDataURL(blob);
  });
}

function mapRecognitionLang(lang: Language): string {
  if (lang === 'mr') return 'mr-IN';
  if (lang === 'hi') return 'hi-IN';
  return 'en-IN';
}

export function VoiceInputButton({
  language,
  onResult,
  digitsOnly = false,
  disabled = false,
  className = '',
  onUnsupported,
}: VoiceInputButtonProps) {
  const [phase, setPhase] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autoStopTimerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const speechHadFinalRef = useRef(false);

  const msg = {
    startTip:
      language === 'mr'
        ? 'मराठी व्हॉइस टायपिंग (mr-IN) — क्लिक करून बोला'
        : language === 'hi'
          ? 'बोलकर टाइप करें (hi-IN) — क्लिक करके बोलें'
          : 'Voice typing — tap to speak',
    stopTip:
      language === 'mr'
        ? 'थांबवा आणि मजकूर तयार करा'
        : language === 'hi'
          ? 'रोकें और टेक्स्ट बनाएं'
          : 'Stop and transcribe',
    listeningToast:
      language === 'mr'
        ? 'मराठी व्हॉइस टायपिंग सुरू आहे (mr-IN)... स्पष्ट बोला.'
        : language === 'hi'
          ? 'माइक चालू है... बोलने के बाद दोबारा बटन दबाएँ।'
          : 'Listening... tap the button again when finished speaking.',
    unsupported:
      language === 'mr'
        ? 'या ब्राउझरमध्ये मायक्रोफोन उपलब्ध नाही. कृपया Google Chrome किंवा नवीन टॅबमध्ये उघडा.'
        : language === 'hi'
          ? 'इस ब्राउज़र में माइक उपलब्ध नहीं है। कृपया Google Chrome में खोलें।'
          : 'Microphone recording is unavailable here. Try opening in Chrome.',
    permDenied:
      language === 'mr'
        ? 'मायक्रोफोन परवानगी नाकारली आहे. ब्राउझरमध्ये माइक Allow करा.'
        : language === 'hi'
          ? 'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक Allow करें।'
          : 'Microphone permission denied. Allow microphone access and retry.',
    noDevice:
      language === 'mr'
        ? 'या डिव्हाइसवर मायक्रोफोन सापडला नाही.'
        : language === 'hi'
          ? 'इस डिवाइस पर कोई माइक नहीं मिला।'
          : 'No microphone found on this device.',
    emptyClip:
      language === 'mr'
        ? 'आवाज स्पष्ट ऐकू आला नाही. कृपया थोडे जवळून पुन्हा बोला.'
        : language === 'hi'
          ? 'आवाज़ साफ़ सुनाई नहीं दी। कृपया थोड़ा पास से दोबारा बोलें।'
          : 'No clear speech detected. Please try again.',
    failed:
      language === 'mr'
        ? 'आवाज वाचताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
        : language === 'hi'
          ? 'आवाज़ समझने में समस्या आई। कृपया फिर से प्रयास करें।'
          : 'Could not transcribe voice. Please try again.',
  };

  const cleanupStream = () => {
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      cleanupStream();
    };
  }, []);

  const transcribeBlob = async (blob: Blob, mimeType: string) => {
    if (blob.size < 400) {
      setPhase('idle');
      onUnsupported?.(msg.emptyClip);
      return;
    }

    setPhase('transcribing');
    try {
      const audioBase64 = await blobToBase64(blob);
      const authHeaders = await getAuthJsonHeaders();
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || blob.type || 'audio/webm',
          language,
          digitsOnly,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        onUnsupported?.(msg.failed);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok) {
        onUnsupported?.(data.error || msg.failed);
        return;
      }
      const cleaned = digitsOnly
        ? (data.text || '').replace(/\D/g, '')
        : (data.text || '').trim();
      if (!cleaned) {
        onUnsupported?.(msg.emptyClip);
        return;
      }
      onResult(cleaned);
    } catch {
      onUnsupported?.(msg.failed);
    } finally {
      setPhase('idle');
    }
  };

  const stopAll = () => {
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      } else {
        cleanupStream();
        setPhase('idle');
      }
    } catch {
      cleanupStream();
      setPhase('idle');
    }
  };

  const startMediaRecorderFallback = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      onUnsupported?.(msg.unsupported);
      return;
    }

    cancelledRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = pickSupportedAudioMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const usedMime = recorder.mimeType || preferredMime || 'audio/webm';
        const recordedBlob = new Blob(chunksRef.current, { type: usedMime });
        chunksRef.current = [];
        recorderRef.current = null;
        cleanupStream();
        if (!cancelledRef.current) {
          void transcribeBlob(recordedBlob, usedMime);
        }
      };

      recorder.onerror = () => {
        cleanupStream();
        recorderRef.current = null;
        setPhase('idle');
        onUnsupported?.(msg.failed);
      };

      recorderRef.current = recorder;
      recorder.start();
      setPhase('recording');
      onUnsupported?.(msg.listeningToast);

      autoStopTimerRef.current = window.setTimeout(() => {
        stopAll();
      }, 25000);
    } catch (err: unknown) {
      cleanupStream();
      setPhase('idle');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        onUnsupported?.(msg.permDenied);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        onUnsupported?.(msg.noDevice);
      } else {
        onUnsupported?.(msg.failed);
      }
    }
  };

  const handleToggle = async () => {
    if (phase === 'transcribing') return;
    if (phase === 'recording') {
      stopAll();
      return;
    }

    // Prefer native Web Speech API (mr-IN / hi-IN / en-IN) for fast, accurate live Marathi dictation
    const SpeechCtor = getSpeechRecognitionCtor();
    if (SpeechCtor && !digitsOnly) {
      cancelledRef.current = false;
      speechHadFinalRef.current = false;
      try {
        const recognition = new SpeechCtor();
        recognition.lang = mapRecognitionLang(language);
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let finalTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal && res[0]?.transcript) {
              finalTranscript += res[0].transcript;
            }
          }
          const cleaned = finalTranscript.trim();
          if (cleaned) {
            speechHadFinalRef.current = true;
            onResult(cleaned);
          }
        };

        let shouldFallback = false;
        recognition.onerror = (event: { error?: string }) => {
          const code = event?.error || '';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            recognitionRef.current = null;
            setPhase('idle');
            onUnsupported?.(msg.permDenied);
            return;
          }
          if (code === 'network' || code === 'language-not-supported' || code === 'audio-capture') {
            shouldFallback = true;
          } else if (code === 'no-speech') {
            onUnsupported?.(msg.emptyClip);
          }
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          setPhase('idle');
          if (autoStopTimerRef.current) {
            window.clearTimeout(autoStopTimerRef.current);
            autoStopTimerRef.current = null;
          }
          if (shouldFallback && !speechHadFinalRef.current && !cancelledRef.current) {
            void startMediaRecorderFallback();
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        setPhase('recording');
        onUnsupported?.(msg.listeningToast);

        autoStopTimerRef.current = window.setTimeout(() => {
          stopAll();
        }, 20000);
        return;
      } catch {
        recognitionRef.current = null;
      }
    }

    // Fallback to MediaRecorder + server-side Gemini transcription
    await startMediaRecorderFallback();
  };

  const title = phase === 'recording' ? msg.stopTip : msg.startTip;

  return (
    <button
      type="button"
      disabled={disabled || phase === 'transcribing'}
      onClick={() => void handleToggle()}
      title={title}
      aria-label={title}
      aria-pressed={phase === 'recording'}
      className={`flex shrink-0 items-center justify-center rounded-md p-2 transition-colors disabled:opacity-50 cursor-pointer ${
        phase === 'recording'
          ? 'bg-rose-500 text-white ring-2 ring-rose-400/60'
          : phase === 'transcribing'
            ? 'bg-[#E5B84B]/20 text-[#F2CF73]'
            : 'text-[#F2CF73]/90 hover:bg-[#2B1A4D] hover:text-[#F2CF73]'
      } ${className}`}
    >
      {phase === 'transcribing' ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : phase === 'recording' ? (
        <Square className="h-3.5 w-3.5 fill-current" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </button>
  );
}
