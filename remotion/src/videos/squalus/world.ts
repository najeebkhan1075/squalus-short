// USS Squalus (1939): test dives off New Hampshire, main induction
// valve failure, 26 lost (never shown), 33 wait forward, Sculpin buoy
// telephone, McCann rescue chamber from Falcon, four trips, jammed
// fourth, hauled free by hand, Sailfish callback. Respectful, hopeful.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 165, el: 20 }, 12: { az: 165, el: 18 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private surface = new THREE.Group(); private underwater = new THREE.Group();
  private interior = new THREE.Group(); private deck = new THREE.Group();
  private home = new THREE.Group(); private dock = new THREE.Group();
  private sub = new THREE.Group(); private sub2 = new THREE.Group();
  private chamber = new THREE.Group(); private chamberDoor = new THREE.Group();
  private buoy = new THREE.Group(); private cup = new THREE.Group();
  private prop1 = new THREE.Group(); private flag = new THREE.Group();
  private valveWheel = new THREE.Group(); private flood = new THREE.Group();
  private hatchGlow: THREE.Mesh | null = null;
  private bubbles: THREE.Mesh[] = []; private kelp: THREE.Mesh[] = [];
  private confetti: THREE.Mesh[] = []; private rays: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const navyHull = M("navyHull", "#38506b"), navyHull2 = M("navyHull2", "#2e435c");
    const teal = M("seaTeal", "#2f7fa3"), seaDeep = M("seaDeep", "#1d5a7a"), sandM = M("seabed", "#c9b183");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const chamberPaint = M("chamberYellow", "#e8a13a"), chamberTrim = M("chamberRed", "#c0353a");

    // ---------- submarine builder (hull along +x, deck top ~y1.55) ----------
    const makeSub = (G: THREE.Group, hull: THREE.Material, withProp: boolean) => {
      const body = cyl(hull, 1.35, 1.35, 11.5, 0, 0.2, 0, 24); body.rotation.z = Math.PI / 2; G.add(body);
      G.add(sph(hull, 1.35, 5.75, 0.2, 0, 1.25, 1, 1)); // bow
      G.add(sph(hull, 1.35, -5.75, 0.2, 0, 1.45, 0.92, 0.92)); // stern taper
      G.add(bx(M("deckStripe", "#d8cfae"), -5.6, 1.42, -0.85, 5.9, 1.56, 0.85)); // deck walkway
      G.add(bx(red, -5.9, -0.75, -1.28, 6.1, -0.45, 1.28)); // waterline stripe hint
      // conning tower / sail
      const sail = new THREE.Group(); sail.position.set(0.6, 1.5, 0);
      sail.add(bx(hull, -1.5, 0, -0.75, 1.5, 1.7, 0.75));
      const sailTop = cyl(hull, 0.78, 0.78, 3.0, 0, 1.7, 0, 16); sailTop.rotation.z = Math.PI / 2; sail.add(sailTop);
      sail.add(bx(cream, -1.55, 1.15, -0.8, 1.55, 1.38, 0.8));
      for (let i = 0; i < 4; i++) sail.add(bx(glassSolid, -1.05 + i * 0.7 - 0.22, 0.72, 0.75, -1.05 + i * 0.7 + 0.22, 1.1, 0.82));
      const peri = cyl(steelD, 0.09, 0.11, 1.9, 0.7, 2.9, 0, 10); sail.add(peri);
      sail.add(bx(steelD, 0.7, 3.72, -0.16, 1.35, 3.95, 0.16));
      sail.add(cyl(steelD, 0.05, 0.07, 2.4, -0.9, 3.1, 0, 8)); // mast
      G.add(sail);
      // forward rescue hatch (where the bell docks)
      const hatch = cyl(brass, 0.85, 0.95, 0.5, 3.4, 1.72, 0, 20); G.add(hatch);
      const hatchLid = cyl(steelD, 0.78, 0.78, 0.18, 3.4, 2.02, 0, 20); G.add(hatchLid);
      const glow = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.62, 3.4, 2.14, 0, 1, 0.35, 1);
      glow.castShadow = false; glow.visible = false; G.add(glow);
      if (withProp) this.hatchGlow = glow;
      // dive planes + rudder + propeller
      for (const sz of [-1, 1]) {
        const plane = bx(hull, 4.4, -0.15, sz > 0 ? 1.1 : -2.5, 5.7, 0.08, sz > 0 ? 2.5 : -1.1);
        plane.rotation.x = sz * 0.12; G.add(plane);
        const sternPlane = bx(hull, -7.1, -0.1, sz > 0 ? 0.7 : -2.0, -5.9, 0.12, sz > 0 ? 2.0 : -0.7);
        G.add(sternPlane);
      }
      G.add(bx(hull, -7.15, -1.5, -0.14, -5.95, 1.15, 0.14)); // rudder
      if (withProp) {
        const P = this.prop1; P.position.set(-7.55, 0.2, 0);
        P.add(sph(brass, 0.3, 0, 0, 0));
        for (let i = 0; i < 3; i++) {
          const blade = sph(gold, 0.62, 0, 0.72, 0, 0.32, 1.25, 0.62);
          const holder = new THREE.Group(); holder.rotation.x = (i / 3) * Math.PI * 2; holder.add(blade); P.add(holder);
        }
        G.add(P);
      }
      // portholes row + rivet bands
      for (let i = 0; i < 7; i++) {
        const ring = mesh(new THREE.TorusGeometry(0.21, 0.06, 8, 16), brass, -4.2 + i * 1.35, 0.55, 1.32);
        G.add(ring);
        G.add(sph(glassSolid, 0.17, -4.2 + i * 1.35, 0.55, 1.3, 1, 1, 0.4));
      }
      for (const bxPos of [-3.4, 0.2, 3.8]) {
        const band = mesh(new THREE.TorusGeometry(1.37, 0.07, 8, 28), steelD, bxPos, 0.2, 0);
        band.rotation.y = Math.PI / 2; G.add(band);
      }
      G.traverse((o) => { o.frustumCulled = false; });
    };
    makeSub(this.sub, navyHull, true);
    makeSub(this.sub2, navyHull2, false);
    this.sub2.scale.setScalar(0.82);
    R.add(this.sub, this.sub2);
    // US flag on a stern staff (stripes + blue canton, no labels)
    {
      const F = this.flag;
      F.add(cyl(steelD, 0.05, 0.06, 3.4, 0, 1.7, 0, 8));
      for (let i = 0; i < 7; i++) F.add(bx(i % 2 ? white : red, 0.06, 1.95 + i * 0.19, -0.025, 2.2, 2.14 + i * 0.19, 0.025));
      F.add(bx(M("flagBlue", "#2c4a7c"), 0.06, 2.52, -0.035, 1.05, 3.28, 0.035));
      R.add(F);
    }

    // ---------- McCann rescue chamber (nine-ton bell) ----------
    {
      const C = this.chamber;
      const bell = cyl(chamberPaint, 1.02, 1.32, 2.3, 0, 1.35, 0, 24); C.add(bell);
      C.add(sph(chamberPaint, 1.04, 0, 2.5, 0, 1, 0.72, 1)); // dome
      C.add(cyl(chamberTrim, 1.34, 1.38, 0.34, 0, 0.42, 0, 24)); // lower band
      const seal = mesh(new THREE.TorusGeometry(1.22, 0.2, 12, 28), rubber, 0, 0.16, 0);
      seal.rotation.x = Math.PI / 2; C.add(seal); // rubber gasket
      C.add(cyl(steelD, 0.16, 0.2, 0.55, 0, 3.35, 0, 12)); // lifting eye post
      const eye = mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 20), steelD, 0, 3.78, 0); C.add(eye);
      for (const sz of [-1, 1]) { // side ballast tanks
        const tank = cyl(steel, 0.42, 0.42, 1.9, sz * 1.42, 1.35, 0, 16); C.add(tank);
        C.add(sph(steel, 0.42, sz * 1.42, 2.3, 0)); C.add(sph(steel, 0.42, sz * 1.42, 0.4, 0));
      }
      for (let i = 0; i < 5; i++) { // portholes with brass rings
        const a = -0.85 + i * 0.425, px = Math.sin(a) * 1.18, pz = Math.cos(a) * 1.18;
        const ring = mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 18), brass, px, 1.95, pz);
        ring.lookAt(px * 2, 1.95, pz * 2); C.add(ring);
        C.add(sph(glassSolid, 0.2, px * 0.99, 1.95, pz * 0.99, 1, 1, 1));
      }
      // front door (opens on dock shots)
      const D = this.chamberDoor; D.position.set(-0.52, 0, 1.18);
      D.add(bx(chamberTrim, 0, 0.35, -0.07, 1.04, 1.95, 0.07));
      D.add(bx(cream, 0.14, 0.55, 0.07, 0.9, 1.75, 0.12));
      const wheel = mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 20), brass, 0.52, 1.15, 0.18); D.add(wheel);
      C.add(D);
      const dark = bx(black, -0.5, 0.38, 1.05, 0.5, 1.92, 1.17); C.add(dark); // doorway behind door
      C.traverse((o) => { o.frustumCulled = false; });
      R.add(C);
    }
    // marker buoy with telephone box
    {
      const B = this.buoy;
      B.add(sph(red, 0.85, 0, 0, 0, 1, 0.82, 1));
      B.add(cyl(white, 0.88, 0.88, 0.34, 0, 0.05, 0, 20));
      B.add(cyl(steelD, 0.07, 0.09, 1.5, 0, 1.05, 0, 8));
      B.add(bx(yellow, -0.42, 1.55, -0.3, 0.42, 2.25, 0.3)); // telephone box
      B.add(sph(red, 0.17, 0, 2.48, 0));
      B.traverse((o) => { o.frustumCulled = false; });
      R.add(B);
    }

    // ---------- surface sea + New Hampshire coast ----------
    {
      const G = this.surface;
      const sea = mesh(new THREE.PlaneGeometry(340, 180), teal, 0, -0.95, -45);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      for (let i = 0; i < 16; i++) {
        const wcap = sph(white, 1, -38 + ((i * 53) % 76), -0.82, -8 - ((i * 29) % 30), 2.4, 0.16, 0.75);
        wcap.castShadow = false; G.add(wcap);
      }
      // coast hills + lighthouse + harbour houses behind
      for (let i = 0; i < 5; i++) {
        const hill = sph(M("hill" + (i % 3), ["#7d8c5a", "#8a9668", "#6e7f52"][i % 3]), 14, -42 + i * 21, -4.5, -34 - (i % 2) * 7, 1.3, 0.45, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      const lh = new THREE.Group(); lh.position.set(-15.5, -0.9, -24);
      lh.add(cyl(white, 1.15, 1.5, 7.5, 0, 3.75, 0, 18));
      lh.add(cyl(red, 1.28, 1.4, 1.6, 0, 2.6, 0, 18)); lh.add(cyl(red, 1.16, 1.24, 1.5, 0, 5.6, 0, 18));
      lh.add(cyl(black, 0.95, 0.95, 1.1, 0, 8.05, 0, 14));
      lh.add(sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.55, 0, 8.05, 0));
      const lhRoof = mesh(new THREE.ConeGeometry(1.25, 1.3, 14), red, 0, 9.25, 0); lh.add(lhRoof);
      G.add(lh);
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae"];
      for (let i = 0; i < 7; i++) {
        const x = -24 + i * 7.5, h = 4.5 + ((i * 41) % 3);
        if (Math.abs(x + 15.5) < 4) continue;
        const hg = new THREE.Group(); hg.position.set(x, -0.9, -27 - (i % 2) * 3);
        hg.add(bx(M("coastHouse" + (i % 5), cols[i % 5]), -2.6, 0, -2.2, 2.6, h, 2.2));
        const rf = mesh(new THREE.ConeGeometry(3.8, 2.2, 4), lam("coastRoof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 1.1, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.3, 1.3]) hg.add(bx(glassSolid, wx - 0.5, h * 0.42, 2.2, wx + 0.5, h * 0.42 + 1.3, 2.32));
        G.add(hg);
      }
      const b = new Batch();
      for (let i = 0; i < 12; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", -34 + i * 6.2, -0.9, -21 - (i % 3) * 2.5, 6 + (i % 4));
      b.build(G, false);
      // wake foam behind the sub
      for (let i = 0; i < 8; i++) {
        const foam = sph(white, 1, -9 - i * 1.7, -0.85, ((i * 37) % 5) - 2, 1.6, 0.14, 0.9);
        foam.castShadow = false; G.add(foam);
      }
      R.add(G);
    }

    // ---------- underwater: seabed, kelp, rays, bubbles ----------
    {
      const G = this.underwater;
      const back = bx(seaDeep, -60, -6, -26, 60, 30, -25); back.castShadow = false; G.add(back);
      const back2 = bx(M("seaMid", "#276a8c"), -60, 6, -25.8, 60, 30, -25.2); back2.castShadow = false; G.add(back2);
      const bed = mesh(new THREE.PlaneGeometry(160, 90), sandM, 0, -0.25, -12);
      bed.rotation.x = -Math.PI / 2; bed.castShadow = false; G.add(bed);
      for (let i = 0; i < 14; i++) {
        const rock = sph(M("rock" + (i % 3), ["#7a7f8a", "#8a8f9a", "#6a707c"][i % 3]), 0.8 + ((i * 37) % 10) / 9,
          -20 + ((i * 61) % 400) / 10, -0.1, -4 - ((i * 43) % 14), 1.3, 0.62, 1);
        G.add(rock);
      }
      for (let i = 0; i < 16; i++) { // kelp strands
        const kx = -19 + i * 2.55 + ((i * 31) % 10) / 8, kz = -7.5 - ((i * 29) % 7);
        const strand = mesh(new THREE.ConeGeometry(0.34, 5.2 + (i % 4), 7), M("kelp" + (i % 3), ["#3e7d4a", "#4c8c52", "#35705e"][i % 3]), kx, 2.2, kz);
        strand.castShadow = false; this.kelp.push(strand); G.add(strand);
      }
      for (let i = 0; i < 5; i++) { // light rays from the surface far above
        const ray = mesh(new THREE.PlaneGeometry(2.6, 26),
          new THREE.MeshBasicMaterial({ color: "#bfe3f2", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
          -13 + i * 6.5, 9, -13);
        ray.rotation.z = 0.32; ray.castShadow = false; ray.layers.set(NOINK);
        this.rays.push(ray); G.add(ray);
      }
      for (let i = 0; i < 34; i++) { // bubbles
        const bub = sph(new THREE.MeshBasicMaterial({ color: "#dff2fa", transparent: true, opacity: 0.385 }),
          0.1 + ((i * 37) % 10) / 55, 0, 0, 0);
        bub.castShadow = false; bub.layers.set(NOINK);
        this.bubbles.push(bub); R.add(bub);
      }
      // starfish + shells for colour on the seabed
      for (let i = 0; i < 8; i++) {
        const star = sph(M("star" + (i % 3), ["#e8762a", "#e8b93a", "#c25a7a"][i % 3]), 0.42,
          -15 + ((i * 71) % 300) / 10, 0.02, 2.5 + ((i * 37) % 40) / 10, 1, 0.28, 1);
        G.add(star);
      }
      R.add(G);
    }

    // ---------- forward compartment interior ----------
    {
      const G = this.interior;
      G.add(bx(M("intFloor", "#5a6474"), -16, -0.35, -7, 16, 0, 10));
      G.add(bx(M("intWall", "#7d8c9a"), -16, 0, -7.2, 16, 10, -6.6));
      G.add(bx(M("intWallLow", "#5f7086"), -16, 0, -6.65, 16, 2.2, -6.55));
      // curved hull ribs
      for (const rx of [-11, -5.5, 5.5, 11]) {
        const rib = mesh(new THREE.TorusGeometry(6.4, 0.3, 10, 28, Math.PI), steelD, rx, 0.2, -3.2);
        rib.rotation.y = Math.PI / 2; G.add(rib);
      }
      // watertight door centre-back with wheel
      const door = new THREE.Group(); door.position.set(0, 0, -6.45);
      door.add(bx(steelD, -1.7, 0, -0.18, 1.7, 4.6, 0.18));
      door.add(bx(M("doorPaint", "#8c9bab"), -1.4, 0.3, 0.18, 1.4, 4.3, 0.3));
      const port = mesh(new THREE.TorusGeometry(0.52, 0.13, 10, 22), brass, 0, 3.35, 0.34); door.add(port);
      door.add(sph(M("portGlass", "#2e6a8c"), 0.46, 0, 3.35, 0.3, 1, 1, 0.35));
      const VW = this.valveWheel; VW.position.set(0, 2.05, 0.55);
      VW.add(mesh(new THREE.TorusGeometry(0.78, 0.11, 10, 26), red));
      for (let i = 0; i < 3; i++) {
        const spoke = cyl(red, 0.07, 0.07, 1.5, 0, 0, 0, 8);
        spoke.rotation.z = (i / 3) * Math.PI; VW.add(spoke);
      }
      VW.add(sph(brass, 0.2, 0, 0, 0.05));
      door.add(VW);
      G.add(door);
      // flood water behind/around door (shot 4, gentle bubbles, no one shown)
      const FL = this.flood;
      const floodWater = bx(new THREE.MeshBasicMaterial({ color: "#3e8cb5", transparent: true, opacity: 0.38 }),
        -1.65, 0, -6.3, 1.65, 3.6, -5.9);
      floodWater.castShadow = false; floodWater.layers.set(NOINK); FL.add(floodWater);
      FL.visible = false; G.add(FL);
      // bunks both sides
      for (const bxPos of [-7.6, 7.6]) for (let lvl = 0; lvl < 2; lvl++) {
        const bunk = new THREE.Group(); bunk.position.set(bxPos, 0.55 + lvl * 1.85, -3.4);
        bunk.add(bx(steel, -2.9, 0, -1.05, 2.9, 0.22, 1.05));
        bunk.add(bx(white, -2.85, 0.22, -1.0, 2.85, 0.52, 1.0));
        bunk.add(bx(M("blanketNavy", "#2c4a7c"), -0.4, 0.52, -1.05, 2.9, 0.78, 1.05));
        bunk.add(bx(white, -2.75, 0.52, -0.8, -1.7, 0.92, 0.8));
        for (const px of [-2.8, 2.8]) bunk.add(bx(steelD, px - 0.1, -0.55 - lvl * 1.85, -0.95, px + 0.1, 0, 0.95));
        G.add(bunk);
      }
      // pipes + gauges + lamps along the back wall
      for (const py of [6.2, 6.85]) {
        const pipe = cyl(brass, 0.17, 0.17, 26, 0, py, -6.25, 12); pipe.rotation.z = Math.PI / 2; G.add(pipe);
      }
      for (let i = 0; i < 5; i++) {
        const gx = -9.6 + i * 4.8; if (Math.abs(gx) < 2.4) continue;
        const gauge = cyl(cream, 0.55, 0.55, 0.16, gx, 5.15, -6.45, 20); gauge.rotation.x = Math.PI / 2; G.add(gauge);
        const gring = mesh(new THREE.TorusGeometry(0.55, 0.09, 8, 22), brass, gx, 5.15, -6.34); G.add(gring);
        const needle = bx(black, gx - 0.05, 5.15, -6.3, gx + 0.38, 5.27, -6.26); needle.rotation.z = 0.6 + i * 0.3; G.add(needle);
      }
      for (const lx of [-6.5, 6.5]) {
        G.add(cyl(steelD, 0.05, 0.05, 1.4, lx, 8.6, -3.5, 8));
        const shadeLamp = mesh(new THREE.ConeGeometry(0.75, 0.7, 16), M("lampShade", "#3e7d4a"), lx, 7.75, -3.5); G.add(shadeLamp);
        const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, lx, 7.45, -3.5);
        bulb.castShadow = false; G.add(bulb);
      }
      // chart table + crates + coiled rope
      G.add(bx(planks, -8.6, 1.18, -5.2, -5.2, 1.4, -3.9));
      for (const lx of [-8.3, -5.5]) G.add(bx(steelD, lx - 0.14, 0, -5.0, lx + 0.14, 1.35, -4.1));
      G.add(bx(cream, -8.2, 1.4, -5.05, -5.6, 1.5, -4.05));
      const coil = mesh(new THREE.TorusGeometry(0.85, 0.3, 10, 24), M("rope", "#b3a078"), 5.6, 0.32, 1.8);
      coil.rotation.x = Math.PI / 2; G.add(coil);
      R.add(G);
    }

    // ---------- Falcon rescue-ship deck ----------
    {
      const G = this.deck;
      const sea = mesh(new THREE.PlaneGeometry(340, 120), teal, 0, -2.9, -55);
      sea.rotation.x = -Math.PI / 2; sea.castShadow = false; G.add(sea);
      for (let i = 0; i < 10; i++) {
        const wcap = sph(white, 1, -34 + ((i * 53) % 68), -2.78, -20 - ((i * 29) % 24), 2.4, 0.16, 0.75);
        wcap.castShadow = false; G.add(wcap);
      }
      G.add(bx(planks, -20, -0.4, -10, 20, 0, 10)); // deck
      G.add(bx(M("hullGrey", "#4a5566"), -20, -3.4, 9.4, 20, 0.95, 10.2)); // near bulwark
      G.add(bx(red, -20, 0.95, 9.4, 20, 1.18, 10.2));
      G.add(bx(white, -14, 0, -10, 14, 3.6, -6.8)); // superstructure
      for (let i = 0; i < 8; i++) G.add(bx(glassSolid, -11.5 + i * 3.3 - 0.7, 1.6, -6.8, -11.5 + i * 3.3 + 0.7, 2.9, -6.66));
      G.add(bx(steelD, -14.4, 3.6, -10.4, 14.4, 4.0, -6.4));
      const funnel = cyl(black, 1.6, 1.85, 6.2, 8.5, 6.8, -8.4); G.add(funnel);
      G.add(cyl(red, 1.68, 1.72, 1.1, 8.5, 9.1, -8.4));
      const mast = cyl(wood, 0.12, 0.17, 12, -10.5, 6, -5); G.add(mast);
      G.add(bx(wood, -14, 9.4, -5.12, -7, 9.66, -4.88));
      // A-frame crane over the moon-pool
      for (const sx of [-1, 1]) {
        const leg = cyl(steelD, 0.22, 0.28, 10.5, sx * 3.9, 4.6, -1.6, 12);
        leg.rotation.z = sx * 0.3; G.add(leg);
        G.add(bx(steelD, sx * 5.4 - 0.7, 0, -2.3, sx * 5.4 + 0.7, 0.8, -0.9));
      }
      const cross = cyl(steelD, 0.2, 0.2, 6.4, 0, 8.55, -1.6, 12); cross.rotation.z = Math.PI / 2; G.add(cross);
      G.add(sph(brass, 0.42, 0, 8.55, 0)); // pulley block
      // moon-pool: blue water opening in the deck under the chamber
      const pool = cyl(teal, 2.65, 2.65, 0.22, 0, 0.06, 0, 28); pool.castShadow = false; G.add(pool);
      const poolRim = mesh(new THREE.TorusGeometry(2.65, 0.18, 10, 32), steelD, 0, 0.2, 0);
      poolRim.rotation.x = Math.PI / 2; G.add(poolRim);
      // winches, crates, life rings, coiled cables
      for (const wx of [-7.5, 7.5]) {
        const drum = cyl(steelD, 0.95, 0.95, 1.7, wx, 1.05, -4.6, 18); drum.rotation.z = Math.PI / 2; G.add(drum);
        const wrap = cyl(M("cableWrap", "#6a707c"), 1.0, 1.0, 1.25, wx, 1.05, -4.6, 18); wrap.rotation.z = Math.PI / 2; G.add(wrap);
        G.add(bx(steelD, wx - 1.25, 0, -5.5, wx - 0.95, 1.5, -3.7));
        G.add(bx(steelD, wx + 0.95, 0, -5.5, wx + 1.25, 1.5, -3.7));
      }
      for (let i = 0; i < 5; i++) G.add(bx(M("deckCrate" + (i % 3), ["#a97c50", "#8a6a44", "#7d8c46"][i % 3]), -13 + i * 2.3, 0, 5.6, -11.8 + i * 2.3, 1.1, 6.8));
      for (const rx of [-10, -4, 4, 10]) {
        const ring = mesh(new THREE.TorusGeometry(0.62, 0.17, 10, 22), white, rx, 2.6, -6.62); G.add(ring);
        const seg = mesh(new THREE.TorusGeometry(0.62, 0.185, 10, 8, 1.5), red, rx, 2.6, -6.62); G.add(seg);
      }
      for (const cx of [-5.8, 5.8]) {
        const coil = mesh(new THREE.TorusGeometry(0.9, 0.32, 10, 24), M("rope2", "#b3a078"), cx, 0.34, 3.4);
        coil.rotation.x = Math.PI / 2; G.add(coil);
      }
      R.add(G);
    }

    // ---------- home analogy: cup docks onto bottle ----------
    {
      const G = this.home;
      G.add(bx(M("homeFloor", "#b98d5f"), -16, -0.35, -8, 16, 0, 10));
      G.add(bx(M("homeWall", "#f2dfc0"), -16, 0, -8.2, 16, 10.5, -7.6));
      G.add(bx(glassSolid, -11, 3.8, -7.65, -6, 8.2, -7.5));
      G.add(bx(white, -8.65, 3.8, -7.58, -8.35, 8.2, -7.46));
      G.add(bx(M("curtainRed", "#b54a52"), -11.7, 3.6, -7.55, -10.7, 8.5, -7.35));
      G.add(bx(M("curtainRed2", "#b54a52"), -6.3, 3.6, -7.55, -5.3, 8.5, -7.35));
      G.add(bx(wood, 6.2, 5.4, -7.62, 10.4, 8.2, -7.48));
      G.add(bx(M("pictureSea", "#7fb6c9"), 6.5, 5.7, -7.5, 10.1, 7.9, -7.42));
      G.add(sph(M("pictureSub", "#38506b"), 0.85, 8.3, 6.55, -7.38, 1.9, 0.62, 0.25));
      // table
      G.add(bx(planks, -4.6, 1.95, -2.6, 4.6, 2.3, 2.2));
      for (const [lx, lz] of [[-4.1, -2.1], [4.1, -2.1], [-4.1, 1.7], [4.1, 1.7]] as const)
        G.add(bx(wood, lx - 0.22, 0, lz - 0.22, lx + 0.22, 1.95, lz + 0.22));
      // giant bottle on the table (the "submarine")
      const bottle = new THREE.Group(); bottle.position.set(0, 2.3, -0.2);
      const glassGreen = twoTone(new THREE.MeshPhongMaterial({ color: "#3e8c6a", specular: "#ffffff", shininess: 80, transparent: true, opacity: 0.82 }), 0.1);
      bottle.add(cyl(glassGreen, 1.05, 1.15, 2.5, 0, 1.25, 0, 22));
      bottle.add(cyl(glassGreen, 0.42, 1.0, 0.95, 0, 2.95, 0, 22));
      bottle.add(cyl(glassGreen, 0.42, 0.42, 0.85, 0, 3.8, 0, 18));
      bottle.add(cyl(red, 0.5, 0.5, 0.28, 0, 4.32, 0, 18)); // bottle lip ring
      bottle.add(bx(cream, -0.95, 0.85, 1.02, 0.95, 1.95, 1.14)); // blank label
      const waterIn = cyl(teal, 0.98, 1.06, 1.7, 0, 0.9, 0, 20); waterIn.castShadow = false; bottle.add(waterIn);
      G.add(bottle);
      // upside-down cup (the "rescue chamber"), animated in update
      const CUP = this.cup;
      const cupWall = mesh(new THREE.CylinderGeometry(0.92, 1.28, 1.9, 24, 1, true),
        twoTone(new THREE.MeshPhongMaterial({ color: "#e8a13a", specular: "#ffffff", shininess: 60, side: THREE.DoubleSide }), 0.12), 0, 0.95, 0);
      CUP.add(cupWall);
      CUP.add(cyl(chamberPaint, 0.92, 0.92, 0.2, 0, 1.95, 0, 24)); // cup base (top when inverted)
      const cupSeal = mesh(new THREE.TorusGeometry(1.24, 0.17, 12, 28), rubber, 0, 0.06, 0);
      cupSeal.rotation.x = Math.PI / 2; CUP.add(cupSeal);
      const handle = mesh(new THREE.TorusGeometry(0.55, 0.13, 10, 22, Math.PI), chamberTrim, 1.35, 1.0, 0);
      handle.rotation.z = -Math.PI / 2; CUP.add(handle);
      CUP.traverse((o) => { o.frustumCulled = false; });
      G.add(CUP);
      const rug = cyl(M("rug", "#2c6aa8"), 4.2, 4.2, 0.08, 0, 0.05, 3.2, 28); rug.scale.z = 0.66; G.add(rug);
      const sofa = new THREE.Group(); sofa.position.set(-8.6, 0, -3.4);
      sofa.add(bx(M("sofa", "#4a7d8c"), -2.9, 0.45, -1.15, 2.9, 1.35, 1.15));
      sofa.add(bx(M("sofa2", "#3e6d7c"), -2.9, 1.35, -1.15, 2.9, 2.7, -0.55));
      G.add(sofa);
      R.add(G);
    }

    // ---------- dock: chamber honoured on a pedestal ----------
    {
      const G = this.dock, b = new Batch();
      b.add(quadUp(-60, 60, -50, 30, 40, 26, -0.05), lam("dockGrass", () => ({ map: grassHD() })));
      b.add(quadUp(-17, 17, -13, 8, 14, 9, 0.0), M("dockStone", "#b8ab94"));
      for (let i = 0; i < 12; i++) {
        const x = -28 + i * 5.2, z = i % 2 ? 8.5 : -14 - (i % 3) * 3;
        if (Math.abs(x) < 14 && z > 0) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 6.5 + (i % 4));
      }
      b.build(G, false);
      G.add(bx(stone, -3.4, 0, -3.2, 3.4, 0.85, 1.6)); // pedestal (chamber sits on top)
      G.add(bx(cream, -3.7, 0.85, -3.5, 3.7, 1.1, 1.9));
      G.add(bx(brass, -1.5, 0.22, 1.62, 1.5, 0.72, 1.78)); // blank plaque, no labels
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8"];
      for (let i = 0; i < 6; i++) {
        const x = -22 + i * 8.8, h = 5.5 + ((i * 41) % 3);
        const hg = new THREE.Group(); hg.position.set(x, 0, -18);
        hg.add(bx(M("dockHouse" + (i % 4), cols[i % 4]), -3.1, 0, -2.6, 3.1, h, 2.6));
        const rf = mesh(new THREE.ConeGeometry(4.4, 2.5, 4), lam("dockRoof" + (i % 2), () => ({ map: roofHD(i % 2 ? "#8f97a8" : "#a34a3a", i % 2 === 1) })), 0, h + 1.25, 0);
        rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
        for (const wx of [-1.6, 1.6]) hg.add(bx(glassSolid, wx - 0.55, h * 0.42, 2.6, wx + 0.55, h * 0.42 + 1.5, 2.72));
        G.add(hg);
      }
      const buntCols = ["#c0353a", "#f7f2e4", "#2c4a7c", "#e8b93a"];
      for (const bz of [-7, 3]) for (let i = 0; i < 22; i++) {
        const bxPos = -15 + i * 1.42, sag = Math.sin((i / 21) * Math.PI) * -0.85;
        const tri = mesh(new THREE.ConeGeometry(0.3, 0.68, 3), M("bunt" + (i % 4), buntCols[i % 4]), bxPos, 8.4 + sag, bz);
        tri.rotation.x = Math.PI; tri.scale.z = 0.18; G.add(tri);
      }
      for (const px of [-15.5, 15.5]) for (const pz of [-7, 3]) G.add(cyl(steelD, 0.09, 0.11, 8.5, px, 4.25, pz));
      for (let i = 0; i < 30; i++) {
        const cf = mesh(new THREE.PlaneGeometry(0.34, 0.22),
          new THREE.MeshBasicMaterial({ color: buntCols[i % 4], side: THREE.DoubleSide }));
        cf.castShadow = false; cf.visible = false; cf.layers.set(NOINK);
        this.confetti.push(cf); G.add(cf);
      }
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 1 && id !== 4 && id !== 5 && id !== 9 && id !== 10;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.surface.visible = id === 2 || id === 3 || id === 6 || id === 15;
    this.underwater.visible = id === 1 || id === 9;
    this.interior.visible = id === 4 || id === 5;
    this.deck.visible = id === 7 || id === 8 || id === 11 || id === 12 || id === 13;
    this.home.visible = id === 10;
    this.dock.visible = id === 14;
    this.sub.visible = id === 1 || id === 2 || id === 3 || id === 6 || id === 9 || id === 15;
    this.sub2.visible = id === 6;
    this.chamber.visible = id === 1 || id === 7 || id === 8 || id === 9 || id === 11 || id === 12 || id === 13 || id === 14;
    this.buoy.visible = id === 6;
    this.flag.visible = id === 2 || id === 3 || id === 15;
    this.flood.visible = id === 4;
    if (this.hatchGlow) this.hatchGlow.visible = id === 1 || id === 9;
    this.prop1.rotation.x = t * (id === 3 || id === 15 ? 7 : 2.2);
    this.flag.rotation.y = Math.sin(t * 1.8) * 0.14;
    this.valveWheel.rotation.z = id === 4 ? smooth((tau - 14.25) / 1.6) * 4.2 : 0.4;

    // ---- hero posing per shot (anchors from words.json) ----
    const bob = Math.sin(t * 1.4) * 0.12;
    if (id === 1) { // hook: bell knocks then docks on the sunken sub, golden
      this.sub.position.set(-1.5, 0.55, -1.6); this.sub.rotation.set(0, 0.1, 0.02);
      const knock = Math.abs(Math.sin(Math.max(0, tau - 0.7) * 5.2)) * (tau < 2.6 ? 0.34 : 0);
      const dock = smooth((tau - 2.4) / 1.2);
      this.chamber.position.set(1.9, 4.35 - dock * 1.62 + knock, -1.55);
      this.chamber.rotation.set(0, 0.25, Math.sin(t * 1.7) * 0.03);
      this.chamberDoor.rotation.y = -0.9 * smooth((tau - 3.3) / 0.6);
    } else if (id === 2) { // setting: Squalus on the surface off New Hampshire
      const dive = smooth((tau - 7.6) / 1.3) * 0.35;
      this.sub.position.set(0, 0.15 + bob - dive, -0.6); this.sub.rotation.set(0, 0.06, -0.03 - dive * 0.12);
      this.flag.position.set(-5.3, 1.35 + bob - dive, -0.6);
    } else if (id === 3) { // eighteen routine dives: gentle porpoising
      const porp = Math.sin((tau - 8.92) * 2.5);
      this.sub.position.set(0, 0.05 + porp * 0.42, -0.6);
      this.sub.rotation.set(0, 0.06, porp * 0.09);
      this.flag.position.set(-5.3, 1.25 + porp * 0.42, -0.6);
    } else if (id === 4 || id === 5) { // interior: valve, flood bubbles, then waiting
      this.sub.visible = false;
    } else if (id === 6) { // Sculpin finds the marker buoy, telephone line
      this.sub.position.set(-1.5, -2.6, -7); this.sub.rotation.set(0, 0.1, 0.04); // Squalus below, hinted
      this.sub2.position.set(0.4, 0.35 + bob, -0.7); this.sub2.rotation.set(0, -0.05, 0.02);
      const haul = smooth((tau - 27.9) / 1.4);
      this.buoy.position.set(-3.4 + haul * 1.1, -0.55 + haul * 1.15 + Math.sin(t * 2.2) * 0.1 * (1 - haul), 1.6);
      this.buoy.rotation.z = Math.sin(t * 1.9) * 0.12 * (1 - haul);
      this.flag.position.set(-6.2, 1.5 + bob, -0.7);
    } else if (id === 7) { // luckily/unluckily: chamber waits on Falcon deck
      const lift = smooth((tau - 30.27) / 1.1) * (1 - smooth((tau - 32.36) / 1.2));
      this.chamber.position.set(0, 0.15 + lift * 0.55, -1.1);
      this.chamber.rotation.set(0, Math.sin(t * 0.7) * 0.08, 0);
      this.chamberDoor.rotation.y = -0.55 * lift;
    } else if (id === 8) { // Falcon lowers the nine-ton chamber
      const lower = smooth((tau - 35.9) / 3.4);
      this.chamber.position.set(0, 4.9 - lower * 3.6, 0);
      this.chamber.rotation.set(0, 0.2, Math.sin(t * 1.6) * 0.035);
      this.chamberDoor.rotation.y = 0;
    } else if (id === 9) { // divers guide the bell onto the hatch, doors open
      this.sub.position.set(-1.5, 0.55, -1.6); this.sub.rotation.set(0, 0.1, 0.02);
      const dock = smooth((tau - 40.1) / 1.1);
      this.chamber.position.set(1.9 - (1 - dock) * 0.5, 4.5 - dock * 1.78, -1.55);
      this.chamber.rotation.set(0, 0.25, Math.sin(t * 1.7) * 0.025 * (1 - dock));
      this.chamberDoor.rotation.y = -1.05 * smooth((tau - 41.6) / 0.7);
    } else if (id === 10) { // cup docks onto the bottle
      const dock = smooth((tau - 44.5) / 1.5);
      this.cup.position.set(0, 6.95 - dock * 2.01 + Math.sin(t * 2) * 0.05 * (1 - dock), -0.2);
      this.cup.rotation.z = Math.sin(t * 1.8) * 0.05 * (1 - dock);
    } else if (id === 11) { // trips to daylight: bell surfaces, door opens, blankets
      const rise = smooth((tau - 46.9) / 1.8);
      this.chamber.position.set(0, 0.4 + rise * 0.75, -1.3);
      this.chamber.rotation.set(0, 0.15, Math.sin(t * 1.5) * 0.02);
      this.chamberDoor.rotation.y = -1.1 * smooth((tau - 48.0) / 0.8);
    } else if (id === 12) { // fourth trip jammed after midnight, cable taut
      const jam = smooth((tau - 51.69) / 0.8);
      const strain = Math.sin(t * 9) * 0.03 * jam;
      this.chamber.position.set(0.35 * jam, 3.15 - jam * 0.55, -0.4);
      this.chamber.rotation.set(0.1 * jam, 0.3, 0.24 * jam + strain);
      this.chamberDoor.rotation.y = 0;
    } else if (id === 13) { // hauled by hand, inch by inch, free at last
      const haul = smooth((tau - 53.9) / 2.7);
      this.chamber.position.set(0.35 * (1 - haul), 2.6 - haul * 1.55 + Math.sin(haul * Math.PI * 5) * 0.07, -0.9);
      this.chamber.rotation.set(0.1 * (1 - haul), 0.3 - haul * 0.15, 0.24 * (1 - haul));
      this.chamberDoor.rotation.y = -1.15 * smooth((tau - 56.9) / 0.8);
    } else if (id === 14) { // only rescue of its kind: chamber on the pedestal
      this.chamber.position.set(0, 1.1, -0.8);
      this.chamber.rotation.set(0, Math.sin(t * 0.5) * 0.06, 0);
      this.chamberDoor.rotation.y = -0.7;
    } else if (id === 15) { // Sailfish sails golden, bell-knock callback
      const sail = smooth((tau - 60.82) / 4.6);
      this.sub.position.set(-2.6 + sail * 4.6, 0.2 + bob, -0.6);
      this.sub.rotation.set(0, 0.06, Math.sin(t * 1.3) * 0.025);
      this.flag.position.set(-7.9 + sail * 4.6, 1.4 + bob, -0.6);
    }

    // ---- bubbles / kelp / confetti ----
    this.bubbles.forEach((bub, i) => {
      bub.visible = id === 1 || id === 4 || id === 9;
      if (!bub.visible) return;
      const cyc = ((t * 0.14 + i / 34) % 1);
      const srcX = id === 4 ? -2.6 + ((i * 53) % 52) / 10 : 1.2 + ((i * 61) % 60) / 10;
      bub.position.set(srcX + Math.sin(i * 2.3 + t * 2.4) * 0.22, 0.4 + cyc * 6.4, id === 4 ? -5.2 : -1.4 + ((i * 37) % 30) / 12);
      const sc2 = 0.7 + cyc * 0.9; bub.scale.setScalar(sc2);
      (bub.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.sin(cyc * Math.PI);
    });
    this.kelp.forEach((k, i) => { k.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.09; });
    this.confetti.forEach((cf, i) => {
      cf.visible = id === 14;
      if (!cf.visible) return;
      const cyc = ((t * 0.16 + i / 30) % 1);
      cf.position.set(-9 + ((i * 61) % 180) / 10, 7.4 - cyc * 7.0, -3 + ((i * 37) % 70) / 10);
      cf.rotation.set(t * (2 + (i % 5)), t * 3 + i, i);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
