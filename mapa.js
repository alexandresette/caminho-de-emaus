// Tela grande: guarda o estado da sala, desenha o mapa e mostra o texto do momento.
import { ESTUDO } from './estudo.js';
import { abrirSala, aplicar, estadoInicial, falaDe, leitorDe, MODO_TESTE, novoCodigo, passoDe } from './sala.js';
import { criarMapa } from './mapa3d.js';
import { h, ponto } from './dom.js';
import qrcode from './vendor/qrcode.min.js';

const $ = id => document.getElementById(id);
const guardado = JSON.parse(sessionStorage.getItem('sala') || 'null'); // sobrevive a um F5
const codigo = guardado?.codigo || novoCodigo();
let s = guardado?.s || estadoInicial();
const sala = abrirSala(codigo);
const link = new URL(`celular.html?sala=${codigo}`, location.href).href;

// ---------- rótulos que acompanham o 3D ----------
const rotulos = new Map();
function rotulo(chave, classe, texto, p, visivel) {
  let el = rotulos.get(chave);
  if (!el) rotulos.set(chave, (el = $('rotulos').appendChild(h('span.rotulo.' + classe))));
  if (el.textContent !== texto) el.textContent = texto;
  el.style.opacity = visivel && p.visivel ? 1 : 0;
  el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, 0)`;
}

let mapa;
try {
  mapa = criarMapa($('ceu'), pos => {
    const { tipo, etapa } = passoDe(s), fim = tipo === 'fim';
    pos.neuronios.forEach((p, i) => rotulo('n' + i, 'neuronio', ESTUDO.etapas[i].nome, p, fim || (i === etapa && tipo === 'conversar' && i !== 1)));
    const textos = ESTUDO.etapas[1].ramos.textos;
    pos.ramos.forEach((p, i) => rotulo('r' + i, 'ramo', textos[i][0], p, fim || tipo === 'ramos' || (etapa === 1 && tipo === 'conversar')));
    for (const [id, p] of pos.pessoas) rotulo(id, 'pessoa', s.pessoas.find(x => x.id === id)?.nome || '', p, !fim);
  });
} catch (e) {
  console.error(e); // sem WebGL o encontro continua, só com o texto
}

// ---------- painel de texto ----------
const pessoa = p => h('li', ponto(p.cor), p.nome);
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
      ? h('div.entrada', h('div', h('p', 'Modo de teste: abra até três celulares aqui mesmo e entre com nomes diferentes.'),
          h('p', { style: 'margin-top:1em' }, h('button.leve', { disabled: simulados >= 3, onclick: simular }, 'Abrir um celular'))))
      : h('div.entrada', qr(), h('div', h('p', 'Aponte a câmera do celular para entrar.'), h('p.suave', 'Código da sala'), h('p.codigo', codigo))),
    s.pessoas.length ? h('ul.lista', s.pessoas.map(pessoa)) : h('p.suave', 'Ninguém entrou ainda.'),
    h('div', h('button', { disabled: !s.pessoas.length, onclick: () => agir({ tipo: 'comecar' }) }, 'Começar a caminhada')),
  ],
  ler: e => {
    const [voz, texto] = falaDe(s), p = leitorDe(s);
    return [
      h('p.suave', e.ref),
      h('blockquote' + (texto.length > 190 ? '.longa' : ''), texto),
      h('p.quem', ponto(p?.cor), h('span', h('b', p?.nome), e.vozes.length > 1 ? ` lê ${voz === 'Narrador' ? 'o narrador' : voz}` : ' lê em voz alta')),
    ];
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
      return h('li' + (on ? '.on' : ''), h('b', ref), on ? h('p', texto) : h('p', `${nomes(s.donos[i])} ${s.donos[i].length > 1 ? 'leem' : 'lê'}`));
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
  $('controles').hidden = tipo === 'sala';
  $('avancar').hidden = tipo === 'fim';
  mapa?.atualizar({
    tipo, etapa, acesos: s.acesos, lista: s.pessoas,
    progresso: tipo === 'ler' ? s.fala / e.falas.length : 0,
    vez: tipo === 'ler' ? [leitorDe(s)?.id] : tipo === 'ramos' ? s.donos.filter((_, i) => !s.acesos.includes(i)).flat() : [],
  });
}

function publicar() {
  sessionStorage.setItem('sala', JSON.stringify({ codigo, s }));
  sala.publicar(s);
}

function agir(acao, naTela = true) {
  if (acao) {
    const antes = JSON.stringify(s);
    aplicar(s, acao, naTela);
    if (JSON.stringify(s) !== antes) desenhar();
  }
  publicar();
}

function encerrar() {
  sala.apagar();
  sessionStorage.removeItem('sala');
  setTimeout(() => location.reload(), 400);
}

$('avancar').onclick = () => agir({ tipo: 'avancar' });
$('voltar').onclick = () => agir({ tipo: 'voltar' });
addEventListener('keydown', e => {
  if (e.repeat || passoDe(s).tipo === 'sala') return;
  if (e.key === 'ArrowRight') agir({ tipo: 'avancar' });
  if (e.key === 'ArrowLeft') agir({ tipo: 'voltar' });
});
addEventListener('pagehide', () => !MODO_TESTE && sala.apagar()); // fechou o mapa, apaga os dados

sala.ouvirAcoes(a => agir(a, false));
desenhar();
publicar();
globalThis.__mapa = mapa;
