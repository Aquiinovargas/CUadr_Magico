"use strict";

/* =========================================================================
   SONIDO 8 BITS (WebAudio, sin archivos)
   ========================================================================= */
const Snd =
{
    ctx: null,
    mute: false,

    tono(freq, ini, dur, tipo, vol, fin)
    {
        if (this.mute) return;
        try
        {
            if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            const A = this.ctx;
            if (A.state === "suspended") A.resume();
            const t0 = A.currentTime + ini;
            const o = A.createOscillator();
            const g = A.createGain();
            o.type = tipo || "square";
            o.frequency.setValueAtTime(freq, t0);
            if (fin) o.frequency.exponentialRampToValueAtTime(fin, t0 + dur);
            g.gain.setValueAtTime(vol || 0.1, t0);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
            o.connect(g);
            g.connect(A.destination);
            o.start(t0);
            o.stop(t0 + dur);
        }
        catch (e)
        {
        }
    },

    ok()
    {
        this.tono(988, 0, 0.08, "square", 0.1);
        this.tono(1319, 0.08, 0.35, "square", 0.1);
    },

    err()
    {
        this.tono(330, 0, 0.25, "square", 0.12, 110);
    },

    boing()
    {
        this.tono(260, 0.04, 0.2, "triangle", 0.1, 620);
        this.tono(620, 0.26, 0.12, "triangle", 0.08, 380);
    },

    clic()
    {
        this.tono(700, 0, 0.05, "square", 0.06);
    },

    sel()
    {
        this.tono(880, 0, 0.04, "triangle", 0.1);
    },

    linea()
    {
        [523, 659, 784, 1047].forEach((f, i) => this.tono(f, i * 0.07, 0.12, "triangle", 0.14));
    },

    nivel()
    {
        [523, 659, 784].forEach((f, i) => this.tono(f, i * 0.1, 0.14, "square", 0.08));
    },

    win()
    {
        [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tono(f, i * 0.09, 0.12, "square", 0.1));
        this.tono(1568, 0.65, 0.5, "square", 0.1);
        this.tono(1047, 0.65, 0.5, "triangle", 0.16);
        [1047, 1047, 1047].forEach((f, i) => this.tono(f, 1.25 + i * 0.15, 0.12, "square", 0.1));
        this.tono(1319, 1.7, 0.6, "square", 0.1);
        this.tono(659, 1.7, 0.6, "triangle", 0.16);
    },

    final()
    {
        this.win();
        [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => this.tono(f, 2.5 + i * 0.1, 0.14, "square", 0.1));
        this.tono(2093, 3.25, 0.8, "square", 0.1);
        this.tono(1047, 3.25, 0.8, "triangle", 0.16);
    },

    lose()
    {
        [392, 370, 349, 330, 294, 262].forEach((f, i) => this.tono(f, i * 0.17, 0.2, "triangle", 0.18));
        this.tono(196, 1.05, 0.6, "triangle", 0.18, 98);
    }
};
