/* LunScan sound engine — synthesized mechanical sounds via Web Audio API.
   Zero external audio files. All sounds are generated from oscillators/noise. */
(function (global) {
  'use strict';

  var ctx = null;
  var master = null;
  var muted = false;
  var whirNodes = null; // {osc, gain, noise, noiseGain, lfo, lfoGain}

  function ensureCtx() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    return ctx;
  }

  function noiseBuffer(seconds) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Short filtered noise burst — the basis of clicks/thumps. */
  function burst(duration, filterType, freq, peak, when) {
    if (!ensureCtx()) return;
    var t = ctx.currentTime + (when || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(duration + 0.05);
    var filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t); src.stop(t + duration + 0.05);
  }

  /** Oscillator blip with pitch envelope. */
  function blip(type, f0, f1, duration, peak, when) {
    if (!ensureCtx()) return;
    var t = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duration);
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain); gain.connect(master);
    osc.start(t); osc.stop(t + duration + 0.02);
  }

  var LunScanSound = {
    /** Call from any user gesture so the context is allowed to start. */
    unlock: function () { ensureCtx(); },

    setMuted: function (value) {
      muted = !!value;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.03);
    },
    isMuted: function () { return muted; },

    /** Crisp microswitch click for format preset buttons. */
    click: function () {
      burst(0.045, 'highpass', 2200, 0.5);
      blip('square', 1800, 900, 0.04, 0.12);
    },

    /** Chunkier click for hardware toggle switches. */
    toggle: function () {
      burst(0.07, 'bandpass', 1400, 0.6);
      blip('square', 900, 420, 0.06, 0.18);
      burst(0.03, 'highpass', 3000, 0.25, 0.045);
    },

    /** Soft mechanical thump for the main rocker power switch. */
    power: function () {
      blip('sine', 120, 42, 0.18, 0.7);
      burst(0.09, 'lowpass', 500, 0.5);
      burst(0.03, 'highpass', 2500, 0.3, 0.01);
    },

    /** Gentle mechanical bell/chime when a sheet slides out. */
    bell: function () {
      [1567.98, 2093.0, 2637.0].forEach(function (freq, i) {
        if (!ensureCtx()) return;
        var t = ctx.currentTime + i * 0.02;
        var osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        var gain = ctx.createGain();
        var peak = 0.22 / (i + 1);
        gain.gain.setValueAtTime(peak, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        osc.connect(gain); gain.connect(master);
        osc.start(t); osc.stop(t + 0.95);
      });
    },

    /** Low stepper-motor whir/hum while a conversion runs. Idempotent. */
    whirStart: function () {
      if (!ensureCtx() || whirNodes) return;
      var t = ctx.currentTime;
      var out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.14, t + 0.25);
      out.connect(master);

      var osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 72;
      var oscFilter = ctx.createBiquadFilter();
      oscFilter.type = 'lowpass'; oscFilter.frequency.value = 320;
      var oscGain = ctx.createGain(); oscGain.gain.value = 0.5;
      osc.connect(oscFilter); oscFilter.connect(oscGain); oscGain.connect(out);
      osc.start(t);

      // Amplitude wobble gives the stepper a pulsing character.
      var lfo = ctx.createOscillator();
      lfo.type = 'square'; lfo.frequency.value = 9;
      var lfoGain = ctx.createGain(); lfoGain.gain.value = 0.18;
      lfo.connect(lfoGain); lfoGain.connect(oscGain.gain);
      lfo.start(t);

      var noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(2); noise.loop = true;
      var noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass'; noiseFilter.frequency.value = 480; noiseFilter.Q.value = 1.2;
      var noiseGain = ctx.createGain(); noiseGain.gain.value = 0.12;
      noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(out);
      noise.start(t);

      whirNodes = { out: out, osc: osc, lfo: lfo, noise: noise };
    },

    whirStop: function () {
      if (!whirNodes || !ctx) return;
      var nodes = whirNodes; whirNodes = null;
      var t = ctx.currentTime;
      try {
        nodes.out.gain.cancelScheduledValues(t);
        nodes.out.gain.setValueAtTime(Math.max(nodes.out.gain.value, 0.001), t);
        nodes.out.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        setTimeout(function () {
          try { nodes.osc.stop(); } catch (e) {}
          try { nodes.lfo.stop(); } catch (e) {}
          try { nodes.noise.stop(); } catch (e) {}
          try { nodes.out.disconnect(); } catch (e) {}
        }, 300);
      } catch (e) { whirNodes = null; }
    }
  };

  global.LunScanSound = LunScanSound;
})(window);
