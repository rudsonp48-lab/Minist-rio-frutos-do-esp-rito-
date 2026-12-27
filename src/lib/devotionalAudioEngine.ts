import { authHeaders } from './apiAuth';
// Devotional & Theological Audio Engine: Voz Humanizada, Expressiva e Fundo Harmônico Celestial
// Baseado no Perfil Vocal: Voz Masculina Madura e Profunda (50-65 anos, calorosa, experiente, autoridade acolhedora)

export type VoiceArchetype = 'maduro' | 'solene' | 'suave' | 'feminina';

export interface VoiceProfileConfig {
  name: string;
  description: string;
  rate: number;
  pitch: number;
  geminiVoice: 'Orus' | 'Charon' | 'Fenrir' | 'Aoede' | 'Kore' | 'Puck';
}

export const VOICE_PROFILES: Record<VoiceArchetype, VoiceProfileConfig> = {
  maduro: {
    name: 'Voz Natural J.A.R.V.I.S (Orus)',
    description: 'Fluida, humana e expressiva com dinâmica e entonação natural',
    rate: 0.94,
    pitch: 0.92,
    geminiVoice: 'Orus'
  },
  solene: {
    name: 'Solene & Profunda (Charon)',
    description: 'Tom reverente e grave estilo narração bíblica sagrada',
    rate: 0.88,
    pitch: 0.78,
    geminiVoice: 'Charon'
  },
  suave: {
    name: 'Suave & Acolhedora (Puck)',
    description: 'Paz, conforto espiritual e meditação devocional',
    rate: 0.92,
    pitch: 0.95,
    geminiVoice: 'Puck'
  },
  feminina: {
    name: 'Serena Feminina (Aoede)',
    description: 'Voz feminina fluida, clara e acolhedora para reflexão',
    rate: 0.94,
    pitch: 1.05,
    geminiVoice: 'Aoede'
  }
};

class DevotionalAudioEngine {
  private audioCtx: AudioContext | null = null;
  private backgroundGainNode: GainNode | null = null;
  private isBackgroundPlaying = false;
  private bgOscillators: OscillatorNode[] = [];
  private bgInterval: number | null = null;

  private isSpeechPlaying = false;
  private playbackSessionId = 0;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private currentAudioElement: HTMLAudioElement | null = null;
  private onVerseChangeCallback: ((verseNum: number) => void) | null = null;
  private onStateChangeCallback: ((isPlaying: boolean) => void) | null = null;
  private neuralAudioCache = new Map<string, Promise<string | null>>();

  // Settings
  public voiceArchetype: VoiceArchetype = 'maduro';
  public voiceVolume = 1.0;
  public musicVolume = 0.25;
  public speechRate = 0.90; // Humanized conversational pacing ~0.92x
  public speechPitch = 0.78; // Low-pitched, mature 50-65yo male timbre

  constructor() {
    // Load saved preferences
    const savedVoice = localStorage.getItem('devotional_voice_archetype') as VoiceArchetype;
    if (savedVoice && ['maduro', 'solene', 'suave', 'feminina'].includes(savedVoice)) {
      this.voiceArchetype = savedVoice;
    } else {
      this.voiceArchetype = 'maduro';
    }

    const savedMusicVol = localStorage.getItem('devotional_music_volume');
    if (savedMusicVol) this.musicVolume = parseFloat(savedMusicVol);
  }

  private initAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  // Warm, peaceful, heavenly ambient synth pad (D Major / G Major worship progression)
  public startAmbientPad() {
    try {
      this.initAudioContext();
      if (!this.audioCtx) return;

      if (this.isBackgroundPlaying) return;
      this.isBackgroundPlaying = true;

      const ctx = this.audioCtx;

      // Master Gain for background ambient music
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(this.musicVolume * 0.35, ctx.currentTime + 2.5);
      this.backgroundGainNode = masterGain;

      // Low pass filter for soft, warm tone (no harsh highs)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);

      masterGain.connect(filter);
      filter.connect(ctx.destination);

      // Chords to cycle through (peaceful worship progression: D major, G major, B minor, A major)
      const chords = [
        [146.83, 220.00, 293.66, 369.99], // D3, A3, D4, F#4
        [196.00, 246.94, 293.66, 392.00], // G3, B3, D4, G4
        [123.47, 185.00, 246.94, 293.66], // B2, F#3, B3, D4
        [220.00, 277.18, 329.63, 440.00], // A3, C#4, E4, A4
      ];

      let chordIndex = 0;

      const playChord = () => {
        if (!this.isBackgroundPlaying || !this.audioCtx) return;

        // Clean up previous chord oscillators
        this.bgOscillators.forEach(osc => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {}
        });
        this.bgOscillators = [];

        const currentChord = chords[chordIndex];
        chordIndex = (chordIndex + 1) % chords.length;

        currentChord.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const oscGain = ctx.createGain();

          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq + (Math.random() * 0.3 - 0.15), ctx.currentTime);

          // Gentle fade in & fade out
          const now = ctx.currentTime;
          oscGain.gain.setValueAtTime(0, now);
          oscGain.gain.linearRampToValueAtTime(0.07 / currentChord.length, now + 2);
          oscGain.gain.linearRampToValueAtTime(0.035 / currentChord.length, now + 7);
          oscGain.gain.linearRampToValueAtTime(0, now + 9.8);

          osc.connect(oscGain);
          oscGain.connect(masterGain);

          osc.start(now);
          osc.stop(now + 10);
          this.bgOscillators.push(osc);
        });
      };

      playChord();
      this.bgInterval = window.setInterval(playChord, 9500);
    } catch (err) {
      console.warn('Failed to start ambient pad:', err);
    }
  }

  public stopAmbientPad() {
    this.isBackgroundPlaying = false;
    if (this.bgInterval) {
      clearInterval(this.bgInterval);
      this.bgInterval = null;
    }
    if (this.backgroundGainNode && this.audioCtx) {
      try {
        this.backgroundGainNode.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 1.2);
      } catch {}
    }
    this.bgOscillators.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {}
    });
    this.bgOscillators = [];
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = vol;
    localStorage.setItem('devotional_music_volume', vol.toString());
    if (this.backgroundGainNode && this.audioCtx) {
      try {
        this.backgroundGainNode.gain.linearRampToValueAtTime(vol * 0.35, this.audioCtx.currentTime + 0.3);
      } catch {}
    }
  }

  // Pre-process text to insert natural human breathing pauses, cadence and prosody
  public humanizeTextForSpeech(text: string): string {
    let clean = text
      .replace(/#+\s/g, '')
      .replace(/[*_`]/g, '')
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .replace(/[-*•]\s+/g, '')
      .trim();

    // Expand common abbreviations for natural, dignified Portuguese speech
    clean = clean
      .replace(/\bSl\b\.?/gi, 'Salmos')
      .replace(/\bMt\b\.?/gi, 'Mateus')
      .replace(/\bMc\b\.?/gi, 'Marcos')
      .replace(/\bLc\b\.?/gi, 'Lucas')
      .replace(/\bJo\b\.?/gi, 'João')
      .replace(/\bRm\b\.?/gi, 'Romanos')
      .replace(/\bGn\b\.?/gi, 'Gênesis')
      .replace(/\bEx\b\.?/gi, 'Êxodo')
      .replace(/\bCap\b\.?\s*(\d+)/gi, 'Capítulo $1')
      .replace(/\bv\b\.?\s*(\d+)/gi, 'Versículo $1');

    // Humanized Pausing: Insert subtle reflective pauses at commas, periods and colons
    clean = clean
      .replace(/;\s*/g, ', ... ')
      .replace(/:\s*/g, ': ... ')
      .replace(/\.\s+/g, '. ... ')
      .replace(/\?\s+/g, '? ... ')
      .replace(/!\s+/g, '! ... ')
      .replace(/\n\n+/g, '. ... ... ');

    return clean;
  }

  // Search and select best Brazilian Portuguese voice with mature, low-pitched timbre
  private getBestVoice(): SpeechSynthesisVoice | null {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    const ptVoices = voices.filter(v => v.lang.startsWith('pt') || v.lang.includes('BR') || v.lang.includes('PT'));

    if (ptVoices.length === 0) return voices[0] || null;

    if (this.voiceArchetype === 'feminina') {
      const female = ptVoices.find(v => 
        v.name.toLowerCase().includes('maria') || 
        v.name.toLowerCase().includes('luciana') || 
        v.name.toLowerCase().includes('leticia') ||
        v.name.toLowerCase().includes('female') ||
        v.name.toLowerCase().includes('francisca') ||
        v.name.toLowerCase().includes('heloisa') ||
        v.name.toLowerCase().includes('vitória')
      );
      if (female) return female;
    } else {
      // Prioritize natural mature/deep male Brazilian voices
      // e.g. "Google português do Brasil", "Microsoft Daniel", "Jorge", "Antônio", "pt-BR-Wavenet", "Natural"
      const matureMale = ptVoices.find(v => 
        v.name.toLowerCase().includes('daniel') ||
        v.name.toLowerCase().includes('antonio') ||
        v.name.toLowerCase().includes('jorge') ||
        v.name.toLowerCase().includes('felipe') ||
        v.name.toLowerCase().includes('natural') ||
        v.name.toLowerCase().includes('male') ||
        (v.name.toLowerCase().includes('google') && !v.name.toLowerCase().includes('female'))
      );
      if (matureMale) return matureMale;
    }

    return ptVoices[0];
  }

  // Request high-fidelity AI Neural Speech (Gemini TTS with J.A.R.V.I.S Orus voice) from server.
  // Results are cached per text+voice so prefetching makes the click feel instant.
  private fetchNeuralSpeech(text: string, voiceArchetype: VoiceArchetype): Promise<string | null> {
    const geminiVoice = VOICE_PROFILES[voiceArchetype]?.geminiVoice || 'Orus';
    const cacheKey = `${geminiVoice}:${text}`;
    const cached = this.neuralAudioCache.get(cacheKey);
    if (cached) return cached;

    const request = (async (): Promise<string | null> => {
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 20000);
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({ text, voice: geminiVoice }),
          signal: controller.signal,
        });
        window.clearTimeout(timeout);

        if (res.ok) {
          const data = await res.json();
          if (data.audioUrl && !data.fallback) {
            return data.audioUrl;
          }
        }
      } catch (err) {
        console.warn('[DevotionalAudio] Server TTS unavailable, switching to local speech synthesis:', err);
      }
      // Do not keep failures cached; a later click may retry.
      this.neuralAudioCache.delete(cacheKey);
      return null;
    })();

    this.neuralAudioCache.set(cacheKey, request);
    return request;
  }

  private normalizeNarrationText(title: string, body: string): string {
    return (title ? `${title}. ${body}` : body)
      .replace(/#+\s/g, '')
      .replace(/[*_`]/g, '')
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')
      .trim()
      .slice(0, 4000);
  }

  // Split into sentence chunks: a short first chunk so speech can start sooner,
  // then larger chunks that are prefetched while the previous one plays.
  private splitNarrationChunks(text: string): string[] {
    const sentences = text.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) || [text];
    const chunks: string[] = [];
    let current = '';
    for (const sentence of sentences) {
      const limit = chunks.length === 0 ? 220 : 450;
      if (current && current.length + sentence.length > limit) {
        chunks.push(current.trim());
        current = sentence;
      } else {
        current += sentence;
      }
      while (current.length > limit) {
        const cut = current.lastIndexOf(' ', limit);
        const at = cut > 80 ? cut : limit;
        chunks.push(current.slice(0, at).trim());
        current = current.slice(at);
      }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks.filter(Boolean);
  }

  // Warm the neural-voice cache in the background (e.g. when the devotional
  // card appears) so tapping "Ouvir" starts speaking right away.
  public prefetchText(title: string, body: string) {
    const chunks = this.splitNarrationChunks(this.normalizeNarrationText(title, body));
    chunks.slice(0, 2).forEach((chunk) => {
      void this.fetchNeuralSpeech(chunk, this.voiceArchetype);
    });
  }

  // Narrate verse list with fluid Gemini Neural TTS, prefetching & synchronized highlighting
  public async narrateVerses(
    verses: { verse: number; text: string; book_name?: string; chapter?: number }[],
    options?: {
      onVerseChange?: (verseNum: number) => void;
      onFinish?: () => void;
      includeBackgroundMusic?: boolean;
    }
  ) {
    this.stop();
    if (verses.length === 0) return;

    if (options?.includeBackgroundMusic !== false && this.musicVolume > 0) {
      this.startAmbientPad();
    }

    const sessionId = ++this.playbackSessionId;
    this.isSpeechPlaying = true;
    this.setupMediaSession(
      verses[0]?.book_name
        ? `${verses[0].book_name} ${verses[0].chapter || ''}`.trim()
        : 'Leitura Bíblica'
    );
    this.onVerseChangeCallback = options?.onVerseChange || null;
    this.notifyState(true);

    // Group verses into natural reading chunks (~420 chars) for continuous human-like prosody
    interface VerseChunk {
      text: string;
      verses: { verse: number; charWeight: number }[];
    }
    const chunks: VerseChunk[] = [];
    let currentChunkVerses: { verse: number; text: string; charWeight: number }[] = [];
    let currentLen = 0;

    verses.forEach((item, idx) => {
      const prefix = idx === 0 && item.book_name && item.chapter
        ? `Livro de ${item.book_name}, capítulo ${item.chapter}. `
        : '';
      const piece = `${prefix}${item.text.trim()}`;
      if (currentChunkVerses.length > 0 && currentLen + piece.length > 420) {
        chunks.push({
          text: currentChunkVerses.map((v) => v.text).join(' '),
          verses: currentChunkVerses.map((v) => ({ verse: v.verse, charWeight: v.charWeight })),
        });
        currentChunkVerses = [];
        currentLen = 0;
      }
      currentChunkVerses.push({ verse: item.verse, text: piece, charWeight: Math.max(10, piece.length) });
      currentLen += piece.length + 1;
    });
    if (currentChunkVerses.length > 0) {
      chunks.push({
        text: currentChunkVerses.map((v) => v.text).join(' '),
        verses: currentChunkVerses.map((v) => ({ verse: v.verse, charWeight: v.charWeight })),
      });
    }

    // Prefetch cache so transitions between chunks are fluid without awkward gaps
    const audioPromiseCache = new Map<number, Promise<string | null>>();
    const getChunkAudio = (chunkIdx: number): Promise<string | null> => {
      if (chunkIdx >= chunks.length) return Promise.resolve(null);
      if (!audioPromiseCache.has(chunkIdx)) {
        audioPromiseCache.set(chunkIdx, this.fetchNeuralSpeech(chunks[chunkIdx].text, this.voiceArchetype));
      }
      return audioPromiseCache.get(chunkIdx)!;
    };

    const advanceToNextChunk = (nextChunkIdx: number) => {
      setTimeout(() => {
        if (this.isSpeechPlaying && this.playbackSessionId === sessionId) {
          void speakChunkAt(nextChunkIdx);
        }
      }, 150);
    };

    const speakChunkWithBrowserFallback = (chunkIdx: number) => {
      if (!('speechSynthesis' in window)) {
        advanceToNextChunk(chunkIdx + 1);
        return;
      }

      const chunk = chunks[chunkIdx];
      if (this.onVerseChangeCallback && chunk.verses[0]) {
        this.onVerseChangeCallback(chunk.verses[0].verse);
      }
      const humanizedText = this.humanizeTextForSpeech(chunk.text);
      const utterance = new SpeechSynthesisUtterance(humanizedText);
      utterance.lang = 'pt-BR';

      const profile = VOICE_PROFILES[this.voiceArchetype] || VOICE_PROFILES.maduro;
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;
      utterance.volume = this.voiceVolume;

      const voice = this.getBestVoice();
      if (voice) utterance.voice = voice;

      utterance.onend = () => advanceToNextChunk(chunkIdx + 1);
      utterance.onerror = () => advanceToNextChunk(chunkIdx + 1);

      this.currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
    };

    const speakChunkAt = async (chunkIdx: number) => {
      if (!this.isSpeechPlaying || this.playbackSessionId !== sessionId) return;
      if (chunkIdx >= chunks.length) {
        this.stop();
        if (options?.onFinish) options.onFinish();
        return;
      }

      const chunk = chunks[chunkIdx];
      if (this.onVerseChangeCallback && chunk.verses[0]) {
        this.onVerseChangeCallback(chunk.verses[0].verse);
      }

      // Start prefetching the next chunk immediately for seamless flow
      if (chunkIdx + 1 < chunks.length) {
        void getChunkAudio(chunkIdx + 1);
      }

      const neuralAudioUrl = await getChunkAudio(chunkIdx);
      if (!this.isSpeechPlaying || this.playbackSessionId !== sessionId) return;

      if (neuralAudioUrl) {
        try {
          const audio = new Audio(neuralAudioUrl);
          audio.preload = 'auto';
          (audio as any).playsInline = true;
          audio.volume = this.voiceVolume;
          this.currentAudioElement = audio;

          const totalWeight = chunk.verses.reduce((sum, v) => sum + v.charWeight, 0);
          audio.ontimeupdate = () => {
            if (!this.onVerseChangeCallback || !audio.duration || chunk.verses.length <= 1) return;
            const progress = audio.currentTime / audio.duration;
            let acc = 0;
            for (const v of chunk.verses) {
              acc += v.charWeight / totalWeight;
              if (progress <= acc) {
                this.onVerseChangeCallback(v.verse);
                break;
              }
            }
          };

          audio.onended = () => {
            if (this.playbackSessionId !== sessionId) return;
            this.currentAudioElement = null;
            advanceToNextChunk(chunkIdx + 1);
          };

          audio.onerror = () => {
            if (this.playbackSessionId !== sessionId) return;
            this.currentAudioElement = null;
            speakChunkWithBrowserFallback(chunkIdx);
          };

          await audio.play();
          return;
        } catch (err) {
          console.warn('[DevotionalAudio] Neural verse playback error, falling back:', err);
          this.currentAudioElement = null;
        }
      }

      speakChunkWithBrowserFallback(chunkIdx);
    };

    void speakChunkAt(0);
  }

  // Narrate any text (sermon, devotional, prayer, exegesis, chat) with rich expressive voice.
  // The text is spoken in chunks: the first chunk is short and the next ones are
  // prefetched during playback, so the voice starts in seconds instead of waiting
  // for the whole text to be synthesized. If the neural voice takes too long to
  // produce the first chunk, browser speech starts immediately instead.
  public async narrateText(
    title: string,
    body: string,
    options?: { onFinish?: () => void; onStart?: () => void; includeBackgroundMusic?: boolean }
  ) {
    this.stop();

    if (options?.includeBackgroundMusic !== false && this.musicVolume > 0) {
      this.startAmbientPad();
    }

    const sessionId = ++this.playbackSessionId;
    this.isSpeechPlaying = true;
    this.notifyState(true);
    this.setupMediaSession(title || 'Devocional Diário');

    const naturalContent = this.normalizeNarrationText(title, body);
    const chunks = this.splitNarrationChunks(naturalContent);
    if (chunks.length === 0) {
      this.stop();
      return;
    }

    const getChunkAudio = (idx: number): Promise<string | null> =>
      idx < chunks.length
        ? this.fetchNeuralSpeech(chunks[idx], this.voiceArchetype)
        : Promise.resolve(null);

    // Start generating the first two chunks right away.
    void getChunkAudio(0);
    void getChunkAudio(1);

    let started = false;
    const markStarted = () => {
      if (!started) {
        started = true;
        options?.onStart?.();
      }
    };

    const finish = () => {
      if (this.playbackSessionId !== sessionId) return;
      this.stop();
      options?.onFinish?.();
    };

    const speakBrowserChunk = (idx: number) => {
      if (!this.isSpeechPlaying || this.playbackSessionId !== sessionId) return;
      if (idx >= chunks.length) {
        finish();
        return;
      }
      if (!('speechSynthesis' in window)) {
        finish();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(this.humanizeTextForSpeech(chunks[idx]));
      utterance.lang = 'pt-BR';
      const profile = VOICE_PROFILES[this.voiceArchetype] || VOICE_PROFILES.maduro;
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;
      utterance.volume = this.voiceVolume;
      const voice = this.getBestVoice();
      if (voice) utterance.voice = voice;
      utterance.onstart = markStarted;
      utterance.onend = () => speakBrowserChunk(idx + 1);
      utterance.onerror = () => speakBrowserChunk(idx + 1);
      this.currentUtterance = utterance;
      window.speechSynthesis.speak(utterance);
      // Some browsers never fire onstart; the voice is queued either way.
      window.setTimeout(markStarted, 600);
    };

    const speakNeuralChunk = async (idx: number): Promise<void> => {
      if (!this.isSpeechPlaying || this.playbackSessionId !== sessionId) return;
      if (idx >= chunks.length) {
        finish();
        return;
      }
      // Prefetch the following chunk while this one is generated/played.
      void getChunkAudio(idx + 1);

      const audioUrl = await getChunkAudio(idx);
      if (!this.isSpeechPlaying || this.playbackSessionId !== sessionId) return;

      if (!audioUrl) {
        speakBrowserChunk(idx);
        return;
      }

      try {
        const audio = new Audio(audioUrl);
        audio.preload = 'auto';
        (audio as any).playsInline = true;
        audio.volume = this.voiceVolume;
        this.currentAudioElement = audio;
        audio.onplaying = markStarted;
        audio.onended = () => {
          if (this.playbackSessionId !== sessionId) return;
          this.currentAudioElement = null;
          void speakNeuralChunk(idx + 1);
        };
        audio.onerror = () => {
          if (this.playbackSessionId !== sessionId) return;
          this.currentAudioElement = null;
          speakBrowserChunk(idx);
        };
        await audio.play();
        markStarted();
      } catch (err) {
        console.warn('[DevotionalAudio] HTML5 Audio play error, falling back to Web Speech:', err);
        this.currentAudioElement = null;
        if (this.isSpeechPlaying && this.playbackSessionId === sessionId) {
          speakBrowserChunk(idx);
        }
      }
    };

    // Grace period: if the neural voice has not produced the first chunk
    // quickly (and it was not prefetched), start browser speech immediately
    // rather than leaving the user waiting in silence.
    const firstChunk = getChunkAudio(0);
    const grace = new Promise<'timeout'>((resolve) =>
      window.setTimeout(() => resolve('timeout'), 3500)
    );
    const first = await Promise.race([firstChunk, grace]);
    if (!this.isSpeechPlaying || this.playbackSessionId !== sessionId) return;

    if (first === 'timeout') {
      speakBrowserChunk(0);
      return;
    }

    void speakNeuralChunk(0);
  }

  // Register lock-screen / background playback controls so the narration
  // keeps playing when the phone or computer screen turns off, and can be
  // paused/resumed from the system media controls.
  private setupMediaSession(title: string) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || 'Devocional Diário',
        artist: 'Ministério Frutos do Espírito',
        album: 'Devocional e Palavra',
        artwork: [
          { src: '/church_logo.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon.svg', sizes: '512x512', type: 'image/svg+xml' },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => this.resume());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('stop', () => this.stop());
      navigator.mediaSession.playbackState = 'playing';
    } catch {}
  }

  private setMediaPlaybackState(state: 'playing' | 'paused' | 'none') {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {}
  }

  public pause() {
    this.setMediaPlaybackState('paused');
    if (this.currentAudioElement) {
      this.currentAudioElement.pause();
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.pause();
    }
  }

  public resume() {
    this.setMediaPlaybackState('playing');
    if (this.currentAudioElement) {
      void this.currentAudioElement.play().catch(() => {});
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
  }

  public stop() {
    this.setMediaPlaybackState('none');
    this.playbackSessionId++;
    this.isSpeechPlaying = false;
    if (this.currentAudioElement) {
      try {
        this.currentAudioElement.pause();
        this.currentAudioElement.currentTime = 0;
      } catch {}
      this.currentAudioElement = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.stopAmbientPad();
    this.notifyState(false);
    if (this.onVerseChangeCallback) {
      this.onVerseChangeCallback(0);
    }
  }

  public setArchetype(arch: VoiceArchetype) {
    this.voiceArchetype = arch;
    localStorage.setItem('devotional_voice_archetype', arch);
  }

  public onStateChange(callback: (isPlaying: boolean) => void) {
    this.onStateChangeCallback = callback;
  }

  private notifyState(isPlaying: boolean) {
    if (this.onStateChangeCallback) {
      this.onStateChangeCallback(isPlaying);
    }
  }

  public isPlaying(): boolean {
    return this.isSpeechPlaying;
  }
}

export const devotionalAudio = new DevotionalAudioEngine();
