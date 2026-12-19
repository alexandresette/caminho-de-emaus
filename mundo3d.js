// O mundo do jogo: a estrada de Jerusalém a Emaús em maquete 3D, com um peão de foto por pessoa.
import * as THREE from './vendor/three.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, smoothstep } = THREE.MathUtils;
let semente = 11;
const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
const entre = (a, b) => a + rnd() * (b - a);

// ---------- estrada e relevo ----------
const TRILHA = new THREE.CatmullRomCurve3([
  V(-31, 0, -3), V(-25, 0, 1.5), V(-18, 0, 5), V(-10, 0, 2.5), V(-5, 0, -3), V(2, 0, -5.5), V(9, 0, -2.5), V(15, 0, 4), V(22, 0, 5), V(28, 0, 0.5),
]);
const AMOSTRAS = TRILHA.getSpacedPoints(240);
const PARADAS = [0.12, 0.36, 0.64, 1, 0.2]; // a última etapa é a volta para Jerusalém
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
  const fundo = smoothstep(-z, 9, 34) * (7 + 4 * Math.sin(x * 0.13) + 2 * Math.sin(x * 0.31 + 2));
  return base(x, z) + smoothstep(d, 3.5, 10) * Math.max(0, morro) + fundo;
};
const naTrilha = (t, lado = 0) => {
  const u = clamp(t, 0, 1), p = TRILHA.getPointAt(u), g = TRILHA.getTangentAt(u);
  p.x += -g.z * lado; p.z += g.x * lado; p.y = base(p.x, p.z);
  return p;
};
const ESTACOES = PARADAS.slice(1).map(t => naTrilha(t));
const PERGAMINHOS = [0, 1, 2, 3, 4, 5].map(i => {
  const o = V((i - 2.5) * 2.9 + 0.9, 0, -5.6 - 0.22 * (2.5 - Math.abs(i - 2.5)) ** 1.5);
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

  const tinta = (cor, extra) => new THREE.MeshLambertMaterial({ color: cor, flatShading: true, ...extra });
  const T = {
    pedra: tinta('#e6cfa4'), pedraEsc: tinta('#c9a877'), cal: tinta('#f4e6cb'), telha: tinta('#b9603f'), ouro: tinta('#e9b44c'),
    madeira: tinta('#7a4f33'), oliva: tinta('#7d8f4b'), olivaCl: tinta('#9aa65a'), cipreste: tinta('#48633f'), la: tinta('#fbf4e6'), escuro: tinta('#3b2a35'),
    pao: tinta('#d99a4e'), nuvem: tinta('#fff6ea', { transparent: true, opacity: 0.9 }), porta: tinta('#5b3a2c'),
  };
  const janela = new THREE.MeshLambertMaterial({ color: '#4a3550', emissive: '#ffb04d', emissiveIntensity: 0 });
  const poe = (pai, geo, mat, x, y, z, sombra = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sombra; m.receiveShadow = true; pai.add(m); return m;
  };
  const caixa = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const cil = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
  const bola = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
  const grupoEm = (x, z, giro = 0) => { const g = new THREE.Group(); g.position.set(x, altura(x, z), z); g.rotation.y = giro; cena.add(g); return g; };

  // céu
  const ceuU = { alto: { value: DIAS[0].alto.clone() }, baixo: { value: DIAS[0].baixo.clone() } };
  const ceu = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: ceuU, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'varying float y; void main(){ y = uv.y; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `uniform vec3 alto, baixo; varying float y;
      void main(){ gl_FragColor = vec4(mix(baixo, alto, smoothstep(.55, 1., y)), 1.);
      #include <colorspace_fragment>
      }`,
  }));
  ceu.frustumCulled = false; ceu.renderOrder = -10; cena.add(ceu);

  // chão em facetas, pintado por distância da estrada e altura
  {
    const g = new THREE.PlaneGeometry(150, 100, 150, 100).rotateX(-Math.PI / 2).translate(0, 0, -6).toNonIndexed();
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
      c.lerp(areia, 1 - smoothstep(d, 1.4, 3.2)).lerp(rocha, smoothstep(-mz, 18, 34) * 0.7);
      for (let k = 0; k < 3; k++) c.toArray(cor, (i + k) * 3);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.computeVertexNormals();
    const chao = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); chao.receiveShadow = true; cena.add(chao);
  }
  // leito da estrada
  {
    const pos = [], idx = [], n = 220;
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
    const g = grupoEm(-37, -6, 0.25); g.position.y = 0.3;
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
      fragmentShader: 'uniform float f; varying float y; void main(){ gl_FragColor = vec4(vec3(1., .72, .32) * f * .42 * pow(1. - y, 1.6), 1.); }',
    }));
    g.add(raio);
    return { papel, raio, folha, luz: 0 };
  });

  // Emaús: casa aberta na frente, com a mesa posta
  const MESA = ESTACOES[2].clone().add(V(3.2, 0, -1.6)); MESA.y = altura(MESA.x, MESA.z) + 0.12;
  const luzMesa = new THREE.PointLight('#ffb35c', 0, 22, 1.6);
  {
    const g = new THREE.Group(); g.position.copy(MESA); cena.add(g);
    poe(g, caixa(10, 2, 7.6), T.pedraEsc, 0, -1.02, 0);
    poe(g, caixa(10, 4.4, 0.5), T.cal, 0, 2.1, -3.7);
    poe(g, caixa(0.5, 4.4, 5.4), T.cal, -5, 2.1, -1.2); poe(g, caixa(0.5, 4.4, 5.4), T.cal, 5, 2.1, -1.2);
    poe(g, caixa(10.6, 0.35, 2.2), T.telha, 0, 4.45, -3);
    for (const x of [-3, 3]) poe(g, caixa(1, 1.1, 0.12), janela, x, 2.6, -3.42, false);
    for (const x of [-4, -2, 0, 2, 4]) poe(g, caixa(0.18, 0.2, 3), T.madeira, x, 4.2, -2.4);
    poe(g, cil(1.55, 1.55, 0.18, 14), T.madeira, 0, 0.95, 0); poe(g, cil(0.3, 0.5, 0.9, 8), T.madeira, 0, 0.45, 0);
    const pao = poe(g, new THREE.SphereGeometry(0.42, 10, 7), T.pao, -0.25, 1.15, 0.2); pao.scale.set(1.2, 0.6, 0.9);
    poe(g, cil(0.16, 0.12, 0.35, 8), T.telha, 0.6, 1.2, 0.2);
    poe(g, cil(0.14, 0.2, 0.2, 8), T.ouro, 0.15, 1.14, -0.5); poe(g, bola(0.13), janela, 0.15, 1.36, -0.5, false);
    luzMesa.position.set(0, 2.6, 0.4); g.add(luzMesa);
    [[9, -4, 3, 3, 3, 0.2, 1], [-9, -6, 3, 2.6, 2.6, -0.2], [13, 0, 3, 2.4, 2.6, -0.3], [4, -10, 3.2, 3.2, 3, 0.1, 1]].forEach(([x, z, ...r]) => {
      const c = casa(cena, MESA.x + x, MESA.z + z, ...r); c.position.y = altura(MESA.x + x, MESA.z + z);
    });
  }

  // vegetação e pedras, em instâncias
  const espalhar = (n, pecas, cond, esc) => {
    const o = new THREE.Object3D(), ms = pecas.map(([g, m]) => { const i = new THREE.InstancedMesh(g, m, n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; cena.add(i); return i; });
    for (let k = 0, tent = 0; k < n && tent < 6000; tent++) {
      const x = entre(-66, 66), z = entre(-38, 17), d = distancia(x, z);
      if (!cond(x, z, d)) continue;
      o.position.set(x, altura(x, z, d) - 0.1, z); o.rotation.y = entre(0, 6.3); o.scale.setScalar(entre(...esc)); o.updateMatrix();
      ms.forEach(m => m.setMatrixAt(k, o.matrix)); k++;
    }
  };
  const livre = (x, z, d) => d > 3 && (d > 8.5 || !naFrente(x, z)) && Math.hypot(x + 37, z + 6) > 12 && Math.hypot(x - MESA.x, z - MESA.z) > 8.5 && Math.hypot((x - ESTACOES[1].x) * 0.7, z - ESTACOES[1].z + 4) > 8 && Math.hypot(x - ESTACOES[0].x, z - ESTACOES[0].z) > 6.5;
  espalhar(120, [[cil(0.14, 0.24, 1.5, 6).translate(0, 0.7, 0), T.madeira], [bola(0.95).scale(1.15, 0.8, 1).translate(0.2, 1.9, 0), T.oliva], [bola(0.68).translate(-0.65, 1.65, 0.3), T.olivaCl]], livre, [0.8, 1.45]);
  espalhar(46, [[cil(0.1, 0.16, 0.8, 6).translate(0, 0.3, 0), T.madeira], [new THREE.ConeGeometry(0.62, 3.8, 7).translate(0, 2.3, 0), T.cipreste]], livre, [0.8, 1.4]);
  espalhar(80, [[bola(0.5, 0).scale(1.3, 0.8, 1), T.pedraEsc]], (x, z, d) => d > 2.2 && Math.hypot(x - MESA.x, z - MESA.z) > 7, [0.4, 1.3]);

  // ovelhas e nuvens
  const ovelhas = [[-13, -4], [-11.5, -5.2], [-14.6, -5.5], [10, 6.5], [11.6, 7.6], [-22, -4.5]].map(([x, z], i) => {
    const g = grupoEm(x, z, entre(0, 6)); g.scale.setScalar(0.8);
    const c = poe(g, bola(0.62), T.la, 0, 0.75, 0); c.scale.set(1.3, 0.95, 1); poe(g, bola(0.28, 0), T.escuro, 0.86, 0.95, 0);
    for (const [a, b] of [[0.4, 0.25], [0.4, -0.25], [-0.4, 0.25], [-0.4, -0.25]]) poe(g, caixa(0.12, 0.5, 0.12), T.escuro, a, 0.2, b);
    return { g, y: g.position.y, f: i * 1.7 };
  });
  const nuvens = Array.from({ length: 8 }, (_, i) => {
    const g = new THREE.Group(); g.position.set(-60 + i * 17, entre(13, 18), entre(-34, -22)); cena.add(g);
    for (let k = 0; k < 4; k++) { const m = poe(g, bola(entre(1.1, 2)), T.nuvem, k * 1.8 - 2.7, entre(-0.3, 0.4), entre(-0.5, 0.5), false); m.scale.y = 0.6; m.receiveShadow = false; }
    return g;
  });

  // casas do caminho: uma pedra e um lampião por fala
  const casas = [], postes = [];
  const brilho = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,225,160,1)'); g.addColorStop(0.25, 'rgba(255,180,80,.5)'); g.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const halo = tam => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilho, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false })); s.scale.setScalar(tam); return s; };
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

  // estrelas
  const estrelas = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 420 }, () => [entre(-1, 1), entre(0.45, 1), 0.99995]).flat(), 3)), new THREE.ShaderMaterial({
    uniforms: { f: { value: 0 }, t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float t; varying float b; void main(){ b = .5 + .5 * sin(t * 1.3 + position.x * 90.); gl_Position = vec4(position, 1.); gl_PointSize = 1.5 + 2. * fract(position.x * 37.); }',
    fragmentShader: 'uniform float f; varying float b; void main(){ gl_FragColor = vec4(vec3(1., .95, .85) * f * (.35 + .5 * b), 1.); }',
  }));
  estrelas.frustumCulled = false; estrelas.renderOrder = -9; cena.add(estrelas);

  // luz do sol ou da lua
  const sol = new THREE.DirectionalLight('#fff', 3); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 26, bottom: -26, near: 1, far: 90 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05;
  const amb = new THREE.HemisphereLight('#fff', '#a86', 1.2); cena.add(sol, sol.target, amb);

  // o companheiro de caminhada: só uma luz, sem rosto
  const companheiro = new THREE.Group(), auraC = halo(4.2), luzC = new THREE.PointLight('#ffd694', 0, 12, 1.5);
  const nucleoC = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff2cf', transparent: true, opacity: 0 }));
  companheiro.add(auraC, nucleoC, luzC); cena.add(companheiro); companheiro.position.copy(naTrilha(0));

  // ---------- peões ----------
  const peoes = new Map();
  const geoP = { corpo: new THREE.ConeGeometry(0.5, 1.5, 12).translate(0, 0.85, 0), base: cil(0.62, 0.7, 0.24, 16).translate(0, 0.16, 0), foto: new THREE.CircleGeometry(0.92, 40), aro: new THREE.TorusGeometry(0.97, 0.12, 10, 40), verso: new THREE.CircleGeometry(0.98, 30) };
  function criarPeao(x, img) {
    const g = new THREE.Group(), cor = new THREE.Color(x.cor), mat = tinta(cor);
    for (const k of ['corpo', 'base']) { const m = new THREE.Mesh(geoP[k], mat); m.castShadow = true; g.add(m); }
    const placa = new THREE.Group(); placa.position.y = 2.15; g.add(placa);
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const foto = new THREE.Mesh(geoP.foto, new THREE.MeshBasicMaterial({ map: tex, fog: false })); foto.position.z = 0.03;
    const matAro = new THREE.MeshBasicMaterial({ color: cor, fog: false }), aro = new THREE.Mesh(geoP.aro, matAro); aro.castShadow = true;
    placa.add(new THREE.Mesh(geoP.verso, matAro), foto, aro);
    const h = halo(5); h.position.z = -0.3; placa.add(h);
    if (img.complete && img.naturalWidth) tex.needsUpdate = true; else img.addEventListener('load', () => (tex.needsUpdate = true));
    cena.add(g); g.scale.setScalar(0.01);
    return { g, placa, h, tex, img, pos: naTrilha(0), salto: 0, passo: rnd() * 6, tam: 0 };
  }

  // ---------- alvo da animação ----------
  const alvo = { tipo: 'sala', etapa: 0, t: PARADAS[0], acesos: [], dia: 0, comp: false, lista: [], vez: [], donos: [] };
  let frente = PARADAS[0], longe = PARADAS[0], visao = false, giro = 0, inclina = 0, zoom = 1, arrasto = null, larg = 1, alt = 1, tempo = 0, noite = 0;
  const olhar = naTrilha(0.03), cam = { dist: 24, inc: 0.6, y: 0, x: 0 };

  function medir() {
    larg = innerWidth; alt = innerHeight; render.setSize(larg, alt, false);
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
    const { tipo, etapa, donos } = alvo, n = alvo.lista.length;
    if (tipo === 'ramos') {
      const r = donos.findIndex((d, k) => d.includes(id) && !alvo.acesos.includes(k)), q = r < 0 ? donos.findIndex(d => d.includes(id)) : r;
      if (q >= 0) { const j = donos[q].indexOf(id); return PERGAMINHOS[q].clone().add(V((j - (donos[q].length - 1) / 2) * 1.5, 0, 2.7 + 0.8 * (j % 2))); }
    }
    // Fila em zigue-zague, para o peão da frente nunca tampar o de trás.
    if (tipo === 'sala') return naTrilha(0.085 + i * 1.95 / COMP, i % 2 ? 0.9 : -0.9);
    if (tipo === 'ler') return naTrilha(frente + ((etapa === 3 ? 1 : -1) * i * 1.95) / COMP, i % 2 ? 0.9 : -0.9);
    if (etapa === 2) {
      const a = Math.PI * (1.08 - (1.16 * (i + 0.5)) / n), raio = n > 5 ? 3.5 : 2.9;
      return V(MESA.x + Math.cos(a) * raio * 1.2, 0, MESA.z + Math.sin(a) * raio * 0.85);
    }
    const meio = (n - 1) / 2, passo = Math.min(2.4, 11 / n);
    return ESTACOES[etapa].clone().add(V((i - meio) * passo, 0, 1.1 - 0.09 * (i - meio) ** 2 + (n > 5 && i % 2 ? -1.3 : 0)));
  }

  let antes = performance.now();
  function quadro(dt, desenhar = true) {
    const k = r => 1 - Math.exp(-dt * r);
    tempo += dt;
    const ritmo = alvo.etapa === 3 ? 0.13 : 0.075; // na volta eles correm
    frente += clamp(alvo.t - frente, -dt * ritmo, dt * ritmo);
    longe = alvo.etapa < 3 ? frente : 1; // na volta, o caminho já está todo aceso
    const fim = alvo.tipo === 'fim', d = DIAS[alvo.dia];
    ceuU.alto.value.lerp(d.alto, k(0.5)); ceuU.baixo.value.lerp(d.baixo, k(0.5)); cena.fog.color.copy(ceuU.baixo.value);
    sol.color.lerp(d.sol, k(0.5)); sol.intensity = lerp(sol.intensity, d.fs, k(0.5));
    amb.color.lerp(d.amb, k(0.5)); amb.groundColor.lerp(d.chao, k(0.5)); amb.intensity = lerp(amb.intensity, d.fa, k(0.5));
    noite = lerp(noite, d.noite, k(0.5));
    estrelas.material.uniforms.f.value = Math.max(0, noite - 0.3); estrelas.material.uniforms.t.value = tempo;
    T.nuvem.opacity = 0.9 - noite * 0.65; janela.emissiveIntensity = noite * 1.6;
    luzMesa.intensity = lerp(luzMesa.intensity, noite > 0.5 ? (alvo.etapa === 2 ? 46 : 12) * (1 + 0.05 * Math.sin(tempo * 7)) : 0, k(1));

    for (const c of casas) { c.luz = lerp(c.luz, c.t <= longe + 0.004 ? 1 : 0, k(3)); c.mat.emissiveIntensity = c.luz * (0.45 + noite * 0.3); }
    for (const p of postes) { p.luz = lerp(p.luz, p.t <= longe + 0.004 ? 1 : 0, k(3)); p.vidro.emissiveIntensity = p.luz * 1.7; p.h.material.opacity = p.luz * (0.28 + noite * 0.5); }
    pergaminhos.forEach((p, i) => {
      const on = fim || alvo.etapa > 1 || (alvo.etapa === 1 && (alvo.tipo === 'conversar' || (alvo.tipo === 'ramos' && alvo.acesos.includes(i))));
      p.luz = lerp(p.luz, on ? 1 : 0, k(1.8)); p.papel.emissiveIntensity = p.luz * 0.75; p.raio.material.uniforms.f.value = p.luz * (0.72 + 0.1 * Math.sin(tempo * 2 + i));
    });
    if (!calmo) {
      for (const o of ovelhas) o.g.position.y = o.y + Math.max(0, Math.sin(tempo * 1.1 + o.f) - 0.93) * 4;
      nuvens.forEach((n, i) => { n.position.x += dt * (0.25 + i * 0.03); if (n.position.x > 78) n.position.x = -78; });
    }

    // peões andam aos pulinhos até o seu lugar
    camera.updateMatrixWorld();
    alvo.lista.forEach((x, i) => {
      const p = peoes.get(x.id); if (!p) return;
      const q = lugar(i, x.id), dx = q.x - p.pos.x, dz = q.z - p.pos.z, dd = Math.hypot(dx, dz), v = Math.min(dd, dt * Math.max(3.4, dd * 1.3));
      if (dd > 0.02) { p.pos.x += (dx / dd) * v; p.pos.z += (dz / dd) * v; }
      const anda = dd > 0.12, vez = alvo.vez.includes(x.id);
      p.passo += dt * 9; p.salto = Math.max(0, p.salto - dt * 1.1);
      const piso = Math.hypot(p.pos.x - MESA.x, p.pos.z - MESA.z) < 4.6 ? MESA.y : altura(p.pos.x, p.pos.z);
      p.pos.y = lerp(p.pos.y, piso, k(9));
      const pulo = (anda && !calmo ? Math.abs(Math.sin(p.passo)) * 0.42 : 0) + (p.salto > 0 ? Math.abs(Math.sin(p.salto * Math.PI * 2)) * 1.5 : 0);
      p.g.position.set(p.pos.x, p.pos.y + 0.1 + pulo, p.pos.z);
      p.tam = lerp(p.tam, vez ? 1.28 : 1, k(4)); p.g.scale.setScalar(p.tam * (visao || fim ? 1.45 : 1));
      p.placa.quaternion.copy(camera.quaternion); p.placa.rotation.z += anda && !calmo ? Math.sin(p.passo) * 0.07 : 0;
      p.h.material.opacity = lerp(p.h.material.opacity, vez ? 0.95 : fim ? 0.55 : 0, k(4));
    });

    // companheiro
    const lado = alvo.etapa === 3 ? naTrilha(frente, 0).add(V(0, 0, 2.6)) : naTrilha(Math.min(1, frente + 2.6 / COMP)), c = alvo.tipo === 'ler' ? lado : alvo.etapa === 2 ? MESA.clone().add(V(0, 0, -2)) : ESTACOES[alvo.etapa].clone().add(alvo.etapa === 3 ? V(0, 0.6, -1.8) : V(Math.min(alvo.lista.length, 5) * 1.2 + 1.5, 0, 0.6));
    companheiro.position.lerp(V(c.x, c.y + 2 + Math.sin(tempo * 1.4) * 0.16, c.z), k(1.6));
    const op = alvo.comp ? 1 : 0; nucleoC.material.opacity = lerp(nucleoC.material.opacity, op, k(1.4)); auraC.material.opacity = nucleoC.material.opacity * (0.6 + noite * 0.3); luzC.intensity = nucleoC.material.opacity * (4 + noite * 14);

    // câmera
    const geral = visao || fim, emPe = larg < alt;
    let foco, dist, inc;
    if (geral) { foco = V(1, 0, -3); dist = 76; inc = 0.62; }
    else if (alvo.tipo === 'sala') { foco = naTrilha(0.13); dist = 25; inc = 0.4; }
    else if (alvo.tipo === 'ler') { foco = naTrilha(frente + (alvo.etapa === 3 ? -1 : 1) * (0.02 - Math.min(6, alvo.lista.length) * 0.75 / COMP)).add(V(0, 1.1, 0)); dist = 21; inc = 0.46; }
    else if (alvo.etapa === 1) { foco = ESTACOES[1].clone().add(V(0.9 + (alvo.tipo === 'ramos' ? (alvo.acesos.length - 2.5) * 0.7 : 0), 1, -3)); dist = 27; inc = 0.4; }
    else if (alvo.etapa === 2) { foco = MESA.clone().add(V(0, 1, 0)); dist = 18; inc = 0.5; }
    else { foco = ESTACOES[alvo.etapa].clone().add(V(0.3, 0.6, -1)); dist = 19; inc = 0.5; }
    olhar.lerp(foco, k(1.3)); cam.dist = lerp(cam.dist, dist * (emPe ? 1.45 : 1) * zoom, k(1.2)); cam.inc = lerp(cam.inc, inc, k(1.2));
    cam.x = lerp(cam.x, alvo.tipo === 'sala' && !emPe ? 0.19 : 0, k(1.5)); cam.y = lerp(cam.y, alvo.tipo === 'sala' ? (emPe ? 0.2 : 0) : 0.13, k(1.5));
    const g = giro + (calmo ? 0 : Math.sin(tempo * 0.12) * 0.05), n = clamp(cam.inc + inclina, 0.16, 1.3);
    camera.position.set(olhar.x + Math.sin(g) * Math.cos(n) * cam.dist, olhar.y + 1 + Math.sin(n) * cam.dist, olhar.z + Math.cos(g) * Math.cos(n) * cam.dist);
    camera.lookAt(olhar.x, olhar.y + 1, olhar.z);
    camera.setViewOffset(larg, alt, -larg * cam.x, alt * cam.y, larg, alt);
    cena.fog.near = cam.dist + 22; cena.fog.far = cam.dist + 85;
    sol.target.position.copy(olhar); sol.position.copy(olhar).add(d.dir.clone().multiplyScalar(1.7));
    const meia = geral ? 42 : 30; if (sol.shadow.camera.right !== meia) { Object.assign(sol.shadow.camera, { left: -meia, right: meia, top: meia * 0.85, bottom: -meia * 0.85 }); sol.shadow.camera.updateProjectionMatrix(); }
    if (!desenhar) return;
    camera.updateMatrixWorld(); render.render(cena, camera);
    const projetar = p => { const v = p.clone().project(camera); return { x: (v.x * 0.5 + 0.5) * larg, y: (-v.y * 0.5 + 0.5) * alt, visivel: v.z < 1 }; };
    aoProjetar({
      peoes: [...peoes].map(([id, p]) => { const b = p.g.position.clone(), s = p.g.scale.x; return [id, projetar(b.clone().add(V(0, 0.9 * s, 0.4))), projetar(b.add(V(0, 3.5 * s, 0)))]; }),
      estacoes: ESTACOES.map((p, i) => projetar(p.clone().add(V(i === 2 ? 3 : 0, [5, 6.6, 6.4, 8][i], [-4, -7, -4, -6][i])))),
      pergaminhos: PERGAMINHOS.map(p => projetar(p.clone().add(V(0, 4.5, 0)))), geral,
    });
  }
  let rodando = true;
  (function laco(agora = performance.now()) {
    if (rodando) { quadro(Math.min((agora - antes) / 1000, 0.1)); requestAnimationFrame(laco); }
    antes = agora;
  })();

  return {
    montarCasas,
    congelar: seg => { rodando = false; for (let i = 0; i < seg * 20; i++) quadro(0.05, false); quadro(0.016); },
    alternarVisao: () => (visao = !visao),
    pular: id => { const p = peoes.get(id); if (p) p.salto = 1; },
    atualizar(novo) {
      Object.assign(alvo, novo);
      const { tipo, etapa, progresso } = alvo;
      alvo.t = tipo === 'sala' ? PARADAS[0] : tipo === 'ler' ? lerp(PARADAS[etapa], PARADAS[etapa + 1], progresso) : PARADAS[etapa + 1];
      alvo.dia = tipo === 'fim' ? 3 : Math.min(etapa, 3);
      for (const [id, p] of peoes) if (!alvo.lista.some(x => x.id === id)) { cena.remove(p.g); p.tex.dispose(); peoes.delete(id); }
      alvo.lista.forEach((x, i) => {
        const img = alvo.imagens[x.id], p = peoes.get(x.id);
        if (p && p.img === img) return;
        const n = criarPeao(x, img);
        if (p) { n.pos = p.pos; cena.remove(p.g); p.tex.dispose(); } else { n.pos = lugar(i, x.id); n.salto = 1; }
        peoes.set(x.id, n);
      });
    },
  };
}
