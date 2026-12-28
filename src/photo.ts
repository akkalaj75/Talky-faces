import * as THREE from 'three';
import type { Character, CharState, Framing } from './character';

/** A user-supplied photo (any face: you, a friend, a pet, a cartoon) plus where its mouth is. */
export interface PhotoSpec {
  id: string;
  name: string;
  dataUrl: string;
  /** Normalised 0..1 from the top-left of the image. `w` is mouth width as a fraction of image width. */
  mouth: { x: number; y: number; w: number };
}

/** Soft-edged dark-red ellipse so the open mouth blends into the photo. */
function softMouthTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.translate(64, 32);
  g.scale(1, 0.5);
  const gr = g.createRadialGradient(0, 0, 4, 0, 0, 62);
  gr.addColorStop(0, '#2a0a12');
  gr.addColorStop(0.6, '#4a0d1a');
  gr.addColorStop(1, 'rgba(74,13,26,0)');
  g.fillStyle = gr;
  g.fillRect(-64, -64, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * "Talking photo": the photo is mapped onto a subdivided plane. When the voice is loud the
 * jaw region below the mouth line is pulled down, a dark mouth cavity opens, and the whole
 * head sways in 3D. Works with any image, no face model required.
 */
export class PhotoCharacter implements Character {
  readonly object = new THREE.Group();
  readonly framing: Framing;
  private pivot = new THREE.Group();
  private geo: THREE.PlaneGeometry;
  private base: Float32Array;
  private cavity: THREE.Mesh;
  private mx: number;
  private my: number;
  private mw: number;

  constructor(spec: PhotoSpec, private tex: THREE.Texture) {
    const img = tex.image as { width: number; height: number };
    const H = 2.2;
    const W = H * (img.width / img.height);
    tex.colorSpace = THREE.SRGBColorSpace;

    this.framing = { camY: 0, camZ: 4.4, lookY: 0, fit: { w: W, h: H } };
    this.geo = new THREE.PlaneGeometry(W, H, 56, 56);
    this.base = (this.geo.attributes.position.array as Float32Array).slice();
    const mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ map: tex }));

    this.mx = (spec.mouth.x - 0.5) * W;
    this.my = (0.5 - spec.mouth.y) * H;
    this.mw = spec.mouth.w * W;

    this.cavity = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: softMouthTexture(), transparent: true, opacity: 0 }),
    );
    this.cavity.position.set(this.mx, this.my, 0.01);

    this.pivot.add(mesh, this.cavity);
    this.object.add(this.pivot);
  }

  update(s: CharState) {
    const pos = this.geo.attributes.position as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    const drop = s.mouth * this.mw * 0.4;
    const sigma = this.mw * 1.4;
    for (let i = 0; i < a.length; i += 3) {
      const dy = this.my - this.base[i + 1]; // > 0 below the mouth line
      const wy = smooth(-0.02, this.mw * 0.5, dy) * (1 - smooth(this.mw * 1.6, this.mw * 3.2, dy));
      const wx = Math.exp(-(((this.base[i] - this.mx) / sigma) ** 2));
      a[i + 1] = this.base[i + 1] - drop * wy * wx;
    }
    pos.needsUpdate = true;

    this.cavity.position.y = this.my - drop * 0.35;
    this.cavity.scale.set(this.mw * 1.1, 0.001 + s.mouth * this.mw * 0.45, 1);
    (this.cavity.material as THREE.MeshBasicMaterial).opacity = smooth(0.04, 0.2, s.mouth) * 0.9;

    this.pivot.rotation.y = Math.sin(s.t * 0.7) * 0.08 + (s.speaking ? Math.sin(s.t * 2.1) * 0.05 : 0);
    const tilt = s.listening ? 0.1 : Math.sin(s.t * 0.5) * 0.025;
    this.pivot.rotation.z = THREE.MathUtils.lerp(this.pivot.rotation.z, tilt, 0.08);
    this.pivot.position.y = Math.sin(s.t * 1.3) * 0.012;
  }

  dispose() {
    this.geo.dispose();
    this.cavity.geometry.dispose();
    (this.cavity.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.cavity.material as THREE.Material).dispose();
    this.tex.dispose();
  }
}

export async function loadPhotoCharacter(spec: PhotoSpec): Promise<PhotoCharacter> {
  const tex = await new THREE.TextureLoader().loadAsync(spec.dataUrl);
  return new PhotoCharacter(spec, tex);
}
