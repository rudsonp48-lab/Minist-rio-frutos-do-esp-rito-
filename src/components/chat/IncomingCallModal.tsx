import React, { useEffect } from 'react';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { motion } from 'motion/react';
import { CallSession, acceptDirectCall, rejectDirectCall, startRingingLoop, playCallSound } from '../../services/callService';

interface IncomingCallModalProps {
  incomingCall: CallSession | null;
  onAccept: (call: CallSession) => void;
  onDecline: () => void;
}

// WhatsApp-style full-screen incoming call: the caller's photo fills the
// screen, the phone rings and vibrates until answered or declined.
export default function IncomingCallModal({
  incomingCall,
  onAccept,
  onDecline
}: IncomingCallModalProps) {
  useEffect(() => {
    if (!incomingCall) return;
    const stopRing = startRingingLoop('incoming');
    return () => {
      stopRing();
    };
  }, [incomingCall?.id]);

  if (!incomingCall) return null;

  const handleAccept = async () => {
    try {
      playCallSound('connect');
      await acceptDirectCall(incomingCall.id);
      onAccept(incomingCall);
    } catch (e) {
      console.error('[IncomingCall] Accept error:', e);
      onAccept(incomingCall);
    }
  };

  const handleDecline = async () => {
    try {
      playCallSound('disconnect');
      await rejectDirectCall(incomingCall.id);
      onDecline();
    } catch (e) {
      console.error('[IncomingCall] Decline error:', e);
      onDecline();
    }
  };

  const isVideo = incomingCall.type === 'video';
  const photo = incomingCall.caller.photoURL;

  return (
    <div className="fixed inset-0 z-[400] overflow-hidden bg-[#0b0b10] text-white">
      {/* Caller photo as blurred full-screen background */}
      {photo ? (
        <img
          src={photo}
          alt=""
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className={`absolute inset-0 ${isVideo
          ? 'bg-gradient-to-b from-purple-950 via-[#14101f] to-black'
          : 'bg-gradient-to-b from-emerald-950 via-[#0d1512] to-black'}`}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/20 to-black/85" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative flex h-full flex-col items-center px-6 pb-14 pt-20"
        style={{
          paddingTop: 'max(5rem, env(safe-area-inset-top))',
          paddingBottom: 'max(3.5rem, env(safe-area-inset-bottom))',
        }}
      >
        <p className="flex items-center gap-2 text-sm font-medium text-white/80">
          {isVideo ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
          {isVideo ? 'Chamada de vídeo' : 'Chamada de voz'} • Frutos do Espírito
        </p>

        {/* Pulsing avatar */}
        <div className="relative mt-10">
          <motion.div
            animate={{ scale: [1, 1.35, 1], opacity: [0.55, 0, 0.55] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className={`absolute -inset-5 rounded-full border-2 ${isVideo ? 'border-purple-400/50' : 'border-emerald-400/50'}`}
          />
          <motion.div
            animate={{ scale: [1, 1.18, 1], opacity: [0.8, 0.15, 0.8] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: 0.25 }}
            className={`absolute -inset-2.5 rounded-full border-2 ${isVideo ? 'border-purple-300/70' : 'border-emerald-300/70'}`}
          />
          <div className={`relative h-36 w-36 rounded-full bg-gradient-to-tr p-1 shadow-2xl ${isVideo
            ? 'from-purple-600 via-pink-500 to-amber-400'
            : 'from-emerald-500 via-teal-400 to-cyan-400'}`}
          >
            {photo ? (
              <img
                src={photo}
                alt={incomingCall.caller.name}
                className="h-full w-full rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-full bg-[#17171f] text-5xl font-black">
                {incomingCall.caller.name?.charAt(0)?.toUpperCase() || '✝'}
              </div>
            )}
          </div>
        </div>

        <h2 className="mt-8 max-w-full truncate text-center text-3xl font-bold">
          {incomingCall.caller.name}
        </h2>
        <p className="mt-2 flex items-center gap-2 text-base text-white/75">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Ligando para você…
        </p>

        <div className="flex-1" />

        {/* Decline / Accept */}
        <div className="flex w-full max-w-sm items-end justify-around">
          <div className="flex flex-col items-center gap-2.5">
            <button
              onClick={handleDecline}
              aria-label="Recusar chamada"
              className="flex h-[72px] w-[72px] items-center justify-center rounded-full border border-red-300/40 bg-red-600 text-white shadow-2xl shadow-red-950/60 transition-transform active:scale-90"
            >
              <PhoneOff className="h-8 w-8" />
            </button>
            <span className="text-sm font-medium text-white/85">Recusar</span>
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <motion.button
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              onClick={handleAccept}
              aria-label="Atender chamada"
              className={`flex h-[72px] w-[72px] items-center justify-center rounded-full text-white shadow-2xl transition-transform active:scale-90 ${isVideo
                ? 'border border-purple-300/50 bg-gradient-to-tr from-purple-600 to-pink-500 shadow-purple-950/60'
                : 'border border-emerald-300/50 bg-emerald-600 shadow-emerald-950/60'}`}
            >
              {isVideo ? <Video className="h-8 w-8" /> : <Phone className="h-8 w-8" />}
            </motion.button>
            <span className="text-sm font-semibold">Atender</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
