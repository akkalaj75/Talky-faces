import * as THREE from 'three';
import { Character, ProceduralCharacter, loadVrm } from './character';
import { ROSTER, CharacterSpec, hex } from './roster';
import { PhotoSpec, loadPhotoCharacter } from './photo';
import { sendToChat } from './sites';
import { PORTRAITS } from './portraits.generated';

// Isolated-world content script: renders the character in a Shadow DOM overlay
// and animates it from the level/mic messages sent by hook.ts.

const HOST_ID = 'avatar-ext-root';

const CSS = `
:host{all:initial}
*{box-sizing:border-box;font-family:system-ui,sans-serif}
.fab{position:fixed;left:0;top:0;width:44px;height:44px;border-radius:50%;border:0;
  background:#6d5efc;color:#fff;font-size:20px;cursor:grab;touch-action:none;
  box-shadow:0 4px 14px rgba(0,0,0,.35);z-index:2147483647}
.box{position:fixed;left:0;top:0;width:260px;height:320px;min-width:160px;min-height:200px;
  max-width:95vw;max-height:95vh;resize:both;border-radius:18px;
  overflow:hidden;background:linear-gradient(160deg,#2b2f4a,#12141f);
  box-shadow:0 8px 30px rgba(0,0,0,.45);z-index:2147483646;display:none;
  cursor:grab;touch-action:none}
.box.on{display:block}
.box[data-mode=full]{left:0!important;top:0!important;width:100vw!important;height:100vh!important;
  max-width:none;max-height:none;resize:none;border-radius:0;cursor:default}
canvas{width:100%;height:100%;display:block}
.bar{position:absolute;top:8px;right:8px;display:flex;gap:6px;opacity:0;transition:opacity .15s}
.box:hover .bar{opacity:1}
.bar button{width:30px;height:30px;border:0;border-radius:8px;
  background:rgba(255,255,255,.16);color:#fff;cursor:pointer;font-size:14px}
.bar button:hover{background:rgba(255,255,255,.3)}
input[type=file]{display:none}
.row img{width:40px;height:40px;border-radius:50%;object-fit:cover;flex:none}
.row.add{justify-content:center;border:2px dashed rgba(255,255,255,.3);background:transparent}
.row .del:first-of-type{margin-left:auto}
.row .del{opacity:.6;padding:4px 8px;border-radius:8px}
.row .del:hover{opacity:1;background:rgba(255,255,255,.15)}
.head{display:flex;align-items:center;justify-content:space-between}
.head button{border:0;background:transparent;color:#fff;font-size:16px;cursor:pointer}
.stage{position:relative;display:inline-block;align-self:center;cursor:crosshair;line-height:0}
.stage img{max-width:100%;max-height:170px;display:block;border-radius:10px}
.mk{position:absolute;transform:translate(-50%,-50%);border:2px solid #8b7dff;border-radius:50%;
  background:rgba(139,125,255,.3);aspect-ratio:3/1;pointer-events:none}
.search{width:100%;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#fff;font-size:13px}
.chips{display:flex;flex-wrap:wrap;gap:4px}
.chip{border:0;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer;background:rgba(255,255,255,.12);color:#fff}
.chip.on{background:#8b7dff}
.list{display:flex;flex-direction:column;gap:6px}
.note{opacity:.65;font-size:11px;line-height:1.3}
.btns{display:flex;gap:8px}.btns .row{flex:1;justify-content:center}
label.w{font-size:12px;display:flex;flex-direction:column;gap:4px}
.picker{position:absolute;inset:0;display:none;flex-direction:column;gap:6px;padding:12px;
  background:rgba(18,20,31,.97);color:#fff;overflow:auto;cursor:default;z-index:5}
.picker.open{display:flex}
.picker h3{margin:0 0 4px;font-size:14px;font-weight:600}
.row{display:flex;align-items:center;gap:10px;padding:8px;border:2px solid transparent;border-radius:12px;
  background:rgba(255,255,255,.07);color:#fff;text-align:left;cursor:pointer;font-size:13px}
.row:hover{background:rgba(255,255,255,.14)}
.row.sel{border-color:#8b7dff}
.row svg{width:40px;height:40px;flex:none;border-radius:50%;background:#2b2f4a}
.row b{display:block;font-size:13px}
.row small{display:block;opacity:.7;font-size:11px}
.row .vh{opacity:.5}
.opt{display:flex;gap:8px;align-items:flex-start;font-size:12px;padding:6px 4px;line-height:1.3}
.opt input{margin-top:2px}
.toast{position:absolute;left:10px;right:10px;bottom:10px;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.75);
  color:#fff;font-size:12px;display:none;z-index:6}
`;

function boot() {
  const host = document.createElement('div');
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>${CSS}</style>
    <div class="box" data-mode="corner">
      <canvas></canvas>
      <div class="bar">
        <button data-act="pick" title="Choose character">👤</button>
        <button data-act="load" title="Load a VRM avatar">📁</button>
        <button data-act="reset" title="Default character">↺</button>
        <button data-act="size" title="Fullscreen / corner">⤢</button>
        <button data-act="hide" title="Hide">✕</button>
      </div>
      <div class="picker"></div>
      <div class="toast"></div>
      <input type="file" accept=".vrm" />
      <input type="file" accept="image/*" class="photoIn" />
    </div>
    <button class="fab" title="Talking character">🎭</button>`;
  document.documentElement.appendChild(host);

  const box = root.querySelector('.box') as HTMLDivElement;
  const canvas = root.querySelector('canvas') as HTMLCanvasElement;
  const fab = root.querySelector('.fab') as HTMLButtonElement;
  const fileInput = root.querySelector('input') as HTMLInputElement;

  // --- three.js ---
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  scene.add(new THREE.AmbientLight(0xffffff, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(1.5, 2, 3);
  scene.add(key);

  let character: Character;
  function setCharacter(c: Character) {
    if (character) {
      scene.remove(character.object);
      character.dispose();
    }
    character = c;
    scene.add(c.object);
    applyFraming();
  }
  function applyFraming() {
    const f = character.framing;
    let z = f.camZ;
    if (f.fit) {
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      z = (Math.max(f.fit.h / 2, f.fit.w / (2 * camera.aspect)) / t) * 1.06;
    }
    camera.position.set(0, f.camY, z);
    camera.lookAt(0, f.lookY, 0);
  }
  let currentSpec: CharacterSpec = ROSTER[0];
  let currentId = ROSTER[0].id;
  setCharacter(new ProceduralCharacter(currentSpec));

  new ResizeObserver(() => {
    const w = box.clientWidth || 260;
    const h = box.clientHeight || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (character) applyFraming();
  }).observe(box);

  // --- audio state from hook.ts ---
  let level = 0;
  let mouth = 0;
  let micActive = false;
  let lastLoud = 0;
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.source !== 'avatar-ext') return;
    if (e.data.type === 'level') level = Number(e.data.level) || 0;
    else if (e.data.type === 'mic') micActive = !!e.data.active;
  });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- render loop ---
  const t0 = performance.now();
  let last = t0;
  function frame(now: number) {
    requestAnimationFrame(frame);
    if (!box.classList.contains('on')) {
      last = now;
      return;
    }
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (level > 0.02) lastLoud = now;
    const speaking = now - lastLoud < 250;
    const target = Math.min(Math.max((level - 0.02) * 6, 0), 1);
    mouth += (target - mouth) * (target > mouth ? 0.6 : 0.3);
    character.update({
      mouth,
      speaking,
      listening: micActive && !speaking,
      t: reduceMotion ? 0 : (now - t0) / 1000,
      dt,
    });
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // --- UI ---
  const store = chrome?.storage?.local;
  const save = (o: Record<string, unknown>) => { try { void store?.set(o); } catch { /* ignore */ } };
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const place = (el: HTMLElement, x: number, y: number) => {
    el.style.left = clamp(x, 0, window.innerWidth - el.offsetWidth) + 'px';
    el.style.top = clamp(y, 0, window.innerHeight - el.offsetHeight) + 'px';
  };

  /** Pointer-drag with a click-suppression flag so dragging a button doesn't click it. */
  function makeDraggable(el: HTMLElement, canStart: (e: PointerEvent) => boolean, onDone: () => void) {
    let sx = 0, sy = 0, ox = 0, oy = 0, active = false, moved = false, dragged = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !canStart(e)) return;
      const r = el.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
      active = true; moved = false; dragged = false;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!active) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      place(el, ox + dx, oy + dy);
    });
    const end = (e: PointerEvent) => {
      if (!active) return;
      active = false;
      try { el.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      if (moved) { dragged = true; onDone(); }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    return { consumeDrag: () => { const d = dragged; dragged = false; return d; } };
  }

  const inFullMode = () => box.dataset.mode === 'full';
  const inResizeGrip = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    return e.clientX > r.right - 22 && e.clientY > r.bottom - 22;
  };
  const rectPos = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top) };
  };

  const boxDrag = makeDraggable(
    box,
    (e) => !inFullMode() && !inResizeGrip(e) && !(e.target as HTMLElement).closest('.bar, .picker'),
    () => save({ boxPos: rectPos(box) }),
  );
  void boxDrag;
  const fabDrag = makeDraggable(fab, () => true, () => save({ fabPos: rectPos(fab) }));

  const setOn = (on: boolean) => { box.classList.toggle('on', on); save({ on }); };
  const setMode = (m: string) => { box.dataset.mode = m; save({ mode: m }); };

  // --- character picker ---
  const picker = root.querySelector('.picker') as HTMLDivElement;
  const photoInput = root.querySelector('.photoIn') as HTMLInputElement;
  let photos: PhotoSpec[] = [];
  let inCharacter = false;
  const toastEl = root.querySelector('.toast') as HTMLDivElement;
  let toastTimer = 0;
  const toast = (msg: string) => {
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toastEl.style.display = 'none'), 4500);
  };
  const introduce = async (spec: { personality: string }) => {
    const r = await sendToChat(
      `${spec.personality} Stay in this character for the rest of our chat, and greet me in one short sentence now. Keep everything friendly and suitable for all ages.`,
    );
    if (r === 'busy') toast('Message box has text in it. Clear it, then pick the character again.');
    else if (r === 'no-composer') toast('Could not find the message box on this page.');
    else if (r === 'filled') toast('Message added. Press Send to start.');
  };
  const MAX_PHOTOS = 6;

  const faceThumb = (c: CharacterSpec) => {
    const hc = hex(c.hairColor), sk = hex(c.skin);
    const e = c.ears;
    const ears =
      e === 'cat' ? `<polygon points="9,14 11,3 19,10" fill="${hc}"/><polygon points="31,14 29,3 21,10" fill="${hc}"/>` :
      e === 'bunny' ? `<ellipse cx="14" cy="6" rx="3" ry="9" fill="${hc}"/><ellipse cx="26" cy="6" rx="3" ry="9" fill="${hc}"/>` :
      e === 'bear' ? `<circle cx="9" cy="11" r="4.5" fill="${hc}"/><circle cx="31" cy="11" r="4.5" fill="${hc}"/>` :
      e === 'dog' ? `<ellipse cx="6" cy="20" rx="3.5" ry="8" fill="${hc}"/><ellipse cx="34" cy="20" rx="3.5" ry="8" fill="${hc}"/>` : '';
    const cap = `<path d="M6 21a14 14 0 0 1 28 0z" fill="${hc}"/>`;
    const hair =
      c.hair === 'bald' ? '' :
      c.hair === 'bun' ? cap + `<circle cx="20" cy="7" r="4.5" fill="${hc}"/>` :
      c.hair === 'pony' ? cap + `<ellipse cx="33" cy="26" rx="3" ry="7" fill="${hc}"/>` :
      c.hair === 'curly' ? `<circle cx="9" cy="16" r="5" fill="${hc}"/><circle cx="15" cy="10" r="5" fill="${hc}"/><circle cx="25" cy="10" r="5" fill="${hc}"/><circle cx="31" cy="16" r="5" fill="${hc}"/><circle cx="20" cy="8" r="5" fill="${hc}"/>` :
      c.hair === 'spiky' ? cap + `<polygon points="8,16 11,4 16,13 20,2 24,13 29,4 32,16" fill="${hc}"/>` : cap;
    const h = c.hat ? hex(c.hat.color) : '';
    const hat = !c.hat ? '' :
      c.hat.kind === 'chef' ? `<rect x="10" y="5" width="20" height="9" rx="4" fill="${h}"/>` :
      c.hat.kind === 'beanie' || c.hat.kind === 'cap' ? `<path d="M6 21a14 14 0 0 1 28 0z" fill="${h}"/>` :
      c.hat.kind === 'top' ? `<rect x="10" y="3" width="20" height="12" fill="${h}"/><rect x="6" y="14" width="28" height="3" fill="${h}"/>` :
      c.hat.kind === 'wizard' ? `<polygon points="20,-4 8,15 32,15" fill="${h}"/>` :
      c.hat.kind === 'crown' ? `<polygon points="9,15 9,5 15,10 20,3 25,10 31,5 31,15" fill="${h}"/>` :
      c.hat.kind === 'cowboy' ? `<ellipse cx="20" cy="14" rx="17" ry="3" fill="${h}"/><rect x="12" y="4" width="16" height="10" rx="3" fill="${h}"/>` :
      `<polygon points="20,0 12,15 28,15" fill="${h}"/>`;
    const extra =
      (c.hair === 'long' ? `<rect x="4" y="20" width="5" height="16" rx="2" fill="${hc}"/><rect x="31" y="20" width="5" height="16" rx="2" fill="${hc}"/>` : '') +
      (c.antenna ? `<line x1="20" y1="8" x2="20" y2="3" stroke="#999" stroke-width="2"/><circle cx="20" cy="3" r="2" fill="#ef4444"/>` : '') +
      (c.glasses ? `<circle cx="14" cy="23" r="4" fill="none" stroke="#222" stroke-width="1.2"/><circle cx="26" cy="23" r="4" fill="none" stroke="#222" stroke-width="1.2"/>` : '') +
      (c.headband !== undefined ? `<rect x="6" y="17" width="28" height="3" fill="${hex(c.headband)}"/>` : '') +
      (c.beard ? `<path d="M9 28q11 16 22 0q-11 5-22 0z" fill="${hc}"/>` : '') +
      (c.mustache ? `<ellipse cx="20" cy="28" rx="5" ry="1.8" fill="${hc}"/>` : '') +
      (c.blush ? `<circle cx="11" cy="28" r="2.2" fill="#ff8fa3" opacity=".6"/><circle cx="29" cy="28" r="2.2" fill="#ff8fa3" opacity=".6"/>` : '') +
      (c.nose !== undefined ? `<ellipse cx="20" cy="27" rx="2.2" ry="1.6" fill="${hex(c.nose)}"/>` : '');
    return `<svg viewBox="0 0 40 40"><rect x="8" y="32" width="24" height="10" rx="5" fill="${hex(c.shirt)}"/>${ears}` +
      `<circle cx="20" cy="22" r="14" fill="${sk}"/>${hair}${hat}${extra}` +
      '<circle cx="14" cy="23" r="1.6" fill="#222"/><circle cx="26" cy="23" r="1.6" fill="#222"/>' +
      '<path d="M16 30q4 3 8 0" stroke="#222" stroke-width="1.3" fill="none"/></svg>';
  };
  const row = (id: string, thumb: string, name: string, tag: string, del = false, hint = '') =>
    `<button class="row${id === currentId ? ' sel' : ''}" data-id="${id}">${thumb}` +
    `<span><b>${name}</b><small>${tag}</small>${hint ? `<small class="vh">🔊 ${hint}</small>` : ''}</span>${del ? `<span class="del" data-edit="${id}" title="Fix the mouth position">✎</span><span class="del" data-del="${id}" title="Remove">✕</span>` : ''}</button>`;

  const CATS: [string, string][] = [['all', 'All'], ['people', 'People'], ['jobs', 'Jobs'], ['animals', 'Animals'], ['robots', 'Robots'], ['fantasy', 'Fantasy'], ['fullbody', 'Full body']];
  let q = '';
  let cat = 'all';
  const renderList = () => {
    const list = picker.querySelector('.list');
    if (!list) return;
    const match = (c: CharacterSpec) => (cat === 'all' || c.category === cat) && (!q || `${c.name} ${c.tagline}`.toLowerCase().includes(q));
    const mine = cat === 'all' && !q;
    const shown = ROSTER.filter(match);
    list.innerHTML =
      (mine ? PORTRAITS.map((p) => row(p.id, `<img src="${p.dataUrl}" alt="">`, p.name, p.tagline, false, p.voiceHint)).join('') : '') +
      (mine ? photos.map((p) => row(p.id, `<img src="${p.dataUrl}" alt="">`, p.name, 'Your photo', true)).join('') : '') +
      (shown.map((c) => row(c.id, faceThumb(c), c.name, c.tagline, false, c.voiceHint)).join('') || '<div class="note">No matches. Try another word.</div>');
  };
  const renderPicker = () => {
    picker.innerHTML =
      '<div class="head"><h3>Choose a character</h3><button data-close title="Close" aria-label="Close">✕</button></div>' +
      `<label class="opt"><input type="checkbox" data-incharacter ${inCharacter ? 'checked' : ''}><span>Stay in character: sends a short message to the chat so the AI talks like them</span></label>` +
      (photos.length < MAX_PHOTOS ? '<button class="row add" data-add>＋ Your photo (or a friend\'s)</button>' : '') +
      `<input class="search" type="search" data-q placeholder="Search ${ROSTER.length} characters" aria-label="Search characters">` +
      '<div class="chips">' + CATS.map(([k, label]) => `<button class="chip${cat === k ? ' on' : ''}" data-cat="${k}">${label}</button>`).join('') + '</div>' +
      '<div class="list"></div>';
    (picker.querySelector('.search') as HTMLInputElement).value = q;
    renderList();
  };
  const openPicker = () => { renderPicker(); picker.classList.add('open'); };

  const choose = async (id: string, persist = true) => {
    try {
      if (id.startsWith('portrait:')) {
        const p = PORTRAITS.find((x) => x.id === id);
        if (!p) return;
        if (p.mouth) setCharacter(await loadPhotoCharacter({ id: p.id, name: p.name, dataUrl: p.dataUrl, mouth: p.mouth }));
      } else if (id.startsWith('photo:')) {
        const p = photos.find((x) => x.id === id);
        if (!p) return;
        setCharacter(await loadPhotoCharacter(p));
      } else {
        const spec = ROSTER.find((c) => c.id === id);
        if (!spec) return;
        currentSpec = spec;
        setCharacter(new ProceduralCharacter(spec));
      }
      currentId = id;
      if (persist) save({ characterId: id });
    } catch (err) {
      console.error('[avatar-ext] could not load character', err);
    }
  };

  if (PORTRAITS.length) void choose(PORTRAITS[0].id, false);

  /** Downscale to keep storage small; the photo never leaves this device. */
  const toDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 640 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Not an image')); };
      img.src = url;
    });

  const startSetup = (dataUrl: string, existing?: PhotoSpec) => {
    let mx = existing?.mouth.x ?? 0.5, my = existing?.mouth.y ?? 0.7, mw = existing?.mouth.w ?? 0.2;
    let tapped = !!existing;
    picker.innerHTML =
      '<div class="head"><h3>Tap the lips</h3></div>' +
      `<div class="stage"><img src="${dataUrl}" alt=""><i class="mk"></i></div>` +
      '<label class="w">Mouth width<input type="range" class="rng" min="8" max="40" value="' + Math.round(mw * 100) + '"></label>' +
      '<div class="note">Only use photos of people who are happy to be used. Photos stay on this device and are never uploaded.</div>' +
      '<div class="btns"><button class="row" data-cancel>Cancel</button><button class="row sel" data-save disabled style="opacity:.4">Save</button></div>';
    const stage = picker.querySelector('.stage') as HTMLDivElement;
    const mk = picker.querySelector('.mk') as HTMLElement;
    const rng = picker.querySelector('.rng') as HTMLInputElement;
    const saveBtn = picker.querySelector('[data-save]') as HTMLButtonElement;
    const draw = () => {
      mk.style.display = tapped ? 'block' : 'none';
      saveBtn.disabled = !tapped;
      saveBtn.style.opacity = tapped ? '1' : '.4';
      mk.style.left = mx * 100 + '%';
      mk.style.top = my * 100 + '%';
      mk.style.width = mw * 100 + '%';
    };
    draw();
    stage.addEventListener('click', (e) => {
      const r = stage.getBoundingClientRect();
      mx = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      my = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1);
      tapped = true;
      draw();
    });
    rng.addEventListener('input', () => { mw = Number(rng.value) / 100; draw(); });
    picker.querySelector('[data-cancel]')!.addEventListener('click', openPicker);
    saveBtn.addEventListener('click', async () => {
      if (!tapped) return;
      const spec: PhotoSpec = {
        id: existing?.id ?? 'photo:' + Date.now().toString(36),
        name: existing?.name ?? `Photo ${photos.length + 1}`,
        dataUrl,
        mouth: { x: mx, y: my, w: mw },
      };
      photos = existing ? photos.map((p) => (p.id === spec.id ? spec : p)) : [...photos, spec];
      save({ photos });
      await choose(spec.id);
      picker.classList.remove('open');
    });
  };

  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    photoInput.value = '';
    if (!file) return;
    try {
      startSetup(await toDataUrl(file));
    } catch (err) {
      console.error('[avatar-ext] could not read image', err);
    }
  });

  picker.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-close]')) { picker.classList.remove('open'); return; }
    if (t.closest('[data-add]')) { photoInput.click(); return; }
    const catBtn = t.closest('[data-cat]')?.getAttribute('data-cat');
    if (catBtn) { cat = catBtn; renderPicker(); return; }
    const edit = t.closest('[data-edit]')?.getAttribute('data-edit');
    if (edit) {
      const p = photos.find((x) => x.id === edit);
      if (p) startSetup(p.dataUrl, p);
      return;
    }
    const del = t.closest('[data-del]')?.getAttribute('data-del');
    if (del) {
      photos = photos.filter((p) => p.id !== del);
      save({ photos });
      if (currentId === del) void choose(ROSTER[0].id);
      renderPicker();
      return;
    }
    const id = t.closest('.row[data-id]')?.getAttribute('data-id');
    if (id) {
      void choose(id);
      picker.classList.remove('open');
      const spec = ROSTER.find((c) => c.id === id) ?? PORTRAITS.find((c) => c.id === id);
      if (spec && inCharacter) void introduce(spec);
    }
  });
  picker.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-q]')) { q = t.value.toLowerCase().trim(); renderList(); }
  });
  picker.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.matches('[data-incharacter]')) {
      inCharacter = t.checked;
      save({ inCharacter });
    }
  });

  fab.addEventListener('click', () => {
    if (fabDrag.consumeDrag()) return;
    setOn(!box.classList.contains('on'));
  });
  root.querySelector('.bar')!.addEventListener('click', async (e) => {
    const act = (e.target as HTMLElement).dataset.act;
    if (act === 'hide') setOn(false);
    else if (act === 'size') setMode(inFullMode() ? 'corner' : 'full');
    else if (act === 'reset') void choose(currentId, false);
    else if (act === 'pick') openPicker();
    else if (act === 'load') fileInput.click();
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      setCharacter(await loadVrm(url));
    } catch (err) {
      console.error('[avatar-ext] could not load VRM', err);
    } finally {
      URL.revokeObjectURL(url);
      fileInput.value = '';
    }
  });

  // Remember the size the user dragged the panel to (corner mode only).
  let sizeTimer: number | undefined;
  new ResizeObserver(() => {
    if (inFullMode() || !box.classList.contains('on')) return;
    clearTimeout(sizeTimer);
    sizeTimer = window.setTimeout(
      () => save({ boxSize: { w: box.offsetWidth, h: box.offsetHeight } }),
      400,
    );
  }).observe(box);

  // Defaults first (panel bottom-right, button on the right edge), then saved values.
  const applyLayout = (saved: Record<string, any>) => {
    if (saved.mode) box.dataset.mode = saved.mode;
    if (saved.photos) photos = saved.photos;
    if (saved.inCharacter) inCharacter = true;
    if (saved.characterId && saved.characterId !== currentId) void choose(saved.characterId, false);
    if (saved.boxSize) {
      box.style.width = clamp(saved.boxSize.w, 160, window.innerWidth * 0.95) + 'px';
      box.style.height = clamp(saved.boxSize.h, 200, window.innerHeight * 0.95) + 'px';
    }
    const bp = saved.boxPos ?? { x: window.innerWidth - 260 - 16, y: window.innerHeight - 320 - 16 };
    const fp = saved.fabPos ?? { x: window.innerWidth - 44 - 16, y: Math.round(window.innerHeight / 2) };
    // Measure while visible so clamping uses real sizes.
    const wasOn = box.classList.contains('on');
    box.classList.add('on');
    place(box, bp.x, bp.y);
    if (!wasOn && !saved.on) box.classList.remove('on');
    place(fab, fp.x, fp.y);
    if (saved.on) box.classList.add('on');
  };
  applyLayout({});
  try {
    store?.get(['on', 'mode', 'boxPos', 'fabPos', 'boxSize', 'characterId', 'photos', 'inCharacter']).then(applyLayout);
  } catch { /* ignore */ }

  window.addEventListener('resize', () => {
    place(box, box.offsetLeft, box.offsetTop);
    place(fab, fab.offsetLeft, fab.offsetTop);
  });
}

if (!document.getElementById(HOST_ID)) boot();
