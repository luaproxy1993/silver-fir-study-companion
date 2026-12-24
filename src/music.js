import { triggerVibrate } from "./xhs-env.js";

const STATIONS = [
  { type: "mp3", title: "Study & Relax · Lofi", src: "./assets/music/study-and-relax.mp3" },
  { type: "mp3", title: "Dream Culture · Lofi", src: "./assets/music/dream-culture.mp3" },
  { type: "mp3", title: "Chill Wave · Lofi", src: "./assets/music/chill-wave.mp3" },
  { type: "ambient", title: "雨夜壁炉 · 银杉书斋" },
];

function createFireplaceSynth() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  let ctx = null;
  let master = null;
  let chordTimer = null;
  let running = false;

  const CHORDS = [
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 392.0],
    [164.81, 196.0, 246.94, 329.63],
  ];
  let chordIdx = 0;

  function playWarmChord() {
    if (!ctx || !master || !running) return;
    const now = ctx.currentTime;
    const notes = CHORDS[chordIdx % CHORDS.length];
    chordIdx += 1;
    for (let i = 0; i < notes.length; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(notes[i], now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 4.4);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 4.6);
    }
  }

  function start() {
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);

      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 1.8;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.32;

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(master);
      noise.start();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    running = true;
    playWarmChord();
    if (!chordTimer) {
      chordTimer = setInterval(playWarmChord, 4600);
    }
  }

  function stop() {
    running = false;
    if (chordTimer) {
      clearInterval(chordTimer);
      chordTimer = null;
    }
    if (ctx && ctx.state === "running") {
      ctx.suspend().catch(function () {});
    }
  }

  return { start: start, stop: stop };
}

export function mountLofiPlayer(parent) {
  const host = parent || document.body;
  const bar = document.createElement("aside");
  bar.id = "lofi-bar";
  bar.setAttribute("aria-label", "书房背景音乐电台");

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "lofi-btn";
  playBtn.setAttribute("data-act", "play");
  playBtn.setAttribute("aria-label", "播放或暂停电台");
  playBtn.textContent = "▶";

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "lofi-btn";
  nextBtn.setAttribute("data-act", "next");
  nextBtn.setAttribute("aria-label", "切换电台曲目");
  nextBtn.textContent = "⏭";

  const eqDot = document.createElement("span");
  eqDot.className = "lofi-eq";
  eqDot.setAttribute("aria-hidden", "true");

  const titleEl = document.createElement("span");
  titleEl.className = "lofi-title";

  bar.appendChild(playBtn);
  bar.appendChild(nextBtn);
  bar.appendChild(eqDot);
  bar.appendChild(titleEl);
  host.appendChild(bar);

  const audio = new Audio();
  audio.volume = 0.45;
  audio.loop = true;

  const synth = createFireplaceSynth();
  let idx = 0;
  let playing = false;
  let pausedByHidden = false;
  let playToken = 0;

  function setPlayingUI(on) {
    playing = on;
    playBtn.textContent = on ? "⏸" : "▶";
    if (on) bar.classList.add("is-playing");
    else bar.classList.remove("is-playing");
  }

  function loadStation(i) {
    idx = (i + STATIONS.length) % STATIONS.length;
    const st = STATIONS[idx];
    titleEl.textContent = st.title;
    if (st.type === "mp3") {
      audio.src = st.src;
    }
  }

  async function startCurrent() {
    const token = ++playToken;
    const st = STATIONS[idx];
    if (st.type === "mp3") {
      if (synth) synth.stop();
      setPlayingUI(true);
      try {
        await audio.play();
      } catch (e) {
        if (token === playToken) setPlayingUI(false);
      }
    } else {
      try { audio.pause(); } catch (e) {}
      if (synth) {
        synth.start();
        if (token === playToken) setPlayingUI(true);
      }
    }
  }

  function stopCurrent() {
    playToken += 1;
    try { audio.pause(); } catch (e) {}
    if (synth) synth.stop();
    setPlayingUI(false);
  }

  loadStation(0);

  playBtn.addEventListener("click", function () {
    triggerVibrate();
    if (!playing) startCurrent();
    else stopCurrent();
  });

  nextBtn.addEventListener("click", function () {
    triggerVibrate();
    const wasPlaying = playing;
    playToken += 1;
    try { audio.pause(); } catch (e) {}
    if (synth) synth.stop();
    loadStation(idx + 1);
    if (wasPlaying) startCurrent();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (playing) {
        pausedByHidden = true;
        playToken += 1;
        try { audio.pause(); } catch (e) {}
        if (synth) synth.stop();
      }
    } else if (pausedByHidden) {
      pausedByHidden = false;
      startCurrent();
    }
  });

  return {
    getStationTitle: function () { return STATIONS[idx].title; },
    isPlaying: function () { return playing; },
  };
}
