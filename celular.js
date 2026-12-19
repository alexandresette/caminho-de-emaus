// Celular: mostra só o que esta pessoa precisa fazer agora.
import { ESTUDO } from './estudo.js';
import { CORRIDA, entrarNaSala, falaDe, leitorDe, nomeVoz, papeisDe, passoDe } from './sala.js';
import { h, ponto } from './dom.js';
import { recortar, reduzir, viajante } from './rosto.js';

const app = document.getElementById('app');
const codigo = (new URLSearchParams(location.search).get('sala') || '').toUpperCase().replace(/[^A-Z]/g, '');
const chave = 'id' + (new URLSearchParams(location.search).get('teste') || ''); // cada celular simulado tem o seu
const id = sessionStorage.getItem(chave) || 'p' + crypto.getRandomValues(new Uint32Array(2)).join('');
sessionStorage.setItem(chave, id);

const teste = Number(new URLSearchParams(location.search).get('teste')) || 0;
let foto = sessionStorage.getItem('foto' + chave) || viajante();
let envio, s, sala, tela, erro = '';
const mandar = acao => {
  erro = '';
  Promise.resolve(sala.mandar({ id, em: `${s.passo}.${s.fala}`, ...acao }))
    .catch(() => { erro = 'Não chegou. Confira a internet e toque de novo.'; tela = null; desenhar(); });
};
const botao = (texto, acao, classe = '.acao') => h('button' + classe, {
  onclick: e => { e.target.disabled = true; setTimeout(() => (e.target.disabled = false), 1500); mandar(acao()); },
}, texto);

function pedirCodigo() {
  const campo = h('input', { type: 'text', maxLength: 5, autocapitalize: 'characters', autocomplete: 'off' });
  app.replaceChildren(h('form.meio', { onsubmit: e => { e.preventDefault(); if (campo.value.trim()) location.search = '?sala=' + encodeURIComponent(campo.value.trim()); } },
    h('h1', 'Entrar na sala'), h('label', 'Código que aparece na tela do mapa', campo), h('button.acao', 'Continuar')));
}

// Quem não está lendo acompanha pela tela principal: aqui nunca aparece o texto da fala dos outros.
const ouvindo = (nome, varios, aviso) => [
  h('h2', 'Acompanhe na tela principal'),
  h('p', `${nome} ${varios ? 'estão' : 'está'} lendo.`),
  aviso && h('p.aviso', aviso),
];

const telas = {
  esperando: () => [h('h2', 'Procurando o mapa'), h('p', `Conectando à sala ${codigo}. Isso leva alguns segundos.`), h('p.suave', 'Se demorar, confira se a sala continua aberta no computador e se o código é este mesmo.')],
  cheia: () => [h('h2', 'A sala está cheia'), h('p', `São ${s.vagas} lugares. Peça a quem criou a sala para abrir outra com mais gente.`)],
  entrar: () => {
    const nome = h('input', { type: 'text', maxLength: 18, autocomplete: 'given-name', required: true, value: ['', 'Ana', 'Bruno', 'Carla', 'Davi', 'Edu', 'Fê'][teste] || '' });
    const lider = h('input', { type: 'checkbox', checked: teste === 1 && !s.lider });
    const aviso = h('p.erro', { role: 'alert', hidden: true });
    const avisar = texto => { aviso.textContent = texto; aviso.hidden = !texto; };
    const previa = h('img.previa', { src: foto, alt: 'Sua foto no mapa' });
    const mudar = nova => { foto = previa.src = nova; avisar(''); };
    const entrada = extra => {
      const el = h('input.oculto', { type: 'file', accept: 'image/*', ...extra, onchange: () => {
        if (el.files[0]) reduzir(el.files[0]).then(mudar, () => avisar('Não consegui abrir essa imagem. Tente outra foto.'));
        el.value = '';
      } });
      return el;
    };
    // No celular, `capture` abre direto a câmera frontal. No computador, usamos a webcam aqui mesmo.
    const noCelular = matchMedia('(pointer: coarse)').matches;
    const video = h('video.previa', { muted: true, playsInline: true, hidden: true });
    const desligar = () => { video.srcObject?.getTracks().forEach(t => t.stop()); video.srcObject = null; video.hidden = true; previa.hidden = false; };
    const webcam = h('button.arquivo', { type: 'button', onclick: async () => {
      if (video.srcObject) { mudar(recortar(video, video.videoWidth, video.videoHeight)); desligar(); webcam.textContent = 'Tirar outra selfie'; return; }
      try {
        video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        await video.play(); avisar(''); previa.hidden = true; video.hidden = false; webcam.textContent = 'Fotografar';
      } catch { desligar(); avisar('Não consegui abrir a câmera. Libere o acesso no navegador ou escolha uma foto da galeria.'); }
    } }, 'Tirar selfie');
    return [h('form.meio', { onsubmit: e => {
      e.preventDefault(); desligar(); sessionStorage.setItem('foto' + chave, foto);
      mandar({ tipo: 'entrar', nome: nome.value, lider: lider.checked, foto, em: undefined });
    } },
      h('h1', ESTUDO.titulo),
      h('div.escolha', previa, video, h('div',
        noCelular ? h('label.arquivo', entrada({ capture: 'user' }), 'Tirar selfie') : webcam,
        h('label.arquivo.segunda', entrada(), 'Escolher da galeria'),
        h('button.texto', { type: 'button', onclick: () => { desligar(); webcam.textContent = 'Tirar selfie'; mudar(viajante()); } }, 'Usar um desenho'))),
      aviso, h('label', 'Seu primeiro nome', nome),
      !s.lider && h('label.linha', lider, 'Eu conduzo o encontro'),
      h('button.acao', 'Entrar no mapa'))];
  },
  sala: eu => [h('img.previa', { src: foto, alt: '' }), h('h2', `${eu.nome}, você está no mapa`), h('p', 'Procure a sua foto na tela. A caminhada começa quando todos entrarem.')],
  abertura: () => [h('h2', 'Olhem para a tela principal'), h('p', 'A história vai começar.')],
  ler: (eu, e) => {
    const [voz, texto] = falaDe(s), leitor = leitorDe(s);
    if (leitor?.id === id) return [
      h('p.voz', ponto(eu.cor), voz === 'Todos' ? 'Puxe a leitura, todos juntos' : `Sua vez: ${voz}`),
      h('blockquote', texto), botao('Terminei de ler', () => ({ tipo: 'li' })),
    ];
    if (voz === 'Todos') return [h('p.voz', 'Todos juntos, em voz alta'), h('blockquote', texto)];
    const minhas = e.vozes.filter(v => papeisDe(s)[v] === id);
    const proxima = s.fala + 1 < passoDe(s).ate && e.falas[s.fala + 1];
    return ouvindo(leitor?.nome, false, proxima && papeisDe(s)[proxima[0]] === id ? 'Prepare-se, a próxima fala é sua.'
      : minhas.length && `Você lê ${minhas.map(nomeVoz).join(' e ')}. O celular avisa na sua vez.`);
  },
  responder: (eu, e) => {
    if (s.responderam.includes(id)) return [h('h2', 'Sua frase chegou'), h('p', 'Ela aparece na tela quando todos terminarem.')];
    const campo = h('textarea', { maxLength: 120, required: true });
    return [h('form.carta', { onsubmit: ev => { ev.preventDefault(); mandar({ tipo: 'responder', texto: campo.value }); } },
      h('h2', e.responder.pergunta), h('label', `${e.responder.inicio}...`, campo),
      h('p.suave', e.responder.comNome ? 'Aparece na tela com o seu nome, para o grupo orar por você.' : 'Aparece na tela sem o seu nome.'), h('button.acao', 'Mandar para a tela'))];
  },
  clima: (eu, e) => s.votos[id]
    ? [h('h2', 'Olhe o céu do mapa'), h('p', 'Ele está mudando com a resposta de cada um.')]
    : [h('h2', e.pausa.pergunta), h('div.opcoes', e.pausa.opcoes.map((t, n) => botao(t, () => ({ tipo: 'clima', n }), '.opcao'))), h('p.suave', 'Ninguém vê o que você escolheu. Só o tempo no mapa muda.')],
  pao: () => {
    if (s.partindo) {
      navigator.vibrate?.([30, 400, 40, 350, 50, 300, 60, 250, 70, 200, 80, 900, 500]);
      return [h('h2', 'Olhem para a tela'), h('div.partido', { 'aria-hidden': 'true' }, h('i'), h('i')), h('p', 'O pão está se partindo.')];
    }
    const solta = () => { pao.classList.remove('seguro'); mandar({ tipo: 'segurar', on: false }); };
    const segura = () => { pao.classList.add('seguro'); navigator.vibrate?.(40); mandar({ tipo: 'segurar', on: true }); };
    const pao = h('button.pao', { 'aria-label': 'Segurar o pão', oncontextmenu: ev => ev.preventDefault() }, h('span', 'Segure'));
    if (teste) pao.onclick = () => (pao.classList.contains('seguro') ? solta() : segura()); // um mouse só não segura seis
    else {
      pao.onpointerdown = ev => { pao.setPointerCapture(ev.pointerId); segura(); };
      pao.onpointerup = pao.onpointercancel = () => pao.classList.contains('seguro') && solta();
    }
    return [h('h2', 'Partam o pão juntos'), pao, h('p', teste ? 'Toque para segurar. Precisa de todos.' : 'Mantenha o dedo no pão. Ele só se parte quando todos seguram ao mesmo tempo.')];
  },
  corrida: () => {
    let total = Math.round(s.corrida[id] || 0), junta = 0, ultimo = null;
    const barra = h('i'), aviso = h('p', 'Alterne os pés, o mais rápido que puder.');
    const pisar = lado => ev => {
      ev.preventDefault();
      if (lado === ultimo) return;
      ultimo = lado; total++; junta += teste ? 4 : 1; if (teste) total += 3;
      pes[lado].classList.add('pisou'); pes[1 - lado].classList.remove('pisou');
      barra.style.width = Math.min(100, (total / CORRIDA) * 100) + '%';
      if (total >= CORRIDA) aviso.textContent = 'Você chegou! Continue correndo para puxar quem ficou para trás.';
    };
    const pes = ['Esquerdo', 'Direito'].map((t, i) => h('button.pe', { onpointerdown: pisar(i) }, t));
    barra.style.width = Math.min(100, (total / CORRIDA) * 100) + '%';
    clearInterval(envio);
    envio = setInterval(() => {
      if (!pes[0].isConnected) return clearInterval(envio);
      if (junta) { mandar({ tipo: 'correr', n: Math.min(12, junta) }); junta = 0; }
    }, 250);
    return [h('h2', 'Corra para Jerusalém!'), h('div.barra', barra), h('div.pes', pes), aviso];
  },
  ramos: (eu, e) => {
    const r = s.acesos.length;
    if (s.palpite) {
      if (s.palpite.votos[id] != null) return [h('h2', 'Palpite enviado'), h('p', 'O pergaminho acende quando todos responderem.')];
      return [h('p.voz', e.ramos[r][0]), h('h2', e.palpite), h('div.opcoes', s.palpite.opcoes.map((t, n) => botao(t, () => ({ tipo: 'palpitar', ramo: r, n }), '.opcao')))];
    }
    const anterior = r > 0 && h('p.resultado', `${s.acertos[r - 1].includes(id) ? 'Você acertou' : 'Era outra resposta'}: ${e.ramos[r - 1][2]}.`);
    if (!s.donos[r].includes(id)) {
      const meu = s.donos.findIndex((d, i) => i > r && d.includes(id));
      const lendo = s.donos[r].map(x => s.pessoas.find(p => p.id === x)?.nome);
      return [anterior, ...ouvindo(lendo.join(' e '), lendo.length > 1, meu === r + 1 ? `Prepare-se, o próximo texto é seu: ${e.ramos[meu][0]}.`
        : meu > 0 && `Você lê ${e.ramos[meu][0]}. O celular avisa na sua vez.`)];
    }
    const [ref, texto] = e.ramos[r];
    const junto = s.donos[r].filter(x => x !== id).map(x => s.pessoas.find(p => p.id === x)?.nome);
    return [anterior, h('p.voz', ref), h('blockquote', texto),
      junto.length > 0 && h('p.suave', `Leia junto com ${junto.join(' e ')}.`),
      botao('Terminei de ler', () => ({ tipo: 'acender', ramo: r }))];
  },
  conversar: (eu, e) => [h('h2', e.conversa), h('p', e.semTela ? 'Vire o celular para baixo. Esta parte é só conversa.' : 'Conversem sem pressa. O mapa espera.')],
  fim: () => [h('h2', ESTUDO.fim.frase), h('p', ESTUDO.fim.convite)],
};

// Só quem conduz vê o tempo, para ninguém conversar olhando para um cronômetro.
function marcarTempo() {
  const el = document.getElementById('relogio'); if (!el || !s) return;
  const min = Math.max(0, Math.floor((Date.now() - s.desde) / 60000)), alvo = ESTUDO.etapas[passoDe(s).etapa].minutos;
  el.textContent = `Conversa há ${min} min. Sugestão: ${alvo} min.`;
}
setInterval(marcarTempo, 5000);

function desenhar() {
  const eu = s?.pessoas.find(p => p.id === id);
  const passo = s && passoDe(s), tipo = !s ? 'esperando' : !eu ? (s.pessoas.length >= s.vagas ? 'cheia' : 'entrar') : passo.tipo;
  // Só redesenha quando muda algo para esta pessoa, para não apagar o que ela está digitando.
  const nova = tipo === 'entrar' ? 'entrar' + erro : JSON.stringify([tipo, s?.passo, s?.fala, s?.lider, eu, tipo === 'ramos' && [s.acesos, s.donos, s.palpite?.opcoes, s.palpite?.votos[id]], tipo === 'clima' && s.votos[id], s?.partindo, s?.responderam.includes(id), tipo === 'sala' && s.pessoas.length, erro]);
  if (nova === tela) return;
  const minhaVez = (tipo === 'ler' && leitorDe(s)?.id === id) || (tipo === 'ramos' && (s.palpite ? s.palpite.votos[id] == null : s.donos[s.acesos.length]?.includes(id))) || ['clima', 'pao', 'corrida'].includes(tipo);
  if (minhaVez && tela) navigator.vibrate?.(80);
  tela = nova;
  document.body.dataset.etapa = passo?.etapa || 0;

  const lidera = eu && s.lider === id;
  // Reações: o peão da pessoa pula e mostra um balão. Ficam de fora enquanto ela lê e na conversa sem tela.
  const etapa = passo && ESTUDO.etapas[passo.etapa];
  const reacoes = eu && !minhaVez && ['ler', 'ramos', 'conversar'].includes(tipo) && !(etapa.semTela && tipo === 'conversar')
    && h('div.reacoes', ['Amém', 'Isso me tocou', 'Quero falar'].map((t, i) => botao(t, () => ({ tipo: 'reagir', ramo: i, em: undefined }), '.leve')));
  const controles = lidera && (tipo === 'sala'
    ? botao('Começar a caminhada', () => ({ tipo: 'comecar' }))
    : h('div.lider', botao('Voltar', () => ({ tipo: 'voltar' }), '.leve'), tipo !== 'fim' && botao(tipo === 'abertura' ? 'Pular a abertura' : tipo === 'ler' ? 'Pular esta fala' : ['clima', 'pao', 'corrida'].includes(tipo) || s.palpite ? 'Seguir sem esperar' : 'Avançar o grupo', () => ({ tipo: 'avancar' }), '.leve')));
  const relogio = lidera && tipo === 'conversar' && h('p.suave', { id: 'relogio' });
  app.replaceChildren(h('div.meio', telas[tipo](eu, passo && ESTUDO.etapas[passo.etapa]).filter(Boolean), erro && h('p.erro', { role: 'alert' }, erro)), reacoes || '', relogio || '', controles || '');
  marcarTempo();
}

// Mantém a tela acesa durante o encontro, quando o navegador deixa.
const acordar = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', acordar);
document.addEventListener('pointerdown', acordar, { once: true });

if (!codigo) pedirCodigo();
else {
  sala = entrarNaSala(codigo, teste);
  desenhar();
  sala.ouvirEstado(novo => { s = novo; desenhar(); });
}
