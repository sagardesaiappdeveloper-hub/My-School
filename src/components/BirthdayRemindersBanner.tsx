import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Cake,
  Download,
  Loader2,
  MessageCircle,
  Send,
  Smartphone,
  X,
} from 'lucide-react';
import type { FriendContact } from '../types';
import {
  buildBirthdayWhatsAppUrl,
  fetchPushStatus,
  getActivePushSubscription,
  getUpcomingBirthdays,
  isPushSupported,
  sendBirthdayBroadcast,
  sendTestPushNotification,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
} from '../utils/pushNotifications';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface BirthdayRemindersBannerProps {
  friends: FriendContact[];
  isAdmin: boolean;
  canViewPhones: boolean;
  onNotify: (msg: string) => void;
}

export function BirthdayRemindersBanner({
  friends,
  isAdmin,
  canViewPhones,
  onNotify,
}: BirthdayRemindersBannerProps) {
  const [pushSupported] = useState(() => isPushSupported());
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [subscriberCount, setSubscriberCount] = useState<number | undefined>(undefined);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  const isIos = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window);
  }, []);

  const upcomingBirthdays = useMemo(() => getUpcomingBirthdays(friends, 14), [friends]);
  const todaysBirthdays = useMemo(
    () => upcomingBirthdays.filter((b) => b.daysLeft === 0),
    [upcomingBirthdays]
  );

  useEffect(() => {
    setIsStandalone(
      window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as { standalone?: boolean }).standalone === true
    );

    void getActivePushSubscription().then((sub) => setIsSubscribed(Boolean(sub)));
    void fetchPushStatus().then((status) => {
      if (status && typeof status.subscriberCount === 'number') {
        setSubscriberCount(status.subscriberCount);
      }
    });

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [isAdmin]);

  const handleTogglePush = async () => {
    setBusy(true);
    try {
      if (isSubscribed) {
        const ok = await unsubscribeFromPushNotifications();
        if (ok) {
          setIsSubscribed(false);
          onNotify('बॅकग्राउंड नोटिफिकेशन बंद केले.');
        }
      } else {
        const res = await subscribeToPushNotifications();
        if (res.ok) {
          setIsSubscribed(true);
          if (typeof res.subscriberCount === 'number') setSubscriberCount(res.subscriberCount);
          onNotify('नोटिफिकेशन सुरू झाले! आता अ‍ॅप बंद असतानाही वाढदिवसाची सूचना मिळेल.');
        } else {
          onNotify(res.error || 'नोटिफिकेशन सुरू करता आले नाही.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestPush = async () => {
    setBusy(true);
    try {
      const res = await sendTestPushNotification();
      if (res.ok) {
        onNotify('टेस्ट नोटिफिकेशन पाठवले! काही सेकंदांत तुमच्या मोबाईल/ब्राउझरवर दिसेल.');
      } else {
        onNotify(res.error || 'टेस्ट नोटिफिकेशन पाठवता आले नाही.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcastToday = async () => {
    setSendingBroadcast(true);
    try {
      const res = await sendBirthdayBroadcast();
      if (res.ok) {
        onNotify(`सर्व ${res.sent ?? 0} सदस्यांना आजच्या वाढदिवसाचे नोटिफिकेशन पाठवले!`);
      } else {
        onNotify(res.error || 'नोटिफिकेशन पाठवता आले नाही.');
      }
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleInstallApp = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        onNotify('Magic Moment अ‍ॅप मोबाईलवर इंस्टॉल होत आहे!');
      }
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <section
      id="birthdays"
      className="border-b border-[#E5B84B]/20 bg-gradient-to-r from-[#1D0D38] via-[#261144] to-[#1D0D38]"
    >
      <div className="mx-auto max-w-6xl space-y-3.5 px-5 py-4 md:px-8">
        {/* Top Row: Background Notification Controls */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 rounded-lg p-2 ${
                isSubscribed
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-[#E5B84B]/20 text-[#F2CF73]'
              }`}
            >
              {isSubscribed ? <BellRing className="h-4 w-4" /> : <Cake className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F7E19C] sm:text-sm">
                वाढदिवस आठवण व नोटिफिकेशन (अ‍ॅप बंद असतानाही)
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#C7BBD6]">
                {isSubscribed
                  ? 'चालू आहे — मित्रांचे वाढदिवस व कार्यक्रमांच्या सूचना अ‍ॅप बंद असतानाही वेळेवर मिळतील.'
                  : 'एकदा सुरू केल्यावर मित्रांचा वाढदिवस आज/उद्या असल्यास अ‍ॅप बंद असतानाही मोबाईलवर नोटिफिकेशन येईल.'}
                {isAdmin && typeof subscriberCount === 'number' && (
                  <span className="ml-2 font-medium text-[#F2CF73]">
                    · नोंदणीकृत डिव्हाईसेस: {subscriberCount}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {pushSupported && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleTogglePush()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                  isSubscribed
                    ? 'border border-emerald-500/45 bg-emerald-950/45 text-emerald-200 hover:bg-emerald-900/50'
                    : 'gold-button'
                }`}
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isSubscribed ? (
                  <BellOff className="h-3.5 w-3.5" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
                {isSubscribed ? 'नोटिफिकेशन चालू आहे' : 'नोटिफिकेशन सुरू करा'}
              </button>
            )}

            {isSubscribed && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleTestPush()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/40 px-3 py-2 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                टेस्ट अलर्ट
              </button>
            )}

            {isAdmin && todaysBirthdays.length > 0 && (
              <button
                type="button"
                disabled={sendingBroadcast}
                onClick={() => void handleBroadcastToday()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-pink-400/45 bg-pink-950/45 px-3 py-2 text-xs font-semibold text-pink-200 hover:bg-pink-900/50 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {sendingBroadcast ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                सर्वांना आजचा वाढदिवस पाठवा
              </button>
            )}

            {!isStandalone && (deferredPrompt || isIos) && (
              <button
                type="button"
                onClick={() => void handleInstallApp()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/30 px-3 py-2 text-xs font-medium text-[#E5DBF2] hover:bg-[#2B1A4D] whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#F2CF73]" />
                अ‍ॅप इंस्टॉल करा
              </button>
            )}
          </div>
        </div>

        {/* Upcoming Birthdays Row */}
        {upcomingBirthdays.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-[#E5B84B]/15 pt-3">
            {upcomingBirthdays.slice(0, 6).map(({ friend, daysLeft, labelMr }) => {
              const isToday = daysLeft === 0;
              const when = isToday ? 'आज!' : daysLeft === 1 ? 'उद्या' : `${daysLeft} दिवसांनी`;
              const waUrl = buildBirthdayWhatsAppUrl(friend, canViewPhones);
              return (
                <div
                  key={friend.id}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                    isToday
                      ? 'border-pink-400/50 bg-pink-950/35 text-pink-100'
                      : 'border-[#E5B84B]/25 bg-[#140924]/85 text-[#FAF5E9]'
                  }`}
                >
                  <Cake className={`h-3.5 w-3.5 shrink-0 ${isToday ? 'text-pink-300' : 'text-[#F2CF73]'}`} />
                  <div className="min-w-0">
                    <span className={`font-semibold ${isToday ? 'text-pink-200' : 'text-[#F2CF73]'}`}>
                      {when}
                    </span>{' '}
                    <span className="font-medium">{friend.name}</span>{' '}
                    <span className="text-[11px] text-[#C7BBD6]">({labelMr})</span>
                  </div>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="WhatsApp वर शुभेच्छा पाठवा"
                    className="ml-1 inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-950/40 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-900/50 whitespace-nowrap"
                  >
                    <MessageCircle className="h-3 w-3" />
                    शुभेच्छा
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* iOS Safari Add to Home Screen instructions modal */}
      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E5B84B]/35 bg-[#1A0F30] p-5 text-[#FAF5E9]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#F2CF73]">
                <Smartphone className="h-5 w-5" />
                <h3 className="font-display text-lg font-semibold">iPhone वर अ‍ॅप जोडा</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="rounded-lg p-1 text-[#C7BBD6] hover:text-[#FAF5E9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#E5DBF2]">
              <li>1. Safari मध्ये खालील <strong>Share</strong> बटणावर टॅप करा.</li>
              <li>2. <strong>Add to Home Screen</strong> हा पर्याय निवडा.</li>
              <li>3. Home Screen वरून <strong>MagicMoment</strong> उघडा आणि <strong>नोटिफिकेशन सुरू करा</strong> दाबा.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="gold-button mt-4 w-full rounded-lg py-2 text-xs font-semibold cursor-pointer"
            >
              समजले
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
