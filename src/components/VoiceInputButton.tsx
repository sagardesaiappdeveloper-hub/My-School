import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import type { Language } from '../types';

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
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const autoStopTimerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const msg = {
    startTip:
      language === 'mr'
        ? 'बोलून टाईप करा — क्लिक करून बोला'
        : language === 'hi'
          ? 'बोलकर टाइप करें — क्लिक करके बोलें'
          : 'Voice typing — tap to speak',
    stopTip:
      language === 'mr'
        ? 'थांबवा आणि मजकूर तयार करा'
        : language === 'hi'
          ? 'रोकें और टेक्स्ट बनाएं'
          : 'Stop and transcribe',
    listeningToast:
      language === 'mr'
        ? 'मायक्रोफोन सुरू आहे... बोलून झाल्यावर पुन्हा लाल/पिवळे बटण दाबा.'
        : language === 'hi'
          ? 'माइक चालू है... बोलने के बाद दोबारा बटन दबाएँ।'
          : 'Listening... tap the button again when finished speaking.',
    unsupported:
      language === 'mr'
        ? 'या ब्राउझरमध्ये मायक्रोफोन रेकॉर्डिंग उपलब्ध नाही. कृपया Google Chrome किंवा नवीन टॅबमध्ये उघडा.'
        : language === 'hi'
          ? 'इस ब्राउज़र में माइक रिकॉर्डिंग उपलब्ध नहीं है। कृपया Google Chrome या नए टैब में खोलें।'
          : 'Microphone recording is unavailable here. Try opening the app in a new tab or Chrome.',
    permDenied:
      language === 'mr'
        ? 'मायक्रोफोन परवानगी नाकारली आहे. ब्राउझरमध्ये माइक Allow करा किंवा ॲप नवीन टॅबमध्ये उघडा.'
        : language === 'hi'
          ? 'माइक की अनुमति नहीं मिली। ब्राउज़र में माइक Allow करें या ऐप नए टैब में खोलें।'
          : 'Microphone permission denied. Allow microphone access or open the app in a new tab.',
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
          : 'No clear speech detected. Please speak closer and try again.',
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
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // ignore stop errors on unmount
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
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || blob.type || 'audio/webm',
          language,
          digitsOnly,
        }),
      });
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

  const stopRecording = () => {
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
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

  const handleToggle = async () => {
    if (phase === 'transcribing') return;
    if (phase === 'recording') {
      stopRecording();
      return;
    }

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

      // Safety cap at 25 seconds so users never leave the mic open indefinitely
      autoStopTimerRef.current = window.setTimeout(() => {
        stopRecording();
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

  const title = phase === 'recording' ? msg.stopTip : msg.startTip;

  return (
    <button
      type="button"
      disabled={disabled || phase === 'transcribing'}
      onClick={() => void handleToggle()}
      title={title}
      aria-label={title}
      aria-pressed={phase === 'recording'}
      className={`flex shrink-0 items-center justify-center rounded-md p-1.5 transition-colors disabled:opacity-50 cursor-pointer ${
        phase === 'recording'
          ? 'bg-rose-500 text-white ring-2 ring-rose-400/60'
          : phase === 'transcribing'
            ? 'bg-[#E5B84B]/20 text-[#F2CF73]'
            : 'text-[#F2CF73]/85 hover:bg-[#2B1A4D] hover:text-[#F2CF73]'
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
