// Runs in the PAGE's MAIN world at document_start, so it can patch browser APIs
// before the site's own code uses them. It measures how loud the AI's voice is
// and tells the overlay (isolated world) via window.postMessage.
//
// Audio sources covered:
//   1. WebRTC remote streams (realtime voice modes)
//   2. <audio> elements / new Audio() (read-aloud, TTS playback)
//   3. speechSynthesis (browser TTS) - approximated from boundary events
//   4. Microphone activity (for the "listening" pose)
(() => {
  const w = window as any;
  if (w.__avatarExtHooked) return;
  w.__avatarExtHooked = true;
  console.info('[avatar-ext] hook active on', location.host);

  const FRAME_MS = 33;
  let ctx: AudioContext | null = null;
  const taps: { analyser: AnalyserNode; buf: Uint8Array }[] = [];
  const tappedEls = new WeakSet<HTMLMediaElement>();
  const tappedStreams = new WeakSet<MediaStream>();
  const micTracks = new Set<MediaStreamTrack>();
  let synthSpeaking = false;
  let synthLevel = 0;

  const post = (msg: Record<string, unknown>) =>
    window.postMessage({ source: 'avatar-ext', ...msg }, '*');

  const ourCtxs = new WeakSet<BaseAudioContext>();
  const log = (...a: unknown[]) => console.debug('[avatar-ext]', ...a);

  function audioCtx(): AudioContext {
    if (!ctx) {
      const AC = w.AudioContext || w.webkitAudioContext;
      ctx = new AC() as AudioContext;
      ourCtxs.add(ctx);
    }
    return ctx as AudioContext;
  }

  const resume = () => {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  };
  for (const t of ['click', 'keydown', 'pointerdown']) {
    window.addEventListener(t, resume, { capture: true, passive: true });
  }

  function makeAnalyser(c: BaseAudioContext = audioCtx()): AnalyserNode {
    const a = c.createAnalyser();
    a.fftSize = 512;
    a.smoothingTimeConstant = 0.4;
    taps.push({ analyser: a, buf: new Uint8Array(a.fftSize) });
    return a;
  }

  function tapStream(stream: MediaStream) {
    if (tappedStreams.has(stream)) return;
    tappedStreams.add(stream);
    log('tap: WebRTC stream');
    try {
      // Observe only; the page keeps playing the stream itself.
      // Note: Chrome only feeds remote WebRTC streams into Web Audio when they
      // are also attached to a media element (sites do this already).
      audioCtx().createMediaStreamSource(stream).connect(makeAnalyser());
    } catch { /* ignore */ }
  }

  async function tapElement(el: HTMLMediaElement) {
    if (tappedEls.has(el)) return;
    tappedEls.add(el);
    const so = el.srcObject;
    if (so instanceof MediaStream) {
      tapStream(so);
      return;
    }
    // createMediaElementSource re-routes the element's audio through Web Audio.
    // Cross-origin media without CORS would be SILENCED, so only tap safe sources.
    const src = el.currentSrc || el.src || '';
    const safe =
      src.startsWith('blob:') || src.startsWith('data:') || src.startsWith(location.origin);
    if (!safe) { log('skip: cross-origin audio element', src.slice(0, 60)); return; }
    log('tap: audio element');
    try {
      const c = audioCtx();
      await c.resume().catch(() => {});
      if (c.state !== 'running') return; // never risk muting the site
      const source = c.createMediaElementSource(el);
      source.connect(makeAnalyser());
      source.connect(c.destination);
    } catch { /* already tapped or not allowed */ }
  }

  // 0. Web Audio playback: many sites synthesize/stream speech straight into their own
  // AudioContext (no <audio> element). Tap whatever gets connected to a destination.
  const ctxAnalyser = new WeakMap<BaseAudioContext, AnalyserNode>();
  const tappedNodes = new WeakSet<AudioNode>();
  const nativeConnect = AudioNode.prototype.connect as any;
  (AudioNode.prototype as any).connect = function (this: AudioNode, dest: any, ...rest: any[]) {
    try {
      if (
        dest instanceof AudioDestinationNode &&
        !ourCtxs.has(this.context) &&
        !tappedNodes.has(this)
      ) {
        tappedNodes.add(this);
        let a = ctxAnalyser.get(this.context);
        if (!a) {
          a = makeAnalyser(this.context);
          ctxAnalyser.set(this.context, a);
          log('tap: site AudioContext');
        }
        nativeConnect.call(this, a);
      }
    } catch { /* never break the site */ }
    return nativeConnect.call(this, dest, ...rest);
  };

  // 1. WebRTC remote tracks
  const NativeRTC = w.RTCPeerConnection;
  if (NativeRTC) {
    w.RTCPeerConnection = new Proxy(NativeRTC, {
      construct(target, args, newTarget) {
        const pc = Reflect.construct(target, args, newTarget) as RTCPeerConnection;
        pc.addEventListener('track', (e: RTCTrackEvent) => {
          if (e.track.kind === 'audio' && e.streams[0]) tapStream(e.streams[0]);
        });
        return pc;
      },
    });
  }

  // 2. Audio elements
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    if (this.tagName === 'AUDIO') void tapElement(this);
    return nativePlay.apply(this, arguments as any);
  };
  setInterval(() => {
    document.querySelectorAll('audio').forEach((a) => {
      if (!a.paused || a.srcObject) void tapElement(a);
    });
  }, 1000);

  // 3. Browser speech synthesis (no audio access, so we fake the envelope)
  const ss = w.speechSynthesis as SpeechSynthesis | undefined;
  if (ss) {
    const nativeSpeak = ss.speak.bind(ss);
    ss.speak = (u: SpeechSynthesisUtterance) => {
      const end = () => { synthSpeaking = false; synthLevel = 0; };
      u.addEventListener('start', () => { synthSpeaking = true; });
      u.addEventListener('boundary', () => { synthLevel = 0.3 + Math.random() * 0.4; });
      u.addEventListener('end', end);
      u.addEventListener('error', end);
      nativeSpeak(u);
    };
  }

  // 4. Microphone
  const md = navigator.mediaDevices;
  if (md?.getUserMedia) {
    const nativeGUM = md.getUserMedia.bind(md);
    md.getUserMedia = async (constraints?: MediaStreamConstraints) => {
      const stream = await nativeGUM(constraints);
      stream.getAudioTracks().forEach((t) => micTracks.add(t));
      return stream;
    };
  }

  let lastMic = false;
  let lastSent = 0;
  setInterval(() => {
    let level = 0;
    for (const t of taps) {
      (t.analyser as any).getByteTimeDomainData(t.buf);
      let sum = 0;
      for (let i = 0; i < t.buf.length; i++) {
        const v = (t.buf[i] - 128) / 128;
        sum += v * v;
      }
      level = Math.max(level, Math.sqrt(sum / t.buf.length));
    }
    if (synthSpeaking) {
      level = Math.max(level, synthLevel);
      synthLevel *= 0.85;
    }
    if (level > 0.004 || lastSent > 0.004) post({ type: 'level', level });
    lastSent = level;

    let mic = false;
    for (const t of micTracks) {
      if (t.readyState === 'ended') micTracks.delete(t);
      else if (t.enabled) mic = true;
    }
    if (mic !== lastMic) {
      lastMic = mic;
      post({ type: 'mic', active: mic });
    }
  }, FRAME_MS);
})();
