import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { CharacterSpec, ROSTER } from './roster';

export interface CharState {
  mouth: number; // 0..1 mouth openness
  speaking: boolean;
  listening: boolean;
  t: number; // seconds since start
  dt: number; // seconds since last frame
}

export interface Framing {
  camY: number;
  camZ: number;
  lookY: number;
  /** If set, the camera backs off so a w x h plane always fits the panel. */
  fit?: { w: number; h: number };
}

export interface Character {
  object: THREE.Object3D;
  framing: Framing;
  update(s: CharState): void;
  dispose(): void;
}

/** Original characters built from primitives, styled by a CharacterSpec. */
export class ProceduralCharacter implements Character {
  readonly object = new THREE.Group();
  readonly framing: Framing;
  private head = new THREE.Group();
  private cavity: THREE.Mesh;
  private teeth: THREE.Mesh;
  private tongue: THREE.Mesh;
  private smile: THREE.Mesh;
  private eyes: THREE.Group[] = [];
  private arms: THREE.Group[] = [];
  private legs: THREE.Group[] = [];
  private full = false;
  private energy = 0;
  private blinkIn = 2;
  private blinkT = 0;

  constructor(spec: CharacterSpec = ROSTER[0]) {
    const robot = !!spec.robot;
    const hk = spec.hat?.kind;
    const xtall = hk === 'wizard' || hk === 'party' || spec.ears === 'bunny';
    const tall = xtall || hk === 'chef' || hk === 'top' || hk === 'crown' || !!spec.antenna || spec.hair === 'spiky' || spec.hair === 'bun';
    this.framing = xtall
      ? { camY: 0.55, camZ: 7.6, lookY: 0.35 }
      : tall ? { camY: 0.35, camZ: 6.6, lookY: 0.15 } : { camY: 0.1, camZ: 5.2, lookY: -0.25 };

    const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
    const skin = std(spec.skin, { roughness: robot ? 0.3 : 0.7, metalness: robot ? 0.6 : 0 });
    const hairMat = std(spec.hairColor, { roughness: 0.8 });
    const white = std(0xffffff);
    const dark = std(0x1c1c2b);
    const shirt = std(spec.shirt, { roughness: 0.6 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      this.head.add(mesh);
      return mesh;
    };
    const sphere = (r: number) => new THREE.SphereGeometry(r, 24, 16);

    this.head.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skin));

    // Hair
    if (spec.hair !== 'bald') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(1.05, 48, 32, 0, Math.PI * 2, 0, Math.PI * (spec.hair === 'spiky' ? 0.38 : 0.45)),
        hairMat,
      );
      cap.position.y = 0.05;
      this.head.add(cap);
    }
    if (spec.hair === 'spiky') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 6 - 0.5) * 2.2;
        const spike = add(new THREE.ConeGeometry(0.2, 0.6, 8), hairMat, Math.sin(a) * 0.8, 0.85 + Math.cos(a) * 0.25, 0.1);
        spike.rotation.z = -a * 0.7;
      }
    }
    if (spec.hair === 'long') add(sphere(1.1), hairMat, 0, -0.35, -0.45, 1, 1.35, 0.65);
    if (spec.hair === 'bun') add(sphere(0.38), hairMat, 0, 1.12, -0.15);
    if (spec.hair === 'pony') add(sphere(0.32), hairMat, 0, -0.05, -1.05, 0.8, 1.8, 0.8);
    if (spec.hair === 'curly') {
      for (const [x, y, z] of [[-0.82, 0.55, 0], [-0.55, 0.92, 0], [0, 1.05, 0], [0.55, 0.92, 0], [0.82, 0.55, 0], [-0.4, 0.82, 0.5], [0.4, 0.82, 0.5], [0, 0.97, 0.5], [-0.9, 0.1, -0.2], [0.9, 0.1, -0.2]]) {
        add(sphere(0.3), hairMat, x, y, z);
      }
    }

    // Ears
    if (spec.ears === 'cat') for (const sx of [-1, 1]) add(new THREE.ConeGeometry(0.3, 0.55, 4), hairMat, sx * 0.62, 0.9, 0.1).rotation.z = -sx * 0.35;
    if (spec.ears === 'bunny') for (const sx of [-1, 1]) add(new THREE.CapsuleGeometry(0.17, 0.8, 6, 12), hairMat, sx * 0.35, 1.55, 0).rotation.z = -sx * 0.12;
    if (spec.ears === 'bear') for (const sx of [-1, 1]) add(sphere(0.3), hairMat, sx * 0.72, 0.78, 0);
    if (spec.ears === 'dog') for (const sx of [-1, 1]) add(sphere(0.3), hairMat, sx * 1.0, 0.25, 0, 0.7, 1.7, 1);

    // Eyes
    for (const x of [-0.38, 0.38]) {
      const eye = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), white);
      ball.scale.z = 0.5;
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 16, 12),
        robot ? new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2 }) : dark,
      );
      pupil.position.z = 0.08;
      eye.add(ball, pupil);
      eye.position.set(x, 0.2, 0.88);
      this.eyes.push(eye);
      this.head.add(eye);
    }

    // Face details
    if (spec.blush) for (const sx of [-1, 1]) {
      const cheek = add(new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.55 }), sx * 0.58, -0.12, 0.8);
      cheek.rotation.y = sx * 0.6;
    }
    if (spec.nose !== undefined) add(sphere(0.13), std(spec.nose), 0, -0.02, 0.97, 1.2, 0.9, 0.8);
    if (spec.mustache) add(sphere(0.2), hairMat, 0, -0.18, 0.95, 1.7, 0.4, 0.5);
    if (spec.beard) add(sphere(0.7), hairMat, 0, -0.8, 0.5, 1.02, 0.7, 0.7);

    // Accessories
    if (spec.glasses) {
      for (const x of [-0.38, 0.38]) add(new THREE.TorusGeometry(0.27, 0.035, 10, 32), dark, x, 0.2, 0.97);
      add(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), dark, 0, 0.22, 0.98).rotation.z = Math.PI / 2;
    }
    if (spec.headband !== undefined) {
      const band = add(new THREE.TorusGeometry(0.9, 0.07, 10, 48), std(spec.headband), 0, 0.45, 0);
      band.rotation.x = Math.PI / 2;
    }
    if (spec.antenna) {
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), skin, 0, 1.2, 0);
      add(sphere(0.1), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d }), 0, 1.5, 0);
    }
    if (spec.hat) {
      const hm = std(spec.hat.color);
      const cyl = (rt: number, rb: number, h: number, seg = 32) => new THREE.CylinderGeometry(rt, rb, h, seg);
      switch (spec.hat.kind) {
        case 'chef':
          add(cyl(0.66, 0.7, 0.5), hm, 0, 1.0, 0);
          add(sphere(0.75), hm, 0, 1.45, 0, 1, 0.7, 1);
          break;
        case 'beanie':
          add(new THREE.SphereGeometry(1.09, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.42), hm, 0, 0.06, 0);
          add(sphere(0.16), hm, 0, 1.15, 0);
          break;
        case 'top':
          add(cyl(0.95, 0.95, 0.06), hm, 0, 0.9, 0);
          add(cyl(0.55, 0.58, 0.85), hm, 0, 1.32, 0);
          break;
        case 'wizard':
          add(cyl(1.05, 1.05, 0.05), hm, 0, 0.92, 0);
          add(new THREE.ConeGeometry(0.72, 1.5, 28), hm, 0, 1.65, 0).rotation.z = 0.08;
          break;
        case 'crown':
          add(cyl(0.7, 0.75, 0.3), hm, 0, 1.0, 0);
          for (let i = 0; i < 5; i++) {
            const a = (i * 2 * Math.PI) / 5;
            add(new THREE.ConeGeometry(0.12, 0.3, 8), hm, Math.sin(a) * 0.65, 1.25, Math.cos(a) * 0.65);
          }
          break;
        case 'cap':
          add(new THREE.SphereGeometry(1.09, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.42), hm, 0, 0.06, 0);
          add(new THREE.BoxGeometry(0.9, 0.05, 0.55), hm, 0, 0.62, 1.02);
          break;
        case 'cowboy':
          add(cyl(1.35, 1.35, 0.06), hm, 0, 0.9, 0);
          add(cyl(0.6, 0.7, 0.55), hm, 0, 1.2, 0);
          break;
        case 'party':
          add(new THREE.ConeGeometry(0.5, 1.1, 24), hm, 0, 1.5, 0);
          add(sphere(0.1), white, 0, 2.1, 0);
          break;
      }
    }

    // Mouth
    const mouth = new THREE.Group();
    mouth.position.set(0, -0.36, 0.93);
    const flat = (color: number) => new THREE.MeshBasicMaterial({ color });
    this.cavity = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), flat(0x4a0d1a));
    this.teeth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat(0xffffff));
    this.tongue = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), flat(0xe0707e));
    this.smile = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 8, 24, Math.PI * 0.7), flat(0x6b2a2a));
    this.smile.rotation.z = -Math.PI / 2 - (Math.PI * 0.7) / 2;
    this.smile.position.y = 0.2;
    this.cavity.position.z = 0.001;
    this.teeth.position.z = 0.002;
    this.tongue.position.z = 0.002;
    mouth.add(this.cavity, this.tongue, this.teeth, this.smile);
    this.head.add(mouth);

    // Body
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 1.2, 32), shirt);
    torso.position.y = -1.9;
    this.object.add(this.head, torso);

    if (spec.body === 'full') {
      this.full = true;
      const pants = std(spec.pants ?? 0x334155);
      const shoes = std(spec.shoes ?? 0xf8fafc);
      const capsule = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 12);
      for (const sx of [-1, 1]) {
        const arm = new THREE.Group();
        arm.position.set(sx * 0.88, -1.45, 0);
        const upper = new THREE.Mesh(capsule(0.19, 0.8), shirt);
        upper.position.y = -0.55;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), skin);
        hand.position.y = -1.15;
        arm.add(upper, hand);
        this.object.add(arm);
        this.arms.push(arm);

        const leg = new THREE.Group();
        leg.position.set(sx * 0.36, -2.5, 0);
        const lower = new THREE.Mesh(capsule(0.24, 1.1), pants);
        lower.position.y = -0.85;
        const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), shoes);
        shoe.scale.set(1, 0.6, 1.5);
        shoe.position.set(0, -1.75, 0.18);
        leg.add(lower, shoe);
        this.object.add(leg);
        this.legs.push(leg);
      }
      const hips = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.9, 0.35, 32), pants);
      hips.position.y = -2.55;
      this.object.add(hips);
      this.framing = { camY: -1.5, camZ: 9, lookY: -1.5, fit: { w: 4.8, h: 6.5 } };
    }

    if (spec.bowtie !== undefined) {
      const m = std(spec.bowtie);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 12), m);
        wing.rotation.z = (sx * Math.PI) / 2;
        wing.position.set(sx * 0.15, -1.3, 0.72);
        this.object.add(wing);
      }
    }
  }

  update(s: CharState) {
    this.blinkIn -= s.dt;
    if (this.blinkIn <= 0) {
      this.blinkT = 0.16;
      this.blinkIn = 1.5 + Math.random() * 3.5;
    }
    let blink = 0;
    if (this.blinkT > 0) {
      this.blinkT -= s.dt;
      blink = Math.sin((1 - Math.max(this.blinkT, 0) / 0.16) * Math.PI);
    }
    for (const e of this.eyes) e.scale.y = 1 - blink * 0.92;

    const open = Math.min(s.mouth * 0.85, 1);
    const half = 0.015 + open * 0.15;
    const w = 0.5 - open * 0.1;
    this.cavity.visible = open > 0.04;
    this.cavity.scale.set(w, half * 2, 1);
    this.cavity.position.y = -half;
    const th = Math.min(0.08, half * 1.1);
    this.teeth.visible = open > 0.12;
    this.teeth.scale.set(w * 0.8, th, 1);
    this.teeth.position.y = -th / 2;
    this.tongue.visible = open > 0.25;
    this.tongue.scale.set(w * 0.55, half * 0.7, 1);
    this.tongue.position.y = -half * 2 + half * 0.35 + 0.01;
    this.smile.visible = open < 0.08;

    this.head.rotation.y = Math.sin(s.t * 0.7) * 0.07 + (s.speaking ? Math.sin(s.t * 2.1) * 0.05 : 0);
    const tilt = s.listening ? 0.14 : Math.sin(s.t * 0.5) * 0.03;
    this.head.rotation.z = THREE.MathUtils.lerp(this.head.rotation.z, tilt, 0.08);
    this.head.position.y = Math.sin(s.t * 1.3) * 0.015;
    if (this.full) this.animateBody(s);
  }

  /** Full-body only: gestures while talking, bounces to the rhythm, dances when the voice is loud. */
  private animateBody(s: CharState) {
    this.energy += (s.mouth - this.energy) * (1 - Math.exp(-s.dt * 5));
    const ss = (a: number, b: number, x: number) => {
      const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
      return t * t * (3 - 2 * t);
    };
    const talking = ss(0.03, 0.12, this.energy);
    const dance = ss(0.3, 0.55, this.energy);
    const t = s.t;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1; // arms[0] is on the left of the screen
      const gesture = 0.15 + Math.sin(t * 1.2 + i) * 0.03 + talking * (0.45 + 0.35 * Math.sin(t * 2.7 + i * 1.7));
      const up = THREE.MathUtils.lerp(gesture, 2.5 + 0.45 * Math.sin(t * 7 + i * Math.PI), dance);
      this.arms[i].rotation.z = side * up;
      this.arms[i].rotation.x = -0.3 * talking * Math.sin(t * 3.3 + i);
      this.legs[i].rotation.x = Math.sin(t * 6 + i * Math.PI) * 0.55 * dance;
    }
    this.object.position.y = Math.abs(Math.sin(t * 5)) * (0.06 * talking + 0.16 * dance);
    this.object.rotation.z = Math.sin(t * 3) * 0.1 * dance;
  }

  dispose() {
    this.object.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
  }
}

/** Wraps a user-supplied VRM avatar. */
export class VrmCharacter implements Character {
  readonly object: THREE.Object3D;
  readonly framing: Framing = { camY: 1.35, camZ: 1.7, lookY: 1.25 };
  private blinkIn = 2;
  private blinkT = 0;

  constructor(private vrm: VRM) {
    this.object = vrm.scene;
  }

  update(s: CharState) {
    this.blinkIn -= s.dt;
    if (this.blinkIn <= 0) {
      this.blinkT = 0.16;
      this.blinkIn = 1.5 + Math.random() * 3.5;
    }
    let blink = 0;
    if (this.blinkT > 0) {
      this.blinkT -= s.dt;
      blink = Math.sin((1 - Math.max(this.blinkT, 0) / 0.16) * Math.PI);
    }
    const em = this.vrm.expressionManager;
    em?.setValue('aa', s.mouth);
    em?.setValue('blink', blink);

    const head = this.vrm.humanoid?.getNormalizedBoneNode('head');
    if (head) {
      head.rotation.y = Math.sin(s.t * 0.7) * 0.06;
      head.rotation.z = s.listening ? 0.12 : Math.sin(s.t * 0.5) * 0.03;
    }
    this.vrm.update(s.dt);
  }

  dispose() {
    VRMUtils.deepDispose(this.vrm.scene);
  }
}

export async function loadVrm(url: string): Promise<VrmCharacter> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) throw new Error('File is not a VRM model');
  VRMUtils.rotateVRM0(vrm);
  return new VrmCharacter(vrm);
}
