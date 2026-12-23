import * as THREE from 'three';
import { dress, U, SUN } from './air.js';
import { X0, NX, S0, CELL } from './field.js';
import { smooth } from './rand.js';

const SNOW = {
  airOff: true,
  vHead: 'attribute float aPiste; varying float vPiste; varying float vRise;',
  vert: 'vPiste=aPiste;',
  world: 'vRise=riseAt(-wPos.z); float realY=wPos.y; wPos.xyz=risen(wPos.xyz);',
  fHead: /* glsl */`
    varying float vPiste; varying float vRise;
    uniform sampler2D uCells,uCanopy,uTrail,uTrailFar; uniform vec2 uTrailPos; uniform float uMap; uniform vec2 uPick;
    float gLit; float gCut; float gShade;
    vec2 cellUv(vec2 p){ return vec2(-p.y/${CELL}./uWeeks,(p.x/${CELL}.+3.5)/7.); }
    float trailH(vec2 p){ vec4 t=texture2D(uTrail,p/51.2); return t.g*.5*(1.-smoothstep(.0,.35,t.r))-t.r; }
    float trailF(vec2 p){ vec2 q=vec2((p.x+160.)/320.,(-p.y+20.)/(uLen+220.)); if(q.x<0.||q.x>1.) return 0.; vec4 t=texture2D(uTrailFar,q); return t.g*.5*(1.-smoothstep(.0,.35,t.r))-t.r; }
    float nearMask(vec2 p){ vec2 q=abs(p-uTrailPos)/25.6; return 1.-smoothstep(.82,.96,max(q.x,q.y)); }
    vec3 graphCol(float l){ l*=4.; vec3 c=vec3(.83,.85,.87); c=mix(c,vec3(.33,.81,.39),step(.5,l)); c=mix(c,vec3(.051,.552,.125),step(1.5,l)); c=mix(c,vec3(.03,.356,.077),step(2.5,l)); return mix(c,vec3(.015,.156,.041),step(3.5,l)); }`,
  color: /* glsl */`
    float dist=length(vW-cameraPosition);
    diffuseColor.rgb=vec3(.90,.925,.955);
    float nM=nearMask(vW.xz);
    float th=mix(trailF(vW.xz)*.75,trailH(vW.xz),nM);
    gCut=clamp(-th,0.,1.);
    diffuseColor.rgb*=1.-gCut*vec3(.30,.19,.09);
    float wide=fbm(vW.xz*.035); diffuseColor.rgb*=.90+.16*wide; diffuseColor.rgb*=1.-.10*smoothstep(.1,.45,gfbm(vW.xz*vec2(.5,1.2)))*(1.-smoothstep(40.,160.,dist));
    gShade=mix(1.,1.-.82*texture2D(uCanopy,vec2((vW.x+230.)/460.,(-vW.z+140.)/uCanopyLen)).r,smoothstep(38.,66.,length(vW.xz-uFocus.xz)));`,
  normal: /* glsl */`
    { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 g=vec2(0.);
      float near=(1.-smoothstep(12.,75.,dist))*(1.-smoothstep(.15,.5,fwidth(vW.x)*19.));
      vec2 p=vW.xz;
      // wind crust off piste, corduroy on it
      float e=.05; vec2 q=p*vec2(.42,1.15)+gnoise(p*.17)*1.1; float a0=gfbm(q);
      g+=vec2(gfbm(q+vec2(e,0.))-a0,gfbm(q+vec2(0.,e))-a0)/e*.62*(1.-.42*vPiste)*(1.-smoothstep(26.,130.,dist));
      { vec2 r=p*vec2(.115,.21)+gnoise(p*.05)*1.4; float b0=gfbm(r); g+=vec2(gfbm(r+vec2(.04,0.))-b0,gfbm(r+vec2(0.,.04))-b0)/.04*.20; }
      float cw=fwidth(p.x)/.16; float cord=1.-smoothstep(.12,.42,cw);
      g.x+=cos(p.x*6.2831/.16)*.05*vPiste*cord*(1.-gCut)*(.6+.8*gnoise(p*vec2(1.1,.23)));
      if(near>0.){ float n0=gnoise(p*19.); g+=vec2(gnoise(p*19.+vec2(.2,0.))-n0,gnoise(p*19.+vec2(0.,.2))-n0)*.8*near; }
      float t=mix(.34,.07,nM); 
      vec2 tg=nM>.5?vec2(trailH(p+vec2(t,0.))-trailH(p-vec2(t,0.)),trailH(p+vec2(0.,t))-trailH(p-vec2(0.,t))):vec2(trailF(p+vec2(t,0.))-trailF(p-vec2(t,0.)),trailF(p+vec2(0.,t))-trailF(p-vec2(0.,t)));
      g+=tg/(2.*t)*mix(.5,.15,nM);
      wn=normalize(wn-vec3(g.x,0.,g.y)*1.05); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`,
  direct: 'directLight.color*=gShade;',
  final: /* glsl */`
    { vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 V=normalize(cameraPosition-vW);
      float lum=dot(reflectedLight.directDiffuse,vec3(.33));
      float lit01=clamp(lum*1.4,0.,1.);
      // light bleeding through the pack: shadows stay blue, sunlit crests glow
      float wrap=clamp((dot(wn,uSunDir)+.45)/1.45,0.,1.);
      outgoingLight+=uShade*(1.-lit01)*.10*(.6+.4*wrap);
      outgoingLight+=uSunCol*pow(max(dot(-V,uSunDir),0.),4.)*lit01*.32*pow(1.-max(dot(wn,V),0.),2.);
      // glints: each grain catches the sun from one angle only
      float sf=1.-smoothstep(3.,46.,dist);
      if(sf>0.){ vec2 gp=vW.xz*34.; vec2 id=floor(gp); float r=h21(id); vec2 o=fract(gp)-.5;
        float tw=fract(r*17.+dot(V,vec3(13.,29.,17.))*1.7+dot(id,vec2(.013,.027)));
        outgoingLight+=uSunCol*step(.86,r)*smoothstep(.965,1.,tw)*smoothstep(.45,.1,length(o))*sf*(.15+lit01)*7.; 
        vec2 gq=vW.xz*9.; float r2=h21(floor(gq)+91.); float t2=fract(r2*31.+dot(V,vec3(23.,11.,19.))*1.3);
        outgoingLight+=uSunCol*step(.93,r2)*smoothstep(.975,1.,t2)*smoothstep(.16,.02,length(fract(gq)-.5))*sf*(.1+lit01)*14.; }
      // days you have ridden warm the snow around them
      vec2 cu=cellUv(vW.xz); float inG=step(0.,cu.x)*step(cu.x,1.)*step(-.04,cu.y)*step(cu.y,1.04);
      gLit=texture2D(uCells,cu).g*inG;
      outgoingLight+=uWarm*gLit*gLit*mix(.05,.62,uNight)*(.55+.45*wn.y);
      outgoingLight=air(outgoingLight,vW);
      // the graph itself, and the contour lines while the mountain rises out of it
      vec2 gc=vec2(-vW.z/${CELL}.,vW.x/${CELL}.+3.5); vec2 ce=(floor(gc)+.5); vec2 lq=abs(gc-ce);
      vec4 cd=texture2D(uCells,vec2(ce.x/uWeeks,ce.y/7.));
      float sd=length(max(lq-vec2(.33),0.))-.09; float aa=fwidth(gc.x)+.004;
      float in7=step(0.,gc.x)*step(gc.x,uWeeks)*step(0.,gc.y)*step(gc.y,7.)*step(.5,cd.b)*step(gc.x+gc.y*.35,uInk*(uWeeks+3.));
      float plate=(1.-smoothstep(-aa,aa,sd))*in7;
      float up=smoothstep(0.,.9,vRise);
      float ink=plate*(1.-smoothstep(.35,.95,vRise));
      vec3 flatCol=mix(uPaperCol,graphCol(cd.r),plate);
      float ct=vW.y/12.; float cl=1.-smoothstep(0.,1.6,abs(fract(ct-.5)-.5)/max(fwidth(ct),1e-4));
      float band=smoothstep(.02,.25,vRise)*(1.-smoothstep(.75,1.,vRise));
      vec3 mapCol=mix(flatCol,vec3(.10,.24,.26),cl*band*.55);
      outgoingLight=mix(mapCol,outgoingLight,smoothstep(.45,1.,vRise));
      // year map: the squares show through the snow, contours outside them
      if(uMap>.001){ float px=fwidth(gc.x); float edge=(1.-smoothstep(px*.7,px*1.7,abs(sd)))*in7; float pk=step(length(ce-uPick),.1)*in7;
        float lm=dot(outgoingLight,vec3(.3,.6,.1)); vec3 sq=graphCol(cd.r)*(.35+.85*min(lm,1.4)); outgoingLight=mix(outgoingLight,sq,step(.1,cd.r)*.9*plate*uMap);
        outgoingLight=mix(outgoingLight,vec3(.03,.13,.11),edge*.34*uMap); outgoingLight=mix(outgoingLight,vec3(.05,.17,.17),cl*.22*uMap*(1.-in7)); outgoingLight=mix(outgoingLight,vec3(1.,.27,.05),pk*max(edge,plate*.75)*uMap); } }`,
};

export function buildTerrain(field) {
  const { H, NS } = field, group = new THREE.Group();
  const mat = dress(new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, envMapIntensity: 0.12 }), SNOW);
  const N = 32, STEP = [1, 2, 4, 8], RING = (N + 1) ** 2;
  // Four index buffers share one vertex layout; skirts hide the seams between them.
  const indices = STEP.map((st) => {
    const idx = [], v = (i, j) => i * (N + 1) + j;
    for (let i = 0; i < N; i += st) for (let j = 0; j < N; j += st) { const a = v(i, j), b = v(i, j + st), c = v(i + st, j), d = v(i + st, j + st); idx.push(a, b, c, b, d, c); }
    const skirt = (get, base, flip) => { for (let k = 0; k < N; k += st) { const a = get(k), b = get(k + st), c = base + k, d = base + k + st; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); } };
    skirt((k) => v(0, k), RING, true); skirt((k) => v(N, k), RING + N + 1, false); skirt((k) => v(k, 0), RING + 2 * (N + 1), false); skirt((k) => v(k, N), RING + 3 * (N + 1), true);
    return new THREE.BufferAttribute(new Uint16Array(idx), 1);
  });
  const chunks = [], NVX = RING + 4 * (N + 1);
  const hAt = (i, j) => H[Math.min(NS - 1, Math.max(0, i)) * NX + Math.min(NX - 1, Math.max(0, j))];
  for (let ci = 0; ci < NS - 1; ci += N) for (let cj = 0; cj < NX - 1; cj += N) {
    const pos = new Float32Array(NVX * 3), nor = new Int16Array(NVX * 4), pis = new Uint8Array(NVX);
    let lo = 1e9, hi = -1e9;
    const write = (k, i, j, dy) => {
      i = Math.min(i, NS - 1); j = Math.min(j, NX - 1);
      const y = hAt(i, j), x = j + X0, s = i + S0;
      pos[k * 3] = x; pos[k * 3 + 1] = y - dy; pos[k * 3 + 2] = -s;
      let nx = hAt(i, j - 1) - hAt(i, j + 1), nz = hAt(i + 1, j) - hAt(i - 1, j); const l = 32767 / Math.hypot(nx, 2, nz);
      nor[k * 4] = nx * l; nor[k * 4 + 1] = 2 * l; nor[k * 4 + 2] = nz * l;
      pis[k] = 255 * (1 - smooth(5.5, 8, Math.abs(x - field.pisteX(s)))) * smooth(-60, -20, s);
      if (y < lo) lo = y; if (y > hi) hi = y;
    };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) write(i * (N + 1) + j, ci + i, cj + j, 0);
    for (let k = 0; k <= N; k++) { write(RING + k, ci, cj + k, 4); write(RING + N + 1 + k, ci + N, cj + k, 4); write(RING + 2 * (N + 1) + k, ci + k, cj, 4); write(RING + 3 * (N + 1) + k, ci + k, cj + N, 4); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    geo.setAttribute('aPiste', new THREE.BufferAttribute(pis, 1, true));
    geo.setIndex(indices[3]);
    const c = new THREE.Vector3(cj + X0 + N / 2, (lo + hi) / 2, -(ci + S0 + N / 2));
    geo.boundingSphere = new THREE.Sphere(c, Math.hypot(N * 0.75, (hi - lo) / 2 + 4));
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.castShadow = false;
    group.add(m); chunks.push({ m, c, lod: 3 });
  }
  const flat = new THREE.Vector3();
  return {
    group, material: mat,
    update(cam, opening) {
      for (const k of chunks) {
        const d = k.c.distanceTo(cam), lod = opening ? 2 : d < 75 ? 0 : d < 170 ? 1 : d < 420 ? 2 : 3;
        if (lod !== k.lod) { k.lod = lod; k.m.geometry.setIndex(indices[lod]); }
        k.m.frustumCulled = !opening;
      }
    },
  };
}

// Long soft tree shadows for everything beyond the live shadow map.
export function paintCanopy(field) {
  const px = 2, w = 460 * px, h = Math.min(8192, Math.ceil(field.NS * px)), k = h / field.NS;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
  const flat = Math.hypot(SUN.x, SUN.z), ux = -SUN.x / flat, us = SUN.z / flat;
  for (const t of field.trees) {
    const len = t.h * 1.35, r = t.h * 0.2, x = (t.x + 230) * px, y = (t.s - S0) * k, ex = x + ux * len * px, ey = y + us * len * k;
    const gr = g.createLinearGradient(x, y, ex, ey); gr.addColorStop(0, 'rgba(200,0,0,1)'); gr.addColorStop(1, 'rgba(90,0,0,1)');
    g.fillStyle = gr; const a = Math.atan2(ey - y, ex - x), c = Math.cos(a + 1.5708) * r * px, s = Math.sin(a + 1.5708) * r * px;
    g.beginPath(); g.moveTo(x + c, y + s); g.lineTo(ex, ey); g.lineTo(x - c, y - s); g.arc(x, y, r * px, a - 1.57, a + 1.57, true); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  U.uCanopy.value = t; U.uCanopyLen.value = field.NS;
  return t;
}

export function cellTexture(year) {
  const w = year.weeks, a = new Uint8Array(w * 7 * 4);
  year.cells.forEach((c, i) => { const k = ((i % 7) * w + ((i / 7) | 0)) * 4; a[k] = c ? Math.round((c.level / 4) * 255) : 0; a[k + 2] = c ? 255 : 0; a[k + 3] = 255; });
  const t = new THREE.DataTexture(a, w, 7); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  U.uCells.value = t; U.uWeeks.value = w;
  const glow = new Float32Array(w * 7);
  return {
    texture: t, reset() { glow.fill(0); for (let k = 0; k < w * 7; k++) a[k * 4 + 1] = 0; t.needsUpdate = true; },
    light(i) { const k = (i % 7) * w + ((i / 7) | 0); if (!glow[k]) glow[k] = 0.001; },
    update(dt) { let ch = false; for (let k = 0; k < glow.length; k++) if (glow[k] > 0 && glow[k] < 1) { glow[k] = Math.min(1, glow[k] + dt * 1.6); a[k * 4 + 1] = glow[k] * 255; ch = true; } if (ch) t.needsUpdate = true; },
  };
}
