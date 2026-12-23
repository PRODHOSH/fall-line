import { bytes } from '../data/bytes.js';
import * as THREE from 'three';
import { AIR, U, dress } from './air.js';
import { S0 } from './field.js';
import { RANGE } from './range-size.js';
import { perlin, rng, smooth, clamp } from './rand.js';

export function buildSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`${AIR} uniform vec3 uZenith,uHorizon; varying vec3 vD;
    float deck(vec2 p){ vec2 q=p*vec2(.62,1.25)+vec2(uTime*.0035,1.7); float w=fbm(q*.7+4.); return fbm(q*1.35+w*1.7)*.72+fbm(q*vec2(4.2,5.6)+w*2.4)*.28; }
    void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float m=max(dot(d,uSunDir),0.);
      vec3 c=mix(uHorizon,uZenith,pow(smoothstep(-.02,.55,y),.62));
      c=mix(c,mix(uFog,uGlow,pow(m,4.)),exp(-y*7.)*.7);
      float day=1.-uNight;
      c+=uSunCol*(pow(m,6000.)*42.+pow(m,300.)*1.5+pow(m,34.)*.5+pow(m,6.)*.16)*(.06+.94*day);
      if(d.y>.012){ vec2 p=d.xz/(d.y+.16);
        // broken high cloud, lit from the sun's side: compare density here with a step toward the light
        float n0=deck(p); vec2 to=normalize(uSunDir.xz)*.16; float n1=deck(p+to);
        float cov=smoothstep(.40,.66,n0)*smoothstep(.012,.16,d.y);
        float edge=clamp((n0-n1)*4.5+.42,0.,1.); float thin=1.-smoothstep(.46,.74,n0); float hot=pow(m,3.);
        vec3 shade=mix(uZenith*.75+uFog*.32,uGlow*.62,hot*.7);
        vec3 lit=mix(uFog*1.18+uSunCol*.10,uGlow*1.25+uSunCol*.55,hot*.85+.12);
        vec3 cc=mix(shade,lit,clamp(edge*.75+thin*.5,0.,1.)); cc+=uSunCol*pow(m,24.)*thin*1.1*day;
        c=mix(c,cc,cov*.86);
        vec2 sp=floor(p*190.); float st=h21(sp); vec2 so=fract(p*190.)-.5;
        c+=vec3(.8,.9,1.)*step(.9965,st)*smoothstep(.35,0.,length(so))*(.5+.5*sin(uTime*2.+st*900.))*smoothstep(.6,1.,uNight)*(1.-cov)*1.2;
        // the aurora is contribution green
        float n=smoothstep(.6,1.,uNight); if(n>0.){ float w=fbm(vec2(d.x*2.2+uTime*.03,d.z*1.4)); float x=d.y-.24-.16*w-.05*sin(d.x*5.+uTime*.12);
          float cur=smoothstep(0.,.03,x)*exp(-max(x,0.)*7.5); float ray=.45+.55*vnoise(vec2(d.x*42.+w*14.,uTime*.25));
          c+=mix(vec3(.06,.85,.32),vec3(.10,.42,.70),smoothstep(.05,.34,x))*cur*ray*n*.5; } }
      gl_FragColor=vec4(mix(c,uPaperCol,uPaper),1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

let rockT;
export const loadRock = () => (rockT ??= new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'tex/rock.webp').then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }));

// The range: heights and light baked by scripts/bake-range.mjs, shared by every year.
let rangeP;
export const loadRange = () => (rangeP ??= Promise.all([
  bytes('range').then((b) => { const h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }),
  new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'tex/range.jpg'),
]).then(([buf, light]) => {
  light.colorSpace = THREE.NoColorSpace; light.flipY = false; light.anisotropy = 8; light.needsUpdate = true;
  const { MESH: M, X, S, SIZE, LO, HI } = RANGE, B = new Uint8Array(buf), H = new Float32Array(M * M), step = SIZE / (M - 1);
  for (let i = 0; i < M; i++) for (let j = 0, p = 0; j < M; j++) { const k = i * M + j, z = (B[k] << 8) | B[M * M + k], d = z & 1 ? -((z + 1) >> 1) : z >> 1; p = (p + d) & 65535; H[k] = LO + (p / 65535) * (HI - LO); }
  const T = 96, make = (st) => { const idx = []; for (let i = 0; i < T / st; i++) for (let j = 0; j < T / st; j++) { const a = i * st * (T + 1) + j * st, b = a + st, c = a + st * (T + 1), d = c + st; idx.push(a, b, c, b, d, c); } return new THREE.BufferAttribute(new Uint16Array(idx), 1); };
  const fine = make(1), coarse = make(2), tiles = [];
  for (let ti = 0; ti < (M - 1) / T; ti++) for (let tj = 0; tj < (M - 1) / T; tj++) {
    const pos = new Float32Array((T + 1) ** 2 * 3); let k = 0; for (let i = 0; i <= T; i++) for (let j = 0; j <= T; j++) { const y = ti * T + i, x = tj * T + j; pos[k++] = X + x * step; pos[k++] = H[y * M + x]; pos[k++] = -(S + y * step); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(matchMedia('(pointer: coarse)').matches ? coarse : fine); g.computeBoundingSphere(); tiles.push(g);
  }
  return { tiles, light };
}));

export function buildFar(field, rock, range) {
  const { L, NS } = field, S1 = S0 + NS - 1, a = perlin(field.seed + 11), b = perlin(field.seed + 12), group = new THREE.Group();
  const base = field.height(0, L + 200); U.uBase.value = base;
  // the shoulder the run sits on, falling away into the valley until it meets the range
  const axis = (lo, hi, dense, out) => { const v = [...dense]; for (let g = 14, p = dense[0]; p > lo;) { p -= g; g = Math.min(out, g * 1.12); v.unshift(p); } for (let g = 14, p = dense.at(-1); p < hi;) { p += g; g = Math.min(out, g * 1.12); v.push(p); } return v; };
  const xs = axis(-2300, 2300, [-230, -212, -100, 0, 100, 212, 230], 60);
  const ds = [S0]; for (let s = S0 + 14; s < S1 - 14; s += 14) ds.push(s); ds.push(S1 - 14, S1);
  const ss = axis(-1500, L + 2600, ds, 70);
  const ridge = (x, y) => { let s = 0, amp = 1, f = 1, w = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(a(x * f + i * 9, y * f - i * 5)) * 1.7; n = Math.max(0, n) ** 2 * w; w = clamp(n * 1.5); s += n * amp; amp *= 0.5; f *= 2.07; } return s; };
  const hgt = (x, s) => {
    const ax = Math.abs(x), cs = clamp(s, S0, S1), run = field.height(clamp(x, -230, 230), cs);
    if (ax < 226 && s > S0 + 8 && s < S1 - 8) return run - 34;
    const dx = Math.max(0, ax - 230), up = Math.max(0, S0 - s), dn = Math.max(0, s - S1), out = Math.hypot(dx, up, dn), rough = smooth(0, 220, out);
    return run - dx * 0.62 - dn * 0.42 + (up > 0 ? up * 0.42 * Math.exp(-up / 500) - Math.max(0, up - 500) * 0.55 : 0) + (ridge(x / 480, s / 480) - 0.72) * 150 * rough + b(x / 70, s / 70) * 8 * rough;
  };
  const W = xs.length, pos = new Float32Array(W * ss.length * 3), idx = [];
  ss.forEach((s, i) => xs.forEach((x, j) => { const k = (i * W + j) * 3; pos[k] = x; pos[k + 1] = hgt(x, s); pos[k + 2] = -s; if (i && j) { const q = i * W + j; idx.push(q - W - 1, q - W, q - 1, q - W, q, q - 1); } }));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const CLIFF = 'uniform sampler2D uRock; vec3 cliff(vec3 p,vec3 n,float s){ vec2 w=pow(abs(n.xz),vec2(3.)); w/=w.x+w.y+1e-4; return texture2D(uRock,p.zy/s).rgb*w.x+texture2D(uRock,p.xy/s).rgb*w.y; }';
  const rise = 'float rr=riseAt(-wPos.z); wPos.y=mix(uFlatY-40.,wPos.y,rr);';
  const skirt = new THREE.Mesh(geo, dress(Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.1 }), { userData: { uniforms: { uRock: { value: rock } } } }), {
    world: rise, fHead: `float gRock; ${CLIFF}`,
    color: `vec3 fn=normalize(vNormal); vec3 fw=inverseTransformDirection(fn,viewMatrix);
      float cr=fbm(vW.xz*.016)+.5*fbm(vec2(vW.x+vW.z,vW.y*2.2)*.04);
      vec3 rk=mix(cliff(vW,fw,210.),cliff(vW+40.,fw,74.),.5); float lm=dot(rk,vec3(.33));
      gRock=smoothstep(.62,.78,(1.-fw.y)*1.5+(cr-.75)*.55-(lm-.16)*1.6);
      diffuseColor.rgb=mix(vec3(.84,.89,.95),rk*(.5+.5*cr),gRock);`,
    normal: `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float e=2.; vec2 p=vW.xz; float k=.03; float n0=fbm(p*k); vec2 g=vec2(fbm((p+vec2(e,0.))*k)-n0,fbm((p+vec2(0.,e))*k)-n0)/e;
      wn=normalize(wn-vec3(g.x,0.,g.y)*(11.+20.*gRock)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`,
    final: 'outgoingLight+=uShade*(1.-gRock)*.07;',
  }));
  skirt.frustumCulled = false; group.add(skirt);
  const far = dress(Object.assign(new THREE.MeshBasicMaterial(), { userData: { uniforms: { uRock: { value: rock }, uLight: { value: range.light } } } }), {
    world: rise, fHead: `${CLIFF} uniform sampler2D uLight; uniform vec3 uSunI,uSkyI;`,
    final: /* glsl */`{ vec2 q=vec2((vW.x-(${RANGE.X}.))/${RANGE.SIZE}.,(-vW.z-(${RANGE.S}.))/${RANGE.SIZE}.); vec3 L=texture2D(uLight,q).rgb; float sunlit=L.r*L.r;
      vec3 gn=normalize(cross(dFdx(vW),dFdy(vW))); if(gn.y<0.) gn=-gn;
      vec3 rk=mix(cliff(vW,gn,1130.),cliff(vW+70.,gn,313.),.5); rk=mix(vec3(dot(rk,vec3(.33))),rk,.6); float lm=dot(rk,vec3(.33));
      float rock=smoothstep(.30,.62,L.b+(.17-lm)*1.1);
      vec3 alb=mix(vec3(.86,.89,.94),rk*vec3(1.12,.98,.88)*1.15,rock);
      sunlit*=mix(1.,clamp(.45+lm*2.9,.4,1.35),.3+.7*rock);
      outgoingLight=alb*(uSunI*sunlit*1.15+uSkyI*mix(.28,1.,L.g*L.g)*1.05)+uShade*(1.-rock)*.035; }`,
  });
  const tiles = range.tiles.map((g) => { const m = new THREE.Mesh(g, far); group.add(m); return m; });
  group.children.slice(1).forEach((m) => { m.position.y = base; m.updateMatrixWorld(); m.matrixAutoUpdate = false; });
  return { group, base, update(aerial) { for (const t of tiles) t.frustumCulled = !aerial; } };
}

// Mist lying in the valley: broad soft cards that drift, thinned by noise.
export function buildMist(base) {
  const N = 26, r = rng(5), g = new THREE.PlaneGeometry(1, 1), inst = new Float32Array(N * 4); for (let i = 0; i < N; i++) inst[i * 4 + 3] = r();
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `${AIR} attribute float aSeed; varying vec2 vQ; varying vec3 vP; varying float vS; void main(){ vQ=uv; vS=aSeed; vec3 c=(modelMatrix*instanceMatrix[3]).xyz; c.x+=sin(uTime*.012+aSeed*40.)*160.; vec2 sz=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); vec3 f=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)); vec3 rt=vec3(f.z,0.,-f.x); vP=c+rt*position.x*sz.x+vec3(0.,position.y*sz.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `${AIR} varying vec2 vQ; varying vec3 vP; varying float vS; void main(){ vec2 q=vQ-.5; float e=smoothstep(.5,.12,abs(q.x))*smoothstep(.5,.08,abs(q.y)); if(e<=0.) discard;
      float n=fbm(vec2(q.x*5.,q.y*2.6)+vS*50.+vec2(uTime*.012,-uTime*.004)); float a=e*smoothstep(.30,.78,n+e*.18)*.62*smoothstep(500.,1500.,distance(cameraPosition,vP))*(1.-uPaper)*smoothstep(.8,1.,uRise);
      vec3 v=normalize(vP-cameraPosition); float m=pow(max(dot(v,uSunDir),0.),5.); gl_FragColor=vec4(mix(uFog*1.12+uSunCol*.05,uGlow*1.15,m),a*(1.-.45*uNight)); }`,
  }), N);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, r), 1));
  const o = new THREE.Object3D(); for (let i = 0; i < N; i++) { const s = 2700 + (i / N) * 2600 + r() * 300, x = (r() - 0.5) * 5200; o.position.set(x, base - 190 + r() * 330 + (s - 2700) * 0.09, -s); o.scale.set(1700 + r() * 1700, 300 + r() * 330, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  m.frustumCulled = false; m.renderOrder = 2; return m;
}
