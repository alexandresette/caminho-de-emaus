// A cena do pão: um pão inteiro que racha, deixa a luz sair e se parte. Tempo em segundos.
import * as THREE from './vendor/three.min.js';

export const DURACAO = 8.4, ESTALO = 3.7;
const { lerp, clamp, smoothstep } = THREE.MathUtils;
const onda = (a, b) => Math.sin(a * 3 + b * 2.1) * 0.5 + Math.sin(a * 7.3 - b * 4.7) * 0.3 + Math.sin(a * 15.1 + b * 11.3) * 0.2;
const acaso = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

// Superfície do rasgo, igual para as duas metades: fechadas, elas se encaixam.
const rasgo = (y, z) => 0.1 * onda(y * 2.2, z * 2.6) + 0.045 * onda(y * 9, z * 8) + 0.02 * onda(y * 23, z * 21);
const COMP = 1.75, ALT = 0.78, PROF = 1.02;

function metade(lado) {
  const pos = [], cor = [], idx = [], c = new THREE.Color();
  const casca = ['#8a4a1e', '#b8702f', '#d99a4d'].map(x => new THREE.Color(x)), farinha = new THREE.Color('#f6e6c8'), miolo = [new THREE.Color('#fff0cf'), new THREE.Color('#e2bd83')];
  const NU = 70, NV = 120;
  // casca
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const u = i / NU, a = (j / NV) * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - u ** 2.5));
    let y = Math.sin(a) * ALT * r, z = Math.cos(a) * PROF * r;
    if (y < 0) y *= 0.55;
    let x = lerp(rasgo(y, z), lado * COMP, u);
    // cortes diagonais no topo, como os do padeiro
    const corte = Math.sin((x * 1.0 + z * 0.55) * 5.2), topo = smoothstep(y, 0.2, 0.6), fenda = topo * smoothstep(corte, 0.72, 0.98), nodo = onda(x * 1.6, a);
    y += 0.035 * nodo - fenda * 0.085 + topo * smoothstep(corte, 0.35, 0.72) * (1 - smoothstep(corte, 0.72, 0.9)) * 0.045; z += 0.03 * onda(x * 2 + 4, a);
    pos.push(x, y, z);
    const g = acaso(i, j), forno = clamp(0.5 + 0.55 * (y / ALT) + 0.25 * nodo, 0, 1);
    c.copy(casca[0]).lerp(casca[1], smoothstep(forno, 0, 0.6)).lerp(casca[2], smoothstep(forno, 0.55, 1) * 0.7);
    c.lerp(farinha, topo * (1 - fenda) * clamp(0.3 * onda(x * 3, z * 4) + 0.32 * g, 0, 0.5)).lerp(miolo[1], fenda * 0.75);
    cor.push(c.r, c.g, c.b);
    if (i < NU && j < NV) { const k = i * (NV + 1) + j, l = k + NV + 1; lado > 0 ? idx.push(k, k + 1, l, k + 1, l + 1, l) : idx.push(k, l, k + 1, k + 1, l, l + 1); }
  }
  // miolo, na face do rasgo
  const b0 = pos.length / 3, NR = 34;
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NV; j++) {
    const r = i / NR, a = (j / NV) * Math.PI * 2; let y = Math.sin(a) * ALT * r; if (y < 0) y *= 0.55; const z = Math.cos(a) * PROF * r;
    const furo = smoothstep(onda(y * 11 + 3, z * 12) + 0.35 * onda(y * 26, z * 29), 0.28, 0.7) * (1 - r ** 6);
    pos.push(rasgo(y, z) + lado * furo * 0.075, y, z);
    c.copy(miolo[0]).lerp(miolo[1], clamp(furo * 0.95 + acaso(i, j) * 0.18, 0, 1)).lerp(casca[1], smoothstep(r, 0.93, 1) * 0.8);
    cor.push(c.r, c.g, c.b);
    if (i < NR && j < NV) { const k = b0 + i * (NV + 1) + j, l = k + NV + 1; lado > 0 ? idx.push(k, l, k + 1, k + 1, l, l + 1) : idx.push(k, k + 1, l, k + 1, l + 1, l); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), eixo = new THREE.Group();
  m.castShadow = m.receiveShadow = true; eixo.add(m);
  return eixo;
}

export function criarCenaPao(halo) {
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  const fundoU = { f: { value: 0 }, t: { value: 0 }, prop: { value: 1.6 } };
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: fundoU, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
    // raios saindo do centro, que crescem quando o pão se parte
    fragmentShader: `uniform float f, t, prop; varying vec2 v;
      void main(){ vec2 p = vec2(v.x * prop, v.y - .12); float d = length(p), a = atan(p.y, p.x);
        float r = .5 + .5 * sin(a * 9. + t * .35) * sin(a * 5. - t * .22 + 1.); r = .35 + .65 * r;
        vec3 c = mix(vec3(.052, .03, .075), vec3(.012, .010, .030), smoothstep(0., 1.5, d));
        c += vec3(1., .55, .2) * (.09 + f * .5) * r * exp(-d * (2.6 - f * 1.35));
        gl_FragColor = vec4(c, 1.); }`,
  }));
  fundo.frustumCulled = false; fundo.renderOrder = -5; cena.add(fundo);

  const pao = new THREE.Group(), a = metade(1), b = metade(-1); pao.add(a, b); cena.add(pao);
  const mesa = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.16, 48), new THREE.MeshLambertMaterial({ color: '#5a3522' })); mesa.position.y = -0.66; mesa.receiveShadow = true; cena.add(mesa);
  const pano = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.8, 0.05, 48), new THREE.MeshLambertMaterial({ color: '#e8cfa6' })); pano.position.y = -0.56; pano.receiveShadow = true; cena.add(pano);
  const chave = new THREE.DirectionalLight('#ffdcae', 2.5); chave.position.set(-3, 5, 4); chave.castShadow = true; chave.shadow.mapSize.set(1024, 1024);
  Object.assign(chave.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); chave.shadow.bias = -0.001; chave.shadow.normalBias = 0.03;
  const dentro = new THREE.PointLight('#ff8f4a', 0, 12, 1.4); dentro.position.set(0, 0.1, 0.1);
  const contra = new THREE.DirectionalLight('#7d86ff', 0.9); contra.position.set(3, 2, -4);
  cena.add(chave, contra, dentro, new THREE.HemisphereLight('#ffd9b0', '#2a1a2e', 0.85));
  const nucleo = halo(1), clarao = halo(1); nucleo.position.set(0, 0.1, 0); clarao.position.set(0, 0.15, -0.6); clarao.material.depthTest = false; cena.add(nucleo, clarao);

  // migalhas
  const N = 150, migalhas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshLambertMaterial({ color: '#ffffff' }), N), o = new THREE.Object3D();
  const dados = Array.from({ length: N }, (_, i) => {
    const q = k => acaso(i + 1, k), an = q(1) * 6.28, v = 0.8 + q(2) * 2.6;
    migalhas.setColorAt(i, new THREE.Color(['#f7dfae', '#e0b277', '#a9662d'][i % 3]));
    return { x: Math.cos(an) * v * 0.8, y: 1 + q(3) * 3.2, z: Math.sin(an) * v * 0.75, y0: (q(4) - 0.3) * 0.7, z0: (q(5) - 0.5) * 1.3, s: 0.35 + q(6) * 1.3, g: q(7) * 9 };
  });
  migalhas.frustumCulled = false; migalhas.castShadow = true; cena.add(migalhas);

  return {
    cena, camera,
    mover(t, larg, alt) {
      const prop = larg / alt, tensao = smoothstep(t, 2.1, ESTALO), d = Math.max(0, t - ESTALO), abriu = d > 0 ? 1 - Math.exp(-d * 4.2) : 0, calma = smoothstep(d, 0.4, 3.4);
      camera.aspect = prop; fundoU.prop.value = prop; fundoU.t.value = t;
      const treme = tensao * (d > 0 ? Math.exp(-d * 7) * 2.2 : 0.5), sx = Math.sin(t * 61) * 0.012 * treme, sy = Math.cos(t * 73) * 0.011 * treme;
      const giro = lerp(-0.5, 0.06, smoothstep(t, 0, 3.4)) + calma * 0.16, dist = (lerp(7.4, 5.5, smoothstep(t, 0, ESTALO)) + abriu * 1.5) * (prop < 1 ? 1.9 : 1);
      camera.position.set(Math.sin(giro) * dist + sx, 2.05 - calma * 0.35 + sy, Math.cos(giro) * dist); camera.lookAt(0, -0.12, 0); camera.updateProjectionMatrix();

      for (const [m, l] of [[a, 1], [b, -1]]) {
        const volta = d > 0 ? Math.exp(-d * 5) * Math.sin(d * 16) * 0.07 : 0;
        m.position.x = l * (tensao * 0.035 + abriu * 0.82); m.position.y = tensao * 0.05 + abriu * 0.1 + Math.sin(clamp(d * 2.4, 0, Math.PI)) * 0.22;
        m.rotation.z = -l * (tensao * 0.07 + abriu * 0.2 + volta); m.rotation.y = l * abriu * 0.78; m.position.z = abriu * 0.1;
      }
      const entra = smoothstep(t, 0, 1.1); pao.position.y = (1 - entra) * 0.7; pao.scale.setScalar(0.86 + entra * 0.14);
      const brilho = tensao * 0.32 + (d > 0 ? 0.32 + Math.exp(-d * 2.4) * 1.1 : 0);
      dentro.intensity = brilho * 3.4; fundoU.f.value = Math.min(1.5, brilho + smoothstep(t, 1, 2.6) * 0.12);
      nucleo.material.opacity = Math.min(0.9, brilho * 0.7); nucleo.scale.set(0.5 + brilho * 1.9, 1.7 + brilho * 1.2, 1);
      clarao.material.opacity = Math.min(0.5, brilho * 0.3); clarao.scale.setScalar(2.4 + brilho * 4.2 + abriu * 1.4);
      migalhas.visible = d > 0;
      if (d > 0) {
        dados.forEach((q, i) => {
          const cai = Math.max(-0.5, q.y0 + q.y * d - 4.6 * d * d), chao = cai <= -0.5, dd = chao ? Math.min(d, (q.y + Math.sqrt(q.y ** 2 + 18.4 * (q.y0 + 0.5))) / 9.2) : d;
          o.position.set(q.x * dd, cai, q.z0 + q.z * dd); o.rotation.set(q.g + dd * 7, q.g * 2 + dd * 5, 0); o.scale.setScalar(q.s); o.updateMatrix(); migalhas.setMatrixAt(i, o.matrix);
        });
        migalhas.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
