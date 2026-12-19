// Mapa neural em Three.js: três neurônios ligados por um axônio. A luz percorre o axônio
// conforme o grupo lê, e o céu escurece como no fim de tarde do caminho de Emaús.
import * as THREE from './vendor/three.min.js';

const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } = THREE;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const POS = [V(0, 0, 0), V(17, 3.5, -7), V(34, -1, 1)];
const PARTIDA = V(-17, -3, 5);
const PONTAS = [V(11.5, 10.5, -11), V(19, 12.5, -8), V(25.5, 9, -10)];
const CEUS = [
  ['#262a5e', '#70466f', '#a65750'],
  ['#15193f', '#3b2f63', '#6b3f69'],
  ['#0c1028', '#1b1a3c', '#35284f'],
  ['#15143a', '#43284f', '#8a4a4c'],
].map(c => c.map(x => new THREE.Color(x)));

// Sorteio com semente: o mapa sai igual em toda abertura.
let semente = 7;
const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
const entre = (a, b) => a + rnd() * (b - a);
const direcao = () => V(entre(-1, 1), entre(-1, 1), entre(-1, 1)).normalize();

// ---------- geometria ----------
class Malha {
  pos = []; nor = []; t = []; idx = [];
  tubo(pontos, r0, r1, t0, t1, seg = 10, lados = 7) {
    const curva = new THREE.CatmullRomCurve3(pontos);
    const { normals, binormals } = curva.computeFrenetFrames(seg);
    const base = this.pos.length / 3, p = V();
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, r = r1 + (r0 - r1) * (1 - u) ** 1.7;
      curva.getPointAt(u, p);
      for (let j = 0; j < lados; j++) {
        const a = (j / lados) * Math.PI * 2;
        const n = normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(binormals[i], Math.sin(a));
        this.pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        this.nor.push(n.x, n.y, n.z);
        this.t.push(t0 + (t1 - t0) * u);
        if (i < seg) {
          const k = base + i * lados + j, l = base + i * lados + ((j + 1) % lados);
          this.idx.push(k, l, k + lados, l, l + lados, k + lados);
        }
      }
    }
    return curva;
  }
  corpo(centro, raio, detalhe = 12) {
    const g = new THREE.IcosahedronGeometry(1, detalhe), a = g.attributes.position, base = this.pos.length / 3;
    const f = [entre(0, 6), entre(0, 6), entre(0, 6)], v = V();
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).normalize();
      const r = raio * (1 + 0.13 * Math.sin(v.x * 3 + f[0]) + 0.11 * Math.sin(v.y * 4 + f[1]) + 0.1 * Math.sin(v.z * 3.5 + f[2]));
      this.pos.push(centro.x + v.x * r, centro.y + v.y * r, centro.z + v.z * r);
      this.nor.push(v.x, v.y, v.z); this.t.push(0); this.idx.push(base + i);
    }
  }
  ramo(origem, dir, comp, r0, nivel, t0) {
    const pts = [origem], d = dir.clone();
    for (let i = 0; i < 4; i++) {
      d.addScaledVector(direcao(), 0.38).normalize();
      pts.push(pts[i].clone().addScaledVector(d, comp / 4));
    }
    const t1 = t0 + (1 - t0) * 0.5;
    this.tubo(pts, r0, nivel ? r0 * 0.4 : 0.012, t0, nivel ? t1 : 1, 9, nivel > 1 ? 8 : 5);
    if (!nivel) return;
    for (let i = 0; i < (nivel > 1 ? 3 : 2); i++)
      this.ramo(pts[i ? 4 - (i % 2) : 4], d.clone().addScaledVector(direcao(), 0.85).normalize(), comp * 0.66, r0 * 0.42, nivel - 1, t1);
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 1));
    g.setIndex(this.idx);
    return g;
  }
}

// ---------- material: tecido apagado que acende de 0 a 1 ao longo de aT ----------
const tempo = { value: 0 };
const ceuU = { a: { value: CEUS[0][0].clone() }, b: { value: CEUS[0][1].clone() }, c: { value: CEUS[0][2].clone() }, tam: { value: new THREE.Vector2(1, 1) } };
const longe = { value: 21 }; // a neblina começa depois do que a câmera está olhando
const veu = { value: 1 }; // dissolve o mapa no céu atrás do texto
const CEU_GLSL = `uniform vec3 a, b, c; uniform vec2 tam;
  vec3 ceu(){ float y = gl_FragCoord.y / tam.y;
    return mix(mix(c, b, smoothstep(0., .42, y)), a, smoothstep(.3, 1., y)); }`;
const material = (apagado = '#8d84b4', forca = 1) => new THREE.ShaderMaterial({
  uniforms: {
    tempo, veu, longe, ...ceuU, luz: { value: 0 }, chama: { value: 0 }, forca: { value: forca },
    apagado: { value: new THREE.Color(apagado) }, aceso: { value: new THREE.Color('#ff9a3d') }, nucleo: { value: new THREE.Color('#ffe2a6') },
  },
  vertexShader: `
    attribute float aT; varying float vT; varying vec3 vN; varying vec3 vP;
    void main(){
      vT = aT; mat4 m = modelViewMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 p = m * vec4(position, 1.); vN = normalize(mat3(m) * normal); vP = p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    ${CEU_GLSL}
    uniform float tempo, luz, chama, forca, veu, longe; uniform vec3 apagado, aceso, nucleo;
    varying float vT; varying vec3 vN; varying vec3 vP;
    void main(){
      vec3 n = normalize(vN), v = normalize(-vP);
      float borda = pow(1. - abs(dot(n, v)), 1.8);
      float topo = .55 + .45 * n.y;
      vec3 cor = apagado * (.1 + .16 * topo + .75 * borda) * forca;
      float on = smoothstep(0., .035, luz * 1.04 - vT);
      float frente = exp(-pow((luz - vT) * 26., 2.)) * step(.002, luz) * step(luz, .998);
      float onda = .5 + .5 * sin(vT * 16. - tempo * 1.7);
      vec3 q = mix(aceso, nucleo, .25 + .5 * (1. - borda)) * (.4 + .22 * (1. - vT) + .2 * onda);
      cor = mix(cor, q, on) + nucleo * frente * 1.1 + aceso * chama * (.12 + .1 * sin(tempo * 2.4));
      float f = smoothstep(longe + 5., longe + 67., -vP.z);
      vec2 q2 = gl_FragCoord.xy / tam;
      float texto = tam.x > tam.y ? 1. - smoothstep(.42, .6, q2.x) : 1. - smoothstep(.5, .68, q2.y);
      gl_FragColor = vec4(mix(cor, ceu(), max(f, texto * veu * .93)), 1.);
    }`,
});

export function criarMapa(tela, aoProjetar) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const render = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
  render.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

  // céu em degradê, colado na tela
  const ceu = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: ceuU, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `${CEU_GLSL}
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      void main(){ gl_FragColor = vec4(ceu() + (h(gl_FragCoord.xy) - .5) * .006, 1.); }`,
  }));
  ceu.frustumCulled = false; ceu.renderOrder = -1; cena.add(ceu);

  // três neurônios principais
  const neuronios = POS.map((p, i) => {
    const m = new Malha();
    m.corpo(p, i === 1 ? 1.75 : 1.5, 16);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2, d = V(Math.cos(a), Math.sin(a), entre(-0.8, 0.8)).normalize();
      m.ramo(p.clone().addScaledVector(d, 0.95), d, entre(2.6, 4), 0.5, 2, 0.08);
    }
    const malha = new THREE.Mesh(m.geometria(), material());
    cena.add(malha);
    return malha;
  });

  // axônio de chegada de cada neurônio
  const axonios = POS.map((p, i) => {
    const de = i ? POS[i - 1] : PARTIDA, m = new Malha(), d = p.clone().sub(de);
    const curva = m.tubo([0, 0.25, 0.5, 0.75, 1].map((u, k) => de.clone().addScaledVector(d, u)
      .add(V(0, [0, 1.5, -0.5, -1.6, 0][k], [0, 1.6, 2.2, 0.6, 0][k]))), 0.26, 0.2, 0, 1, 90, 10);
    const malha = new THREE.Mesh(m.geometria(), material('#a59ac6'));
    cena.add(malha);
    return { malha, curva };
  });

  // ramos das Escrituras, saindo do segundo neurônio
  const ramos = PONTAS.map(p => {
    const m = new Malha(), o = POS[1], meio = o.clone().lerp(p, 0.5).add(V(entre(-1, 1), 0.6, entre(0, 1.4)));
    m.tubo([o, meio, p], 0.34, 0.1, 0, 0.85, 40, 8);
    for (let k = 0; k < 7; k++) { const d = direcao(); m.ramo(p.clone(), d, entre(0.9, 1.6), 0.13, 1, 0.86); }
    const c = new Malha(); c.corpo(p, 0.5, 8);
    m.idx.push(...c.idx.map(i => i + m.pos.length / 3)); m.pos.push(...c.pos); m.nor.push(...c.nor); m.t.push(...c.t.map(() => 0.88));
    const malha = new THREE.Mesh(m.geometria(), material('#a59ac6'));
    cena.add(malha);
    return malha;
  });

  // tecido ao fundo: muitos neurônios apagados
  for (let v = 0; v < 3; v++) {
    const m = new Malha(); m.corpo(V(0, 0, 0), 0.9, 5);
    for (let k = 0; k < 8; k++) { const d = direcao(); m.ramo(d.clone().multiplyScalar(0.6), d, entre(3, 5), 0.3, 1, 0.1); }
    const inst = new THREE.InstancedMesh(m.geometria(), material('#8d84b4', 0.75), 20), o = new THREE.Object3D();
    for (let i = 0; i < 20; i++) {
      o.position.set(entre(-42, 62), entre(-24, 26), entre(-52, -17));
      o.rotation.set(entre(0, 6), entre(0, 6), entre(0, 6)); o.scale.setScalar(entre(0.7, 1.7));
      o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    }
    inst.frustumCulled = false; cena.add(inst);
  }

  // luzes das pessoas
  const pessoas = new Map();
  const geoLuz = new THREE.SphereGeometry(0.17, 16, 12);

  const composer = new EffectComposer(render);
  composer.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.6, 0.6);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  // ---------- alvo da animação ----------
  const alvo = { luz: [0, 0, 0], eixo: [0, 0, 0], ramo: [0, 0, 0], chama: -1, ceu: 0, foco: V(0, 0, 0), dist: 20, lado: 1 };
  const olhar = V(-4, 0, 0), grupo = PARTIDA.clone();
  let dist = 26, lado = 1, giro = 0, inclina = 0, arrasto = null, larg = 1, alt = 1;

  function medir() {
    larg = innerWidth; alt = innerHeight;
    render.setSize(larg, alt, false); composer.setPixelRatio(render.getPixelRatio()); composer.setSize(larg, alt);
    ceuU.tam.value.set(tela.width, tela.height);
    camera.aspect = larg / alt; camera.updateProjectionMatrix();
  }
  addEventListener('resize', medir); medir();

  tela.addEventListener('pointerdown', e => { arrasto = [e.clientX, e.clientY, giro, inclina]; tela.setPointerCapture(e.pointerId); });
  tela.addEventListener('pointermove', e => {
    if (!arrasto) return;
    giro = arrasto[2] - (e.clientX - arrasto[0]) * 0.004;
    inclina = THREE.MathUtils.clamp(arrasto[3] + (e.clientY - arrasto[1]) * 0.003, -0.7, 0.7);
  });
  tela.addEventListener('pointerup', () => (arrasto = null));
  tela.addEventListener('dblclick', () => (giro = inclina = 0));

  const projetar = p => {
    const v = p.clone().project(camera);
    return { x: (v.x * 0.5 + 0.5) * larg, y: (-v.y * 0.5 + 0.5) * alt, visivel: v.z < 1 };
  };

  let antes = performance.now();
  function quadro(dt) {
    const k = r => 1 - Math.exp(-dt * r);
    tempo.value += calmo ? 0 : dt;
    const t = tempo.value;
    neuronios.forEach((m, i) => {
      const u = m.material.uniforms;
      u.luz.value += (alvo.luz[i] - u.luz.value) * k(1.1);
      u.chama.value += ((alvo.chama === i || alvo.todos ? 1 : 0) - u.chama.value) * k(2);
    });
    axonios.forEach((a, i) => { const u = a.malha.material.uniforms.luz; u.value += (alvo.eixo[i] - u.value) * k(1.5); });
    ramos.forEach((m, i) => { const u = m.material.uniforms.luz; u.value += (alvo.ramo[i] - u.value) * k(1.3); });
    const c = CEUS[alvo.ceu];
    ceuU.a.value.lerp(c[0], k(0.6)); ceuU.b.value.lerp(c[1], k(0.6)); ceuU.c.value.lerp(c[2], k(0.6));

    grupo.lerp(alvo.grupo || PARTIDA, k(1.6));
    let n = 0;
    for (const p of pessoas.values()) {
      const a = (n++ / pessoas.size) * Math.PI * 2 + t * 0.22, r = alvo.raio || 2.2;
      p.malha.position.set(grupo.x + Math.cos(a) * r, grupo.y + Math.sin(a) * r * 0.72 + Math.sin(t + n) * 0.12, grupo.z + 2.2 + Math.sin(a * 2) * 0.5);
      p.malha.scale.setScalar(THREE.MathUtils.lerp(p.malha.scale.x, p.vez ? 2 : 1, k(4)));
    }

    olhar.lerp(alvo.foco, k(1.1)); dist += (alvo.dist - dist) * k(0.9); lado += (alvo.lado - lado) * k(1);
    const emPe = larg < alt, g = giro + Math.sin(t * 0.07) * 0.1, d = dist * (emPe ? 1.5 : 1);
    camera.position.set(olhar.x + Math.sin(g) * Math.cos(inclina) * d, olhar.y + Math.sin(inclina) * d + 0.8, olhar.z + Math.cos(g) * Math.cos(inclina) * d);
    longe.value = d;
    camera.lookAt(olhar);
    // desloca a cena para a direita (ou para cima, em tela em pé) e abre espaço para o texto
    camera.setViewOffset(larg, alt, emPe ? 0 : -larg * 0.2 * lado, emPe ? alt * 0.2 * lado : 0, larg, alt);
    camera.updateMatrixWorld();
    composer.render();
    aoProjetar({
      neuronios: POS.map(p => projetar(p.clone().add(V(0, -3.1, 1.5)))),
      ramos: PONTAS.map(p => projetar(p.clone().add(V(0, 1.2, 0)))),
      pessoas: [...pessoas].map(([id, p]) => [id, projetar(p.malha.position.clone().add(V(0, -0.45, 0)))]),
    });
  }
  let rodando = true;
  (function laco(agora = performance.now()) {
    if (rodando) { quadro(Math.min((agora - antes) / 1000, 0.1)); requestAnimationFrame(laco); }
    antes = agora;
  })();

  return {
    // usado nos testes: para o laço e desenha depois de simular alguns segundos
    congelar: seg => { rodando = false; const r = composer.render; composer.render = () => {}; for (let i = 0; i < seg * 10; i++) quadro(0.1); composer.render = r; quadro(0.016); },
    atualizar({ tipo, etapa, progresso, acesos, lista, vez }) {
      const fim = tipo === 'fim', sala = tipo === 'sala', lendo = tipo === 'ler';
      for (let i = 0; i < 3; i++) {
        const passou = fim || i < etapa || (i === etapa && !sala && !lendo);
        alvo.luz[i] = passou ? 1 : 0;
        alvo.eixo[i] = passou ? 1 : i === etapa && lendo ? progresso : 0;
        alvo.ramo[i] = fim || etapa > 1 || (etapa === 1 && tipo === 'conversar') || (etapa === 1 && acesos.includes(i)) ? 1 : 0;
      }
      alvo.todos = fim;
      alvo.chama = fim || sala ? -1 : etapa;
      alvo.ceu = fim ? 3 : etapa;
      const ponta = axonios[etapa].curva.getPointAt(sala ? 0 : lendo ? Math.max(0.02, progresso) : 1);
      alvo.grupo = ponta.clone();
      alvo.raio = lendo || sala ? 1.9 : 3.6;
      if (fim) { alvo.foco.set(13, 1.5, -3); alvo.dist = 66; alvo.lado = 1; alvo.raio = 5; }
      else if (sala) { alvo.foco.set(-13, -2, 4); alvo.dist = 25; alvo.lado = 1; }
      else if (tipo === 'ramos' || (etapa === 1 && !lendo)) { alvo.foco.set(18, 7, -8); alvo.dist = 27; alvo.lado = 1; }
      else { alvo.foco.copy(lendo ? ponta.clone().lerp(POS[etapa], 0.12) : POS[etapa]); alvo.dist = lendo ? 21 : 20; alvo.lado = 1; }

      for (const [id, p] of pessoas) if (!lista.some(x => x.id === id)) { cena.remove(p.malha); pessoas.delete(id); }
      for (const x of lista) {
        if (!pessoas.has(x.id)) {
          const malha = new THREE.Mesh(geoLuz, new THREE.MeshBasicMaterial({ color: new THREE.Color(x.cor).multiplyScalar(1.25) }));
          malha.scale.setScalar(0.01); cena.add(malha); pessoas.set(x.id, { malha });
        }
        pessoas.get(x.id).vez = vez.includes(x.id);
      }
    },
  };
}
