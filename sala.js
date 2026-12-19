// A tela do mapa é a dona do estado. Os celulares mandam ações e recebem o estado de volta.
import { FIREBASE_URL, SERVIDOR } from './config.js';
import { ESTUDO } from './estudo.js';

// ---------- passos do encontro ----------
const abertura = ESTUDO.abertura ? [{ etapa: 0, tipo: 'abertura' }] : [];
export const PASSOS = abertura.concat(ESTUDO.etapas.flatMap((e, i) => [
  { etapa: i, tipo: 'ler', de: 0, ate: e.pausa?.apos ?? e.falas.length },
  ...(e.pausa ? [{ etapa: i, tipo: e.pausa.tipo }, { etapa: i, tipo: 'ler', de: e.pausa.apos, ate: e.falas.length }] : []),
  ...(e.responder ? [{ etapa: i, tipo: 'responder' }] : []),
  ...(e.ramos ? [{ etapa: i, tipo: 'ramos' }] : []),
  { etapa: i, tipo: 'conversar' },
])).concat({ etapa: ESTUDO.etapas.length - 1, tipo: 'fim' });

export const CORRIDA = 40; // passos para voltar a Jerusalém
export const passoDe = s => (s.passo < 0 ? { etapa: 0, tipo: 'sala' } : PASSOS[s.passo]);
export const falaDe = s => ESTUDO.etapas[passoDe(s).etapa].falas[s.fala];
export const papeisDe = s => s.papeis[passoDe(s).etapa] || {};
export const leitorDe = s => s.pessoas.find(p => p.id === papeisDe(s)[falaDe(s)?.[0] === 'Todos' ? 'Narrador' : falaDe(s)?.[0]]);
export const nomeVoz = v => ({ Narrador: 'o narrador', Discípulos: 'os discípulos', Companheiro: 'o companheiro de Cléopas' })[v] || v;

export const CORES = ['#ffd27a', '#8fd3e8', '#f59ac0', '#a8dc8c', '#c3a6ff', '#ff9d6b', '#f3efe2', '#6fe0c0'];

export const VERSAO = 2; // mude quando os passos mudarem: salas antigas são descartadas
export const estadoInicial = (vagas = 6) => ({
  versao: VERSAO, vagas, passo: -1, fala: 0, desde: 0, pessoas: [], lider: null, proximo: 0,
  papeis: {}, respostas: [], responderam: [], donos: [], acesos: [],
  votos: {}, ceu: null, palpite: null, acertos: [], segurando: [], corrida: {}, partindo: false,
});

const embaralhar = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

function irPara(s, passo) {
  s.passo = Math.max(-1, Math.min(PASSOS.length - 1, passo));
  const { etapa, tipo, de = 0 } = passoDe(s);
  s.fala = de;
  s.desde = Date.now();
  s.palpite = null;
  s.segurando = [];
  s.partindo = false;
  const ids = s.pessoas.map(p => p.id);
  if (tipo === 'ler' && !s.papeis[etapa]) {
    s.papeis[etapa] = {};
    for (const voz of ESTUDO.etapas[etapa].vozes) s.papeis[etapa][voz] = ids[s.proximo++ % ids.length];
  }
  if (tipo === 'clima') { s.votos = {}; s.ceu = [0, 0, 0, 0]; }
  if (tipo === 'corrida') s.corrida = Object.fromEntries(ids.map(id => [id, 0]));
  if (tipo === 'responder') { s.respostas = []; s.responderam = []; }
  if (tipo === 'ramos') {
    // Cada pessoa recebe um texto. Se faltar gente, alguém lê mais de um; se sobrar, leem juntos.
    const n = ESTUDO.etapas[etapa].ramos.length;
    s.donos = Array.from({ length: n }, (_, r) => {
      const donos = ids.filter((_, j) => j % n === r);
      return donos.length ? donos : [ids[r % ids.length]];
    });
    s.acesos = []; s.acertos = [];
  }
}

// Fecha o palpite, guarda quantos acertaram e acende o pergaminho.
function acender(s) {
  const certa = ESTUDO.etapas[passoDe(s).etapa].ramos[s.acesos.length][2];
  s.acertos.push(Object.entries(s.palpite?.votos || {}).filter(([, o]) => s.palpite.opcoes[o] === certa).map(([id]) => id));
  s.acesos.push(s.acesos.length);
  s.palpite = null;
  if (s.acesos.length === s.donos.length) irPara(s, s.passo + 1);
}

function avancar(s) {
  const { tipo, ate } = passoDe(s);
  if (tipo === 'ler' && s.fala < ate - 1) s.fala++;
  else if (tipo === 'ramos') acender(s);
  else irPara(s, s.passo + 1);
}

function voltar(s) {
  const { tipo, de } = passoDe(s);
  if (tipo === 'ler' && s.fala > de) s.fala--;
  else if (tipo === 'ramos' && s.palpite) s.palpite = null;
  else if (tipo === 'ramos' && s.acesos.length) { s.acesos.pop(); s.acertos.pop(); }
  else if (s.passo > 0) irPara(s, s.passo - 1);
}

// Aplica uma ação ao estado. `naTela` indica que veio do próprio computador do mapa.
export function aplicar(s, a, naTela = false) {
  const ehLider = naTela || a.id === s.lider;
  // Toque repetido ou atrasado: a ação só vale para o momento em que foi feita.
  if (a.em && a.em !== `${s.passo}.${s.fala}`) return;
  const { tipo } = passoDe(s);
  const eu = s.pessoas.find(p => p.id === a.id);

  if (a.tipo === 'entrar') {
    const nome = String(a.nome || '').trim().slice(0, 18);
    if (!nome || !a.id) return;
    if (eu) eu.nome = nome;
    else if (s.pessoas.length < s.vagas) s.pessoas.push({ id: a.id, nome, cor: CORES[s.pessoas.length % CORES.length] });
    if (a.lider && !s.lider) s.lider = a.id;
  } else if (a.tipo === 'comecar') {
    if (ehLider && s.passo < 0 && s.pessoas.length) irPara(s, 0);
  } else if (a.tipo === 'avancar') {
    if (ehLider && s.passo >= 0 && tipo !== 'fim') avancar(s);
  } else if (a.tipo === 'voltar') {
    if (ehLider) voltar(s);
  } else if (a.tipo === 'li') {
    if (tipo === 'ler' && leitorDe(s)?.id === a.id) avancar(s);
  } else if (a.tipo === 'responder') {
    const texto = String(a.texto || '').trim().slice(0, 120);
    if (tipo !== 'responder' || !eu || !texto || s.responderam.includes(a.id)) return;
    s.responderam.push(a.id);
    s.respostas.splice(Math.floor(Math.random() * (s.respostas.length + 1)), 0, ESTUDO.etapas[passoDe(s).etapa].responder.comNome ? { texto, id: a.id } : { texto });
    if (s.responderam.length >= s.pessoas.length) irPara(s, s.passo + 1);
  } else if (a.tipo === 'acender') {
    // Um pergaminho por vez, na ordem.
    if (tipo !== 'ramos' || s.palpite || a.ramo !== s.acesos.length || !s.donos[a.ramo]?.includes(a.id)) return;
    const [, , certa, erradas] = ESTUDO.etapas[passoDe(s).etapa].ramos[a.ramo];
    s.palpite = { opcoes: embaralhar([certa, ...erradas]), votos: {} };
  } else if (a.tipo === 'palpitar') {
    if (!s.palpite || !eu || s.acesos.length !== a.ramo || s.palpite.votos[a.id] != null || !s.palpite.opcoes[a.n]) return;
    s.palpite.votos[a.id] = a.n;
    if (s.pessoas.every(p => s.palpite.votos[p.id] != null)) acender(s);
  } else if (a.tipo === 'clima') {
    if (tipo !== 'clima' || !eu || s.votos[a.id] != null || !(a.n in s.ceu)) return;
    s.votos[a.id] = 1; // guarda só que votou: a resposta entra no total, sem nome
    s.ceu[a.n]++;
    if (s.pessoas.every(p => s.votos[p.id])) irPara(s, s.passo + 1);
  } else if (a.tipo === 'segurar') {
    if (tipo !== 'pao' || !eu || s.partindo) return;
    s.segurando = s.segurando.filter(id => id !== a.id).concat(a.on ? [a.id] : []);
  } else if (a.tipo === 'partir') {
    if (naTela && tipo === 'pao' && s.pessoas.every(p => s.segurando.includes(p.id))) s.partindo = true;
  } else if (a.tipo === 'partiu') {
    if (naTela && s.partindo) irPara(s, s.passo + 1);
  } else if (a.tipo === 'correr') {
    if (tipo !== 'corrida' || !eu) return;
    let n = Math.max(0, Math.min(12, Number(a.n) || 0));
    const meu = s.corrida[a.id] || 0, uso = Math.min(n, CORRIDA - meu);
    s.corrida[a.id] = meu + uso; n -= uso;
    // Quem já chegou puxa o último da fila.
    const ultimo = s.pessoas.map(p => p.id).filter(id => (s.corrida[id] || 0) < CORRIDA).sort((x, y) => (s.corrida[x] || 0) - (s.corrida[y] || 0))[0];
    if (n && ultimo) s.corrida[ultimo] = Math.min(CORRIDA, (s.corrida[ultimo] || 0) + n * 0.6);
    if (s.pessoas.every(p => (s.corrida[p.id] || 0) >= CORRIDA)) irPara(s, s.passo + 1);
  }
}

// ---------- transporte ----------
// Os três têm o mesmo formato: publicar, ouvirAcoes e apagar no mapa; mandar e ouvirEstado no celular.

// Celulares simulados: quadros na mesma página.
function local(codigo) {
  const canal = new BroadcastChannel('emaus-' + codigo);
  return {
    publicar: estado => canal.postMessage({ estado }),
    mandar: acao => canal.postMessage({ acao }),
    ouvirAcoes: f => canal.addEventListener('message', e => {
      if (e.data.ola) f(null);
      if (e.data.acao) f(e.data.acao);
    }),
    ouvirEstado: f => {
      canal.addEventListener('message', e => 'estado' in e.data && f(e.data.estado));
      canal.postMessage({ ola: true });
    },
    apagar: () => canal.postMessage({ estado: null }),
  };
}

// Conexão direta: o computador do mapa é o ponto central e os celulares se ligam a ele.
function direta(codigo) {
  const nome = 'caminho-de-emaus-' + codigo, biblioteca = import('./vendor/peerjs.min.js');
  let ultimo, conexao;
  const celulares = new Set();
  return {
    publicar: estado => { ultimo = estado; for (const c of celulares) c.send({ estado }); },
    ouvirAcoes: async (f, aoMudar) => {
      const { Peer } = await biblioteca;
      (function abrir() {
        const eu = new Peer(nome, SERVIDOR);
        eu.on('open', () => aoMudar('pronta'));
        eu.on('connection', c => {
          c.on('open', () => { celulares.add(c); c.send({ estado: ultimo }); });
          c.on('data', d => d?.acao && f(d.acao));
          c.on('close', () => celulares.delete(c));
          c.on('error', () => celulares.delete(c));
        });
        eu.on('disconnected', () => setTimeout(() => !eu.destroyed && eu.reconnect(), 2000));
        eu.on('error', e => {
          // Depois de um F5, o servidor demora alguns segundos para soltar o nome antigo.
          if (!['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) return;
          if (!eu.open) { aoMudar(e.type === 'unavailable-id' ? 'abrindo' : 'falhou'); eu.destroy(); setTimeout(abrir, 3000); }
        });
        addEventListener('pagehide', () => eu.destroy());
      })();
      setInterval(() => { for (const c of celulares) c.send({ oi: 1 }); }, 4000);
    },
    mandar: acao => { if (!conexao?.open) return Promise.reject(new Error('sem conexão')); conexao.send({ acao }); },
    ouvirEstado: async f => {
      const { Peer } = await biblioteca;
      let eu, visto = 0;
      const ligar = () => {
        visto = Date.now(); conexao?.close();
        conexao = eu.connect(nome, { reliable: true });
        conexao.on('data', d => { visto = Date.now(); if ('estado' in d) f(d.estado); });
      };
      const entrar = () => { eu?.destroy(); visto = Date.now(); eu = new Peer(SERVIDOR); eu.on('open', ligar); eu.on('error', () => {}); };
      entrar();
      // Tela bloqueada ou rede trocada derrubam a conexão: refaz sozinho.
      const conferir = () => Date.now() - visto > 10000 && (eu.open ? ligar() : entrar());
      setInterval(conferir, 2000);
      document.addEventListener('visibilitychange', conferir);
    },
    apagar: () => { for (const c of celulares) c.send({ estado: null }); },
  };
}

// Usa a API REST do Realtime Database, que já transmite mudanças por EventSource. Dispensa SDK.
function firebase(codigo) {
  const url = p => `${FIREBASE_URL}/salas/${codigo}/${p}.json`;
  const enviar = (p, metodo, corpo, extra) =>
    fetch(url(p), { method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo), ...extra })
      .then(r => { if (!r.ok) throw new Error('Firebase respondeu ' + r.status); });
  let fila = Promise.resolve();
  return {
    // Em fila, para um estado antigo nunca chegar depois de um novo.
    publicar: estado => (fila = fila.then(() => enviar('estado', 'PUT', JSON.stringify(estado))).catch(console.error)),
    mandar: acao => enviar('acoes', 'POST', acao),
    ouvirAcoes: (f, aoMudar) => {
      aoMudar('pronta');
      const vistos = new Set();
      const tratar = (chave, acao) => {
        if (!acao || vistos.has(chave)) return;
        vistos.add(chave);
        f(acao);
        enviar('acoes/' + chave, 'DELETE').catch(console.error);
      };
      new EventSource(url('acoes')).addEventListener('put', e => {
        const { path, data } = JSON.parse(e.data);
        if (path === '/') Object.entries(data || {}).forEach(([k, v]) => tratar(k, v));
        else if (path.lastIndexOf('/') === 0) tratar(path.slice(1), data);
      });
    },
    ouvirEstado: f => new EventSource(url('estado')).addEventListener('put', e => {
      const { data } = JSON.parse(e.data);
      f(data ? JSON.parse(data) : null); // o estado vai como texto: o Firebase descarta listas vazias
    }),
    apagar: () => ['estado', 'acoes'].forEach(p => enviar(p, 'DELETE', undefined, { keepalive: true }).catch(() => {})),
  };
}

const remota = codigo => (FIREBASE_URL ? firebase(codigo) : direta(codigo));
export const entrarNaSala = (codigo, simulado) => (simulado ? local(codigo) : remota(codigo));

// O mapa atende os dois ao mesmo tempo: celulares de verdade e simulados.
export function criarSala(codigo) {
  const vias = [remota(codigo), local(codigo)];
  return {
    publicar: estado => vias.forEach(v => v.publicar(estado)),
    ouvirAcoes: (f, aoMudar) => vias.forEach(v => v.ouvirAcoes(f, aoMudar)),
    apagar: () => vias.forEach(v => v.apagar()),
  };
}

export function novoCodigo() {
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  return Array.from(crypto.getRandomValues(new Uint32Array(5)), n => letras[n % letras.length]).join('');
}
