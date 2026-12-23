import * as THREE from 'three';
import { dress } from './air.js';
import { rng, lerp } from './rand.js';

// Spruce built from drooping branch cards. Each card is folded along its stem and bent under
// its own weight, so the photographed branch reads as a volume from any side.
function spruce(seed, whorls, cards, segs, base = 0.07) {
  const r = rng(seed), p = [], n = [], uv = [], idx = [];
  const v = (x, y, z, nx, ny, nz, a, b) => { const l = Math.hypot(nx, ny, nz) || 1; p.push(x, y, z); n.push(nx / l, ny / l, nz / l); uv.push(a, b); return p.length / 3 - 1; };
  const sides = segs > 1 ? 8 : 4;
  for (let i = 0; i < sides; i++) { const a = (i / sides) * 6.283, b = ((i + 1) / sides) * 6.283, R = 0.0135; const q = [v(Math.cos(a) * R, -0.03, Math.sin(a) * R, Math.cos(a), 0, Math.sin(a), 0.5, -1), v(Math.cos(b) * R, -0.03, Math.sin(b) * R, Math.cos(b), 0, Math.sin(b), 0.5, -1), v(0, 0.95, 0, 0, 1, 0, 0.5, -1)]; idx.push(q[0], q[2], q[1]); }
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1), y = base + (0.965 - base) * t ** 0.9, R = 0.195 * (1 - t) ** 0.78 + 0.022, cnt = Math.max(3, Math.round(cards * (1 - t * 0.5))), rot = w * 2.399 + r();
    for (let f = 0; f < cnt; f++) {
      const a = rot + (f / cnt) * 6.283 + (r() - 0.5) * 0.5, L = R * (0.8 + r() * 0.42), W = L * (0.74 + r() * 0.2) + 0.012, droop = lerp(0.62, -0.75, t ** 1.7) + (r() - 0.5) * 0.22, ca = Math.cos(a), sa = Math.sin(a), lift = (r() - 0.5) * 0.028, roll = (r() - 0.5) * 0.3, flip = r() < 0.5 ? 1 : -1;
      let prev = null;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs, d = L * (u * 0.98 + 0.01), yy = y + lift - L * (droop * u + 0.26 * u * u - 0.16 * u ** 3), hw = W * 0.5, drop = hw * (0.34 + 0.2 * u), up = 0.85, out = 0.5 + u * 0.45;
        const row = [v(ca * d - sa * hw, yy - drop + roll * hw, sa * d + ca * hw, ca * out - sa * 0.5, up * 0.7, sa * out + ca * 0.5, 0.5 - 0.5 * flip, u), v(ca * d, yy, sa * d, ca * out * 0.7, 1, sa * out * 0.7, 0.5, u), v(ca * d + sa * hw, yy - drop - roll * hw, sa * d - ca * hw, ca * out + sa * 0.5, up * 0.7, sa * out - ca * 0.5, 0.5 + 0.5 * flip, u)];
        if (prev) for (let k = 0; k < 2; k++) idx.push(prev[k], prev[k + 1], row[k], prev[k + 1], row[k + 1], row[k]);
        prev = row;
      }
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, c] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), c)); g.setIndex(idx);
  return g;
}

let branch;
export const loadBranch = () => (branch ??= new THREE.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'tex/branch.webp').then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }));

export const TREE_HOOKS = {
  vHead: 'attribute vec4 aInfo; varying vec4 vInfo; varying vec3 vO; varying float vR;',
  vert: 'vInfo=aInfo; float hh=length(instanceMatrix[1].xyz); vO=transformed*hh; { float sway=sin(uTime*1.3+aInfo.w*40.)*.006*transformed.y*transformed.y; transformed.x+=sway; }',
  world: `{ vec3 root=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz; float g=smoothstep(.25,1.,riseAt(-root.z+aInfo.w*60.)); vR=g; float ry=mix(uFlatY-3.,root.y,riseAt(-root.z)); wPos.xyz=vec3(root.x,ry,root.z)+(wPos.xyz-root)*g; }`,
};
function treeMaterial(map) {
  return dress(new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, alphaToCoverage: true, roughness: 0.88, side: THREE.DoubleSide, envMapIntensity: 0.25 }), {
    ...TREE_HOOKS, airOff: true,
    fHead: 'varying vec4 vInfo; varying vec3 vO; varying float vR; uniform sampler2D uCells; uniform float uMap; uniform vec3 uRider; float gS;',
    color: /* glsl */`
      float dd=length(vW-cameraPosition); if(dd<3.4&&h21(gl_FragCoord.xy)>(dd-1.2)/2.2) discard;
      { vec3 ax=uRider-cameraPosition; float al=length(ax); ax/=al; float at=dot(vW-cameraPosition,ax); // open a window when a tree stands between the lens and the rider
        if(at>0.&&at<al-.5&&al<40.){ float off=length(vW-cameraPosition-ax*at); if(off<mix(.9,1.5,at/al)*(.75+.5*h21(gl_FragCoord.xy))) discard; } }
      vec3 nn=inverseTransformDirection(normalize(vNormal),viewMatrix); float above=smoothstep(-.12,.16,dot(normalize(vNormal),normalize(vViewPosition))); // seen from the snowy side
      bool bark=vMapUv.y<-.5;
      if(bark){ diffuseColor=vec4(mix(vec3(.10,.066,.05),vec3(.22,.17,.14),vnoise(vec2(atan(vO.z,vO.x)*9.,vO.y*2.2))),1.); gS=0.; }
      else {
        // keep needles solid as the card shrinks into the distance
        float lod=log2(max(1.,length(fwidth(vMapUv))*900.)); diffuseColor.a=clamp((diffuseColor.a*(1.+lod*.22)-.35)/max(fwidth(diffuseColor.a),.08)+.5,0.,1.);
        vec3 tx=diffuseColor.rgb; float white=smoothstep(.10,.42,min(tx.r,tx.b));
        vec3 needle=tx*mix(vec3(.92,1.16,.94),vec3(.50,.70,.72),clamp(vInfo.z,0.,1.))*(.75+.5*vnoise(vO.xy*1.7+vInfo.w*50.));
        // inner branches sit in their own shade
        float ao=mix(.28,1.,smoothstep(0.,.75,vMapUv.y))*mix(.6,1.,smoothstep(.0,.35,nn.y+.2));
        float load=smoothstep(.20,.62,nn.y*.8+vnoise(vO.xz*2.6+vInfo.w*90.)*.55-.16)*mix(.08,1.,above);
        gS=clamp(white*(.3+.8*load)*mix(.45,1.,above)+load*smoothstep(.34,.66,vnoise(vO.xz*6.+vO.y*3.5)),0.,1.); gS=mix(gS,max(gS,.36),smoothstep(60.,240.,dd));
        diffuseColor.rgb=mix(needle*ao,vec3(.86,.90,.95)*mix(.72,1.,ao),gS); }`,
    normal: 'if(!gl_FrontFacing) normal=-normal;',
    final: /* glsl */`
      { vec3 V=normalize(cameraPosition-vW);
        outgoingLight+=diffuseColor.rgb*uSunCol*pow(max(dot(-V,uSunDir),0.),3.)*mix(1.1,.35,gS);
        outgoingLight+=uShade*gS*.05;
        float lit=vInfo.x<0.?0.:texture2D(uCells,vInfo.xy).g;
        lit*=smoothstep(.12,.6,uNight); if(lit>.004){ float cs=clamp(dd*.012,.42,3.2); vec3 q=vO/cs; vec3 id=floor(q); vec3 fq=fract(q)-.5; float r=h21(id.xz+id.y*17.3+vInfo.w*31.);
          vec3 o=(vec3(fract(r*13.),fract(r*29.),fract(r*53.))-.5)*.45; float rad=length(fq-o);
          float tw=.75+.25*sin(uTime*2.2+r*60.); float on=step(.42,r)*smoothstep(0.,.35,lit-vO.y*.02*(1.-lit));
          float dotL=smoothstep(.17,.03,rad)*on*tw;
          outgoingLight+=uWarm*(dotL*mix(5.,11.,uNight)+.07*lit*mix(.6,2.2,uNight)*(.4+gS)+smoothstep(.5,.0,rad)*on*.35*mix(.4,1.,uNight)); }
        outgoingLight=air(outgoingLight,vW);
        outgoingLight=mix(outgoingLight,mix(vec3(.10,.42,.18),vec3(.015,.13,.06),clamp(vInfo.z,0.,1.))*(.45+.8*max(nn.y,0.))*(vInfo.x<0.?.75:1.),uMap*.8);
        vec3 inkCol=mix(vec3(.33,.62,.36),vec3(.02,.17,.07),clamp(vInfo.z,0.,1.));
        outgoingLight=mix(outgoingLight,inkCol*(.75+.35*nn.y),uPaper*step(uRise,.999)); }`,
  });
}

export function buildTrees(field, map) {
  const list = field.trees, group = new THREE.Group(), mat = treeMaterial(map), W = field.year.weeks;
  const lods = [spruce(3, 19, 8, 3), spruce(8, 21, 7, 3, 0.05), spruce(5, 10, 6, 1), spruce(6, 6, 4, 1)];
  const caps = [140, 140, 1100, list.length + 1];
  const meshes = lods.map((g, i) => {
    const m = new THREE.InstancedMesh(g, mat, Math.min(caps[i], list.length + 1)); m.frustumCulled = false; m.castShadow = i < 3; m.receiveShadow = i < 3;
    g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 4), 4)); m.count = 0; group.add(m); return m;
  });
  const M = new Float32Array(list.length * 16), I = new Float32Array(list.length * 4), o = new THREE.Object3D();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y, -t.s); o.rotation.set((t.seed - 0.5) * 0.06, t.rot, (t.seed * 7 % 1 - 0.5) * 0.06); const w = 0.88 + t.seed * 0.34; o.scale.set(t.h * w, t.h, t.h * w); o.updateMatrix(); o.matrix.toArray(M, i * 16);
    const c = t.cell; I.set(c < 0 ? [-1, 0, t.tone, t.seed] : [(((c / 7) | 0) + 0.5) / W, ((c % 7) + 0.5) / 7, t.tone, t.seed], i * 4);
  });
  const order = list.map((_, i) => i).sort((a, b) => list[a].s - list[b].s);
  const dir = new THREE.Vector3(); let last = new THREE.Vector3(1e9, 0, 0), lastDir = new THREE.Vector3();
  return {
    group, material: mat, meshes,
    update(cam, all = false) {
      cam.getWorldDirection(dir);
      if (!all && last.distanceTo(cam.position) < 2.5 && lastDir.dot(dir) > 0.9995) return;
      last.copy(cam.position); lastDir.copy(dir); const n = [0, 0, 0, 0], P = cam.position;
      for (const i of order) {
        const t = list[i], dx = t.x - P.x, dy = t.y - P.y, dz = -t.s - P.z, d2 = dx * dx + dy * dy + dz * dz;
        if (!all && d2 > 3600 && dx * dir.x + dy * dir.y + dz * dir.z < 0) continue;
        let l = all ? 2 : d2 < 2700 ? (i & 1) : d2 < 32000 ? 2 : 3;
        if (n[l] >= meshes[l].instanceMatrix.count) l = 3; if (n[l] >= meshes[l].instanceMatrix.count) continue;
        const k = n[l]++; meshes[l].instanceMatrix.array.set(M.subarray(i * 16, i * 16 + 16), k * 16); meshes[l].geometry.attributes.aInfo.array.set(I.subarray(i * 4, i * 4 + 4), k * 4);
      }
      meshes.forEach((m, l) => { m.count = n[l]; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[l] * 16); m.instanceMatrix.needsUpdate = true; const a = m.geometry.attributes.aInfo; a.clearUpdateRanges(); a.addUpdateRange(0, n[l] * 4); a.needsUpdate = true; });
    },
    force() { last.set(1e9, 0, 0); },
  };
}
