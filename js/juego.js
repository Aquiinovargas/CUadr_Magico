"use strict";

/* =========================================================================
   JUEGO: CUADRO MÁGICO (9 niveles, de fácil a difícil)
   Toda la interfaz se dibuja dentro del canvas con un bucle requestAnimationFrame.
   ========================================================================= */
const cuadromV9 =
{
    LW: 900,
    LH: 600,
    F: "'Segoe UI', system-ui, Arial, sans-serif",

    P:
    {
        crema1: "#f2f4f8",
        crema2: "#dfe5ee",
        card: "#ffffff",
        borde: "#c5cdd9",
        azul: "#1f4fa3",
        azul2: "#2f6fd0",
        navy: "#14305f",
        naranja: "#e07b00",
        ok: "#2e8b57",
        err: "#c62828",
        mut: "#5f6b7a",
        celeste: "#dbe8f8",
        celeste2: "#9bb8e0",
        durazno: "#fde8cf",
        fijo: "#1f4fa3",
        mio: "#b85c00"
    },

    COL: ["#c62828", "#e07b00", "#f2c200", "#2e8b57", "#1f6fd0", "#6a3d9a", "#555555"],

    niveles:
    [
        { n: 3, diff: "facil" },
        { n: 3, diff: "medio" },
        { n: 3, diff: "dificil" },
        { n: 5, diff: "facil" },
        { n: 5, diff: "medio" },
        { n: 5, diff: "dificil" },
        { n: 7, diff: "facil" },
        { n: 7, diff: "medio" },
        { n: 7, diff: "dificil" }
    ],

    canvas: null,
    ctx: null,
    k: 1,
    ox: 0,
    oy: 0,
    vx0: 0,
    vy0: 0,
    vw: 900,
    vh: 600,
    reloj: 0,
    last: 0,

    scene: "inicio",
    nivel: 0,
    maxNivel: 0,
    mejores: [],

    /* Jugadores e historial */
    jugadores: [],
    jugador: null,
    ultimoNombre: "",
    inputNombre: null,
    escenaPrev: "inicio",
    yaIntentoPantalla: false,
    partidaPend: null,
    duende: null,
    partidaGuardada: false,
    tGuardar: 0,
    MAX_NOMBRE: 14,

    n: 3,
    diff: null,
    magico: null,
    tablero: null,
    fijas: null,
    sumaM: 0,
    vidas: 3,
    numElegido: null,
    hoverCell: null,
    selectedCell: null,
    errorCell: null,
    errorT: 0,

    buttons: [],
    bloqueado: false,
    mouse: null,

    heartbeat: 0,
    temblor: 0,
    tiempo: 0,
    tIntro: 0,
    tBanner: 9999,
    tPremio: 0,
    esRecord: false,
    glow: null,
    tPoner: null,
    popLinea: {},
    lineasOk: null,
    parts: [],
    confeti: [],
    globos: [],
    lluviaT: 0,
    lluviaAcc: 0,
    toastTxt: "",
    toastT: 0,
    bufNum: "",
    bufT: 0,
    accionPrincipal: null,

    tCarga: 0,
    cargaDur: 2000,
    cargaTitulo: "",
    cargaSub: "",
    cargaTip: "",
    cargaFn: null,
    consejos:
    [
        "Cada fila, columna y diagonal debe sumar lo mismo",
        "El 1 siempre vive en el centro de una orilla (la cruz)",
        "Cada cuadro escoge una de 8 formas posibles",
        "Usa la suma mágica para deducir el número que falta",
        "Empieza por las filas que ya tienen más pistas"
    ],

    formas: [],
    forma: 0,
    formasValidas: [],

    /* ------------------------------------------------------------------
       Arranque
       ------------------------------------------------------------------ */
    init()
    {
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.cargarProgreso();
        this.partidaPend = this.leerPartida();
        if (!this.partidaPend) this.limpiarPartida();
        this.crearInputNombre();
        this.bloquearRecarga();

        this.canvas.addEventListener("pointermove", (e) => this.alMover(e));
        this.canvas.addEventListener("pointerdown", (e) => this.alPulsar(e));
        this.canvas.addEventListener("pointerup", (e) =>
        {
            if (e.pointerType === "touch")
            {
                this.mouse = null;
                this.hoverCell = null;
            }
        });
        this.canvas.addEventListener("pointerleave", () =>
        {
            this.mouse = null;
            this.hoverCell = null;
        });
        document.addEventListener("keydown", (e) => this.alTecla(e));

        this.cargar(2800, "¡Bienvenido!", "Inflando el chicle mágico…", () => { this.irANombre(); });

        this.last = performance.now();
        requestAnimationFrame((t) => this.bucle(t));
    },

    cargarProgreso()
    {
        try
        {
            const d = JSON.parse(localStorage.getItem("cm_progreso") || "{}");
            Snd.mute = !!d.mute;
            this.ultimoNombre = typeof d.ultimo === "string" ? d.ultimo : "";
        }
        catch (e)
        {
        }

        try
        {
            const lista = JSON.parse(localStorage.getItem("cm_jugadores") || "[]");
            this.jugadores = (Array.isArray(lista) ? lista : []).filter(j => j && typeof j.nombre === "string").map(j =>
            ({
                nombre: j.nombre.slice(0, this.MAX_NOMBRE),
                max: Math.max(0, Math.min(this.niveles.length - 1, j.max || 0)),
                mejores: Array.isArray(j.mejores) ? j.mejores : [],
                nivel: Math.max(0, Math.min(this.niveles.length, j.nivel || 0)),
                fecha: j.fecha || 0
            }));
        }
        catch (e)
        {
            this.jugadores = [];
        }
    },

    guardarProgreso()
    {
        try
        {
            if (this.jugador)
            {
                this.jugador.max = this.maxNivel;
                this.jugador.mejores = this.mejores;
                this.jugador.fecha = Date.now();
            }
            localStorage.setItem("cm_progreso", JSON.stringify({ mute: Snd.mute, ultimo: this.jugador ? this.jugador.nombre : this.ultimoNombre }));
            localStorage.setItem("cm_jugadores", JSON.stringify(this.jugadores));
        }
        catch (e)
        {
        }
    },

    /* ---------------- Partida en curso (sobrevive a una actualización) ---------------- */
    guardarPartida()
    {
        if (this.scene !== "game" || !this.tablero) return;
        if (this.vidas <= 0)
        {
            this.limpiarPartida();
            return;
        }
        try
        {
            localStorage.setItem("cm_partida", JSON.stringify(
            {
                jugador: this.jugador ? this.jugador.nombre : "",
                nivel: this.nivel,
                forma: this.forma,
                tablero: this.tablero,
                fijas: this.fijas,
                vidas: this.vidas,
                tiempo: Math.round(this.tiempo)
            }));
            this.partidaGuardada = true;
        }
        catch (e)
        {
        }
    },

    limpiarPartida()
    {
        this.partidaGuardada = false;
        try
        {
            localStorage.removeItem("cm_partida");
        }
        catch (e)
        {
        }
    },

    /* Lee y valida la partida guardada; si algo no cuadra la descarta */
    leerPartida()
    {
        try
        {
            const g = JSON.parse(localStorage.getItem("cm_partida") || "null");
            if (!g || typeof g.jugador !== "string" || !g.jugador) return null;
            if (!Number.isInteger(g.nivel) || g.nivel < 0 || g.nivel >= this.niveles.length) return null;
            const n = this.niveles[g.nivel].n;
            const formas = this.generarFormas(n);
            if (!Number.isInteger(g.forma) || g.forma < 0 || g.forma >= formas.length) return null;
            if (!Number.isInteger(g.vidas) || g.vidas < 1 || g.vidas > 3) return null;
            if (typeof g.tiempo !== "number" || !isFinite(g.tiempo) || g.tiempo < 0) return null;
            if (!Array.isArray(g.tablero) || g.tablero.length !== n || !Array.isArray(g.fijas) || g.fijas.length !== n) return null;
            for (let r = 0; r < n; r++)
            {
                if (!Array.isArray(g.tablero[r]) || g.tablero[r].length !== n) return null;
                if (!Array.isArray(g.fijas[r]) || g.fijas[r].length !== n) return null;
                for (let c = 0; c < n; c++)
                {
                    const v = g.tablero[r][c];
                    if (v !== null && v !== formas[g.forma][r][c]) return null;
                    if (typeof g.fijas[r][c] !== "boolean") return null;
                    if (g.fijas[r][c] && v === null) return null;
                }
            }
            return g;
        }
        catch (e)
        {
            return null;
        }
    },

    retomarPartida()
    {
        const g = this.partidaPend;
        if (!g) return;
        this.inputNombre.blur();
        this.partidaPend = null;
        this.seleccionarJugador(g.jugador.slice(0, this.MAX_NOMBRE));
        this.nivel = g.nivel;
        const lv = this.niveles[g.nivel];
        Snd.nivel();
        this.cargar(1700, "Retomando partida", "Nivel " + (g.nivel + 1) + " · " + lv.n + " x " + lv.n + " · " + this.nombreDiff(lv.diff), () =>
        {
            this.arrancarNivel(g);
            this.toast("Partida recuperada");
        });
    },

    /* Niveles superados por un jugador (cada uno = 1 estrella, máximo 9) */
    estrellasDe(j)
    {
        let e = 0;
        for (let i = 0; i < this.niveles.length; i++)
        {
            if ((j.mejores[i] || 0) > 0) e++;
        }
        return e;
    },

    /* Historial ordenado: más estrellas, luego mayor nivel alcanzado, luego más reciente */
    historialOrdenado()
    {
        return this.jugadores.slice().sort((a, b) =>
        {
            const d1 = this.estrellasDe(b) - this.estrellasDe(a);
            if (d1) return d1;
            const d2 = (b.nivel || 0) - (a.nivel || 0);
            if (d2) return d2;
            return (b.fecha || 0) - (a.fecha || 0);
        });
    },

    seleccionarJugador(nombre)
    {
        const clave = nombre.toLowerCase();
        let j = this.jugadores.find(x => x.nombre.toLowerCase() === clave);
        if (!j)
        {
            j = { nombre: nombre, max: 0, mejores: [], nivel: 0, fecha: Date.now() };
            this.jugadores.push(j);
        }
        this.jugador = j;
        this.maxNivel = j.max;
        this.mejores = j.mejores;
        this.guardarProgreso();
    },

    /* ---------------- Pantalla de nombre ---------------- */
    crearInputNombre()
    {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.maxLength = this.MAX_NOMBRE;
        inp.placeholder = "Escribe tu nombre";
        inp.autocomplete = "off";
        inp.autocapitalize = "words";
        inp.inputMode = "text";
        inp.enterKeyHint = "done";
        inp.spellcheck = false;
        inp.setAttribute("aria-label", "Nombre del jugador");
        inp.style.cssText = "position:fixed;display:none;box-sizing:border-box;opacity:1;border:0;outline:none;background:transparent;" +
            "color:#14305f;caret-color:#2f6fd0;font-family:Segoe UI,system-ui,Arial,sans-serif;font-weight:700;" +
            "text-align:center;padding:0 12px;user-select:text;-webkit-user-select:text;touch-action:manipulation;z-index:10;";
        inp.addEventListener("pointerdown", () =>
        {
            inp.focus();
            inp.select();
        });
        inp.addEventListener("touchstart", () => inp.focus(), { passive: true });
        inp.addEventListener("keydown", (e) =>
        {
            if (e.key === "Enter")
            {
                e.preventDefault();
                this.confirmarNombre();
            }
        });
        document.body.appendChild(inp);
        this.inputNombre = inp;
    },

    irANombre()
    {
        this.scene = "nombre";
        this.inputNombre.value = "";
        const pendiente = !!this.partidaPend;
        this.colocarInput(280, pendiente ? 344 : 326, 340, pendiente ? 48 : 52);
        this.inputNombre.focus();
        this.inputNombre.select();
    },

    confirmarNombre()
    {
        const nombre = this.inputNombre.value.replace(/\s+/g, " ").trim().slice(0, this.MAX_NOMBRE);
        if (!nombre)
        {
            this.toast("Escribe tu nombre para jugar");
            Snd.err();
            this.inputNombre.focus();
            return;
        }
        if (this.partidaPend)
        {
            this.partidaPend = null;
            this.limpiarPartida();
        }
        this.seleccionarJugador(nombre);
        this.inputNombre.blur();
        Snd.ok();
        this.scene = "inicio";
    },

    abrirHistorial()
    {
        this.escenaPrev = this.scene;
        if (this.scene === "nombre") this.inputNombre.blur();
        this.scene = "historial";
        Snd.clic();
    },

    cerrarHistorial()
    {
        Snd.clic();
        if (this.escenaPrev === "nombre") this.irANombre();
        else this.scene = "inicio";
    },

    volverAlInicio()
    {
        Snd.clic();
        if (this.scene === "nombre") this.inputNombre.blur();
        this.scene = "inicio";
    },

    salirAlMenu()
    {
        if (this.scene === "game")
        {
            this.guardarPartida();
            this.partidaPend = this.leerPartida();
        }
        this.scene = "inicio";
    },

    /* Coloca el <input> HTML encima del canvas, en coordenadas lógicas del juego */
    colocarInput(x, y, w, h)
    {
        const inp = this.inputNombre;
        const r = this.canvas.getBoundingClientRect();
        const cs = r.width / this.canvas.width;
        inp.style.left = (r.left + (this.ox + x * this.k) * cs) + "px";
        inp.style.top = (r.top + (this.oy + y * this.k) * cs) + "px";
        inp.style.width = (w * this.k * cs) + "px";
        inp.style.height = (h * this.k * cs) + "px";
        inp.style.fontSize = Math.max(16, 24 * this.k * cs) + "px";
        inp.style.display = "block";
    },

    alternarSonido()
    {
        Snd.mute = !Snd.mute;
        this.guardarProgreso();
        Snd.clic();
    },

    /* ------------------------------------------------------------------
       Bucle principal (delta-time)
       ------------------------------------------------------------------ */
    bucle(t)
    {
        const dt = Math.min(50, t - this.last);
        this.last = t;
        this.actualizar(dt);
        this.draw();
        requestAnimationFrame((x) => this.bucle(x));
    },

    actualizar(dt)
    {
        const s = dt / 16.667;
        this.reloj += dt;
        this.heartbeat = (this.heartbeat + dt * 0.003) % (Math.PI * 2);
        this.tIntro = Math.min(2000, this.tIntro + dt);
        this.tBanner += dt;
        this.tPremio += dt;
        this.temblor *= Math.pow(0.88, s);
        if (this.temblor < 0.1) this.temblor = 0;
        if (this.toastT > 0) this.toastT -= dt;
        if (this.duende)
        {
            this.duende.t += dt;
            if (this.duende.t > 1800) this.duende = null;
        }
        if (this.bufT > 0) this.bufT -= dt;

        if (this.scene === "carga")
        {
            this.tCarga += dt;
            if (this.tCarga >= this.cargaDur) this.terminarCarga();
        }

        if (this.scene === "game")
        {
            this.tiempo += dt;
            this.tGuardar += dt;
            if (this.tGuardar >= 800)
            {
                this.tGuardar = 0;
                this.guardarPartida();
            }
        }

        for (const k in this.popLinea)
        {
            this.popLinea[k] += dt;
        }

        if (this.errorT > 0)
        {
            this.errorT -= dt;
            if (this.errorT <= 0)
            {
                this.errorCell = null;
                if (this.vidas <= 0 && this.scene === "game")
                {
                    this.perder();
                }
            }
        }

        if (this.tablero && this.glow)
        {
            const act = this.celdaActiva();
            for (let r = 0; r < this.n; r++)
            {
                for (let c = 0; c < this.n; c++)
                {
                    if (this.tPoner[r][c] < 1e8) this.tPoner[r][c] += dt;
                    const objetivo = (act && act.r === r && act.c === c && this.tablero[r][c] === null && !this.errorCell) ? 1 : 0;
                    this.glow[r][c] += (objetivo - this.glow[r][c]) * Math.min(1, dt / 90);
                }
            }
        }

        for (const p of this.parts)
        {
            p.vida -= dt;
            if (p.t === "anillo")
            {
                p.r += p.vr * s;
            }
            else
            {
                p.x += p.vx * s;
                p.y += p.vy * s;
                p.vy += (p.g === undefined ? 0.08 : p.g) * s;
                p.vx *= Math.pow(0.985, s);
            }
        }
        this.parts = this.parts.filter(p => p.vida > 0);

        for (const p of this.confeti)
        {
            p.vy += 0.2 * s;
            p.vx *= Math.pow(0.99, s);
            p.x += p.vx * s;
            p.y += p.vy * s;
            p.rot += p.vr * s;
            p.vida -= s;
        }
        this.confeti = this.confeti.filter(p => p.vida > 0 && p.y < this.vy0 + this.vh + 20);

        if (this.lluviaT > 0)
        {
            this.lluviaT -= dt;
            this.lluviaAcc += dt;
            while (this.lluviaAcc >= 250)
            {
                this.lluviaAcc -= 250;
                for (let i = 0; i < 10; i++)
                {
                    this.pieza(this.vx0 + Math.random() * this.vw, this.vy0 - 10, (Math.random() - 0.5) * 2, 1 + Math.random() * 3, i);
                }
            }
        }

        if (this.scene === "win")
        {
            for (const g of this.globos)
            {
                g.y += g.vy * s;
                g.x += Math.sin(this.reloj / 500 + g.fase) * 0.6 * s;
                if (g.y < this.vy0 - 140)
                {
                    Object.assign(g, this.nuevoGlobo(false));
                }
            }
        }
    },

    /* ------------------------------------------------------------------
       Utilidades
       ------------------------------------------------------------------ */
    fmt(ms)
    {
        const seg = Math.floor(ms / 1000);
        return String(Math.floor(seg / 60)).padStart(2, "0") + ":" + String(seg % 60).padStart(2, "0");
    },

    easeOutCubic(t)
    {
        return 1 - Math.pow(1 - t, 3);
    },

    easeOutBack(t)
    {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },

    rr(x, y, w, h, r)
    {
        const ctx = this.ctx;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    },

    tarjeta(x, y, w, h, r, borde)
    {
        const ctx = this.ctx;
        ctx.save();
        ctx.shadowColor = "rgba(20,48,95,0.18)";
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 6;
        this.rr(x, y, w, h, r);
        ctx.fillStyle = this.P.card;
        ctx.fill();
        ctx.restore();
        this.rr(x, y, w, h, r);
        ctx.strokeStyle = borde || this.P.borde;
        ctx.lineWidth = 2;
        ctx.stroke();
    },

    pastilla(x, y, w, h, txt, fill, borde, color)
    {
        const ctx = this.ctx;
        this.rr(x, y, w, h, h / 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = borde;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = "bold 15px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, x + w / 2, y + h / 2 + 1);
    },

    nombreDiff(d)
    {
        return { facil: "Fácil", medio: "Medio", dificil: "Difícil" }[d];
    },

    colorDiff(d)
    {
        return { facil: this.P.ok, medio: this.P.naranja, dificil: this.P.err }[d];
    },

    toast(txt)
    {
        this.toastTxt = txt;
        this.toastT = 1800;
    },

    geo()
    {
        const size = 430;
        return { size: size, iniX: 64, iniY: 96, paso: size / this.n };
    },

    geoPad()
    {
        const n = this.n;
        let cols = 5, w = 48, h = 40, sep = 7;
        if (n === 3)
        {
            cols = 3; w = 76; h = 60; sep = 10;
        }
        else if (n === 5)
        {
            cols = 5; w = 48; h = 44; sep = 7;
        }
        else
        {
            cols = 5; w = 48; h = 38; sep = 6;
        }
        const total = n * n;
        const filas = Math.ceil(total / cols);
        const ancho = cols * w + (cols - 1) * sep;
        const alto = filas * h + (filas - 1) * sep;
        return { cols: cols, w: w, h: h, sep: sep, filas: filas, ancho: ancho, alto: alto, px: this.LW - 28 - ancho, py: 130 };
    },

    celdaActiva()
    {
        if (this.scene !== "game") return null;
        return this.selectedCell || this.hoverCell;
    },

    /* ------------------------------------------------------------------
       Lógica del cuadro mágico (la misma de siempre)
       ------------------------------------------------------------------ */
    numeroEstaOcupado(num)
    {
        for (let r = 0; r < this.n; r++)
        {
            for (let c = 0; c < this.n; c++)
            {
                if (this.tablero[r][c] === num) return true;
            }
        }
        return false;
    },

    generarMagico(n)
    {
        const m = Array(n).fill(0).map(() => Array(n).fill(0));
        let num = 1;
        let i = 0;
        let j = Math.floor(n / 2);

        while (num <= n * n)
        {
            m[i][j] = num++;
            const ni = (i - 1 + n) % n;
            const nj = (j + 1) % n;
            if (m[ni][nj] !== 0)
            {
                i = (i + 1) % n;
            }
            else
            {
                i = ni;
                j = nj;
            }
        }
        return m;
    },

    rotarMatriz(m, veces)
    {
        const n = m.length;
        let r = m;
        for (let k = 0; k < veces; k++)
        {
            const aux = Array(n).fill(0).map(() => Array(n).fill(0));
            for (let i = 0; i < n; i++)
            {
                for (let j = 0; j < n; j++)
                {
                    aux[i][j] = r[n - 1 - j][i];
                }
            }
            r = aux;
        }
        return r;
    },

    reflejarMatriz(m)
    {
        return m.map(fila => fila.slice().reverse());
    },

    /* Las 8 formas posibles del cuadro: 4 giros x (normal / espejo) */
    generarFormas(n)
    {
        const base = this.generarMagico(n);
        const formas = [];
        for (let esp = 0; esp < 2; esp++)
        {
            const b = esp ? this.reflejarMatriz(base) : base;
            for (let rot = 0; rot < 4; rot++)
            {
                formas.push(this.rotarMatriz(b, rot));
            }
        }
        return formas;
    },

    /* El 1 debe quedar en el centro de una orilla: las 4 "patas" de la cruz */
    unoEnCruz(m)
    {
        const n = m.length;
        const mid = (n - 1) / 2;
        for (let r = 0; r < n; r++)
        {
            for (let c = 0; c < n; c++)
            {
                if (m[r][c] === 1)
                {
                    return (r === mid && (c === 0 || c === n - 1)) || (c === mid && (r === 0 || r === n - 1));
                }
            }
        }
        return false;
    },

    /* Pistas iniciales: 3x3 -> 3/2/1 · 5x5 -> 8/6/3 · 7x7 -> 16/11/5 (fácil/medio/difícil) */
    numFijos(n, dif)
    {
        const t =
        {
            3: { facil: 3, medio: 2, dificil: 1 },
            5: { facil: 8, medio: 6, dificil: 3 },
            7: { facil: 16, medio: 11, dificil: 5 }
        };
        return t[n][dif];
    },

    coincide(forma)
    {
        for (let r = 0; r < this.n; r++)
        {
            for (let c = 0; c < this.n; c++)
            {
                if (this.tablero[r][c] !== null && this.tablero[r][c] !== forma[r][c]) return false;
            }
        }
        return true;
    },

    generarTablero()
    {
        const n = this.n;
        const t = Array(n).fill(0).map(() => Array(n).fill(null));
        const cant = this.numFijos(n, this.diff);

        const nums = [];
        for (let i = 1; i <= n * n; i++) nums.push(i);

        for (let i = nums.length - 1; i > 0; i--)
        {
            const j = Math.floor(Math.random() * (i + 1));
            [nums[i], nums[j]] = [nums[j], nums[i]];
        }

        let colocados = 0;
        for (const num of nums)
        {
            if (colocados >= cant) break;
            for (let r = 0; r < n; r++)
            {
                for (let c = 0; c < n; c++)
                {
                    if (this.magico[r][c] === num && t[r][c] === null)
                    {
                        t[r][c] = num;
                        colocados++;
                    }
                }
            }
        }
        return t;
    },

    estaLleno()
    {
        for (let r = 0; r < this.n; r++)
        {
            for (let c = 0; c < this.n; c++)
            {
                if (this.tablero[r][c] === null) return false;
            }
        }
        return true;
    },

    verificarSumas()
    {
        const n = this.n;
        const M = this.sumaM;

        for (let r = 0; r < n; r++)
        {
            let s = 0;
            for (let c = 0; c < n; c++) s += this.tablero[r][c];
            if (s !== M) return false;
        }
        for (let c = 0; c < n; c++)
        {
            let s = 0;
            for (let r = 0; r < n; r++) s += this.tablero[r][c];
            if (s !== M) return false;
        }

        let d1 = 0, d2 = 0;
        for (let i = 0; i < n; i++)
        {
            d1 += this.tablero[i][i];
            d2 += this.tablero[i][n - 1 - i];
        }
        if (d1 !== M) return false;
        if (d2 !== M) return false;
        return true;
    },

    calcularSumaFila(fila)
    {
        let suma = 0;
        for (let c = 0; c < this.n; c++)
        {
            if (this.tablero[fila][c] !== null) suma += this.tablero[fila][c];
        }
        return suma;
    },

    calcularSumaColumna(col)
    {
        let suma = 0;
        for (let r = 0; r < this.n; r++)
        {
            if (this.tablero[r][col] !== null) suma += this.tablero[r][col];
        }
        return suma;
    },

    lineasCompletas()
    {
        const n = this.n;
        const res = [];
        const probar = (key, celdas) =>
        {
            let suma = 0;
            for (const [r, c] of celdas)
            {
                if (this.tablero[r][c] === null) return;
                suma += this.tablero[r][c];
            }
            if (suma === this.sumaM) res.push({ key: key, celdas: celdas });
        };

        for (let i = 0; i < n; i++)
        {
            const fila = [], col = [];
            for (let j = 0; j < n; j++)
            {
                fila.push([i, j]);
                col.push([j, i]);
            }
            probar("r" + i, fila);
            probar("c" + i, col);
        }
        const d1 = [], d2 = [];
        for (let i = 0; i < n; i++)
        {
            d1.push([i, i]);
            d2.push([i, n - 1 - i]);
        }
        probar("d1", d1);
        probar("d2", d2);
        return res;
    },

    cargar(dur, titulo, sub, fn)
    {
        this.scene = "carga";
        this.tCarga = 0;
        this.cargaDur = dur;
        this.cargaTitulo = titulo;
        this.cargaSub = sub;
        this.cargaFn = fn;
        this.cargaTip = this.consejos[Math.floor(Math.random() * this.consejos.length)];
        this.hoverCell = null;
        this.selectedCell = null;
    },

    terminarCarga()
    {
        const fn = this.cargaFn;
        this.cargaFn = null;
        if (fn) fn();
    },

    /* Pantalla de carga (canvas) antes de cada juego */
    iniciarJuego(idx)
    {
        this.partidaPend = null;
        this.limpiarPartida();
        if (idx !== undefined) this.nivel = idx;
        const lv = this.niveles[this.nivel];
        Snd.nivel();
        this.cargar(1900, "Nivel " + (this.nivel + 1) + " de " + this.niveles.length,
            lv.n + " x " + lv.n + " · " + this.nombreDiff(lv.diff) + " · Suma mágica: " + (lv.n * (lv.n * lv.n + 1) / 2), () => this.arrancarNivel());
    },

    arrancarNivel(g)
    {
        this.n = this.niveles[this.nivel].n;
        this.diff = this.niveles[this.nivel].diff;

        // El cuadro elige una de sus 8 formas posibles
        this.formas = this.generarFormas(this.n);
        this.forma = Math.floor(Math.random() * this.formas.length);
        if (!this.unoEnCruz(this.formas[this.forma])) this.forma = 0;
        if (g) this.forma = g.forma;
        this.magico = this.formas[this.forma];

        this.tablero = g ? g.tablero : this.generarTablero();
        this.formasValidas = this.formas.filter(f => this.coincide(f));
        this.fijas = g ? g.fijas : this.tablero.map(f => f.map(v => v !== null));
        this.sumaM = this.n * (this.n * this.n + 1) / 2;
        this.vidas = g ? g.vidas : 3;
        if (g) this.partidaGuardada = true;
        this.numElegido = null;
        this.hoverCell = null;
        this.selectedCell = null;
        this.errorCell = null;
        this.errorT = 0;
        this.duende = null;
        this.parts = [];
        this.confeti = [];
        this.globos = [];
        this.lluviaT = 0;
        this.popLinea = {};
        this.temblor = 0;
        this.tiempo = g ? g.tiempo : 0;
        this.tIntro = 0;
        this.tBanner = 0;
        this.tPremio = 0;
        this.esRecord = false;
        this.toastT = 0;

        this.glow = Array(this.n).fill(0).map(() => Array(this.n).fill(0));
        this.tPoner = Array(this.n).fill(0).map(() => Array(this.n).fill(1e9));
        let k = 0;
        for (let r = 0; r < this.n; r++)
        {
            for (let c = 0; c < this.n; c++)
            {
                if (this.fijas[r][c])
                {
                    this.tPoner[r][c] = -(350 + k * 45);
                    k++;
                }
            }
        }

        this.lineasOk = new Set(this.lineasCompletas().map(l => l.key));
        this.scene = "game";
        Snd.nivel();

        if (this.jugador && this.nivel + 1 > (this.jugador.nivel || 0))
        {
            this.jugador.nivel = this.nivel + 1;
            this.guardarProgreso();
        }
    },

    intentarColocar(r, c)
    {
        if (this.scene !== "game" || this.vidas <= 0 || this.errorCell) return;
        if (this.tablero[r][c] !== null)
        {
            this.temblor = 2;
            return;
        }
        if (this.numElegido === null)
        {
            this.toast("Elige un número primero 👉");
            Snd.err();
            return;
        }
        if (this.numeroEstaOcupado(this.numElegido))
        {
            this.toast("El " + this.numElegido + " ya está en el tablero");
            Snd.err();
            this.numElegido = null;
            return;
        }
        this.colocarNumero(r, c, this.numElegido);
    },

    colocarNumero(r, c, num)
    {
        if (this.scene !== "game") return;
        if (this.tablero[r][c] !== null) return;

        const cand = this.formasValidas.filter(f => f[r][c] === num);
        const g = this.geo();
        const cx = g.iniX + c * g.paso + g.paso / 2;
        const cy = g.iniY + r * g.paso + g.paso / 2;

        if (cand.length > 0)
        {
            this.formasValidas = cand;
            this.tablero[r][c] = num;
            this.tPoner[r][c] = 0;
            this.numElegido = null;
            this.efectoPoner(cx, cy, this.P.naranja);
            Snd.ok();

            const nuevas = this.lineasCompletas().filter(l => !this.lineasOk.has(l.key));
            for (const l of nuevas)
            {
                this.lineasOk.add(l.key);
                this.popLinea[l.key] = 0;
                this.efectoLinea(l.celdas);
            }
            if (nuevas.length > 0) Snd.linea();
            this.guardarPartida();

            if (this.estaLleno() && this.verificarSumas())
            {
                this.ganar();
            }
        }
        else
        {
            Snd.err();
            this.vidas--;
            this.errorCell = { r: r, c: c };
            this.errorT = 1000;
            this.temblor = 8;
            this.duende = { r: r, t: 0, texto: ["¡Ups!", "¡Fallaste!", "¡Casi!", "¡Otra vez!", "¡Jeje!"][Math.floor(Math.random() * 5)] };
            Snd.boing();

            const hx = 800 + this.vidas * 34;
            for (let i = 0; i < 10; i++)
            {
                const v = 500 + Math.random() * 400;
                this.parts.push({ t: "chispa", x: hx + Math.random() * 14 - 7, y: 30, vx: (Math.random() - 0.5) * 1.6, vy: Math.random() * 2 + 1, r: 2 + Math.random() * 2.5, vida: v, max: v, col: this.P.err, g: 0.25 });
            }
            this.guardarPartida();
        }
    },

    /* Ayuda: pone un número correcto y cuesta 1 vida */
    pedirAyuda()
    {
        if (this.scene !== "game" || this.errorCell) return;
        if (this.vidas <= 1)
        {
            this.toast("Necesitas al menos 2 vidas para pedir ayuda");
            Snd.err();
            return;
        }

        let cel = this.celdaActiva();
        if (!cel || this.tablero[cel.r][cel.c] !== null)
        {
            const vacias = [];
            for (let r = 0; r < this.n; r++)
            {
                for (let c = 0; c < this.n; c++)
                {
                    if (this.tablero[r][c] === null) vacias.push({ r: r, c: c });
                }
            }
            if (vacias.length === 0) return;
            cel = vacias[Math.floor(Math.random() * vacias.length)];
        }

        const num = this.magico[cel.r][cel.c];
        this.vidas--;
        this.temblor = 4;
        const hx = 800 + this.vidas * 34;
        for (let i = 0; i < 10; i++)
        {
            const v = 500 + Math.random() * 400;
            this.parts.push({ t: "chispa", x: hx + Math.random() * 14 - 7, y: 30, vx: (Math.random() - 0.5) * 1.6, vy: Math.random() * 2 + 1, r: 2 + Math.random() * 2.5, vida: v, max: v, col: this.P.err, g: 0.25 });
        }
        this.toast("Ayuda: el " + num + " va ahí (−1 vida)");
        this.colocarNumero(cel.r, cel.c, num);
    },

    ganar()
    {
        const ultimo = this.nivel === this.niveles.length - 1;
        this.scene = "win";
        this.limpiarPartida();
        this.maxNivel = Math.max(this.maxNivel, Math.min(this.niveles.length - 1, this.nivel + 1));
        const previo = this.mejores[this.nivel] || 0;
        this.esRecord = previo === 0 || this.tiempo < previo;
        if (this.esRecord) this.mejores[this.nivel] = Math.max(1, Math.round(this.tiempo));
        this.guardarProgreso();
        this.tPremio = 0;
        this.temblor = 8;
        this.iniciarFiesta(ultimo);
        if (ultimo) Snd.final(); else Snd.win();
    },

    perder()
    {
        this.scene = "lose";
        this.limpiarPartida();
        this.tPremio = 0;
        this.temblor = 6;
        Snd.lose();
    },

    /* ------------------------------------------------------------------
       Efectos: partículas, confeti, globos
       ------------------------------------------------------------------ */
    efectoPoner(x, y, color)
    {
        this.parts.push({ t: "anillo", x: x, y: y, r: 8, vr: 3.2, vida: 380, max: 380, col: color });
        for (let i = 0; i < 12; i++)
        {
            const a = Math.PI * 2 * i / 12 + Math.random() * 0.4;
            const s = 1.5 + Math.random() * 2.5;
            const v = 450 + Math.random() * 250;
            this.parts.push({ t: "chispa", x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 2.5, vida: v, max: v, col: color });
        }
        this.temblor = Math.max(this.temblor, 2.5);
    },

    efectoLinea(celdas)
    {
        const g = this.geo();
        const tonos = [this.P.ok, "#ffd54f", "#7bdc9a"];
        for (const [r, c] of celdas)
        {
            const x = g.iniX + c * g.paso + g.paso / 2;
            const y = g.iniY + r * g.paso + g.paso / 2;
            for (let i = 0; i < 7; i++)
            {
                const a = Math.random() * Math.PI * 2;
                const s = 1 + Math.random() * 2.5;
                const v = 500 + Math.random() * 400;
                this.parts.push({ t: "chispa", x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, r: 2 + Math.random() * 2.5, vida: v, max: v, col: tonos[i % 3] });
            }
        }
    },

    pieza(x, y, vx, vy, i)
    {
        this.confeti.push({ x: x, y: y, vx: vx, vy: vy, r: 4 + Math.random() * 5, col: this.COL[i % 7], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, vida: 150 + Math.random() * 70 });
    },

    nuevoGlobo(inicial)
    {
        return {
            x: this.vx0 + Math.random() * (this.vw - 80) + 40,
            y: inicial ? this.vy0 + this.vh + 40 + Math.random() * 500 : this.vy0 + this.vh + 70,
            vy: -(Math.random() * 1.2 + 1.1),
            r: Math.random() * 10 + 24,
            col: this.COL[Math.floor(Math.random() * this.COL.length)],
            fase: Math.random() * Math.PI * 2
        };
    },

    iniciarFiesta(ultimo)
    {
        const g = this.geo();
        const cx = g.iniX + g.size / 2;
        const cy = g.iniY + g.size / 2;
        this.confeti = [];
        const cant = ultimo ? 160 : 90;
        for (let i = 0; i < cant; i++)
        {
            const a = Math.random() * Math.PI * 2;
            const s = 4 + Math.random() * 9;
            this.pieza(cx, cy, Math.cos(a) * s, Math.sin(a) * s - 6, i);
        }
        this.globos = [];
        const nGlobos = ultimo ? 18 : 12;
        for (let i = 0; i < nGlobos; i++)
        {
            this.globos.push(this.nuevoGlobo(true));
        }
        this.lluviaT = ultimo ? 5000 : 3000;
        this.lluviaAcc = 0;
    },

    /* ------------------------------------------------------------------
       Entrada: puntero y teclado
       ------------------------------------------------------------------ */
    posicion(e)
    {
        const r = this.canvas.getBoundingClientRect();
        const px = (e.clientX - r.left) * this.canvas.width / r.width;
        const py = (e.clientY - r.top) * this.canvas.height / r.height;
        return { x: (px - this.ox) / this.k, y: (py - this.oy) / this.k };
    },

    celdaEn(p)
    {
        const g = this.geo();
        if (p.x < g.iniX || p.x >= g.iniX + g.size || p.y < g.iniY || p.y >= g.iniY + g.size) return null;
        return { r: Math.floor((p.y - g.iniY) / g.paso), c: Math.floor((p.x - g.iniX) / g.paso) };
    },

    alMover(e)
    {
        const p = this.posicion(e);
        this.mouse = p;
        if (this.scene !== "game") return;
        const cel = this.celdaEn(p);
        this.hoverCell = cel;
        if (cel) this.selectedCell = null;
    },

    alPulsar(e)
    {
        this.primerGesto();
        const p = this.posicion(e);
        this.mouse = p;

        if (this.scene === "carga")
        {
            if (this.tCarga > 700) this.terminarCarga();
            return;
        }

        for (let i = this.buttons.length - 1; i >= 0; i--)
        {
            const b = this.buttons[i];
            if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
            {
                b.action();
                return;
            }
        }

        if (this.scene !== "game") return;
        const cel = this.celdaEn(p);
        if (cel)
        {
            this.selectedCell = null;
            this.hoverCell = e.pointerType === "touch" ? null : cel;
            this.intentarColocar(cel.r, cel.c);
        }
    },

    alTecla(e)
    {
        this.primerGesto();
        if (this.scene === "nombre")
        {
            if (e.key === "Escape")
            {
                e.preventDefault();
                this.volverAlInicio();
            }
            return;
        }

        if (this.scene === "historial")
        {
            if (e.key === "Escape" || e.key === "Enter") this.cerrarHistorial();
            return;
        }

        if (e.key === "m" || e.key === "M")
        {
            this.alternarSonido();
            return;
        }

        if (this.scene === "carga")
        {
            if ((e.key === "Enter" || e.key === " ") && this.tCarga > 700) this.terminarCarga();
            return;
        }

        if (this.scene === "inicio")
        {
            const mapa = { "1": 0, "2": 1, "3": 2, "Enter": 0 };
            if (mapa[e.key] !== undefined)
            {
                Snd.clic();
                this.iniciarJuego(mapa[e.key]);
            }
            return;
        }

        if (e.key === "Escape")
        {
            this.salirAlMenu();
            return;
        }

        if (this.scene === "win" || this.scene === "lose")
        {
            if (e.key === "Enter" && this.accionPrincipal)
            {
                this.accionPrincipal();
            }
            return;
        }

        if (e.key === "h" || e.key === "H")
        {
            this.pedirAyuda();
            return;
        }

        const max = this.n * this.n;

        if (/^[0-9]$/.test(e.key))
        {
            let cand = (this.bufT > 0 ? this.bufNum : "") + e.key;
            if (parseInt(cand, 10) > max || parseInt(cand, 10) < 1) cand = e.key;
            const v = parseInt(cand, 10);
            if (v < 1 || v > max)
            {
                this.bufNum = "";
                this.bufT = 0;
                return;
            }
            this.bufNum = cand;
            this.bufT = 900;
            if (this.numeroEstaOcupado(v))
            {
                this.toast("El " + v + " ya está en el tablero");
                Snd.err();
                return;
            }
            this.numElegido = v;
            Snd.sel();
            if (!this.selectedCell) this.selectedCell = { r: 0, c: 0 };
            return;
        }

        const flechas = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
        if (flechas[e.key])
        {
            e.preventDefault();
            if (!this.selectedCell)
            {
                this.selectedCell = { r: 0, c: 0 };
            }
            else
            {
                this.selectedCell.r = Math.max(0, Math.min(this.n - 1, this.selectedCell.r + flechas[e.key][0]));
                this.selectedCell.c = Math.max(0, Math.min(this.n - 1, this.selectedCell.c + flechas[e.key][1]));
            }
            this.hoverCell = null;
            return;
        }

        if ((e.key === "Enter" || e.key === " ") && this.selectedCell)
        {
            e.preventDefault();
            this.intentarColocar(this.selectedCell.r, this.selectedCell.c);
            return;
        }

        if (e.key === "Backspace" || e.key === "Delete")
        {
            this.numElegido = null;
        }
    },

    /* ------------------------------------------------------------------
       Dibujo
       ------------------------------------------------------------------ */
    ajustarResolucion()
    {
        const r = this.canvas.getBoundingClientRect();
        const w = this.canvas.clientWidth || r.width;
        const h = this.canvas.clientHeight || r.height;
        if (w < 1 || h < 1) return;
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const pw = Math.round(w * dpr);
        const ph = Math.round(h * dpr);
        if (pw !== this.canvas.width || ph !== this.canvas.height)
        {
            this.canvas.width = pw;
            this.canvas.height = ph;
        }
        this.k = Math.min(pw / this.LW, ph / this.LH);
        this.ox = (pw - this.LW * this.k) / 2;
        this.oy = (ph - this.LH * this.k) / 2;
        this.vx0 = -this.ox / this.k;
        this.vy0 = -this.oy / this.k;
        this.vw = pw / this.k;
        this.vh = ph / this.k;
    },

    draw()
    {
        const ctx = this.ctx;
        this.ajustarResolucion();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.setTransform(this.k, 0, 0, this.k, this.ox, this.oy);
        this.buttons = [];

        this.fondo();

        ctx.save();
        if (this.temblor > 0)
        {
            ctx.translate((Math.random() - 0.5) * this.temblor, (Math.random() - 0.5) * this.temblor);
        }
        if (this.scene === "inicio")
        {
            this.bloqueado = false;
            this.drawSceneInicio();
        }
        else if (this.scene === "nombre")
        {
            this.bloqueado = false;
            this.drawSceneNombre();
        }
        else if (this.scene === "historial")
        {
            this.bloqueado = false;
            this.drawSceneHistorial();
        }
        else if (this.scene === "carga")
        {
            this.bloqueado = true;
            this.drawSceneCarga();
            this.bloqueado = false;
        }
        else
        {
            this.bloqueado = this.scene !== "game";
            this.drawSceneGame();
            this.bloqueado = false;
        }
        ctx.restore();

        if (this.scene !== "nombre" && this.inputNombre) this.inputNombre.style.display = "none";

        if (this.scene === "win" || this.scene === "lose")
        {
            this.drawOverlay();
        }
        this.drawConfeti();
        this.drawBanner();
        this.drawToast();

        let puntero = false;
        const m = this.mouse;
        if (m)
        {
            for (const b of this.buttons)
            {
                if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) puntero = true;
            }
            if (this.scene === "game" && this.hoverCell && this.tablero[this.hoverCell.r][this.hoverCell.c] === null) puntero = true;
        }
        this.canvas.style.cursor = puntero ? "pointer" : "default";
    },

    /* Burbuja de chicle con brillo */
    burbuja(x, y, r, c1, c2, alfa)
    {
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alfa === undefined ? 1 : alfa;
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = Math.max(1.5, r * 0.06);
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.12, -0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.arc(x + r * 0.42, y + r * 0.38, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    },

    fondo()
    {
        const ctx = this.ctx;
        const g = ctx.createLinearGradient(0, this.vy0, 0, this.vy0 + this.vh);
        g.addColorStop(0, this.P.crema1);
        g.addColorStop(1, this.P.crema2);
        ctx.fillStyle = g;
        ctx.fillRect(this.vx0, this.vy0, this.vw, this.vh);

        ctx.font = "bold 44px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(31,79,163,0.06)";
        for (let i = 0; i < 16; i++)
        {
            const x = this.vx0 + ((i * 127 + 30) % 900) / 900 * this.vw;
            const y = this.vy0 + this.vh + 30 - ((this.reloj * 0.012 * (0.5 + (i % 4) * 0.25) + i * 83) % (this.vh + 60));
            ctx.fillText(String((i % 9) + 1), x, y);
        }
    },

    addButton(x, y, w, h, label, action, tipo)
    {
        const ctx = this.ctx;
        const m = this.mouse;
        const hov = !this.bloqueado && m && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
        if (!this.bloqueado)
        {
            this.buttons.push({ x: x, y: y, w: w, h: h, action: action, label: label });
        }
        const dy = hov ? -2 : 0;
        const rad = h / 2;

        ctx.save();
        ctx.shadowColor = hov ? "rgba(20,48,95,0.45)" : "rgba(20,48,95,0.25)";
        ctx.shadowBlur = hov ? 16 : 9;
        ctx.shadowOffsetY = hov ? 6 : 4;
        this.rr(x, y + dy, w, h, rad);
        if (tipo === "main")
        {
            const g = ctx.createLinearGradient(0, y, 0, y + h);
            g.addColorStop(0, hov ? "#4a85dc" : this.P.azul2);
            g.addColorStop(1, hov ? "#173f86" : this.P.azul);
            ctx.fillStyle = g;
        }
        else
        {
            ctx.fillStyle = hov ? "#eef3fb" : "#ffffff";
        }
        ctx.fill();
        ctx.restore();

        this.rr(x, y + dy, w, h, rad);
        ctx.strokeStyle = tipo === "main" ? "#ffffff" : this.P.azul;
        ctx.lineWidth = tipo === "main" ? 3 : 2.5;
        ctx.stroke();

        if (tipo === "main")
        {
            this.rr(x + h * 0.4, y + dy + 4, w - h * 0.8, h * 0.28, h * 0.14);
            ctx.fillStyle = "rgba(255,255,255,0.38)";
            ctx.fill();
        }

        ctx.save();
        if (tipo === "main")
        {
            ctx.shadowColor = "rgba(20,48,95,0.55)";
            ctx.shadowBlur = 3;
            ctx.shadowOffsetY = 1;
        }
        ctx.fillStyle = tipo === "main" ? "#ffffff" : this.P.azul;
        ctx.font = "bold 17px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, x + w / 2, y + h / 2 + dy + 1);
        ctx.restore();
    },

    botonPantalla(x, y)
    {
        this.addButton(x, y, 46, 40, document.fullscreenElement ? "🗗" : "⛶", () => { Snd.clic(); this.alternarPantalla(); }, "sec");
    },

    alternarPantalla()
    {
        try
        {
            if (document.fullscreenElement) document.exitFullscreen();
            else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
        }
        catch (e)
        {
        }
    },

    /* Pantalla completa automática en el primer toque o tecla (el navegador exige un gesto del usuario) */
    primerGesto()
    {
        if (this.yaIntentoPantalla) return;
        this.yaIntentoPantalla = true;
        try
        {
            if (!document.fullscreenElement && document.documentElement.requestFullscreen)
            {
                const pr = document.documentElement.requestFullscreen();
                if (pr && pr.catch) pr.catch(() => {});
            }
        }
        catch (e)
        {
        }
    },

    /* Evita reiniciar el juego por error: bloquea F5 / Ctrl+R, clic derecho y avisa al recargar */
    bloquearRecarga()
    {
        document.addEventListener("keydown", (e) =>
        {
            const k = (e.key || "").toLowerCase();
            if (k === "f5" || ((e.ctrlKey || e.metaKey) && k === "r"))
            {
                e.preventDefault();
                e.stopPropagation();
                this.toast("Actualizar está desactivado");
            }
        }, true);
        document.addEventListener("contextmenu", (e) => e.preventDefault());
        window.addEventListener("pagehide", () => this.guardarPartida());
        document.addEventListener("visibilitychange", () => { if (document.hidden) this.guardarPartida(); });
        window.addEventListener("beforeunload", (e) =>
        {
            this.guardarPartida();
            e.preventDefault();
            e.returnValue = "";
            return "";
        });
    },

    botonSonido(x, y)
    {
        this.addButton(x, y, 46, 40, Snd.mute ? "🔇" : "🔊", () => this.alternarSonido(), "sec");
    },

    /* ---------------- Introducción de carga (antes de cada juego) ---------------- */
    drawSceneCarga()
    {
        const ctx = this.ctx;
        const P = this.P;
        const cx = 450;
        const t = Math.min(1, this.tCarga / this.cargaDur);
        const p = t * t * (3 - 2 * t);

        this.tarjeta(120, 30, 660, 540, 40);

        ctx.save();
        ctx.font = "bold 58px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = 10;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeText("Cuadro Mágico", cx, 92);
        const gt = ctx.createLinearGradient(260, 60, 640, 120);
        gt.addColorStop(0, P.azul);
        gt.addColorStop(1, P.navy);
        ctx.fillStyle = gt;
        ctx.fillText("Cuadro Mágico", cx, 92);
        ctx.restore();

        // Chicle bomba que se infla con el progreso
        const by = 232;
        const rad = 26 + p * 60 + Math.sin(this.reloj / 120) * 2 * p;
        this.burbuja(cx, by, rad, "#7fa8e6", P.azul);
        ctx.save();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold " + Math.floor(rad * 0.9) + "px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.globalAlpha = 0.8;
        ctx.fillText("5", cx, by + 3);
        ctx.restore();

        if (p > 0.94)
        {
            const k = (p - 0.94) / 0.06;
            ctx.save();
            ctx.strokeStyle = "rgba(255,255,255," + (1 - k) + ")";
            ctx.lineWidth = 4;
            ctx.lineCap = "round";
            for (let i = 0; i < 14; i++)
            {
                const a = Math.PI * 2 * i / 14;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(a) * rad * (1.05 + k * 0.15), by + Math.sin(a) * rad * (1.05 + k * 0.15));
                ctx.lineTo(cx + Math.cos(a) * rad * (1.25 + k * 0.5), by + Math.sin(a) * rad * (1.25 + k * 0.5));
                ctx.stroke();
            }
            ctx.restore();
        }

        ctx.fillStyle = P.navy;
        ctx.font = "bold 28px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.cargaTitulo, cx, 350);
        ctx.fillStyle = P.mut;
        ctx.font = "bold 19px " + this.F;
        ctx.fillText(this.cargaSub, cx, 382);

        // Barra de progreso
        const bw = 480, bh = 34, bx0 = cx - bw / 2, by0 = 405;
        this.rr(bx0, by0, bw, bh, 17);
        ctx.fillStyle = "#e3e8f0";
        ctx.fill();
        ctx.strokeStyle = P.borde;
        ctx.lineWidth = 3;
        ctx.stroke();

        if (p > 0.01)
        {
            ctx.save();
            this.rr(bx0, by0, bw, bh, 17);
            ctx.clip();
            ctx.beginPath();
            ctx.rect(bx0, by0, bw * p, bh);
            ctx.clip();
            const gf = ctx.createLinearGradient(bx0, 0, bx0 + bw, 0);
            gf.addColorStop(0, P.azul2);
            gf.addColorStop(1, P.azul);
            ctx.fillStyle = gf;
            ctx.fillRect(bx0, by0, bw, bh);
            ctx.fillStyle = "rgba(255,255,255,0.25)";
            const off = (this.reloj * 0.05) % 40;
            for (let x = bx0 - 40 + off; x < bx0 + bw * p + 40; x += 40)
            {
                ctx.beginPath();
                ctx.moveTo(x, by0 + bh);
                ctx.lineTo(x + 20, by0);
                ctx.lineTo(x + 40, by0);
                ctx.lineTo(x + 20, by0 + bh);
                ctx.closePath();
                ctx.fill();
            }
            ctx.fillStyle = "rgba(255,255,255,0.38)";
            ctx.fillRect(bx0, by0 + 5, bw, 8);
            ctx.restore();
        }

        ctx.fillStyle = P.navy;
        ctx.font = "bold 17px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Cargando… " + Math.floor(p * 100) + "%", cx, 466);

        ctx.fillStyle = P.mut;
        ctx.font = "italic 16px " + this.F;
        ctx.fillText("💡 " + this.cargaTip, cx, 506);

        if (this.tCarga > 700)
        {
            ctx.globalAlpha = 0.5 + 0.5 * Math.sin(this.reloj / 250);
            ctx.font = "13px " + this.F;
            ctx.fillText("toca o presiona Enter para saltar", cx, 540);
            ctx.globalAlpha = 1;
        }
    },

    /* ---------------- Pantalla de inicio: selección de nivel ---------------- */
    drawSceneInicio()
    {
        const ctx = this.ctx;
        const P = this.P;

        this.tarjeta(110, 24, 680, 556, 40);

        ctx.save();
        ctx.font = "bold 56px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = 10;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeText("Cuadro Mágico", 450, 84);
        const gt = ctx.createLinearGradient(260, 50, 640, 110);
        gt.addColorStop(0, P.azul);
        gt.addColorStop(1, P.navy);
        ctx.fillStyle = gt;
        ctx.fillText("Cuadro Mágico", 450, 84);
        ctx.restore();

        ctx.font = "bold 22px " + this.F;
        ctx.fillStyle = P.navy;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("¡Hola, " + (this.jugador ? this.jugador.nombre : "jugador") + "! Selecciona tu nivel", 450, 140);

        const defs =
        [
            { d: "facil", idx: 0, pct: "33%", c1: "#7cc79a", c2: "#2e8b57" },
            { d: "medio", idx: 1, pct: "22%", c1: "#f2b565", c2: "#e07b00" },
            { d: "dificil", idx: 2, pct: "11%", c1: "#e58a8a", c2: "#c62828" }
        ];
        const w = 190, h = 270, sep = 24;
        const x0 = 450 - (3 * w + 2 * sep) / 2;
        const y0 = 170;
        const m = this.mouse;

        defs.forEach((d, i) =>
        {
            const x = x0 + i * (w + sep);
            const hov = m && m.x >= x && m.x <= x + w && m.y >= y0 && m.y <= y0 + h;
            const dy = hov ? -6 : 0;
            this.buttons.push({ x: x, y: y0, w: w, h: h, label: "dif" + i, action: () => { Snd.clic(); this.iniciarJuego(d.idx); } });

            ctx.save();
            ctx.shadowColor = hov ? d.c2 : "rgba(20,48,95,0.2)";
            ctx.shadowBlur = hov ? 24 : 12;
            ctx.shadowOffsetY = 6;
            this.rr(x, y0 + dy, w, h, 30);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.restore();
            this.rr(x, y0 + dy, w, h, 30);
            ctx.strokeStyle = d.c2;
            ctx.lineWidth = 4;
            ctx.stroke();

            const pulso = 1 + Math.sin(this.reloj / 300 + i) * 0.04 + (hov ? 0.08 : 0);
            const cy = y0 + dy + 80;
            this.burbuja(x + w / 2, cy, 52 * pulso, d.c1, d.c2);

            ctx.save();
            ctx.font = "bold 24px " + this.F;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.lineJoin = "round";
            ctx.lineWidth = 5;
            ctx.strokeStyle = "rgba(20,48,95,0.75)";
            ctx.strokeText(this.nombreDiff(d.d), x + w / 2, cy + 2);
            ctx.fillStyle = "#ffffff";
            ctx.fillText(this.nombreDiff(d.d), x + w / 2, cy + 2);
            ctx.restore();

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillStyle = P.mut;
            ctx.font = "13px " + this.F;
            ctx.fillText("Pistas al empezar", x + w / 2, y0 + dy + 158);

            ctx.font = "bold 14px " + this.F;
            ctx.fillStyle = d.c2;
            [3, 5, 7].forEach((n, k) =>
            {
                ctx.fillText(n + " x " + n + "  ·  " + this.numFijos(n, d.d) + " números", x + w / 2, y0 + dy + 192 + k * 26);
            });
        });

        if (this.partidaPend)
        {
            const nivelGuardado = this.partidaPend.nivel + 1;
            this.addButton(450 - 150, 470, 300, 46, "▶ Continuar juego · Nivel " + nivelGuardado, () =>
            {
                Snd.clic();
                this.retomarPartida();
            }, "main");
        }
        else
        {
            ctx.fillStyle = P.mut;
            ctx.font = "15px " + this.F;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("Empiezas en 3 x 3 con el nivel que elijas y vas avanzando:", 450, 468);
            ctx.fillText("Fácil ➜ Medio ➜ Difícil, después 5 x 5 y por último 7 x 7", 450, 494);
            ctx.font = "13px " + this.F;
            ctx.fillText("Teclado: 1 · 2 · 3", 450, 514);
        }

        this.addButton(450 - 214, 534, 204, 38, "👤 Cambiar jugador", () => { Snd.clic(); this.irANombre(); }, "sec");
        this.addButton(450 + 10, 534, 204, 38, "🏆 Historial", () => this.abrirHistorial(), "sec");

        this.botonSonido(this.LW - 62, 14);
        this.botonPantalla(this.LW - 114, 14);
    },

    /* ---------------- Pantalla: nombre del jugador ---------------- */
    drawSceneNombre()
    {
        const ctx = this.ctx;
        const P = this.P;
        const pend = this.partidaPend;

        this.addButton(20, 8, 112, 40, "⬅ Inicio", () => this.volverAlInicio(), "sec");

        this.tarjeta(180, pend ? 40 : 70, 540, pend ? 500 : 460, 40);

        const ty = pend ? 92 : 132;
        ctx.save();
        ctx.font = "bold " + (pend ? 44 : 50) + "px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        ctx.lineWidth = 9;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeText("Cuadro Mágico", 450, ty);
        const gt = ctx.createLinearGradient(290, ty - 30, 610, ty + 30);
        gt.addColorStop(0, P.azul);
        gt.addColorStop(1, P.navy);
        ctx.fillStyle = gt;
        ctx.fillText("Cuadro Mágico", 450, ty);
        ctx.restore();

        let iy, ih = 52, yJugar, yHist;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        if (pend)
        {
            const lv = this.niveles[pend.nivel];
            this.rr(230, 124, 440, 150, 22);
            ctx.fillStyle = "#fff3e0";
            ctx.fill();
            ctx.strokeStyle = P.naranja;
            ctx.lineWidth = 2.5;
            ctx.stroke();

            ctx.fillStyle = P.naranja;
            ctx.font = "bold 13px " + this.F;
            ctx.fillText("PARTIDA EN CURSO", 450, 146);
            ctx.fillStyle = P.navy;
            ctx.font = "bold 22px " + this.F;
            ctx.fillText(pend.jugador, 450, 172);
            ctx.fillStyle = P.mut;
            ctx.font = "15px " + this.F;
            ctx.fillText("Nivel " + (pend.nivel + 1) + " · " + lv.n + " x " + lv.n + " · " + this.nombreDiff(lv.diff), 450, 196);

            this.addButton(450 - 125, 214, 250, 46, "▶ Continuar juego", () => { Snd.clic(); this.retomarPartida(); }, "main");

            ctx.fillStyle = P.mut;
            ctx.font = "13px " + this.F;
            ctx.fillText("o empieza como otro jugador", 450, 298);
            ctx.fillStyle = P.navy;
            ctx.font = "bold 18px " + this.F;
            ctx.fillText("¿Cómo te llamas?", 450, 326);
            iy = 344;
            ih = 48;
            yJugar = 410;
            yHist = 464;
        }
        else
        {
            const pulso = 1 + Math.sin(this.reloj / 300) * 0.05;
            this.burbuja(450, 225, 40 * pulso, "#9bb8e0", "#2f6fd0");
            ctx.font = "34px " + this.F;
            ctx.fillStyle = "#ffffff";
            ctx.fillText("👤", 450, 228);

            ctx.fillStyle = P.navy;
            ctx.font = "bold 22px " + this.F;
            ctx.fillText("¿Cómo te llamas?", 450, 300);
            iy = 326;
            yJugar = 404;
            yHist = 466;
        }

        // El campo HTML queda alineado sobre el recuadro del canvas.
        this.colocarInput(280, iy, 340, ih);
        this.rr(280, iy, 340, ih, ih / 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = P.azul2;
        ctx.lineWidth = 3;
        ctx.stroke();

        this.addButton(450 - 120, yJugar, 240, pend ? 46 : 50, "Jugar ➜", () => this.confirmarNombre(), pend ? "sec" : "main");
        this.addButton(450 - 120, yHist, 240, 40, "🏆 Historial", () => this.abrirHistorial(), "sec");

        this.botonSonido(this.LW - 62, 14);
        this.botonPantalla(this.LW - 114, 14);
    },

    /* ---------------- Pantalla: historial de jugadores ---------------- */
    drawSceneHistorial()
    {
        const ctx = this.ctx;
        const P = this.P;
        const total = this.niveles.length;

        this.tarjeta(110, 24, 680, 556, 40);

        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.font = "bold 34px " + this.F;
        ctx.fillStyle = P.navy;
        ctx.fillText("Historial de jugadores", 450, 64);

        ctx.fillStyle = P.naranja;
        ctx.fillRect(390, 88, 120, 3);

        // Encabezado de la tabla
        const hx = 140, hw = 620, hy = 104, hh = 30;
        this.rr(hx, hy, hw, hh, 10);
        ctx.fillStyle = P.navy;
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px " + this.F;
        ctx.textAlign = "center";
        ctx.fillText("#", 168, hy + hh / 2 + 1);
        ctx.textAlign = "left";
        ctx.fillText("JUGADOR", 196, hy + hh / 2 + 1);
        ctx.fillText("NIVEL ALCANZADO", 372, hy + hh / 2 + 1);
        ctx.textAlign = "center";
        const gx0 = 566, gw = 58, gsep = 8;
        ["3 x 3", "5 x 5", "7 x 7"].forEach((t, g) => ctx.fillText(t, gx0 + g * (gw + gsep) + gw / 2 - 2, hy + hh / 2 + 1));

        const lista = this.historialOrdenado();
        const filas = 7;
        const y0 = 142, h = 42, gap = 5;

        if (lista.length === 0)
        {
            ctx.font = "18px " + this.F;
            ctx.fillStyle = P.mut;
            ctx.fillText("Aún no hay jugadores registrados", 450, 300);
        }

        lista.slice(0, filas).forEach((j, i) =>
        {
            const y = y0 + i * (h + gap);
            const actual = this.jugador === j;
            const cy = y + h / 2 + 1;

            this.rr(hx, y, hw, h, 12);
            ctx.fillStyle = actual ? "#fff3e0" : (i % 2 === 0 ? "#f5f8fc" : "#ffffff");
            ctx.fill();
            ctx.strokeStyle = actual ? P.naranja : P.borde;
            ctx.lineWidth = actual ? 2.5 : 1.5;
            ctx.stroke();

            // Puesto
            ctx.textAlign = "center";
            ctx.fillStyle = P.navy;
            ctx.font = i < 3 ? "20px " + this.F : "bold 16px " + this.F;
            ctx.fillText(i < 3 ? ["🥇", "🥈", "🥉"][i] : String(i + 1), 168, cy);

            // Jugador
            ctx.textAlign = "left";
            ctx.font = "bold 18px " + this.F;
            ctx.fillStyle = P.navy;
            ctx.fillText(j.nombre, 196, cy);

            // Nivel alcanzado: número, tamaño y dificultad
            const e = this.estrellasDe(j);
            if (j.nivel > 0)
            {
                const lv = this.niveles[j.nivel - 1];
                ctx.font = "bold 15px " + this.F;
                ctx.fillStyle = P.navy;
                const t1 = "Nivel " + j.nivel;
                ctx.fillText(t1, 372, cy - 8);
                ctx.font = "13px " + this.F;
                ctx.fillStyle = P.mut;
                const w1 = ctx.measureText(lv.n + " x " + lv.n + " · ").width;
                ctx.fillText(lv.n + " x " + lv.n + " · ", 372, cy + 9);
                ctx.font = "bold 13px " + this.F;
                ctx.fillStyle = this.colorDiff(lv.diff);
                ctx.fillText(this.nombreDiff(lv.diff), 372 + w1, cy + 9);
                if (e === total)
                {
                    ctx.font = "bold 12px " + this.F;
                    ctx.fillStyle = "#b8860b";
                    ctx.fillText("👑 Completado", 372 + 64, cy - 8);
                }
            }
            else
            {
                ctx.font = "14px " + this.F;
                ctx.fillStyle = P.mut;
                ctx.fillText("Sin jugar", 372, cy);
            }

            // Estrellas: 3 grupos (3x3, 5x5, 7x7) con Fácil · Medio · Difícil
            ctx.textAlign = "center";
            ctx.font = "19px " + this.F;
            for (let g = 0; g < 3; g++)
            {
                for (let d = 0; d < 3; d++)
                {
                    const idx = g * 3 + d;
                    ctx.fillStyle = (j.mejores[idx] || 0) > 0 ? "#f2b200" : "#d3d9e3";
                    ctx.fillText("★", gx0 + g * (gw + gsep) + 9 + d * 19, cy);
                }
            }
        });

        if (lista.length > filas)
        {
            ctx.font = "12px " + this.F;
            ctx.textAlign = "center";
            ctx.fillStyle = P.mut;
            ctx.fillText("+ " + (lista.length - filas) + " jugador(es) más", 450, y0 + filas * (h + gap) + 2);
        }

        ctx.font = "12px " + this.F;
        ctx.textAlign = "center";
        ctx.fillStyle = P.mut;
        ctx.fillText("★ nivel superado  ·  En cada grupo: Fácil · Medio · Difícil  ·  Total " + total + " niveles", 450, 512);

        this.addButton(450 - 90, 530, 180, 40, "⬅ Volver", () => this.cerrarHistorial(), "main");
        this.botonSonido(this.LW - 62, 14);
        this.botonPantalla(this.LW - 114, 14);
    },

    /* ---------------- Pantalla de juego ---------------- */
    drawSceneGame()
    {
        const ctx = this.ctx;
        const P = this.P;
        const n = this.n;
        const g = this.geo();
        const nombreDiff = this.nombreDiff(this.diff);
        const colorDiff = this.colorDiff(this.diff);

        // Fila superior
        this.addButton(20, 8, 112, 40, "⬅ Regresar", () => { Snd.clic(); this.salirAlMenu(); }, "sec");

        this.tarjeta(146, 8, 330, 40, 20);
        ctx.fillStyle = P.navy;
        ctx.font = "bold 17px " + this.F;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("Nivel " + (this.nivel + 1) + " de " + this.niveles.length, 164, 29);
        this.rr(300, 15, 168, 26, 13);
        ctx.fillStyle = colorDiff + "26";
        ctx.fill();
        ctx.strokeStyle = colorDiff;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = colorDiff;
        ctx.font = "bold 14px " + this.F;
        ctx.textAlign = "center";
        ctx.fillText(n + " x " + n + " · " + nombreDiff, 384, 29);

        this.addButton(490, 8, 226, 40, "💡 Ayuda  (−1 ❤)", () => { Snd.clic(); this.pedirAyuda(); }, "sec");
        this.botonSonido(728, 8);
        this.drawHearts();

        // Fila de datos
        const sel = this.numElegido === null ? "-" : this.numElegido;
        this.pastilla(188, 52, 220, 30, "🎯 Todo debe sumar: " + this.sumaM, "#fff3e0", P.naranja, P.naranja);
        this.pastilla(420, 54, 140, 26, "Número: " + sel, P.durazno, P.borde, P.navy);
        this.pastilla(572, 54, 110, 26, "⏱ " + this.fmt(this.tiempo), "#ffffff", P.borde, P.navy);
        this.pastilla(694, 54, 104, 26, "Formas " + this.formasValidas.length + "/8", "#e8ecf3", "#b7c2d3", P.navy);

        // Tablero
        this.tarjeta(g.iniX - 10, g.iniY - 10, g.size + 20, g.size + 20, 16);
        this.drawCeldas(g);
        this.drawRejilla(g);
        this.drawNumeros(g);
        this.drawErrorYCursor(g);
        this.drawParticulas();
        this.drawSumas(g);

        // Panel de números
        this.drawPad();
        this.drawDuende(g);

        // Leyenda y ayuda
        this.drawLeyenda();
    },

    drawHearts()
    {
        const ctx = this.ctx;
        this.tarjeta(782, 8, 108, 40, 20);
        const escala = 1 + Math.sin(this.heartbeat) * 0.075;
        ctx.font = "24px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#000";
        for (let i = 0; i < 3; i++)
        {
            ctx.save();
            ctx.translate(800 + i * 34, 29);
            if (i < this.vidas) ctx.scale(escala, escala);
            ctx.fillText(i < this.vidas ? "❤️" : "💔", 0, 0);
            ctx.restore();
        }
    },

    drawCeldas(g)
    {
        const ctx = this.ctx;
        const P = this.P;
        const n = this.n;
        const ins = 4;

        for (let r = 0; r < n; r++)
        {
            for (let c = 0; c < n; c++)
            {
                const x = g.iniX + c * g.paso + ins;
                const y = g.iniY + r * g.paso + ins;
                const s = g.paso - ins * 2;
                const rad = g.paso * 0.22;
                const val = this.tablero[r][c];

                let c1 = "#ffffff", c2 = "#f1f4f9";
                if (val !== null)
                {
                    if (this.fijas[r][c]) { c1 = "#e8f1fc"; c2 = "#c3d8f3"; }
                    else { c1 = "#fff3e2"; c2 = "#fbd9a8"; }
                }
                const gr = ctx.createLinearGradient(0, y, 0, y + s);
                gr.addColorStop(0, c1);
                gr.addColorStop(1, c2);
                this.rr(x, y, s, s, rad);
                ctx.fillStyle = gr;
                ctx.fill();

                if (val !== null)
                {
                    this.rr(x + s * 0.12, y + 4, s * 0.76, s * 0.17, s * 0.08);
                    ctx.fillStyle = "rgba(255,255,255,0.6)";
                    ctx.fill();
                }

                const gl = this.glow[r][c];
                if (gl > 0.02)
                {
                    this.rr(x, y, s, s, rad);
                    ctx.fillStyle = "rgba(120,200,140," + (0.6 * gl) + ")";
                    ctx.fill();

                    if (this.numElegido !== null && !this.numeroEstaOcupado(this.numElegido))
                    {
                        ctx.save();
                        ctx.globalAlpha = 0.45 * gl;
                        ctx.fillStyle = P.naranja;
                        ctx.font = "bold " + Math.floor(g.paso * 0.42) + "px " + this.F;
                        ctx.textAlign = "center";
                        ctx.textBaseline = "middle";
                        const pulso = 0.92 + 0.06 * Math.sin(this.reloj / 250);
                        ctx.translate(x + s / 2, y + s / 2);
                        ctx.scale(pulso, pulso);
                        ctx.fillText(String(this.numElegido), 0, 1);
                        ctx.restore();
                    }
                }
            }
        }
    },

    drawRejilla(g)
    {
        const ctx = this.ctx;
        const n = this.n;
        const p = this.easeOutCubic(Math.min(1, this.tIntro / 600));
        const x0 = g.iniX, y0 = g.iniY, s = g.size;

        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = "#9bb0cf";
        ctx.lineWidth = n === 3 ? 4 : 3;
        for (let i = 1; i < n; i++)
        {
            const k = i * g.paso;
            ctx.beginPath();
            ctx.moveTo(x0 + k, y0);
            ctx.lineTo(x0 + k, y0 + s * p);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x0, y0 + k);
            ctx.lineTo(x0 + s * p, y0 + k);
            ctx.stroke();
        }

        ctx.globalAlpha = p;
        this.rr(x0, y0, s, s, 14);
        ctx.strokeStyle = this.P.azul;
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.setLineDash([14, 12]);
        ctx.lineDashOffset = -this.reloj * 0.03;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
    },

    drawNumeros(g)
    {
        const ctx = this.ctx;
        const n = this.n;
        ctx.font = "bold " + Math.floor(g.paso * 0.42) + "px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        for (let r = 0; r < n; r++)
        {
            for (let c = 0; c < n; c++)
            {
                const val = this.tablero[r][c];
                if (val === null) continue;
                const tp = this.tPoner[r][c];
                if (tp < 0) continue;

                let sc = 1, rot = 0;
                if (tp < 420)
                {
                    const k = tp / 420;
                    sc = Math.max(0, this.easeOutBack(k));
                    rot = (1 - k) * 0.4 * (((r + c) % 2) ? -1 : 1);
                }

                const cx = g.iniX + c * g.paso + g.paso / 2;
                const cy = g.iniY + r * g.paso + g.paso / 2;

                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(rot);
                ctx.scale(sc, sc);
                ctx.shadowColor = "rgba(0,0,0,0.18)";
                ctx.shadowBlur = 4;
                ctx.shadowOffsetY = 2;
                ctx.lineJoin = "round";
                ctx.lineWidth = Math.max(3, g.paso * 0.07);
                ctx.strokeStyle = "#ffffff";
                ctx.strokeText(String(val), 0, 1);
                ctx.fillStyle = this.fijas[r][c] ? this.P.fijo : this.P.mio;
                ctx.fillText(String(val), 0, 1);
                ctx.restore();
            }
        }
    },

    drawErrorYCursor(g)
    {
        const ctx = this.ctx;

        if (this.errorCell)
        {
            const x = g.iniX + this.errorCell.c * g.paso;
            const y = g.iniY + this.errorCell.r * g.paso;
            const alfa = 0.9 * (0.65 + 0.35 * Math.abs(Math.sin(this.reloj / 80)));
            ctx.fillStyle = "rgba(198,40,40," + alfa + ")";
            this.rr(x + 4, y + 4, g.paso - 8, g.paso - 8, g.paso * 0.22);
            ctx.fill();

            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            const m = g.paso * 0.28;
            ctx.beginPath();
            ctx.moveTo(x + m, y + m);
            ctx.lineTo(x + g.paso - m, y + g.paso - m);
            ctx.moveTo(x + g.paso - m, y + m);
            ctx.lineTo(x + m, y + g.paso - m);
            ctx.stroke();
            ctx.lineCap = "butt";
        }

        if (this.selectedCell && !this.errorCell)
        {
            const x = g.iniX + this.selectedCell.c * g.paso;
            const y = g.iniY + this.selectedCell.r * g.paso;
            ctx.save();
            ctx.strokeStyle = this.P.naranja;
            ctx.lineWidth = 4;
            ctx.setLineDash([10, 6]);
            ctx.lineDashOffset = -this.reloj * 0.03;
            this.rr(x + 5, y + 5, g.paso - 10, g.paso - 10, 10);
            ctx.stroke();
            ctx.restore();
        }
    },

    drawParticulas()
    {
        const ctx = this.ctx;
        for (const p of this.parts)
        {
            const a = Math.max(0, p.vida / p.max);
            ctx.save();
            ctx.globalAlpha = a;
            if (p.t === "anillo")
            {
                ctx.strokeStyle = p.col;
                ctx.lineWidth = 4 * a + 0.5;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.stroke();
            }
            else
            {
                ctx.fillStyle = p.col;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    },

    popEscala(key)
    {
        const t = this.popLinea[key];
        if (t === undefined || t > 450) return 1;
        return 1 + 0.4 * Math.sin(Math.PI * t / 450);
    },

    drawSumas(g)
    {
        const ctx = this.ctx;
        const P = this.P;
        const M = this.sumaM;
        ctx.font = "bold 18px " + this.F;

        for (let r = 0; r < this.n; r++)
        {
            const suma = this.calcularSumaFila(r);
            const completa = this.tablero[r].every(v => v !== null);
            const ok = completa && suma === M;
            const pop = this.popEscala("r" + r);
            ctx.save();
            ctx.translate(g.iniX + g.size + 16, g.iniY + r * g.paso + g.paso / 2);
            ctx.scale(pop, pop);
            ctx.fillStyle = !completa ? P.mut : (ok ? P.ok : P.err);
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText("= " + suma + (ok ? " ✓" : ""), 0, 0);
            ctx.restore();
        }

        for (let c = 0; c < this.n; c++)
        {
            const suma = this.calcularSumaColumna(c);
            let completa = true;
            for (let r = 0; r < this.n; r++)
            {
                if (this.tablero[r][c] === null) completa = false;
            }
            const ok = completa && suma === M;
            const pop = this.popEscala("c" + c);
            ctx.save();
            ctx.translate(g.iniX + c * g.paso + g.paso / 2, g.iniY + g.size + 22);
            ctx.scale(pop, pop);
            ctx.fillStyle = !completa ? P.mut : (ok ? P.ok : P.err);
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(suma + (ok ? " ✓" : ""), 0, 0);
            ctx.restore();
        }
    },

    /* Monstruito travieso que se asoma por detrás del tablero (borde derecho) al equivocarte */
    drawDuende(g)
    {
        const d = this.duende;
        if (!d) return;
        const ctx = this.ctx;
        const t = d.t;
        let e;
        if (t < 350) e = this.easeOutBack(t / 350);
        else if (t < 1350) e = 1;
        else e = 1 - Math.pow((t - 1350) / 450, 2);
        e = Math.max(0, e);

        const s = Math.max(0.6, Math.min(1, g.paso / 84));
        const R = 32;
        const borde = g.iniX + g.size + 10;
        const cy = g.iniY + d.r * g.paso + g.paso / 2 + Math.sin(t / 90) * 2 * Math.min(1, e);
        const cx = (borde - R * s - 4) + e * (1.6 * R * s + 24);

        ctx.save();
        ctx.beginPath();
        ctx.rect(borde, -1000, 4000, 4000);
        ctx.clip();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(t / 110) * 0.12 * Math.min(1, e));
        ctx.scale(s, s);
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        // Manitas agarradas al borde del tablero
        [[-30, -14], [-27, 24]].forEach((h) =>
        {
            ctx.beginPath();
            ctx.arc(h[0], h[1], 9, 0, Math.PI * 2);
            ctx.fillStyle = "#9be07a";
            ctx.fill();
            ctx.strokeStyle = "#2e8b57";
            ctx.lineWidth = 3;
            ctx.stroke();
        });

        // Cuernitos
        [-1, 1].forEach((sg) =>
        {
            ctx.beginPath();
            ctx.moveTo(sg * 22, -22);
            ctx.lineTo(sg * 15, -46);
            ctx.lineTo(sg * 6, -29);
            ctx.closePath();
            ctx.fillStyle = "#f2c200";
            ctx.fill();
            ctx.strokeStyle = "#b8860b";
            ctx.lineWidth = 2.5;
            ctx.stroke();
        });

        // Cabeza
        const gr = ctx.createRadialGradient(-10, -14, 4, 0, 0, R);
        gr.addColorStop(0, "#c4f5a0");
        gr.addColorStop(1, "#6fcf4a");
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.fillStyle = gr;
        ctx.fill();
        ctx.strokeStyle = "#2e8b57";
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Mejillas
        ctx.fillStyle = "rgba(255,110,110,0.35)";
        [-21, 21].forEach((x) =>
        {
            ctx.beginPath();
            ctx.arc(x, 9, 6, 0, Math.PI * 2);
            ctx.fill();
        });

        // Ojos mirando hacia el tablero
        const parpadeo = (t % 900) > 840 ? 0.15 : 1;
        [-12, 12].forEach((x) =>
        {
            ctx.beginPath();
            ctx.ellipse(x, -6, 9.5, 12 * parpadeo, 0, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.strokeStyle = "#14305f";
            ctx.lineWidth = 2.5;
            ctx.stroke();
            if (parpadeo === 1)
            {
                ctx.beginPath();
                ctx.arc(x - 3.5, -4, 4.8, 0, Math.PI * 2);
                ctx.fillStyle = "#14305f";
                ctx.fill();
                ctx.beginPath();
                ctx.arc(x - 5, -6, 1.6, 0, Math.PI * 2);
                ctx.fillStyle = "#ffffff";
                ctx.fill();
            }
        });

        // Cejas traviesas
        ctx.strokeStyle = "#14305f";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-23, -23);
        ctx.lineTo(-6, -17);
        ctx.moveTo(23, -23);
        ctx.lineTo(6, -17);
        ctx.stroke();

        // Sonrisa con la lengua de fuera
        ctx.beginPath();
        ctx.moveTo(-14, 9);
        ctx.quadraticCurveTo(0, 28, 14, 9);
        ctx.closePath();
        ctx.fillStyle = "#7a1f1f";
        ctx.fill();
        ctx.strokeStyle = "#14305f";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        const lengua = 7 + Math.sin(t / 80) * 1.5;
        ctx.beginPath();
        ctx.ellipse(4, 19, 6, lengua, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ff8fa3";
        ctx.fill();
        ctx.strokeStyle = "#c2506a";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Globo de diálogo
        const alfa = Math.max(0, Math.min(1, (e - 0.6) / 0.4)) * (t > 1350 ? Math.max(0, 1 - (t - 1350) / 250) : 1);
        if (alfa > 0)
        {
            ctx.save();
            ctx.globalAlpha = alfa;
            ctx.font = "bold 15px " + this.F;
            const w = ctx.measureText(d.texto).width + 26;
            const arriba = cy - R * s - 36 > 108;
            const by = arriba ? cy - R * s - 38 : cy + R * s + 20;
            const bx = Math.max(borde + w / 2 + 4, cx + 6);
            this.rr(bx - w / 2, by - 14, w, 28, 14);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.strokeStyle = this.P.naranja;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.beginPath();
            const ty = arriba ? by + 14 : by - 14;
            ctx.moveTo(bx - 8, ty + (arriba ? -1 : 1));
            ctx.lineTo(bx - 14, ty + (arriba ? 9 : -9));
            ctx.lineTo(bx + 2, ty + (arriba ? -1 : 1));
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.fillStyle = this.P.naranja;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(d.texto, bx, by + 1);
            ctx.restore();
        }
    },

    drawPad()
    {
        const ctx = this.ctx;
        const P = this.P;
        const q = this.geoPad();
        const total = this.n * this.n;
        const m = this.mouse;

        this.tarjeta(q.px - 16, 90, q.ancho + 32, 40 + q.alto + 18, 16);
        ctx.fillStyle = P.navy;
        ctx.font = "bold 15px " + this.F;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("Números", q.px, 110);

        for (let num = 1; num <= total; num++)
        {
            const ocupado = this.numeroEstaOcupado(num);
            const col = (num - 1) % q.cols;
            const fil = Math.floor((num - 1) / q.cols);
            const x = q.px + col * (q.w + q.sep);
            const y = q.py + fil * (q.h + q.sep);
            const hov = !ocupado && !this.bloqueado && m && m.x >= x && m.x <= x + q.w && m.y >= y && m.y <= y + q.h;
            const sel = this.numElegido === num;

            if (!ocupado && !this.bloqueado)
            {
                this.buttons.push({ x: x, y: y, w: q.w, h: q.h, label: "num" + num, action: () => { this.numElegido = num; Snd.sel(); } });
            }

            ctx.save();
            ctx.translate(x + q.w / 2, y + q.h / 2 + (hov ? -2 : 0));
            const sc = sel ? 1.06 + 0.02 * Math.sin(this.reloj / 200) : 1;
            ctx.scale(sc, sc);

            if (!ocupado)
            {
                ctx.shadowColor = sel ? "rgba(224,123,0,0.4)" : "rgba(20,48,95,0.2)";
                ctx.shadowBlur = hov || sel ? 12 : 5;
                ctx.shadowOffsetY = 2;
            }
            this.rr(-q.w / 2, -q.h / 2, q.w, q.h, Math.min(q.w, q.h) / 2);
            if (ocupado)
            {
                ctx.fillStyle = "#e6e9ee";
            }
            else if (sel)
            {
                const gr = ctx.createLinearGradient(0, -q.h / 2, 0, q.h / 2);
                gr.addColorStop(0, "#f5a64a");
                gr.addColorStop(1, P.naranja);
                ctx.fillStyle = gr;
            }
            else
            {
                ctx.fillStyle = hov ? "#eef3fb" : "#ffffff";
            }
            ctx.fill();
            ctx.shadowColor = "transparent";

            ctx.lineWidth = 2;
            ctx.strokeStyle = ocupado ? "#d5dae3" : (sel ? "#b85c00" : P.azul);
            ctx.stroke();

            ctx.fillStyle = ocupado ? "#a9b2c0" : (sel ? "#ffffff" : P.azul);
            ctx.font = "bold " + (this.n === 3 ? 26 : 17) + "px " + this.F;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(String(num), 0, 1);
            ctx.restore();
        }
    },

    drawLeyenda()
    {
        const ctx = this.ctx;
        const P = this.P;
        const y = 576;
        ctx.font = "13px " + this.F;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";

        const items = [
            { x: 54, fill: P.celeste, borde: P.fijo, txt: "Dato inicial" },
            { x: 176, fill: P.durazno, borde: P.mio, txt: "Tu número" }
        ];
        for (const it of items)
        {
            this.rr(it.x, y - 8, 16, 16, 4);
            ctx.fillStyle = it.fill;
            ctx.fill();
            ctx.strokeStyle = it.borde;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = P.mut;
            ctx.fillText(it.txt, it.x + 24, y + 1);
        }
        ctx.save();
        ctx.strokeStyle = P.naranja;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        this.rr(288, y - 8, 16, 16, 4);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = P.mut;
        ctx.fillText("Seleccionado", 312, y + 1);

        ctx.font = "12px " + this.F;
        ctx.textAlign = "right";
        ctx.fillText("Teclado: números · flechas + Enter · H ayuda · M sonido · Esc menú", this.LW - 20, 590);
    },

    /* ---------------- Cartel de nivel, aviso y confeti ---------------- */
    drawBanner()
    {
        if (this.scene !== "game" || this.tBanner > 1700) return;
        const ctx = this.ctx;
        const g = this.geo();
        const t = this.tBanner;
        let alfa = 1;
        let sc = 1;
        if (t < 350) sc = Math.max(0.01, this.easeOutBack(t / 350));
        if (t > 1300) alfa = Math.max(0, 1 - (t - 1300) / 400);
        const cx = g.iniX + g.size / 2;
        const cy = g.iniY + g.size / 2;

        ctx.save();
        ctx.globalAlpha = alfa;
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        ctx.shadowColor = "rgba(20,48,95,0.35)";
        ctx.shadowBlur = 24;
        this.rr(-150, -50, 300, 100, 24);
        ctx.fillStyle = "rgba(20,48,95,0.94)";
        ctx.fill();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 38px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("NIVEL " + (this.nivel + 1), 0, -12);
        ctx.fillStyle = "#ffd166";
        ctx.font = "bold 18px " + this.F;
        ctx.fillText(this.n + " x " + this.n + " · " + this.nombreDiff(this.diff), 0, 28);
        ctx.restore();
    },

    drawToast()
    {
        if (this.toastT <= 0) return;
        const ctx = this.ctx;
        const alfa = Math.min(1, this.toastT / 300);
        ctx.save();
        ctx.globalAlpha = alfa;
        ctx.font = "bold 15px " + this.F;
        const w = ctx.measureText(this.toastTxt).width + 40;
        const centrado = this.scene === "inicio" || this.scene === "nombre" || this.scene === "historial";
        const x = centrado ? this.LW / 2 : 64 + 215;
        const y = this.scene === "inicio" ? 520 : (centrado ? 440 : 112);
        this.rr(x - w / 2, y - 18, w, 36, 18);
        ctx.fillStyle = "rgba(20,48,95,0.94)";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.toastTxt, x, y + 1);
        ctx.restore();
    },

    drawConfeti()
    {
        const ctx = this.ctx;
        for (const p of this.confeti)
        {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.col;
            ctx.globalAlpha = Math.min(1, p.vida / 40);
            ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
            ctx.restore();
        }
    },

    drawGlobos()
    {
        const ctx = this.ctx;
        for (const g of this.globos)
        {
            const sway = Math.sin(this.reloj / 500 + g.fase);
            ctx.strokeStyle = "rgba(255,255,255,0.7)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(g.x, g.y + g.r * 1.2);
            ctx.quadraticCurveTo(g.x + sway * 12, g.y + g.r * 2.0, g.x, g.y + g.r * 2.8);
            ctx.stroke();

            ctx.fillStyle = g.col;
            ctx.beginPath();
            ctx.ellipse(g.x, g.y, g.r * 0.85, g.r, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(g.x, g.y + g.r * 0.95);
            ctx.lineTo(g.x - 6, g.y + g.r * 1.25);
            ctx.lineTo(g.x + 6, g.y + g.r * 1.25);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,0.45)";
            ctx.beginPath();
            ctx.ellipse(g.x - g.r * 0.35, g.y - g.r * 0.4, g.r * 0.18, g.r * 0.3, -0.5, 0, Math.PI * 2);
            ctx.fill();
        }
    },

    /* ---------------- Cartel de victoria / derrota ---------------- */
    drawOverlay()
    {
        const ctx = this.ctx;
        const P = this.P;
        const win = this.scene === "win";
        const ultimo = this.nivel === this.niveles.length - 1;

        ctx.fillStyle = "rgba(10,19,43,0.55)";
        ctx.fillRect(this.vx0, this.vy0, this.vw, this.vh);
        if (win) this.drawGlobos();

        const k = Math.max(0.01, this.easeOutBack(Math.min(1, this.tPremio / 500)));
        const cx = 450, cy = 300, w = 470, h = 330;
        const x = cx - w / 2, y = cy - h / 2;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(k, k);
        ctx.translate(-cx, -cy);

        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 30;
        ctx.shadowOffsetY = 10;
        this.rr(x, y, w, h, 24);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.restore();
        this.rr(x, y, w, h, 24);
        ctx.strokeStyle = win ? "gold" : P.celeste2;
        ctx.lineWidth = 4;
        ctx.stroke();

        const bailarines = win ? (ultimo ? ["🥳", "👑", "🥳"] : ["🎉", "🏆", "🎉"]) : ["😢", "💔", "😢"];
        ctx.font = "54px " + this.F;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#000";
        for (let i = 0; i < 3; i++)
        {
            const b = Math.abs(Math.sin(this.reloj / (win ? 330 : 700) + i * 0.9));
            ctx.save();
            ctx.translate(cx + (i - 1) * 90, y + 66 - b * (win ? 18 : 6));
            ctx.rotate(Math.sin(this.reloj / 300 + i) * (win ? 0.2 : 0.08));
            const e = win ? 1 + b * 0.15 : 1;
            ctx.scale(e, e);
            ctx.fillText(bailarines[i], 0, 0);
            ctx.restore();
        }

        ctx.fillStyle = P.azul;
        ctx.font = "bold 30px " + this.F;
        ctx.fillText(win ? (ultimo ? "¡Juego completado!" : "Nivel " + (this.nivel + 1) + " superado") : "Has perdido", cx, win ? y + 126 : y + 132);

        if (win)
        {
            const lvl = this.niveles[this.nivel];
            const parte1 = "Nivel " + (this.nivel + 1) + " · " + lvl.n + " x " + lvl.n + " · ";
            const parte2 = this.nombreDiff(lvl.diff) + (ultimo ? " · superado" : "");
            ctx.font = "bold 17px " + this.F;
            const w1 = ctx.measureText(parte1).width;
            const w2 = ctx.measureText(parte2).width;
            const x0 = cx - (w1 + w2) / 2;
            ctx.textAlign = "left";
            ctx.fillStyle = P.navy;
            ctx.fillText(parte1, x0, y + 154);
            ctx.fillStyle = this.colorDiff(lvl.diff);
            ctx.fillText(parte2, x0 + w1, y + 154);
            ctx.textAlign = "center";
        }

        ctx.fillStyle = P.mut;
        ctx.font = "16px " + this.F;
        if (win)
        {
            const mejor = this.mejores[this.nivel] || 0;
            ctx.fillText("⏱ " + this.fmt(this.tiempo) + "  ·  " + (this.esRecord ? "🏅 ¡Nuevo récord!" : "Récord " + this.fmt(mejor)), cx, y + 186);
            let vidas = "";
            for (let i = 0; i < 3; i++) vidas += i < this.vidas ? "❤️" : "💔";
            ctx.fillText("Vidas: " + vidas, cx, y + 210);
            if (!ultimo)
            {
                const sig = this.niveles[this.nivel + 1];
                ctx.fillText("Siguiente: " + sig.n + " x " + sig.n + " · " + this.nombreDiff(sig.diff), cx, y + 234);
            }
            else
            {
                ctx.fillText("¡Dominaste todos los tamaños!", cx, y + 234);
            }
        }
        else
        {
            ctx.fillText("Se acabaron las vidas en el nivel " + (this.nivel + 1), cx, y + 170);
            ctx.fillText("¡Inténtalo de nuevo, tú puedes!", cx, y + 196);
        }

        const by = y + h - 68;
        if (win && !ultimo)
        {
            this.accionPrincipal = () => { Snd.clic(); this.iniciarJuego(this.nivel + 1); };
            this.addButton(x + 28, by, 250, 48, "Siguiente nivel ➜", this.accionPrincipal, "main");
        }
        else if (win)
        {
            this.accionPrincipal = () => { Snd.clic(); this.scene = "inicio"; };
            this.addButton(x + 28, by, 250, 48, "Elegir nivel", this.accionPrincipal, "main");
        }
        else
        {
            this.accionPrincipal = () => { Snd.clic(); this.iniciarJuego(this.nivel); };
            this.addButton(x + 28, by, 250, 48, "Reintentar nivel", this.accionPrincipal, "main");
        }
        this.addButton(x + 296, by, 146, 48, "Menú", () => { Snd.clic(); this.salirAlMenu(); }, "sec");

        ctx.restore();
    }
};

window.addEventListener("load", () => cuadromV9.init());
