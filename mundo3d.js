// O mundo do jogo: a estrada de Jerusalém a Emaús em maquete 3D, com um peão de foto por pessoa.
import * as THREE from './vendor/three.min.js';
import { criarCenaPao, DURACAO } from './pao3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep } = THREE.MathUtils;
let semente = 11;
const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
const entre = (a, b) => a + rnd() * (b - a);

// ---------- estrada e relevo ----------
const TRILHA = new THREE.CatmullRomCurve3([
  V(-31, 0, -3), V(-25, 0, 1.5), V(-18, 0, 5), V(-10, 0, 2.5), V(-5, 0, -3), V(2, 0, -5.5), V(9, 0, -2.5), V(15, 0, 4), V(22, 0, 5), V(28, 0, 0.5),
].map(p => V(p.x * 1.45, 0, p.z * 1.3)));
const AMOSTRAS = TRILHA.getSpacedPoints(300);
const PARADAS = [0.18, 0.4, 0.66, 1, 0.16]; // a última etapa é a volta para Jerusalém
const COMP = TRILHA.getLength();
const distancia = (x, z) => {
  let m = 1e9;
  for (const p of AMOSTRAS) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2);
  return Math.sqrt(m);
};
const naFrente = (x, z) => { // o ponto fica entre a estrada e a câmera?
  let m = 1e9, r = false;
  for (const p of AMOSTRAS) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < m) { m = q; r = z > p.z; } }
  return r;
};
const base = (x, z) => 0.5 * Math.sin(x * 0.17) + 0.35 * Math.sin(z * 0.28 + x * 0.12);
const altura = (x, z, d = distancia(x, z)) => {
  const morro = 1.5 + 1.5 * Math.sin(x * 0.23 + 1) * Math.cos(z * 0.21) + 0.8 * Math.sin(x * 0.5 + z * 0.4);
  const fundo = smoothstep(-z, 15, 44) * (7 + 4 * Math.sin(x * 0.13) + 2 * Math.sin(x * 0.31 + 2));
  return base(x, z) + smoothstep(d, 3.5, 10) * Math.max(0, morro) + fundo;
};
const LUGARES = [[-5, -15, 8], [-31, -17, 8.5], [24, -13, 6.5], [52, -24, 10]]; // x, z e espaço livre em volta
const naTrilha = (t, lado = 0) => {
  const u = clamp(t, 0, 1), p = TRILHA.getPointAt(u), g = TRILHA.getTangentAt(u);
  p.x += -g.z * lado; p.z += g.x * lado; p.y = base(p.x, p.z);
  return p;
};
const ESTACOES = PARADAS.slice(1).map(t => naTrilha(t));
const PERGAMINHOS = [0, 1, 2, 3, 4, 5].map(i => {
  const o = V((i - 2.5) * 3.7 + 0.9, 0, -5.6 - 0.22 * (2.5 - Math.abs(i - 2.5)) ** 1.5);
  const p = ESTACOES[1].clone().add(o); p.y = altura(p.x, p.z); return p;
});

// ---------- luz de cada momento do dia ----------
const DIAS = [
  { alto: '#5f9fc9', baixo: '#ffe0ab', sol: '#ffdca6', fs: 3.1, amb: '#cfe0f0', chao: '#b98a5a', fa: 1.5, noite: 0, dir: [-14, 17, 12] },
  { alto: '#665a9f', baixo: '#ffa777', sol: '#ffab73', fs: 2.7, amb: '#b9a7d8', chao: '#a8694f', fa: 1.35, noite: 0.25, dir: [-19, 11, 9] },
  { alto: '#10163d', baixo: '#4b4388', sol: '#8ea4ff', fs: 1.5, amb: '#5f6fd0', chao: '#3b3670', fa: 1.15, noite: 1, dir: [10, 18, 10] },
  { alto: '#141b4a', baixo: '#7a4f86', sol: '#a3b2ff', fs: 1.7, amb: '#7079d2', chao: '#55427a', fa: 1.35, noite: 1, dir: [10, 18, 10] },
].map(d => ({ ...d, alto: new THREE.Color(d.alto), baixo: new THREE.Color(d.baixo), sol: new THREE.Color(d.sol), amb: new THREE.Color(d.amb), chao: new THREE.Color(d.chao), dir: V(...d.dir) }));

export function criarMundo(tela, aoProjetar) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
  render.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  render.shadowMap.enabled = true;
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.5, 260);
  cena.fog = new THREE.Fog('#ffe0ab', 45, 120);

  // Balanço ao vento, aplicado na própria placa de vídeo.
  const brisa = { t: { value: 0 }, v: { value: 0.35 } };
  const balancar = (mat, desde = 1) => {
    mat.onBeforeCompile = sh => {
      sh.uniforms.brT = brisa.t; sh.uniforms.brV = brisa.v;
      sh.vertexShader = 'uniform float brT, brV;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float brF = instanceMatrix[3].x * .4 + instanceMatrix[3].z * .3, brA = max(0., position.y - ${desde.toFixed(2)}) * brV * .16;
          transformed.x += (sin(brT * (1.3 + brV) + brF) + .4 * sin(brT * 3.1 + brF * 2.) + brV * .7) * brA;
          transformed.z += cos(brT * 1.1 + brF) * brA * .5;
        #endif`);
    };
    return mat;
  };
  const tinta = (cor, extra) => new THREE.MeshLambertMaterial({ color: cor, flatShading: true, ...extra });
  const T = {
    pedra: tinta('#e6cfa4'), pedraEsc: tinta('#c9a877'), cal: tinta('#f4e6cb'), telha: tinta('#b9603f'), ouro: tinta('#e9b44c'),
    madeira: tinta('#7a4f33'), oliva: balancar(tinta('#7d8f4b')), olivaCl: balancar(tinta('#9aa65a')), cipreste: balancar(tinta('#48633f')), capim: balancar(new THREE.MeshLambertMaterial({ color: '#c3bd62', side: THREE.DoubleSide }), 0), flor: balancar(tinta('#ffffff', { emissive: '#553322' }), 0), la: tinta('#fbf4e6'), escuro: tinta('#3b2a35'),
    pao: tinta('#d99a4e'), uva: tinta('#6a3f86'), nuvem: tinta('#fff6ea', { transparent: true, opacity: 0.9 }), porta: tinta('#5b3a2c'),
  };
  const janela = new THREE.MeshLambertMaterial({ color: '#4a3550', emissive: '#ffb04d', emissiveIntensity: 0 });
  const poe = (pai, geo, mat, x, y, z, sombra = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m;
  };
  const caixa = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const cil = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  const bola = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
  const grupoEm = (x, z, giro = 0) => { const g = new THREE.Group(); g.position.set(x, altura(x, z), z); g.rotation.y = giro; cena.add(g); return g; };

  // halo de luz
  const brilho = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,225,160,1)'); g.addColorStop(0.25, 'rgba(255,180,80,.5)'); g.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const halo = tam => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.scale.setScalar(tam); return s; };

  // céu
  const CINZA = new THREE.Color('#8d97a8');
  const ceuU = { cinza: { value: 0 }, alto: { value: DIAS[0].alto.clone() }, baixo: { value: DIAS[0].baixo.clone() } };
  const ceu = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: ceuU, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'varying float y; void main(){ y = uv.y; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `uniform vec3 alto, baixo; uniform float cinza; varying float y;
      void main(){ gl_FragColor = vec4(mix(mix(baixo, alto, smoothstep(.55, 1., y)), vec3(.27, .31, .39), cinza), 1.);
      #include <colorspace_fragment>
      }`,
  }));
  ceu.frustumCulled = false; ceu.renderOrder = -10; cena.add(ceu);

  // chão em facetas, pintado por distância da estrada e altura
  {
    const g = new THREE.PlaneGeometry(230, 132, 184, 106).rotateX(-Math.PI / 2).translate(0, 0, -14).toNonIndexed();
    const a = g.attributes.position, cor = new Float32Array(a.count * 3), c = new THREE.Color();
    const [capim, seco, areia, rocha] = ['#a9ad5c', '#d9b565', '#ecca8c', '#b98f6a'].map(x => new THREE.Color(x));
    for (let i = 0; i < a.count; i += 3) {
      let mx = 0, mz = 0;
      for (let k = 0; k < 3; k++) {
        const x = a.getX(i + k), z = a.getZ(i + k), jx = x + 0.3 * Math.sin(z * 7.1 + x * 3), jz = z + 0.3 * Math.sin(x * 5.3 + z);
        a.setXYZ(i + k, jx, altura(jx, jz), jz); mx += jx / 3; mz += jz / 3;
      }
      const d = distancia(mx, mz), m = 0.5 + 0.5 * Math.sin(mx * 0.35 + 2 * Math.sin(mz * 0.3));
      c.copy(capim).lerp(seco, clamp(m * 0.8 + rnd() * 0.25, 0, 1));
      c.lerp(areia, 1 - smoothstep(d, 1.4, 3.2)).lerp(rocha, smoothstep(-mz, 26, 46) * 0.7);
      for (let k = 0; k < 3; k++) c.toArray(cor, (i + k) * 3);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.computeVertexNormals();
    const chao = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); chao.receiveShadow = true; cena.add(chao);
  }
  // leito da estrada
  {
    const pos = [], idx = [], n = 300;
    for (let i = 0; i <= n; i++) for (const l of [-1, 1]) {
      const p = naTrilha(i / n, l * (1.45 + 0.16 * Math.sin(i * 0.9 + l))); pos.push(p.x, p.y + 0.07, p.z);
      if (i < n && l < 0) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#f3d9a3', side: THREE.DoubleSide })); m.receiveShadow = true; cena.add(m);
  }

  const casa = (pai, x, z, l, h, p, giro = 0, cupula = false) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = giro; pai.add(g);
    poe(g, caixa(l, h + 2, p), rnd() > 0.5 ? T.cal : T.pedra, 0, h / 2 - 1, 0);
    poe(g, caixa(l + 0.2, 0.22, p + 0.2), T.pedraEsc, 0, h + 0.1, 0);
    if (cupula) poe(g, new THREE.SphereGeometry(Math.min(l, p) * 0.36, 10, 6, 0, 7, 0, 1.57), T.cal, 0, h + 0.2, 0);
    poe(g, caixa(0.55, 1, 0.1), T.porta, -l * 0.2, 0.5, p / 2 + 0.02, false);
    poe(g, caixa(0.42, 0.45, 0.1), janela, l * 0.22, h * 0.62, p / 2 + 0.02, false);
    return g;
  };

  // Jerusalém
  {
    const g = grupoEm(-51, -7.5, 0.25); g.position.y = 0.3;
    for (const [x, z, l, p] of [[0, -7, 15, 0.9], [-7, 0, 0.9, 14], [7, -4.4, 0.9, 5.2], [7, 4.6, 0.9, 4.4], [0, 7, 15, 0.9]]) {
      poe(g, caixa(l, 5, p), T.pedra, x, 0.8, z);
      for (let k = -Math.floor(Math.max(l, p) / 2); k <= Math.max(l, p) / 2; k += 1.1) poe(g, caixa(0.6, 0.5, 0.95), T.pedra, l > p ? x + k : x, 3.5, l > p ? z : z + k);
    }
    for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [7, -1.7], [7, 2.2]]) { poe(g, cil(1.1, 1.25, 6.6, 8), T.pedraEsc, x, 1.4, z); poe(g, cil(1.35, 1.2, 0.6, 8), T.pedra, x, 4.8, z); }
    poe(g, caixa(4.6, 5.5, 4), T.cal, -2, 2.5, -3); poe(g, caixa(5.2, 0.5, 4.6), T.ouro, -2, 5.4, -3); poe(g, caixa(2.2, 1, 2), T.ouro, -2, 6, -3);
    [[-4.5, 3.4, 2.4, 2.6, 2], [-1, 4, 2.2, 3.4, 2.2, 1], [2.5, 3.8, 2.4, 2.4, 2.2], [3.4, -3.8, 2.4, 3, 2.2, 1], [-5, 0, 2, 2.9, 2], [2.2, 0.2, 2, 2, 1.8]].forEach(([x, z, l, h, p, c]) => casa(g, x, z, l, h, p, entre(-0.15, 0.15), c));
  }

  // poço na primeira parada
  {
    const p = ESTACOES[0], g = grupoEm(p.x + 1.2, p.z - 4.6);
    poe(g, cil(1.1, 1.2, 1.1, 10), T.pedra, 0, 0.4, 0); poe(g, cil(0.85, 0.85, 0.1, 10), T.escuro, 0, 0.94, 0);
    for (const x of [-1, 1]) poe(g, caixa(0.16, 2.4, 0.16), T.madeira, x, 1.5, 0);
    poe(g, caixa(2.3, 0.14, 0.14), T.madeira, 0, 2.5, 0);
    const t = poe(g, new THREE.ConeGeometry(1.8, 0.9, 4), T.telha, 0, 3, 0); t.rotation.y = Math.PI / 4;
  }

  // os três pergaminhos
  const pergaminhos = PERGAMINHOS.map((p, i) => {
    const g = new THREE.Group(); g.position.copy(p); g.rotation.y = (2.5 - i) * 0.13; cena.add(g);
    poe(g, caixa(2.3, 1.8, 1.1), T.pedraEsc, 0, 0, 0); poe(g, caixa(2.6, 0.25, 1.4), T.pedra, 0, 0.95, 0);
    const papel = new THREE.MeshLambertMaterial({ color: '#fff0cc', emissive: '#ffb75a', emissiveIntensity: 0 });
    const folha = poe(g, caixa(1.8, 2.1, 0.08), papel, 0, 2.2, 0);
    for (const y of [1.15, 3.25]) { const r = poe(g, cil(0.17, 0.17, 2.4, 8), T.madeira, 0, y, 0); r.rotation.z = Math.PI / 2; }
    for (let k = 0; k < 5; k++) poe(g, caixa(k % 2 ? 1 : 1.35, 0.07, 0.02), T.porta, 0, 2.85 - k * 0.32, 0.06, false);
    const raio = new THREE.Mesh(cil(0.5, 1.5, 16, 20).translate(0, 8, 0), new THREE.ShaderMaterial({
      uniforms: { f: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float y; void main(){ y = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float f; varying float y; void main(){ gl_FragColor = vec4(vec3(1., .72, .32) * f * .42 * pow(max(0., 1. - y), 1.6), 1.); }',
    }));
    g.add(raio);
    return { papel, raio, folha, luz: 0 };
  });

  // Emaús: casa aberta na frente, com a mesa posta
  const MESA = ESTACOES[2].clone().add(V(3.2, 0, -1.6)); MESA.y = altura(MESA.x, MESA.z) + 0.12;
  let fogueira;
  const paes = [];
  const ASSENTOS = [[-6.7, 2.2], [-4.3, 2.8], [-1.9, 3.3], [1.9, 3.3], [4.3, 2.8], [6.7, 2.2]];
  const luzMesa = new THREE.PointLight('#ffb35c', 0, 22, 1.6);
  {
    const g = new THREE.Group(); g.position.copy(MESA); cena.add(g);
    poe(g, caixa(16.5, 2, 9), T.pedraEsc, 0, -1.02, 0);
    poe(g, caixa(13, 4.4, 0.5), T.cal, 0, 2.1, -3.7);
    poe(g, caixa(0.5, 4.4, 5.4), T.cal, -6.4, 2.1, -1.2); poe(g, caixa(0.5, 4.4, 5.4), T.cal, 6.4, 2.1, -1.2);
    poe(g, caixa(13.6, 0.35, 2.2), T.telha, 0, 4.45, -3);
    for (const x of [-4, 4]) poe(g, caixa(1, 1.1, 0.12), janela, x, 2.6, -3.42, false);
    for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) poe(g, caixa(0.18, 0.2, 3), T.madeira, x, 4.2, -2.4);
    poe(g, cil(1.55, 1.55, 0.18, 14), T.madeira, 0, 0.95, 0); poe(g, cil(0.3, 0.5, 0.9, 8), T.madeira, 0, 0.45, 0);
    const meiaBola = lado => { const m = poe(g, new THREE.SphereGeometry(0.62, 12, 8, lado > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), T.pao, 0, 1.2, 0.2); m.scale.set(1.25, 0.62, 0.95); return m; };
    paes.push(meiaBola(1), meiaBola(-1));
    poe(g, cil(0.16, 0.12, 0.35, 8), T.telha, 1.05, 1.2, 0.1);
    poe(g, cil(0.14, 0.2, 0.2, 8), T.ouro, 0.15, 1.14, -0.8); poe(g, bola(0.13), janela, 0.15, 1.36, -0.8, false);
    luzMesa.position.set(0, 2.6, 0.4); g.add(luzMesa);
    [[9, -4, 3, 3, 3, 0.2, 1], [-9, -6, 3, 2.6, 2.6, -0.2], [13, 0, 3, 2.4, 2.6, -0.3], [4, -10, 3.2, 3.2, 3, 0.1, 1]].forEach(([x, z, ...r]) => {
      const c = casa(cena, MESA.x + x, MESA.z + z, ...r); c.position.y = altura(MESA.x + x, MESA.z + z);
    });
  }

  // lugares pelo caminho: açude, vinha, tenda de pastor e uma vila no morro
  const [acude, vinha, tenda, vila] = LUGARES;
  const agua = new THREE.Mesh(new THREE.CircleGeometry(6, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4f9db0', emissive: '#1d4a66', emissiveIntensity: 0.5, transparent: true, opacity: 0.92 }));
  agua.position.set(acude[0], altura(acude[0], acude[1]) + 0.55, acude[1]); agua.scale.z = 0.72; agua.receiveShadow = true; cena.add(agua);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, m = poe(cena, bola(entre(0.45, 0.95), 0), i % 3 ? T.pedraEsc : T.pedra, acude[0] + Math.cos(a) * 6.1, agua.position.y + 0.02, acude[1] + Math.sin(a) * 4.45); m.scale.y = 0.6; m.rotation.y = a * 3; }
  for (let l = 0; l < 5; l++) for (let k = 0; k < 8; k++) {
    const x = vinha[0] + (k - 3.5) * 1.5, z = vinha[1] + (l - 2) * 1.9, y = altura(x, z);
    poe(cena, cil(0.06, 0.08, 1.3, 5), T.madeira, x, y + 0.6, z); const m = poe(cena, bola(0.62), k % 2 ? T.cipreste : T.oliva, x, y + 1.15, z); m.scale.set(1.2, 0.62, 0.7);
    if ((k + l) % 2) for (let q = 0; q < 3; q++) poe(cena, bola(0.13, 0), T.uva, x + (q - 1) * 0.16, y + 0.78 - (q % 2) * 0.13, z + 0.42, false);
  }
  {
    const g = grupoEm(tenda[0], tenda[1], 0.2), pano = poe(g, new THREE.ConeGeometry(2.7, 2.7, 4), T.cal, 0, 1.3, 0); pano.rotation.y = Math.PI / 4; pano.scale.x = 1.35;
    poe(g, caixa(1.1, 1.5, 0.1), T.escuro, 0, 0.75, 1.83, false).rotation.x = -0.62; poe(g, cil(0.07, 0.07, 3.4, 5), T.madeira, 0, 1.6, 0);
    for (let k = 0; k < 7; k++) poe(g, bola(0.24, 0), T.pedraEsc, 3.6 + Math.cos(k * 0.9) * 0.65, 0.12, 1.6 + Math.sin(k * 0.9) * 0.65);
    fogueira = poe(g, new THREE.ConeGeometry(0.34, 1, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.75, 0.2) }), 3.6, 0.6, 1.6, false);
    const h = halo(5); h.position.set(3.6, 0.8, 1.6); g.add(h); fogueira.userData.h = h;
  }
  [[0, 0, 3.4, 3.4, 3, 0.1, 1], [-4.2, 1.4, 2.8, 2.4, 2.6, -0.2], [3.9, 1, 2.8, 2.8, 2.6, 0.25], [-1.8, -3.6, 3, 3, 2.8, 0, 1], [2.4, -3.8, 2.6, 4.2, 2.6, 0.1], [7.2, -1.2, 2.8, 2.2, 2.6, -0.1]].forEach(([x, z, ...q]) => {
    const c = casa(cena, vila[0] + x, vila[1] + z, ...q); c.position.y = altura(vila[0] + x, vila[1] + z);
  });

  // vegetação e pedras, em instâncias
  const espalhar = (n, pecas, cond, esc) => {
    const o = new THREE.Object3D(), ms = pecas.map(([g, m]) => { const i = new THREE.InstancedMesh(g, m, n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; cena.add(i); return i; });
    for (let k = 0, tent = 0; k < n && tent < 16000; tent++) {
      const x = entre(-100, 100), z = entre(-52, 24), d = distancia(x, z);
      if (!cond(x, z, d)) continue;
      o.position.set(x, altura(x, z, d) - 0.1, z); o.rotation.y = entre(0, 6.3); o.scale.setScalar(entre(...esc)); o.updateMatrix();
      ms.forEach((m, q) => { m.setMatrixAt(k, o.matrix); if (pecas[q][2]) m.setColorAt(k, new THREE.Color(pecas[q][2][Math.floor(rnd() * pecas[q][2].length)])); }); k++;
    }
  };
  const livre = (x, z, d) => d > 3 && (d > 45 || !naFrente(x, z)) && LUGARES.every(l => Math.hypot(x - l[0], z - l[1]) > l[2]) && Math.hypot(x + 51, z + 7.5) > 13 && Math.hypot(x - MESA.x, z - MESA.z) > 8.5 && Math.hypot((x - ESTACOES[1].x) * 0.7, z - ESTACOES[1].z + 4) > 8 && Math.hypot(x - ESTACOES[0].x, z - ESTACOES[0].z) > 6.5;
  espalhar(230, [[cil(0.14, 0.24, 1.5, 6).translate(0, 0.7, 0), T.madeira], [bola(0.95).scale(1.15, 0.8, 1).translate(0.2, 1.9, 0), T.oliva], [bola(0.68).translate(-0.65, 1.65, 0.3), T.olivaCl]], livre, [0.8, 1.45]);
  espalhar(90, [[cil(0.1, 0.16, 0.8, 6).translate(0, 0.3, 0), T.madeira], [new THREE.ConeGeometry(0.62, 3.8, 7).translate(0, 2.3, 0), T.cipreste]], livre, [0.8, 1.4]);
  espalhar(150, [[bola(0.5, 0).scale(1.3, 0.8, 1), T.pedraEsc]], (x, z, d) => d > 2.2 && Math.hypot(x - MESA.x, z - MESA.z) > 7, [0.4, 1.3]);

  const tufo = (() => { // três folhas cruzadas
    const g = new THREE.BufferGeometry(), v = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.26, c = Math.cos(a), q = Math.sin(a), l = 0.07, b = 0.16, t = 0.32 + 0.12 * (i % 3);
      v.push(c * 0.05 - q * l, 0, q * 0.05 + c * l, c * 0.05 + q * l, 0, q * 0.05 - c * l, c * b, t, q * b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g;
  })();
  const perto = (x, z, d) => d > 1.9 && d < 18 && Math.hypot(x - LUGARES[0][0], z - LUGARES[0][1]) > 6.6 && Math.hypot(x + 51, z + 7.5) > 11.5 && Math.hypot(x - MESA.x, z - MESA.z) > 6.5;
  espalhar(2600, [[tufo, T.capim, ['#ffffff', '#d8e0a0', '#f2dfa6', '#c5cf8c']]], perto, [0.8, 1.7]);
  espalhar(480, [[bola(0.11, 0).translate(0, 0.42, 0), T.flor, ['#e8553f', '#f7d35c', '#fff4e0', '#c78ad6']], [cil(0.015, 0.02, 0.4, 4).translate(0, 0.2, 0), T.capim]], perto, [0.8, 1.5]);

  // ovelhas e nuvens
  const ovelhas = [[-20, -6], [-18, -7.4], [-22, -8], [14, 9.5], [16, 11], [-31, -6], [26, -6], [28, -7.5]].map(([x, z], i) => {
    const g = grupoEm(x, z, entre(0, 6)); g.scale.setScalar(0.8);
    const c = poe(g, bola(0.62), T.la, 0, 0.75, 0); c.scale.set(1.3, 0.95, 1); poe(g, bola(0.28, 0), T.escuro, 0.86, 0.95, 0);
    for (const [a, b] of [[0.4, 0.25], [0.4, -0.25], [-0.4, 0.25], [-0.4, -0.25]]) poe(g, caixa(0.12, 0.5, 0.12), T.escuro, a, 0.2, b);
    return { g, y: g.position.y, f: i * 1.7 };
  });
  const nuvens = Array.from({ length: 11 }, (_, i) => {
    const g = new THREE.Group(); g.position.set(-95 + i * 18, entre(17, 23), entre(-46, -30)); cena.add(g);
    for (let k = 0; k < 4; k++) { const m = poe(g, bola(entre(1.1, 2)), T.nuvem, k * 1.8 - 2.7, entre(-0.3, 0.4), entre(-0.5, 0.5), false); m.scale.y = 0.6; m.receiveShadow = false; }
    return g;
  });

  // casas do caminho: uma pedra e um lampião por fala
  const casas = [], postes = [];
  function montarCasas(falas) {
    falas.slice(0, 3).forEach((n, e) => {
      for (let k = 0; k <= n; k++) {
        if (e && !k) continue;
        const t = lerp(PARADAS[e], PARADAS[e + 1], k / n), p = naTrilha(t), fim = k === n;
        const mat = new THREE.MeshLambertMaterial({ color: '#c8a774', emissive: '#ff9a3d', emissiveIntensity: 0, flatShading: true });
        poe(cena, cil(fim ? 1.25 : 0.72, fim ? 1.35 : 0.82, 0.16, 12), mat, p.x, p.y + 0.12, p.z, false);
        casas.push({ mat, t, luz: 0 });
        if (e === 2 && fim) continue;
        const lado = casas.length % 2 ? 2.25 : -2.25, q = naTrilha(t, lado);
        poe(cena, cil(0.07, 0.1, 1.9, 6), T.madeira, q.x, q.y + 0.9, q.z);
        const vidro = new THREE.MeshLambertMaterial({ color: '#8a6a4a', emissive: '#ffc56b', emissiveIntensity: 0 });
        poe(cena, caixa(0.34, 0.44, 0.34), vidro, q.x, q.y + 2, q.z, false); poe(cena, new THREE.ConeGeometry(0.34, 0.26, 4), T.escuro, q.x, q.y + 2.34, q.z, false);
        const h = halo(3.4); h.position.set(q.x, q.y + 2, q.z); cena.add(h);
        postes.push({ vidro, h, t, luz: 0 });
      }
    });
  }

  // partículas do tempo: chuva, folhas ao vento, borboletas, vaga-lumes e poeira dos passos
  const clima = [0, 0, 0, 0];
  const N_CHUVA = 2000, chuva = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: N_CHUVA }, () => { const x = entre(-38, 38), y = entre(0, 18), z = entre(-26, 30); return [x, y, z, x + 0.07, y + 0.75, z]; }).flat(), 3)), new THREE.ShaderMaterial({
    uniforms: { f: { value: 0 }, t: brisa.t }, transparent: true, depthWrite: false,
    vertexShader: 'uniform float t; void main(){ vec3 p = position; float b = p.y - mod(p.y, .751); p.y = mod(p.y - t * 17., 18.); p.x += p.y * .08; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float f; void main(){ gl_FragColor = vec4(.82, .88, 1., f * .6); }',
  }));
  chuva.frustumCulled = false; cena.add(chuva);
  const bando = (n, geo, mat, mover) => {
    const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), sem = Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()]);
    m.frustumCulled = false; cena.add(m);
    return f => { sem.forEach((q, i) => { mover(o, q, i / n < f, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; m.visible = f > 0.01; };
  };
  const folhas = bando(90, new THREE.CircleGeometry(0.13, 4), tinta('#c98a3a', { side: THREE.DoubleSide }), (o, q, vivo) => {
    const x = ((q[0] * 76 + tempo * (6 + q[1] * 5)) % 76) - 38;
    o.position.set(olhar.x + x, 0.8 + q[2] * 6 + Math.sin(tempo * 2 + q[3] * 9) * 0.7, olhar.z + (q[3] - 0.5) * 26); o.rotation.set(tempo * 3 + q[1] * 9, tempo * 2 + q[2] * 9, 0); o.scale.setScalar(vivo ? 1 : 0);
  });
  const asas = new THREE.BufferGeometry(); asas.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.26, 0.1, 0.16, 0, 0, -0.12, 0.26, 0.1, 0.16, 0.22, 0.1, -0.16, 0, 0, -0.12, -0.26, 0.1, 0.16, 0, 0, 0.12, 0, 0, -0.12, -0.22, 0.1, -0.16, -0.26, 0.1, 0.16], 3)); asas.computeVertexNormals();
  const borboletas = bando(26, asas, new THREE.MeshBasicMaterial({ color: '#ffd05e', side: THREE.DoubleSide }), (o, q, vivo) => {
    const a = tempo * (0.35 + q[0] * 0.4) + q[1] * 40;
    o.position.set(olhar.x + (q[0] - 0.5) * 22 + Math.sin(a) * 2.4, 1.2 + q[2] * 2.6 + Math.sin(a * 3.1) * 0.5, olhar.z + (q[3] - 0.5) * 12 + Math.cos(a * 1.3) * 2); o.rotation.set(0, a, 0); o.scale.set(vivo ? 0.35 + Math.abs(Math.sin(tempo * 11 + q[1] * 9)) : 0, vivo ? 1.2 : 0, vivo ? 1.2 : 0);
  });
  const vagalumes = bando(70, new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 0.7), fog: false }), (o, q, vivo) => {
    const a = tempo * 0.4 + q[1] * 50;
    o.position.set(olhar.x + (q[0] - 0.5) * 40 + Math.sin(a) * 2, olhar.y + 0.8 + q[2] * 3 + Math.sin(a * 1.7) * 0.6, olhar.z - 2 + (q[3] - 0.5) * 24); o.scale.setScalar(vivo ? Math.max(0, Math.sin(tempo * 1.6 + q[2] * 30)) : 0);
  });
  const passaros = bando(9, asas, new THREE.MeshBasicMaterial({ color: '#3b2f45', side: THREE.DoubleSide }), (o, q, vivo, i) => {
    const x = ((tempo * 5 + 40) % 200) - 100, l = i % 2 ? 1 : -1, n = Math.ceil(i / 2);
    o.position.set(x - n * 1.5, 15 + Math.sin(tempo + i) * 0.3, -20 + l * n * 1.2); o.rotation.set(0, Math.PI / 2, 0); o.scale.set(vivo ? 1.6 + Math.sin(tempo * 8 + i) * 1.2 : 0, vivo ? 3 : 0, vivo ? 2.4 : 0);
  });
  const po = Array.from({ length: 46 }, () => ({ p: V(0, -50, 0), v: 0 })); let proxPo = 0;
  const poeira = bando(46, bola(0.2, 0), tinta('#f3dcae', { transparent: true, opacity: 0.55, depthWrite: false }), (o, q, vivo, i) => { const x = po[i]; o.position.copy(x.p); o.position.y += (1 - x.v) * 0.5; o.scale.setScalar(x.v > 0 ? 0.35 + (1 - x.v) * 1.1 - Math.max(0, 0.75 - x.v) * 0.9 : 0); });
  const levantarPo = p => { const x = po[proxPo++ % po.length]; x.p.set(p.x + entre(-0.25, 0.25), p.y + 0.1, p.z + entre(-0.25, 0.25)); x.v = 1; };

  // lanternas do final: uma por pessoa, subindo da frente de Jerusalém
  const lanternas = Array.from({ length: 12 }, (_, i) => {
    const g = new THREE.Group(), papel = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.8, 0.32), fog: false });
    g.add(new THREE.Mesh(cil(0.62, 0.42, 1.15, 10), papel), halo(5.5)); g.children[1].material.opacity = 0.75; g.visible = false; cena.add(g);
    return { g, i };
  });
  const lua = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 16), new THREE.MeshBasicMaterial({ color: '#f4ecd2', fog: false, transparent: true, opacity: 0 })); lua.position.set(14, 33, -120); cena.add(lua);

  // clarão e pão partido
  const anel = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.5, 0.8), transparent: true, opacity: 0, fog: false })); cena.add(anel);
  let brilhoPao = 0;

  // estrelas
  const estrelas = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 420 }, () => [entre(-1, 1), entre(0.45, 1), 0.99995]).flat(), 3)), new THREE.ShaderMaterial({
    uniforms: { f: { value: 0 }, t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float t; varying float b; void main(){ b = .5 + .5 * sin(t * 1.3 + position.x * 90.); gl_Position = vec4(position, 1.); gl_PointSize = 1.5 + 2. * fract(position.x * 37.); }',
    fragmentShader: 'uniform float f; varying float b; void main(){ gl_FragColor = vec4(vec3(1., .95, .85) * f * (.35 + .5 * b), 1.); }',
  }));
  estrelas.frustumCulled = false; estrelas.renderOrder = -9; cena.add(estrelas);

  // luz do sol ou da lua
  const sol = new THREE.DirectionalLight('#fff', 3); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 1, far: 160 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05;
  const amb = new THREE.HemisphereLight('#fff', '#a86', 1.2); cena.add(sol, sol.target, amb);

  // o companheiro de caminhada: só uma luz, sem rosto
  const companheiro = new THREE.Group(), auraC = halo(4.2), luzC = new THREE.PointLight('#ffd694', 0, 12, 1.5);
  const nucleoC = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff2cf', transparent: true, opacity: 0 }));
  companheiro.add(auraC, nucleoC, luzC); cena.add(companheiro); companheiro.position.copy(naTrilha(0));

  // ---------- peões ----------
  const peoes = new Map();
  const geoP = {
    tunica: cil(0.3, 0.72, 1.35, 12).translate(0, 0.78, 0), manto: cil(0.36, 0.62, 0.72, 12).translate(0, 1.16, 0), faixa: cil(0.45, 0.5, 0.14, 12).translate(0, 0.84, 0),
    braco: cil(0.1, 0.15, 0.72, 7).translate(0, -0.32, 0), mao: bola(0.12).translate(0, -0.7, 0), pe: new THREE.SphereGeometry(0.17, 8, 6).scale(0.8, 0.6, 1.35), cajado: cil(0.045, 0.055, 2.3, 6).translate(0, 0.35, 0),
    foto: new THREE.CircleGeometry(0.92, 40), aro: new THREE.TorusGeometry(0.97, 0.12, 10, 40), verso: new THREE.CircleGeometry(0.98, 30),
  };
  const linho = tinta('#f1e2c4'), pele = tinta('#c98f63');
  function criarPeao(x, img, i) {
    const g = new THREE.Group(), corpo = new THREE.Group(), cor = new THREE.Color(x.cor), mat = tinta(cor), escura = tinta(cor.clone().multiplyScalar(0.55));
    const peca = (pai, geo, m, px = 0, py = 0, pz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.castShadow = true; pai.add(q); return q; };
    g.add(corpo);
    peca(corpo, geoP.tunica, i % 2 ? linho : mat); peca(corpo, geoP.manto, i % 2 ? mat : linho); peca(corpo, geoP.faixa, escura);
    const membros = [-1, 1].map(l => { const b = new THREE.Group(); b.position.set(l * 0.4, 1.42, 0); b.rotation.z = l * 0.34; corpo.add(b); peca(b, geoP.braco, i % 2 ? mat : linho); peca(b, geoP.mao, pele); return b; });
    if (i % 3 === 0) peca(membros[1], geoP.cajado, T.madeira, 0.02, -0.75, 0.12);
    const pes = [-1, 1].map(l => peca(corpo, geoP.pe, T.madeira, l * 0.22, 0.12, 0.2));
    const placa = new THREE.Group(); placa.position.y = 2.42; g.add(placa);
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const foto = new THREE.Mesh(geoP.foto, new THREE.MeshBasicMaterial({ map: tex, fog: false })); foto.position.z = 0.03;
    const matAro = new THREE.MeshBasicMaterial({ color: cor, fog: false }), aro = new THREE.Mesh(geoP.aro, matAro); aro.castShadow = true;
    placa.add(new THREE.Mesh(geoP.verso, matAro), foto, aro);
    const h = halo(5); h.position.z = -0.3; placa.add(h);
    if (img.complete && img.naturalWidth) tex.needsUpdate = true; else img.addEventListener('load', () => (tex.needsUpdate = true));
    cena.add(g); g.scale.setScalar(0.01);
    return { g, corpo, membros, pes, placa, h, tex, img, pos: naTrilha(0), salto: 0, passo: rnd() * 6, tam: 0, rumo: 0, anda: 0, batida: 0 };
  }

  // Brilho suave nas luzes. Se o computador não acompanhar, a qualidade cai sozinha.
  const composer = new THREE.EffectComposer(render);
  composer.renderTarget1.samples = composer.renderTarget2.samples = 4;
  const passe = new THREE.RenderPass(cena, camera); composer.addPass(passe);
  let filme = null, tFilme = -1; // cena do pão em tela cheia; -1 = fora do ar
  composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.32, 0.55, 0.92)); composer.addPass(new THREE.OutputPass());
  let nivel = 0, conta = 0, desdeQ = performance.now();
  function medirFluidez(agora) {
    conta++;
    if (agora - desdeQ < 4000) return;
    const fps = (conta * 1000) / (agora - desdeQ); conta = 0; desdeQ = agora;
    if (document.hidden || fps > 38 || fps < 8 || nivel > 2) return;
    nivel++; // 1: sem brilho, 2: menos resolução, 3: sem sombras
    if (nivel === 2) { render.setPixelRatio(1); medir(); }
    if (nivel === 3) sol.castShadow = false;
  }

  // ---------- alvo da animação ----------
  let planoAtual, tPlano = 0;
  const alvo = { tipo: 'sala', plano: null, etapa: 0, t: PARADAS[0], acesos: [], dia: 0, comp: false, lista: [], vez: [], donos: [], fila: false, local: 0, fala: 0, corrida: null, ceu: [0, 0, 0, 0], segurando: 0, partido: false };
  let frente = PARADAS[0], longe = PARADAS[0], visao = false, giro = 0, inclina = 0, zoom = 1, arrasto = null, larg = 1, alt = 1, tempo = 0, noite = 0;
  const olhar = naTrilha(0.03), cam = { dist: 24, inc: 0.6, y: 0, x: 0 };

  function medir() {
    larg = innerWidth; alt = innerHeight; render.setSize(larg, alt, false); composer.setPixelRatio(render.getPixelRatio()); composer.setSize(larg, alt);
    camera.aspect = larg / alt; camera.updateProjectionMatrix();
  }
  addEventListener('resize', medir); medir();
  tela.addEventListener('pointerdown', e => { arrasto = [e.clientX, e.clientY, giro, inclina]; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', e => {
    if (!arrasto) return;
    giro = clamp(arrasto[2] - (e.clientX - arrasto[0]) * 0.004, -1.1, 1.1);
    inclina = clamp(arrasto[3] + (e.clientY - arrasto[1]) * 0.003, -0.35, 0.6);
  });
  tela.addEventListener('pointerup', () => (arrasto = null));
  tela.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (1 + e.deltaY * 0.001), 0.55, 1.8); }, { passive: false });
  tela.addEventListener('dblclick', () => { giro = inclina = 0; zoom = 1; });

  // onde cada peão deve estar agora
  function lugar(i, id) {
    const { tipo, donos, local: etapa } = alvo, n = alvo.lista.length;
    if (tipo === 'ramos') {
      const r = donos.findIndex((d, k) => d.includes(id) && !alvo.acesos.includes(k)), q = r < 0 ? donos.findIndex(d => d.includes(id)) : r;
      if (q >= 0) { const j = donos[q].indexOf(id); return PERGAMINHOS[q].clone().add(V((j - (donos[q].length - 1) / 2) * 1.5, 0, 2.7 + 0.8 * (j % 2))); }
    }
    // Fila em zigue-zague, para o peão da frente nunca tampar o de trás.
    if (tipo === 'sala') return naTrilha(0.172 - i * 2.55 / COMP, i % 2 ? 0.9 : -0.9);
    if (alvo.corrida) return naTrilha(lerp(0.97, PARADAS[4] + 0.05, alvo.corrida[id] || 0) + (i * 0.5) / COMP, (i / Math.max(1, n - 1) - 0.5) * 2.6);
    if (alvo.fila) return naTrilha(frente - (i * 2.55) / COMP, i % 2 ? 0.9 : -0.9);
    if (etapa === 2) {
      // Meia-lua na frente da mesa, aberta o bastante para nenhum rosto tampar outro.
      const u = clamp(2.5 + (i - (n - 1) / 2) * Math.min(1, 5 / Math.max(1, n - 1)), 0, 5), q = Math.min(4, u | 0), [a, b] = [ASSENTOS[q], ASSENTOS[q + 1]];
      return V(MESA.x + lerp(a[0], b[0], u - q), 0, MESA.z + lerp(a[1], b[1], u - q));
    }
    const meio = (n - 1) / 2, passo = Math.min(2.9, 16 / n);
    return ESTACOES[etapa].clone().add(V((i - meio) * passo, 0, 1.1 - 0.09 * (i - meio) ** 2 + (n > 5 && i % 2 ? -1.3 : 0)));
  }

  let antes = performance.now();
  function quadro(dt, desenhar = true) {
    const k = r => 1 - Math.exp(-dt * r);
    tempo += dt;
    frente += clamp(alvo.t - frente, -dt * 0.075, dt * 0.075);
    for (let i = 0; i < 4; i++) clima[i] = lerp(clima[i], alvo.ceu[i], k(0.8));
    const [paz, nevoa, vento, agua] = clima, cinza = Math.min(1, agua * 1.3 + nevoa * 0.5);
    brisa.t.value = calmo ? 0 : tempo; brisa.v.value = 0.35 + vento * 2.2;
    longe = alvo.etapa < 3 ? frente : 1; // na volta, o caminho já está todo aceso
    const fim = alvo.tipo === 'fim', d = DIAS[alvo.dia];
    ceuU.alto.value.lerp(d.alto, k(0.5)); ceuU.baixo.value.lerp(d.baixo, k(0.5)); cena.fog.color.copy(ceuU.baixo.value).lerp(CINZA, cinza * 0.7);
    ceu.material.uniforms.cinza.value = cinza * 0.7;
    sol.color.lerp(d.sol, k(0.5)); sol.intensity = lerp(sol.intensity, d.fs * (1 - cinza * 0.62 + paz * 0.12), k(0.5));
    amb.color.lerp(d.amb, k(0.5)); amb.groundColor.lerp(d.chao, k(0.5)); amb.intensity = lerp(amb.intensity, d.fa, k(0.5));
    noite = lerp(noite, d.noite, k(0.5));
    estrelas.material.uniforms.f.value = Math.max(0, noite - 0.3); estrelas.material.uniforms.t.value = tempo;
    T.nuvem.opacity = 0.9 - noite * 0.65; janela.emissiveIntensity = noite * 1.6;
    luzMesa.intensity = lerp(luzMesa.intensity, noite > 0.5 ? ((alvo.etapa === 2 ? 10 : 6) + (alvo.tipo === 'pao' ? alvo.segurando * 8 : 0) + brilhoPao * 40) * (1 + 0.05 * Math.sin(tempo * 7)) : 0, k(1));

    for (const c of casas) { c.luz = lerp(c.luz, c.t <= longe + 0.004 ? 1 : 0, k(3)); c.mat.emissiveIntensity = c.luz * (0.45 + noite * 0.3); }
    for (const p of postes) { p.luz = lerp(p.luz, p.t <= longe + 0.004 ? 1 : 0, k(3)); p.vidro.emissiveIntensity = p.luz * 1.7; p.h.material.opacity = p.luz * (0.28 + noite * 0.5); }
    pergaminhos.forEach((p, i) => {
      const on = fim || alvo.etapa > 1 || (alvo.etapa === 1 && (alvo.tipo === 'conversar' || (alvo.tipo === 'ramos' && alvo.acesos.includes(i))));
      p.luz = lerp(p.luz, on ? 1 : 0, k(1.8)); p.papel.emissiveIntensity = p.luz * 0.75; p.raio.material.uniforms.f.value = p.luz * (0.72 + 0.1 * Math.sin(tempo * 2 + i));
    });
    chuva.position.set(olhar.x, olhar.y - 1, olhar.z); chuva.material.uniforms.f.value = Math.min(1, agua * 1.6); chuva.visible = agua > 0.02;
    folhas(Math.min(1, vento * 1.5)); borboletas(alvo.etapa === 0 ? Math.min(1, 0.25 + paz * 1.2 - agua) : 0); vagalumes(noite > 0.5 ? noite : 0); passaros(noite < 0.2 && agua < 0.1 ? 1 : 0);
    for (const x of po) x.v = Math.max(0, x.v - dt * 1.5); poeira(1);
    lua.material.opacity = noite;
    for (const { g, i } of lanternas) {
      g.visible = fim && i < alvo.lista.length; if (!g.visible) { g.userData.h = -i * 1.1; continue; }
      const h = (g.userData.h = (g.userData.h ?? 0) + dt * 1.15), b = ESTACOES[3];
      g.position.set(b.x + (i - alvo.lista.length / 2) * 3.4 + Math.sin(tempo * 0.5 + i) * 0.8, b.y + 1 + Math.min(Math.max(0, h), 11 + (i % 4) * 2.2), b.z - 2 - (i % 3) * 2.5); g.scale.setScalar(clamp(h, 0, 1) * 1.9);
    }
    brilhoPao = Math.max(0, brilhoPao - dt * 0.55);
    anel.position.set(MESA.x, MESA.y + 1.3, MESA.z); anel.scale.setScalar(1 + (1 - brilhoPao) * 11); anel.material.opacity = brilhoPao; anel.visible = brilhoPao > 0.01;
    const abre = alvo.partido ? 0.42 : alvo.segurando * 0.03;
    paes.forEach((m, i) => { const l = i ? -1 : 1; m.position.x = lerp(m.position.x, l * abre, k(6)); m.rotation.z = lerp(m.rotation.z, alvo.partido ? -l * 0.35 : 0, k(6)); m.position.y = 1.2 + (alvo.tipo === 'pao' ? 0.25 + alvo.segurando * 0.5 + Math.sin(tempo * 2) * 0.04 : 0); });
    fogueira.scale.set(1 + Math.sin(tempo * 9) * 0.12, 1 + Math.sin(tempo * 13) * 0.2, 1); fogueira.userData.h.material.opacity = 0.2 + noite * 0.7;
    if (!calmo) {
      for (const o of ovelhas) o.g.position.y = o.y + Math.max(0, Math.sin(tempo * 1.1 + o.f) - 0.93) * 4;
      nuvens.forEach((n, i) => { n.position.x += dt * (0.25 + i * 0.03); if (n.position.x > 105) n.position.x = -105; });
    }

    // peões andam aos pulinhos até o seu lugar
    camera.updateMatrixWorld();
    alvo.lista.forEach((x, i) => {
      const p = peoes.get(x.id); if (!p) return;
      const q = lugar(i, x.id), dx = q.x - p.pos.x, dz = q.z - p.pos.z, dd = Math.hypot(dx, dz), v = Math.min(dd, dt * Math.max(alvo.corrida ? 6 : 3.4, dd * (alvo.corrida ? 3 : 1.3)));
      if (dd > 0.02) { p.pos.x += (dx / dd) * v; p.pos.z += (dz / dd) * v; }
      const anda = dd > 0.12, vez = alvo.vez.includes(x.id);
      p.anda = lerp(p.anda, anda ? 1 : 0, k(8)); p.passo += dt * (alvo.corrida ? 14 : 9);
      if (anda && !calmo && Math.floor(p.passo / Math.PI) !== p.batida) { p.batida = Math.floor(p.passo / Math.PI); levantarPo(p.pos); } p.salto = Math.max(0, p.salto - dt * 1.1);
      const piso = Math.hypot(p.pos.x - MESA.x, p.pos.z - MESA.z) < 7.6 ? Math.max(MESA.y, altura(p.pos.x, p.pos.z)) : altura(p.pos.x, p.pos.z);
      p.pos.y = lerp(p.pos.y, piso, k(9));
      const pulo = (anda && !calmo ? Math.abs(Math.sin(p.passo)) * 0.26 : 0) + (p.salto > 0 ? Math.abs(Math.sin(p.salto * Math.PI * 2)) * 1.5 : 0);
      p.g.position.set(p.pos.x, p.pos.y + 0.1 + pulo, p.pos.z);
      p.tam = lerp(p.tam, vez ? 1.28 : 1, k(4)); p.g.scale.setScalar(p.tam * (visao ? 2 : 1.16));
      // corpo virado para onde anda; parado, virado para a câmera
      const rumo = anda ? Math.atan2(dx, dz) : Math.atan2(camera.position.x - p.pos.x, camera.position.z - p.pos.z), giraR = Math.atan2(Math.sin(rumo - p.rumo), Math.cos(rumo - p.rumo));
      p.rumo += giraR * k(6); p.corpo.rotation.y = p.rumo; p.corpo.rotation.x = p.anda * (alvo.corrida ? 0.22 : 0.08);
      const b = calmo ? 0 : Math.sin(p.passo) * p.anda * (alvo.corrida ? 1 : 0.6), ergue = vez || p.salto > 0 ? 1 : 0;
      p.erg = lerp(p.erg || 0, ergue, k(6));
      p.membros[0].rotation.x = b - p.erg * 0.9; p.membros[1].rotation.x = -b - p.erg * 0.9;
      p.pes[0].position.z = 0.2 - b * 0.3; p.pes[1].position.z = 0.2 + b * 0.3;
      p.placa.quaternion.copy(camera.quaternion); p.placa.rotation.z += anda && !calmo ? Math.sin(p.passo) * 0.07 : 0;
      p.h.material.opacity = lerp(p.h.material.opacity, vez ? 0.95 : fim ? 0.55 : 0, k(4));
    });

    // companheiro
    const c = alvo.fila ? naTrilha(Math.min(1, frente + 2.6 / COMP)) : alvo.local === 2 ? MESA.clone().add(V(0, 0.5, -2)) : ESTACOES[alvo.local].clone().add(alvo.local === 3 ? V(0.6, 2.6, -1.4) : V(Math.min(alvo.lista.length, 5) * 1.2 + 1.5, 0, 0.6));
    companheiro.position.lerp(V(c.x, c.y + 2 + Math.sin(tempo * 1.4) * 0.16, c.z), k(1.6));
    const op = alvo.comp ? 1 : 0, manso = alvo.local === 2 ? 0.25 : 1; nucleoC.material.opacity = lerp(nucleoC.material.opacity, op, k(1.4)); auraC.material.opacity = nucleoC.material.opacity * (0.6 + noite * 0.3) * (manso < 1 ? 0.45 : 1); luzC.intensity = nucleoC.material.opacity * (4 + noite * 8) * manso;

    // câmera
    const geral = visao || fim, emPe = larg < alt;
    let foco, dist, inc, ang = 0;
    const n6 = Math.min(6, alvo.lista.length), leitor = peoes.get(alvo.vez[0]);
    if (geral) { foco = fim && !visao ? ESTACOES[3].clone().add(V(6, 6, -2)) : V(0, 0, -6); dist = fim && !visao ? 54 : 106; inc = fim && !visao ? 0.2 : 0.62; }
    else if (alvo.plano) {
      // Abertura: cada plano começa num enquadramento e segue se movendo devagar.
      if (planoAtual !== alvo.plano) { planoAtual = alvo.plano; tPlano = 0; }
      const t = calmo ? 0 : (tPlano += dt), q = Math.min(1, t / 12);
      [foco, dist, inc, ang] = {
        mapa: () => [V(0, 0, -6), 100 - q * 8, 0.5, -0.12 + q * 0.2],
        cidade: () => [V(-49, 2, -7), 46 - q * 12, 0.36 + q * 0.06, 0.45 - q * 0.5],
        estrada: () => [naTrilha(0.12 + q * 0.24).add(V(0, 1, -1)), 38, 0.4, -0.35 + q * 0.3],
        companhia: () => [naTrilha(0.13 + q * 0.05).add(V(0, 1.2, 0)), 26, 0.3, 0.25],
        escrituras: () => [ESTACOES[1].clone().add(V(0.9, 1.4, -4)), 32 - q * 6, 0.3, 0.3 - q * 0.3],
        mesa: () => [MESA.clone().add(V(0, 1.4, -0.6)), 26 - q * 12, 0.36, 0.2 - q * 0.2],
        noite: () => [naTrilha(0.92 - q * 0.6).add(V(0, 1, 0)), 46, 0.42, -0.3],
        grupo: () => [naTrilha(0.12).add(V(0, 1.4, 0)), 30 - q * 7, 0.36, 0.1 + q * 0.15],
      }[alvo.plano]();
    }
    else if (alvo.tipo === 'sala') { foco = naTrilha(0.11); dist = 36; inc = 0.42; }
    else if (alvo.corrida) {
      const xs = Object.values(alvo.corrida), min = Math.min(...xs), max = Math.max(...xs), tt = x => lerp(0.97, PARADAS[4] + 0.05, x);
      foco = naTrilha(tt((min + max) / 2)).add(V(0, 1, 0)); dist = 30 + (max - min) * 58; inc = 0.4; ang = -0.3;
    }
    else {
      // Enquadramento de base de cada lugar
      if (alvo.fila) { foco = naTrilha(frente + 0.02 - n6 * 0.95 / COMP).add(V(0, 1.1, 0)); dist = 33; inc = 0.48; }
      else if (alvo.local === 1) { foco = ESTACOES[1].clone().add(V(0.9 + (alvo.tipo === 'ramos' ? (alvo.acesos.length - 2.5) * 0.7 : 0), 1, -3.4)); dist = 36; inc = 0.42; }
      else if (alvo.local === 2) { foco = MESA.clone().add(V(0, 1, 0)); dist = alvo.tipo === 'pao' ? 20 : 27; inc = alvo.tipo === 'pao' ? 0.58 : 0.48; }
      else { foco = ESTACOES[alvo.local].clone().add(V(0.3, 0.6, -1)); dist = 31; inc = 0.48; }
      // Planos de cinema: a cada fala a câmera muda de lugar, como num filme.
      const plano = alvo.tipo === 'ler' ? [0, 1, 2, 1, 3][(alvo.fala + alvo.etapa) % 5] : alvo.tipo === 'ramos' ? 1 : 0;
      if (plano === 1 && leitor) { foco = leitor.pos.clone().lerp(foco, 0.55).add(V(0, 1.1, 0)); dist = alvo.tipo === 'ramos' ? 30 : 25; inc = 0.36; ang = alvo.local === 2 ? 0.1 : 0.32; }
      if (plano === 2) { dist *= 0.95; inc = 0.27; ang = alvo.local === 2 ? -0.15 : -0.5; }
      if (plano === 3) { dist *= 1.4; inc = 0.66; ang = 0.22; }
    }
    const naSala = alvo.tipo === 'sala' && !alvo.plano;
    cam.ang = lerp(cam.ang || 0, ang, k(1.1));
    olhar.lerp(foco, k(1.3)); cam.dist = lerp(cam.dist, dist * (emPe ? 1.45 : 1) * zoom, k(1.2)); cam.inc = lerp(cam.inc, inc, k(1.2));
    cam.x = lerp(cam.x, naSala && !emPe ? 0.19 : 0, k(1.5)); cam.y = lerp(cam.y, naSala ? (emPe ? 0.2 : 0) : 0.085, k(1.5));
    const g = cam.ang + giro + (calmo ? 0 : Math.sin(tempo * 0.12) * 0.05), n = clamp(cam.inc + inclina, 0.16, 1.3);
    camera.position.set(olhar.x + Math.sin(g) * Math.cos(n) * cam.dist, olhar.y + 1 + Math.sin(n) * cam.dist, olhar.z + Math.cos(g) * Math.cos(n) * cam.dist);
    camera.lookAt(olhar.x, olhar.y + 1, olhar.z);
    camera.setViewOffset(larg, alt, -larg * cam.x, alt * cam.y, larg, alt);
    cena.fog.near = lerp(cam.dist + 34, cam.dist - 4, Math.min(1, nevoa * 1.5)); cena.fog.far = lerp(cam.dist + 115, cam.dist + 34, Math.min(1, nevoa * 1.5));
    sol.target.position.copy(olhar); sol.position.copy(olhar).add(d.dir.clone().multiplyScalar(3));
    const meia = Math.max(34, Math.min(72, cam.dist * 1.05)) | 0; if (sol.shadow.camera.right !== meia) { Object.assign(sol.shadow.camera, { left: -meia, right: meia, top: meia * 0.85, bottom: -meia * 0.85 }); sol.shadow.camera.updateProjectionMatrix(); }
    if (tFilme >= 0) {
      tFilme += dt;
      if (tFilme > DURACAO + 1) tFilme = -1; // segurança: quem encerra é o mapa.js
    }
    if (!desenhar) return;
    if (tFilme >= 0) {
      filme.mover(tFilme, larg, alt); passe.scene = filme.cena; passe.camera = filme.camera;
      if (nivel < 1) composer.render(); else render.render(filme.cena, filme.camera);
      return;
    }
    passe.scene = cena; passe.camera = camera;
    camera.updateMatrixWorld(); if (nivel < 1) composer.render(); else render.render(cena, camera);
    const projetar = p => { const v = p.clone().project(camera); return { x: (v.x * 0.5 + 0.5) * larg, y: (-v.y * 0.5 + 0.5) * alt, visivel: v.z < 1 }; };
    aoProjetar({
      peoes: [...peoes].map(([id, p]) => { const b = p.g.position.clone(), s = p.g.scale.x; return [id, projetar(b.clone().add(V(0, 0.95 * s, 0.6))), projetar(b.add(V(0, 3.75 * s, 0)))]; }),
      estacoes: ESTACOES.map((p, i) => projetar(p.clone().add(V(i === 2 ? 3 : 0, [5, 6.6, 6.4, 8][i], [-4, -7, -4, -6][i])))),
      pergaminhos: PERGAMINHOS.map(p => projetar(p.clone().add(V(0, 4.5, 0)))), geral,
    });
  }
  let rodando = true;
  (function laco(agora = performance.now()) {
    if (rodando) { quadro(Math.min((agora - antes) / 1000, 0.1)); requestAnimationFrame(laco); medirFluidez(agora); }
    antes = agora;
  })();

  return {
    montarCasas,
    congelar: seg => { rodando = false; for (let i = 0; i < seg * 20; i++) quadro(0.05, false); quadro(0.016); },
    prepararFilme: () => { filme ??= criarCenaPao(halo); },
    rodarFilme: () => { filme ??= criarCenaPao(halo); tFilme = 0; },
    pararFilme: () => { tFilme = -1; },
    clarao: () => { brilhoPao = 1; for (const p of peoes.values()) p.salto = 1; },
    alternarVisao: () => (visao = !visao),
    pular: id => { const p = peoes.get(id); if (p) p.salto = 1; },
    atualizar(novo) {
      Object.assign(alvo, novo);
      const { tipo, etapa, progresso } = alvo;
      alvo.t = tipo === 'sala' ? PARADAS[0] : etapa > 2 ? 1 : lerp(PARADAS[etapa], PARADAS[etapa + 1], progresso);
      alvo.dia = tipo === 'fim' ? 3 : { escrituras: 1, mesa: 2, noite: 3 }[alvo.plano] ?? Math.min(etapa, 3);
      for (const [id, p] of peoes) if (!alvo.lista.some(x => x.id === id)) { cena.remove(p.g); p.tex.dispose(); peoes.delete(id); }
      alvo.lista.forEach((x, i) => {
        const img = alvo.imagens[x.id], p = peoes.get(x.id);
        if (p && p.img === img) return;
        const n = criarPeao(x, img, i);
        if (p) { n.pos = p.pos; cena.remove(p.g); p.tex.dispose(); } else { n.pos = lugar(i, x.id); n.salto = 1; }
        peoes.set(x.id, n);
      });
    },
  };
}
