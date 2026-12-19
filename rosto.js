// Desenha um viajante ilustrado, para quem não quiser usar foto. Tudo vira um JPEG pequeno.
export const TAM = 192;
const sorteio = l => l[Math.floor(Math.random() * l.length)];

export function viajante() {
  const c = document.createElement('canvas'); c.width = c.height = TAM;
  const x = c.getContext('2d'), s = TAM / 100; x.scale(s, s);
  const pele = sorteio(['#f3c9a0', '#dda06f', '#b97a4d', '#8a5636', '#6b4029']), cabelo = sorteio(['#2c1d1a', '#4c2f20', '#7a4a28', '#b9833f', '#8d8580']);
  const pano = sorteio(['#c4553b', '#3f7f93', '#8a5aa5', '#d79a35', '#5d7f45']);
  const el = (cx, cy, rx, ry, cor) => { x.fillStyle = cor; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill(); };
  x.fillStyle = sorteio(['#f7dca8', '#bfe0e6', '#f3c3b0', '#d3d9a4']); x.fillRect(0, 0, 100, 100);
  const tipo = sorteio(['curto', 'longo', 'lenco', 'cacho']);
  if (tipo === 'longo') el(50, 58, 33, 42, cabelo);
  if (tipo === 'lenco') el(50, 56, 34, 42, pano);
  el(50, 108, 40, 30, pano); x.fillStyle = pele; x.fillRect(42, 70, 16, 14);
  el(50, 52, 25, 28, pele); el(25, 54, 5, 6, pele); el(75, 54, 5, 6, pele);
  if (tipo === 'cacho') for (let a = 3.2; a < 6.3; a += 0.42) el(50 + Math.cos(a) * 25, 44 + Math.sin(a) * 22, 9.5, 9.5, cabelo);
  else { x.fillStyle = tipo === 'lenco' ? pano : cabelo; x.beginPath(); x.ellipse(50, 42, 28, 24, 0, Math.PI, 0); x.quadraticCurveTo(62, 34, 50, 35); x.quadraticCurveTo(34, 35, 22, 42); x.fill(); }
  if (tipo === 'curto' && Math.random() > 0.4) { x.fillStyle = cabelo; x.beginPath(); x.moveTo(26, 56); x.quadraticCurveTo(30, 84, 50, 84); x.quadraticCurveTo(70, 84, 74, 56); x.quadraticCurveTo(64, 68, 50, 66); x.quadraticCurveTo(36, 68, 26, 56); x.fill(); }
  el(40, 52, 3, 3.8, '#2b1b22'); el(60, 52, 3, 3.8, '#2b1b22'); el(41, 50.6, 1, 1.2, '#fff'); el(61, 50.6, 1, 1.2, '#fff');
  el(33, 60, 4.5, 3, 'rgba(230,90,70,.28)'); el(67, 60, 4.5, 3, 'rgba(230,90,70,.28)');
  x.lineCap = 'round'; x.lineWidth = 2.2; x.strokeStyle = cabelo;
  x.beginPath(); x.moveTo(35, 44.5); x.quadraticCurveTo(40, 42, 45, 44.5); x.moveTo(55, 44.5); x.quadraticCurveTo(60, 42, 65, 44.5); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(41, 66); x.quadraticCurveTo(50, 78, 59, 66); x.closePath(); x.fill(); x.strokeStyle = '#7a3430'; x.lineWidth = 1.6; x.stroke();
  return c.toDataURL('image/jpeg', 0.82);
}

// Corta no centro e reduz, ainda no celular. Só esta miniatura sai do aparelho.
export function recortar(fonte, larg, alt) {
  const c = document.createElement('canvas'); c.width = c.height = TAM;
  const l = Math.min(larg, alt), topo = (alt - l) * (alt > larg ? 0.35 : 0.5); // em retrato, o rosto costuma ficar mais alto
  c.getContext('2d').drawImage(fonte, (larg - l) / 2, topo, l, l, 0, 0, TAM, TAM);
  return c.toDataURL('image/jpeg', 0.8);
}

export function reduzir(arquivo) {
  return new Promise((ok, falha) => {
    const img = new Image(), url = URL.createObjectURL(arquivo);
    img.onload = () => { const foto = recortar(img, img.naturalWidth, img.naturalHeight); URL.revokeObjectURL(url); ok(foto); };
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem')); };
    img.src = url;
  });
}
