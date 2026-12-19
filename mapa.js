// Tela grande: guarda o estado da sala, desenha o mapa e mostra o texto do momento.
import { ESTUDO } from './estudo.js';
import { som } from './som.js';
import { aplicar, CORRIDA, criarSala, estadoInicial, falaDe, leitorDe, nomeVoz, novoCodigo, passoDe, VERSAO } from './sala.js';
import { DURACAO, ESTALO } from './pao3d.js';
import { criarMundo } from './mundo3d.js';
import { viajante } from './rosto.js';
import { h, ponto } from './dom.js';
import qrcode from './vendor/qrcode.min.js';

const $ = id => document.getElementById(id);
let guardado = JSON.parse(sessionStorage.getItem('sala') || 'null'); // sobrevive a um F5
if (guardado?.s?.versao !== VERSAO) { guardado = null; sessionStorage.clear(); } // sala de uma versão antiga
let codigo = guardado?.codigo;
let s = guardado?.s || estadoInicial();
let vagas = 6, sala, rede = 'abrindo'; // abrindo, pronta ou falhou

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
  const y = classe === 'nome' ? p.y : Math.max(p.y, 96);
  el.style.transform = `translate(${p.x}px, ${y}px) translate(-50%, ${classe === 'nome' ? 0 : -100}%)`;
}
const baloes = {}; // id -> { texto, ate }
const REACOES = ['Amém', 'Isso me tocou', 'Quero falar'];

let mapa;
try {
  mapa = criarMundo($('ceu'), pos => {
    const { tipo, etapa } = passoDe(s);
    pos.estacoes.forEach((p, i) => rotulo('e' + i, 'lugar', ESTUDO.etapas[i].nome, p, pos.geral || (i === etapa && tipo === 'ler')));
    pos.pergaminhos.forEach((p, i) => rotulo('r' + i, 'ramo', ESTUDO.etapas[1].ramos[i][0], p, !pos.geral && etapa === 1 && (tipo === 'ramos' || tipo === 'conversar')));
    for (const [id, pe, cabeca] of pos.peoes) {
      rotulo('n' + id, 'nome', s.pessoas.find(x => x.id === id)?.nome || '', pe, true);
      const b = baloes[id];
      rotulo('b' + id, 'balao', b?.texto || '', cabeca, b?.ate > performance.now());
    }
  });
  mapa.montarCasas([9, 5, 5]);
} catch (e) {
  console.error(e); // sem WebGL o encontro continua, só com o texto
}

// ---------- painel de texto ----------
const retrato = p => h('img.retrato', { src: imagens[p?.id]?.src || '', alt: '', cor: p?.cor || '#fff' });
const pessoa = p => h('li', retrato(p), p.nome);
const nomes = ids => ids.map(id => s.pessoas.find(p => p.id === id)?.nome).filter(Boolean).join(' e ');

function qr() {
  const link = new URL(`celular.html?sala=${codigo}`, location.href).href, q = qrcode(0, 'M');
  q.addData(link); q.make();
  const el = h('div.qr', { role: 'img', 'aria-label': 'QR code para entrar' });
  el.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  return el;
}

// Para testar sozinho: celulares em quadros dentro da própria tela.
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

// Fileira de fotos: fica colorida quem já participou.
const presentes = feito => h('ul.presentes', s.pessoas.map(p => h('li' + (feito(p) ? '.on' : ''), retrato(p))));

const telas = {
  inicio: () => {
    const campo = h('input', { type: 'text', maxLength: 5, autocapitalize: 'characters', autocomplete: 'off', required: true, placeholder: 'ABCDE' });
    return [
      h('h1', ESTUDO.titulo),
      h('p', `${ESTUDO.texto}, para ler e caminhar em grupo. Abra a sala nesta tela e cada um entra pelo celular, com nome e foto.`),
      h('div.criar',
        h('div.quantos', { role: 'group', 'aria-label': 'Quantas pessoas' },
          h('span', 'Quantas pessoas?'),
          h('button.leve', { 'aria-label': 'Menos uma', disabled: vagas <= 1, onclick: () => { vagas--; desenhar(); } }, '−'),
          h('output', String(vagas)),
          h('button.leve', { 'aria-label': 'Mais uma', disabled: vagas >= 12, onclick: () => { vagas++; desenhar(); } }, '+')),
        h('button.grande', { onclick: abrir }, 'Criar sala')),
      h('form.codigo-sala', { onsubmit: ev => { ev.preventDefault(); location.href = 'celular.html?sala=' + encodeURIComponent(campo.value.trim()); } },
        h('label', 'Já tem um código?', campo), h('button.leve', 'Entrar na sala')),
    ];
  },
  sala: () => [
    h('h1', 'Entre na caminhada'),
    rede === 'pronta'
      ? h('div.entrada', qr(), h('div', h('p', 'Aponte a câmera do celular e entre com seu nome e sua foto.'), h('p.suave', 'Código da sala'), h('p.codigo', codigo)))
      : h('p', rede === 'abrindo' ? 'Abrindo a sala...' : 'Não consegui abrir a sala para os celulares. Confira a internet deste computador. Vou tentando de novo.'),
    h('p', s.pessoas.length < s.vagas ? `No mapa: ${s.pessoas.length} de ${s.vagas}` : 'Todos entraram.'),
    h('ul.lista', s.pessoas.map(pessoa), Array.from({ length: s.vagas - s.pessoas.length }, () => h('li.vaga', { 'aria-hidden': 'true' }))),
    h('div.acoes', h('button', { disabled: !s.pessoas.length, onclick: () => agir({ tipo: 'comecar' }) }, 'Começar a caminhada'),
      h('button.leve', { disabled: simulados >= s.vagas || simulados >= 6, onclick: simular }, 'Simular um celular'),
      h('button.leve', { onclick: encerrar }, 'Fechar a sala')),
  ],
  abertura: () => [],
  ler: e => {
    const [voz, texto] = falaDe(s), p = leitorDe(s);
    return [h('div.fala', retrato(p), h('div',
      h('p.quem', h('b', p?.nome), voz === 'Todos' ? ' puxa, e todos leem juntos' : ` lê ${nomeVoz(voz)}`, h('span.suave', e.ref)),
      h('blockquote' + (texto.length > 190 ? '.longa' : ''), texto)))];
  },
  responder: e => [
    h('h2', e.responder.pergunta),
    h('p', `Complete no celular: “${e.responder.inicio}...”`),
    h('p.suave', `${s.responderam.length} de ${s.pessoas.length} responderam. ${e.responder.comNome ? 'As frases aparecem aqui com o nome de cada um.' : 'As frases aparecem aqui sem nome.'}`),
  ],
  clima: e => [
    h('h2', e.pausa.pergunta),
    h('p', 'Responda no celular e olhe para o céu.'),
    presentes(p => s.votos[p.id]),
  ],
  pao: e => {
    const todos = s.segurando.length === s.pessoas.length;
    return [h('h2', e.pausa.pergunta), presentes(p => s.segurando.includes(p.id)), h('div.barra' + (todos ? '.enche' : ''), h('i'))];
  },
  corrida: e => [
    h('h2', e.pausa.pergunta), h('p', e.pausa.regra),
    h('ul.pistas', s.pessoas.map(p => h('li', retrato(p), h('div.barra', { cor: p.cor, 'data-id': p.id }, h('i'))))),
  ],
  ramos: e => {
    const r = s.acesos.length, [ref, texto] = e.ramos[r], ids = s.donos[r], p = s.pessoas.find(x => x.id === ids[0]);
    if (s.palpite) return [
      h('p.quem', h('b', ref), h('span', texto.length > 120 ? texto.slice(0, texto.lastIndexOf(' ', 118)) + '...' : texto)),
      h('h2', e.palpite),
      h('ul.escolhas', s.palpite.opcoes.map(o => h('li', o))),
      presentes(x => s.palpite.votos[x.id] != null),
    ];
    return [
      h('div.fala', retrato(p), h('div',
        h('p.quem', h('b', nomes(ids)), ids.length > 1 ? ' leem juntos' : ' lê em voz alta', h('span.suave', ref)),
        h('blockquote' + (texto.length > 190 ? '.longa' : ''), texto))),
      h('ul.trilha', e.ramos.map(([a, , eco], i) => h('li' + (i < r ? '.on' : i === r ? '.agora' : ''), h('b', a), h('span', i < r ? `${eco} (${s.acertos[i].length}/${s.pessoas.length})` : i === r ? 'lendo' : nomes(s.donos[i])))))];
  },
  conversar: e => [
    e.responder && s.respostas.length > 0 && h('ul.frases' + (s.respostas.length > 8 ? '.muitas' : ''), s.respostas.map(r => h('li', r.id && h('b', nomes([r.id]) + ' '), `${e.responder.inicio} ${r.texto}`))),
    e.ramos && h('p', `O grupo acertou ${s.acertos.flat().length} de ${s.acertos.length * s.pessoas.length} palpites.`),
    h('h2', e.conversa),
    e.semTela && h('p', 'Celular virado para baixo. Esta parte é só conversa.'),
  ],
  fim: () => [
    h('h1', ESTUDO.fim.frase),
    h('p', ESTUDO.fim.convite),
    h('div', h('button.leve', { onclick: encerrar }, 'Encerrar e apagar a sala')),
  ],
};

// Com seis celulares simulados não sobra mapa: nas leituras, fica só quem lê e mais um ouvinte.
function arrumarSimulados(tipo, vez) {
  let ouvintes = 0;
  [...$('celulares').children].forEach((el, i) => {
    const ativo = vez.includes(sessionStorage.getItem('id' + (i + 1)));
    el.hidden = tipo === 'ler' || (tipo === 'ramos' && !s.palpite) ? !ativo && ouvintes++ > 0 : ['conversar', 'fim'].includes(tipo);
  });
}

function desenhar() {
  const { tipo, etapa } = passoDe(s), e = ESTUDO.etapas[etapa];
  $('painel').replaceChildren(...telas[codigo ? tipo : 'inicio'](e, etapa).filter(Boolean));
  $('painel').className = tipo === 'sala' ? 'entrada-sala' : 'caixa';
  $('controles').hidden = !codigo;
  $('voltar').hidden = tipo === 'sala';
  $('avancar').hidden = tipo === 'fim' || tipo === 'sala';
  $('visao').hidden = $('avancar').hidden || tipo === 'abertura';
  $('avancar').textContent = tipo === 'abertura' ? 'Pular a abertura' : 'Avançar';
  document.body.dataset.jogo = tipo;
  if (tipo === 'pao' && !s.partindo) setTimeout(() => mapa?.prepararFilme(), 300); // deixa a cena pronta, para não engasgar na hora
  projetar(tipo === 'abertura' ? 'abertura' : tipo === 'pao' && s.partindo ? 'filme' : null);
  const vez = tipo === 'ler' ? [leitorDe(s)?.id] : tipo === 'ramos' && !s.palpite ? s.donos[s.acesos.length] || [] : [];
  arrumarSimulados(tipo, vez);
  atualizarMapa(vez);
  som.cena({ partindo: s.partindo, tipo, etapa, ceu: s.ceu, depoisDaCorrida: etapa === 3 && s.fala >= e.pausa.apos && tipo !== 'corrida' });
}

// Onde o grupo está: em fila na estrada (t), parado numa estação ou correndo de volta.
function atualizarMapa(vez = []) {
  const { tipo, etapa } = passoDe(s), e = ESTUDO.etapas[etapa], lendo = tipo === 'ler', n = e.falas.length;
  const noCaminho = etapa < 2 || (etapa === 2 && s.fala < e.pausa.apos);
  mapa?.atualizar({
    tipo: tipo === 'abertura' ? 'sala' : tipo, plano: tipo === 'abertura' ? plano : null, etapa, acesos: s.acesos, lista: s.pessoas, imagens, donos: s.donos, vez, fala: s.fala,
    fila: (lendo && noCaminho) || tipo === 'clima',
    progresso: lendo ? s.fala / n : tipo === 'clima' ? e.pausa.apos / n : 1,
    local: etapa === 3 && lendo && s.fala < e.pausa.apos ? 2 : etapa,
    corrida: tipo === 'corrida' ? Object.fromEntries(Object.entries(s.corrida).map(([id, x]) => [id, x / CORRIDA])) : null,
    ceu: etapa === 0 && s.ceu ? s.ceu.map(x => x / Math.max(1, s.pessoas.length)) : [0, 0, 0, 0],
    segurando: s.segurando.length / Math.max(1, s.pessoas.length),
    partido: etapa > 2 || (etapa === 2 && (tipo === 'conversar' || (lendo && s.fala >= e.pausa.apos))),
    // A luz some quando o reconhecem (v. 31) e volta quando ele aparece entre todos (v. 36).
    comp: tipo === 'fim' || (tipo !== 'sala' && (lendo ? s.fala >= (e.luzDe ?? 0) && s.fala <= (e.luzAte ?? 99) : ['clima', 'pao'].includes(tipo) || (tipo !== 'corrida' && e.luzAte == null))),
  });
  for (const el of document.querySelectorAll('.pistas .barra')) el.firstChild.style.width = ((s.corrida[el.dataset.id] || 0) / CORRIDA) * 100 + '%';
}

function publicar() {
  sessionStorage.setItem('sala', JSON.stringify({ codigo, s }));
  sala.publicar(s);
}

function agir(acao, naTela = true) {
  if (acao?.tipo === 'reagir') {
    const texto = REACOES[acao.ramo];
    if (texto && s.pessoas.some(p => p.id === acao.id)) { baloes[acao.id] = { texto, ate: performance.now() + 4000 }; mapa?.pular(acao.id); som.toque('reacao'); }
    return;
  }
  if (acao) {
    if (acao.tipo === 'entrar' && acao.id) guardarFoto(acao.id, acao.foto);
    const antes = JSON.stringify(s), passo = s.passo, fala = s.fala, acesos = s.acesos.length, gente = s.pessoas.length, cheios = s.segurando.length;
    aplicar(s, acao, naTela);
    // A corrida chega várias vezes por segundo: mexe só no mapa, sem reenviar tudo aos celulares.
    if (acao.tipo === 'correr' && s.passo === passo) { som.toque('passo'); atualizarMapa(); return; }
    if (JSON.stringify(s) !== antes) desenhar();
    if (s.pessoas.length > gente) som.toque('entrou');
    else if (acao.tipo === 'partiu' && s.passo > passo) mapa?.clarao();
    else if (s.acesos.length > acesos) som.toque('pergaminho', acesos);
    else if (s.segurando.length > cheios) som.toque('lampiao', s.segurando.length);
    else if (passoDe(s).tipo === 'fim' && s.passo > passo) som.toque('fim');
    else if (s.passo > passo || s.fala > fala) som.toque('lampiao', s.fala);
    vigiarPao();
  }
  publicar();
}

// Cena em tela cheia, com as palavras de Lucas 24:30-31 entrando no tempo da imagem.
const CENAS = [[0.5, 'Tomou um pão,'], [2, 'deu graças,'], [ESTALO, 'partiu-o e o deu a eles...'], [5.9, 'De repente, os seus olhos foram abertos e eles o reconheceram!']];
let rolos = [], emCartaz = null, plano = 'mapa';
const em = (t, f) => rolos.push(setTimeout(f, t * 1000));
const legendar = (el, texto) => { el.textContent = texto; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; };
function projetar(qual) {
  if (qual === emCartaz) return;
  if (emCartaz === 'filme') mapa?.pararFilme();
  som.calar();
  rolos.forEach(clearTimeout); rolos = [];
  emCartaz = qual;
  $('cinema').hidden = !qual;
  for (const c of ['filme', 'abertura']) document.body.classList.toggle(c, c === qual);
  if (qual === 'filme') projetarFilme($('cinema'));
  if (qual === 'abertura') projetarAbertura($('cinema'), ESTUDO.abertura);
}

// Abertura: título com o mapa inteiro e depois a narração, com a câmera visitando cada lugar.
function projetarAbertura(tela, { audio, dura, falas }) {
  const legenda = h('p');
  plano = 'mapa';
  tela.replaceChildren(h('h1', ESTUDO.titulo), legenda);
  em(3.4, async () => {
    const meus = rolos;
    await som.narrar(audio);
    if (rolos !== meus) return; // pularam enquanto o áudio carregava
    tela.replaceChildren(legenda);
    for (const [t, texto, novo] of falas) em(t, () => { legendar(legenda, texto); if (novo) { plano = novo; atualizarMapa(); } });
    em(dura + 0.8, () => agir({ tipo: 'avancar' }));
  });
}

function projetarFilme(tela) {
  mapa?.rodarFilme(); som.toque('tensao');
  const legenda = h('p'), fotos = h('ul.repartido', s.pessoas.map((p, i) => h('li', { style: `animation-delay: ${ESTALO + 0.7 + i * 0.16}s` }, retrato(p))));
  tela.replaceChildren(fotos, legenda, h('div.fecha', { style: `animation-delay: ${DURACAO - 0.7}s` }));
  for (const [t, texto] of CENAS) em(t, () => legendar(legenda, texto));
  em(ESTALO, () => som.toque('pao'));
  em(DURACAO, () => agir({ tipo: 'partiu' }));
}

// O pão se parte depois de três segundos com todos segurando.
let espera;
function vigiarPao() {
  const todos = passoDe(s).tipo === 'pao' && !s.partindo && s.segurando.length === s.pessoas.length;
  if (!todos) { clearTimeout(espera); espera = null; }
  else espera ??= setTimeout(() => { espera = null; agir({ tipo: 'partir' }); }, 3000);
}

function encerrar() {
  sala.apagar();
  sessionStorage.clear();
  setTimeout(() => location.reload(), 600);
}

$('som').onclick = () => ($('som').textContent = som.alternar() ? 'Desligar efeitos' : 'Ligar efeitos');
$('musica').onclick = () => ($('musica').textContent = som.alternarMusica() ? 'Desligar música' : 'Ligar música');
$('avancar').onclick = () => agir({ tipo: 'avancar' });
$('visao').onclick = () => ($('visao').textContent = mapa?.alternarVisao() ? 'Voltar ao grupo' : 'Ver o mapa todo');
$('voltar').onclick = () => agir({ tipo: 'voltar' });
addEventListener('keydown', e => {
  if (!sala || e.repeat || passoDe(s).tipo === 'sala') return;
  if (e.key === 'ArrowRight') agir({ tipo: 'avancar' });
  if (e.key === 'ArrowLeft') agir({ tipo: 'voltar' });
});
addEventListener('pointerdown', () => sala && som.ligar(), { once: true }); // depois de um F5
addEventListener('pagehide', () => sala?.apagar()); // fechou o mapa, apaga os dados

function ligar() {
  som.preparar(ESTUDO.abertura?.audio);
  sala = criarSala(codigo);
  sala.ouvirAcoes(a => agir(a, false), estado => { if (estado !== rede) { rede = estado; desenhar(); } });
  desenhar();
  publicar();
}

function abrir() {
  som.ligar();
  codigo = novoCodigo();
  s = estadoInicial(vagas);
  ligar();
}

const reabrir = Number(sessionStorage.getItem('simulados')) || 0;
if (codigo) ligar(); else desenhar();
vigiarPao();
for (let i = 0; i < reabrir; i++) simular();
globalThis.__mapa = mapa;
