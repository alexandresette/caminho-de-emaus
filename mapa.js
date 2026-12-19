// Tela grande: guarda o estado da sala, desenha o mapa e mostra o texto do momento.
import { ESTUDO } from './estudo.js';
import { abrirSala, aplicar, estadoInicial, falaDe, leitorDe, MODO_TESTE, novoCodigo, passoDe } from './sala.js';
import { criarMundo } from './mundo3d.js';
import { viajante } from './rosto.js';
import { h, ponto } from './dom.js';
import qrcode from './vendor/qrcode.min.js';

const $ = id => document.getElementById(id);
const guardado = JSON.parse(sessionStorage.getItem('sala') || 'null'); // sobrevive a um F5
const codigo = guardado?.codigo || novoCodigo();
let s = guardado?.s || estadoInicial();
const sala = abrirSala(codigo);
const link = new URL(`celular.html?sala=${codigo}`, location.href).href;

// ---------- fotos: ficam só nesta tela, fora do estado que vai para os celulares ----------
const imagens = {};
const FOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,60000}$/;
function guardarFoto(id, foto) {
  const img = new Image();
  img.src = FOTO.test(foto) ? foto : viajante();
  imagens[id] = img;
  try { sessionStorage.setItem('foto-' + id, img.src); } catch { /* sem espaço: só se perde num F5 */ }
}
for (const p of s.pessoas) guardarFoto(p.id, sessionStorage.getItem('foto-' + p.id) || '');

// ---------- rótulos e balões que acompanham o 3D ----------
const rotulos = new Map();
function rotulo(chave, classe, texto, p, visivel) {
  let el = rotulos.get(chave);
  if (!el) rotulos.set(chave, (el = $('rotulos').appendChild(h('span.rotulo.' + classe))));
  if (el.textContent !== texto) el.textContent = texto;
  el.style.opacity = visivel && p.visivel ? 1 : 0;
  const y = classe === 'nome' ? p.y : Math.max(p.y, 48);
  el.style.transform = `translate(${p.x}px, ${y}px) translate(-50%, ${classe === 'nome' ? 0 : -100}%)`;
}
const baloes = {}; // id -> { texto, ate }
const REACOES = ['Amém', 'Isso me tocou', 'Quero falar'];

let mapa;
try {
  mapa = criarMundo($('ceu'), pos => {
    const { tipo, etapa } = passoDe(s);
    pos.estacoes.forEach((p, i) => rotulo('e' + i, 'lugar', ESTUDO.etapas[i].nome, p, pos.geral || (i === etapa && tipo === 'ler')));
    pos.pergaminhos.forEach((p, i) => rotulo('r' + i, 'ramo', ESTUDO.etapas[1].ramos.textos[i][0], p, !pos.geral && etapa === 1 && (tipo === 'ramos' || tipo === 'conversar')));
    for (const [id, pe, cabeca] of pos.peoes) {
      rotulo('n' + id, 'nome', s.pessoas.find(x => x.id === id)?.nome || '', pe, true);
      const b = baloes[id];
      rotulo('b' + id, 'balao', b?.texto || '', cabeca, b?.ate > performance.now());
    }
  });
  mapa.montarCasas(ESTUDO.etapas.map(e => e.falas.length));
} catch (e) {
  console.error(e); // sem WebGL o encontro continua, só com o texto
}

// ---------- painel de texto ----------
const retrato = p => h('img.retrato', { src: imagens[p?.id]?.src || '', alt: '', cor: p?.cor || '#fff' });
const pessoa = p => h('li', retrato(p), p.nome);
const nomes = ids => ids.map(id => s.pessoas.find(p => p.id === id)?.nome).filter(Boolean).join(' e ');

function qr() {
  const q = qrcode(0, 'M');
  q.addData(link); q.make();
  const el = h('div.qr', { role: 'img', 'aria-label': 'QR code para entrar' });
  el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  return el;
}

// No modo de teste, os celulares são quadros dentro da própria tela.
let simulados = 0;
function simular() {
  $('celulares').append(h('div', h('iframe', { src: `celular.html?sala=${codigo}&teste=${++simulados}`, title: 'Celular ' + simulados })));
  $('esconder').hidden = false;
  sessionStorage.setItem('simulados', simulados);
  desenhar();
}
$('esconder').onclick = () => {
  const some = $('celulares').classList.toggle('some');
  $('esconder').textContent = some ? 'Mostrar celulares' : 'Esconder celulares';
};

const telas = {
  sala: () => [
    h('h1', ESTUDO.titulo),
    MODO_TESTE
      ? h('div.entrada', h('div', h('p', 'Modo de teste: abra até três celulares aqui mesmo e coloque uma foto em cada um.'),
          h('p', { style: 'margin-top:1em' }, h('button.leve', { disabled: simulados >= 3, onclick: simular }, 'Abrir um celular'))))
      : h('div.entrada', qr(), h('div', h('p', 'Aponte a câmera do celular para entrar.'), h('p.suave', 'Código da sala'), h('p.codigo', codigo))),
    s.pessoas.length ? h('ul.lista', s.pessoas.map(pessoa)) : h('p.suave', 'Ninguém entrou ainda.'),
    h('div', h('button', { disabled: !s.pessoas.length, onclick: () => agir({ tipo: 'comecar' }) }, 'Começar a caminhada')),
  ],
  ler: e => {
    const [voz, texto] = falaDe(s), p = leitorDe(s);
    return [h('div.fala', retrato(p), h('div',
      h('p.quem', h('b', p?.nome), e.vozes.length > 1 ? ` lê ${voz === 'Narrador' ? 'o narrador' : voz}` : ' lê em voz alta', h('span.suave', e.ref)),
      h('blockquote' + (texto.length > 190 ? '.longa' : ''), texto)))];
  },
  responder: e => [
    h('h2', e.responder.pergunta),
    h('p', `Complete no celular: “${e.responder.inicio}...”`),
    h('p.suave', `${s.responderam.length} de ${s.pessoas.length} responderam. As frases aparecem aqui sem nome.`),
  ],
  ramos: e => [
    h('h2', e.ramos.pergunta),
    h('ul.textos', e.ramos.textos.map(([ref, texto], i) => {
      const on = s.acesos.includes(i);
      return h('li' + (on ? '.on' : ''), h('b', ref), h('p', on ? texto : `${nomes(s.donos[i])} ${s.donos[i].length > 1 ? 'leem' : 'lê'}`));
    })),
  ],
  conversar: (e, i) => [
    i === 0 && s.respostas.length > 0 && h('ul.frases' + (s.respostas.length > 5 ? '.muitas' : ''), s.respostas.map(r => h('li', `${e.responder.inicio} ${r}`))),
    h('h2', e.conversa),
    e.semTela && h('p', 'Celular virado para baixo. Esta parte é só conversa.'),
  ],
  fim: () => [
    h('h1', ESTUDO.fim.frase),
    h('p', ESTUDO.fim.convite),
    h('div', h('button.leve', { onclick: encerrar }, 'Encerrar e apagar a sala')),
  ],
};

function desenhar() {
  const { tipo, etapa } = passoDe(s), e = ESTUDO.etapas[etapa];
  $('painel').replaceChildren(...telas[tipo](e, etapa).filter(Boolean));
  $('painel').className = tipo === 'sala' ? 'entrada-sala' : 'caixa';
  $('controles').hidden = tipo === 'sala';
  $('avancar').hidden = $('visao').hidden = tipo === 'fim';
  mapa?.atualizar({
    tipo, etapa, acesos: s.acesos, lista: s.pessoas, imagens, donos: s.donos,
    // A luz entra na conversa quando Jesus se aproxima (v. 15) e some quando o reconhecem (v. 31).
    comp: etapa === 0 ? tipo !== 'sala' && (tipo !== 'ler' || s.fala > 0) : etapa === 1 || (tipo === 'ler' && s.fala < 2),
    progresso: tipo === 'ler' ? s.fala / e.falas.length : 0,
    vez: tipo === 'ler' ? [leitorDe(s)?.id] : tipo === 'ramos' ? s.donos.filter((_, i) => !s.acesos.includes(i)).flat() : [],
  });
}

function publicar() {
  sessionStorage.setItem('sala', JSON.stringify({ codigo, s }));
  sala.publicar(s);
}

function agir(acao, naTela = true) {
  if (acao?.tipo === 'reagir') {
    const texto = REACOES[acao.ramo];
    if (texto && s.pessoas.some(p => p.id === acao.id)) { baloes[acao.id] = { texto, ate: performance.now() + 4000 }; mapa?.pular(acao.id); }
    return;
  }
  if (acao) {
    if (acao.tipo === 'entrar' && acao.id) guardarFoto(acao.id, acao.foto);
    const antes = JSON.stringify(s);
    aplicar(s, acao, naTela);
    if (JSON.stringify(s) !== antes) desenhar();
  }
  publicar();
}

function encerrar() {
  sala.apagar();
  sessionStorage.clear();
  setTimeout(() => location.reload(), 400);
}

$('avancar').onclick = () => agir({ tipo: 'avancar' });
$('visao').onclick = () => ($('visao').textContent = mapa?.alternarVisao() ? 'Voltar ao grupo' : 'Ver o mapa todo');
$('voltar').onclick = () => agir({ tipo: 'voltar' });
addEventListener('keydown', e => {
  if (e.repeat || passoDe(s).tipo === 'sala') return;
  if (e.key === 'ArrowRight') agir({ tipo: 'avancar' });
  if (e.key === 'ArrowLeft') agir({ tipo: 'voltar' });
});
addEventListener('pagehide', () => !MODO_TESTE && sala.apagar()); // fechou o mapa, apaga os dados

const reabrir = MODO_TESTE ? Number(sessionStorage.getItem('simulados')) : 0;
sala.ouvirAcoes(a => agir(a, false));
desenhar();
for (let i = 0; i < reabrir; i++) simular();
publicar();
globalThis.__mapa = mapa;
