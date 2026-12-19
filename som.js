// Efeitos gerados na hora com Web Audio e duas trilhas em loop: aventura (estrada) e intima (mesa e conversas).
let ctx, saida, ruido, ligado = true, comMusica = true;
const trilhas = {}, vozes = {};
let narrando;
const EMENDA = 5; // segundos em que o fim da trilha se mistura com o começo

const fundo = {};
const NOTAS = [293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 783.99, 880];

function tocar(freq, { dur = 1.2, vol = 0.12, tipo = 'sine', atraso = 0, para } = {}) {
  const t = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(freq, t); if (para) o.frequency.exponentialRampToValueAtTime(para, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(saida); o.start(t); o.stop(t + dur + 0.05);
}
const sino = (f, vol = 0.1, atraso = 0) => { tocar(f, { vol, atraso, dur: 1.6 }); tocar(f * 2.76, { vol: vol * 0.25, atraso, dur: 0.6 }); tocar(f * 2, { vol: vol * 0.3, atraso, dur: 1 }); };
function sopro(freq, q, dur, vol, atraso = 0) {
  const t = ctx.currentTime + atraso, f = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  f.buffer = ruido; b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(b).connect(g).connect(saida); f.start(t, Math.random() * 1.5, dur + 0.05);
}
function camada(freq, q) {
  const f = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  f.buffer = ruido; f.loop = true; b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q; g.gain.value = 0;
  f.connect(b).connect(g).connect(saida); f.start();
  return g.gain;
}

// Toca a trilha sem parar, sobrepondo o final de uma volta ao início da próxima.
async function carregarTrilha(nome) {
  const t = (trilhas[nome] = { ganho: ctx.createGain() });
  t.ganho.gain.value = 0; t.ganho.connect(ctx.destination);
  try {
    const audio = await ctx.decodeAudioData(await (await fetch(`musica/${nome}.mp3`)).arrayBuffer());
    const volta = quando => {
      const f = ctx.createBufferSource(), g = ctx.createGain(), fim = quando + audio.duration;
      f.buffer = audio; f.connect(g).connect(t.ganho);
      g.gain.setValueAtTime(0, quando); g.gain.linearRampToValueAtTime(1, quando + EMENDA);
      g.gain.setValueAtTime(1, fim - EMENDA); g.gain.linearRampToValueAtTime(0, fim);
      f.start(quando);
      f.onended = () => f.disconnect();
      const proxima = fim - EMENDA;
      setTimeout(() => volta(Math.max(proxima, ctx.currentTime)), Math.max(0, (proxima - ctx.currentTime - 1) * 1000));
    };
    volta(ctx.currentTime + 0.1);
  } catch (e) { console.warn('Trilha indisponível:', nome, e); } // sem música o jogo segue
}

const carregarVoz = arquivo => (vozes[arquivo] ??= fetch(arquivo).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b))
  .catch(e => { console.warn('Narração indisponível:', arquivo, e); delete vozes[arquivo]; })); // sem áudio ficam as legendas

// Qual trilha e em que altura: baixa durante a leitura e a conversa, alta quando o grupo está jogando.
function mixagem({ tipo, etapa, depoisDaCorrida, partindo }) {
  const intima = etapa === 2 || depoisDaCorrida || ['conversar', 'responder', 'fim'].includes(tipo);
  const altura = partindo ? 0.7 : { sala: 0.5, abertura: 0.17, ler: 0.13, ramos: 0.15, conversar: 0.13, responder: 0.3, clima: 0.32, pao: 0.42, corrida: 0.62, fim: 0.5 }[tipo] ?? 0.2;
  return { aventura: intima ? 0 : altura, intima: intima ? altura : 0 };
}

const TOQUES = {
  passo: () => sopro(260 + Math.random() * 120, 1.2, 0.07, 0.35),
  entrou: () => [0, 2, 4].forEach((n, i) => sino(NOTAS[n + 2], 0.09, i * 0.09)),
  lampiao: n => sino(NOTAS[(n || 0) % NOTAS.length], 0.09),
  reacao: () => tocar(520, { para: 780, dur: 0.16, vol: 0.06, tipo: 'triangle' }),
  pergaminho: n => [0, 2, 4].forEach((k, i) => sino(NOTAS[(n + k) % NOTAS.length], 0.1, i * 0.12)),
  tensao: () => { [146.83, 220, 293.66].forEach((f, i) => tocar(f, { dur: 3.9, vol: 0.05, para: f * 1.5, tipo: 'triangle', atraso: i * 0.1 })); [0, 0.9, 1.7, 2.4, 2.9, 3.2, 3.45].forEach(a => sopro(1500 + a * 400, 3, 0.07, 0.12 + a * 0.06, a)); },
  pao: () => { tocar(73.4, { dur: 2.4, vol: 0.3, para: 49 }); sopro(900, 0.7, 0.35, 0.8); sopro(2400, 0.8, 0.18, 0.5, 0.05); [2, 4, 5, 7, 8].forEach((n, i) => sino(NOTAS[n], 0.1, 0.35 + i * 0.16)); },
  fim: () => [0, 2, 3, 5, 7, 8].forEach((n, i) => sino(NOTAS[n], 0.1, i * 0.28)),
};

export const som = {
  ligar() {
    if (ctx) return;
    try { ctx = new AudioContext(); } catch { return; }
    saida = ctx.createGain(); saida.gain.value = ligado ? 0.8 : 0; saida.connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    fundo.vento = camada(320, 0.6); fundo.chuva = camada(3200, 0.4); fundo.fogo = camada(140, 1);
    // grilos: um tom agudo que pulsa
    const o = ctx.createOscillator(), pulso = ctx.createOscillator(), m = ctx.createGain(), g = ctx.createGain();
    o.frequency.value = 4300; pulso.type = 'square'; pulso.frequency.value = 13; m.gain.value = 0; g.gain.value = 0.5;
    pulso.connect(g).connect(m.gain); o.connect(m); fundo.grilos = ctx.createGain(); fundo.grilos.gain.value = 0;
    m.connect(fundo.grilos).connect(saida); o.start(); pulso.start();
    carregarTrilha('aventura'); carregarTrilha('intima');
    if (som.ultima) som.cena(som.ultima);
  },
  alternar() { som.ligar(); ligado = !ligado; saida?.gain.setTargetAtTime(ligado ? 0.8 : 0, ctx.currentTime, 0.1); return ligado; },
  alternarMusica() { som.ligar(); comMusica = !comMusica; if (som.ultima) som.cena(som.ultima); return comMusica; },
  preparar(arquivo) { if (ctx && arquivo) carregarVoz(arquivo); },
  // Narração: avisa quando começou de verdade, para a legenda e a câmera andarem junto com a voz.
  async narrar(arquivo) {
    som.calar();
    if (!ctx) return;
    const esta = (narrando = {}), audio = await Promise.race([carregarVoz(arquivo), new Promise(r => setTimeout(r, 4000))]);
    if (!audio || narrando !== esta) return;
    esta.fonte = ctx.createBufferSource(); esta.fonte.buffer = audio; esta.fonte.connect(ctx.destination); esta.fonte.start();
  },
  calar() { narrando?.fonte?.stop(); narrando = null; },
  toque(nome, n) { if (ctx && ligado) TOQUES[nome](n); },
  // Ambiente de cada momento, sempre baixo para não competir com quem lê.
  cena(c) {
    som.ultima = c;
    if (!ctx) return;
    const ceu = c.etapa === 0 && c.ceu ? c.ceu.map(x => Math.min(1, x / 3)) : [0, 0, 0, 0], noite = c.etapa >= 2;
    const ir = (g, v) => g.setTargetAtTime(v, ctx.currentTime, 1.5);
    const mix = mixagem(c);
    for (const [nome, t] of Object.entries(trilhas)) t.ganho.gain.setTargetAtTime(comMusica ? mix[nome] : 0, ctx.currentTime, 1.1);
    ir(fundo.vento, 0.02 + ceu[2] * 0.1); ir(fundo.chuva, ceu[3] * 0.05); ir(fundo.fogo, c.etapa === 2 ? 0.06 : 0); ir(fundo.grilos.gain, noite ? 0.006 : 0);
  },
};
