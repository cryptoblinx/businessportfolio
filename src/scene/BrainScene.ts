import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Copy } from '../content/copy';
import { mulberry32 } from './rng';
import { sampleBrainPoint, sampleScatterPoint, type Vec3 } from './brain-shape';
import { buildEdges, farthestPointSample } from './graph';
import { scrollState } from './scroll-state';
import type { Quality } from './quality';
import { labelVisibility } from './labels';

type HeroCopy = Copy['hero'];

interface Neuron { a: THREE.Vector3; b: THREE.Vector3; off: THREE.Vector3; size: number; amber: boolean }
interface Edge { i: number; j: number; bend: THREE.Vector3; delay: number }
interface Pulse { edge: number; t: number; speed: number; forward: boolean }

const SEGMENTS = 14;
const POINTER_RADIUS = 0.9;
const CHAOS_MSG_EVERY_MS = 1800;
const FLOW_MSG_EVERY_MS = 2500;
const MSG_VISIBLE_MS = 2000;

const v3 = (p: Vec3) => new THREE.Vector3(p.x, p.y, p.z);

function bezier(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) {
  const u = 1 - t;
  return out.set(u * u * a.x + 2 * u * t * c.x + t * t * b.x, u * u * a.y + 2 * u * t * c.y + t * t * b.y, u * u * a.z + 2 * u * t * c.z + t * t * b.z);
}

export class BrainScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  private group = new THREE.Group();
  private neurons: Neuron[] = [];
  private edges: Edge[] = [];
  private pulses: Pulse[] = [];
  private current: THREE.Vector3[] = [];
  private labelIdx: number[] = [];
  private labelEls: HTMLElement[] = [];
  private msgEl: HTMLElement;
  private neutralMesh: THREE.InstancedMesh;
  private amberMesh: THREE.InstancedMesh;
  private pulseMesh: THREE.InstancedMesh;
  private lines: THREE.LineSegments;
  private progress = 0;
  private pointer = new THREE.Vector2(9, 9);
  private raf = 0;
  private last = 0;
  private nextMsgAt = 0;
  private msg: { dept: number; until: number; chaos: boolean } | null = null;
  private rand: () => number;
  private disposed = false;
  private onResize = () => this.resize();
  private visible = true;
  private io: IntersectionObserver;
  // Reused every frame to avoid garbage on slow phones.
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private hit = new THREE.Vector3();
  private inv = new THREE.Matrix4();
  private m4 = new THREE.Matrix4();
  private quat = new THREE.Quaternion();
  private scale = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  private mid = new THREE.Vector3();
  private proj = new THREE.Vector3();

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLElement, private copy: HeroCopy, private quality: Quality, seed = 7) {
    this.rand = mulberry32(seed);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, quality.maxDpr));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene.background = new THREE.Color('#0c0c0f');
    this.scene.fog = new THREE.Fog('#0c0c0f', 7, 14);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.camera.position.set(0, 0.2, 7.4);
    const key = new THREE.DirectionalLight('#ffe2c2', 2.2); key.position.set(3, 4, 5);
    const rim = new THREE.DirectionalLight('#8aa0ff', 1.1); rim.position.set(-5, -1, -3);
    this.scene.add(key, rim, new THREE.AmbientLight('#ffffff', 0.15), this.group);

    this.buildNeurons();
    const light = quality.neurons < 150;
    const sphere = light ? new THREE.SphereGeometry(1, 16, 12) : new THREE.SphereGeometry(1, 28, 20);
    const neutral = light
      ? new THREE.MeshStandardMaterial({ color: '#c4c6cf', metalness: 0.9, roughness: 0.1, envMapIntensity: 1.25 })
      : new THREE.MeshPhysicalMaterial({ color: '#c4c6cf', metalness: 0.9, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.25 });
    const amber = light
      ? new THREE.MeshStandardMaterial({ color: '#e2a76f', metalness: 0.85, roughness: 0.15, envMapIntensity: 1.3, emissive: '#3a1f0a', emissiveIntensity: 0.3 })
      : new THREE.MeshPhysicalMaterial({ color: '#e2a76f', metalness: 0.85, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.3, emissive: '#3a1f0a', emissiveIntensity: 0.3 });
    const nAmber = this.neurons.filter((n) => n.amber).length;
    this.neutralMesh = new THREE.InstancedMesh(sphere, neutral, this.neurons.length - nAmber);
    this.amberMesh = new THREE.InstancedMesh(sphere, amber, nAmber);

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.edges.length * SEGMENTS * 6), 3));
    this.lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: '#efe0cb', transparent: true, opacity: 0.55 }));

    this.pulseMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffc58a' }), quality.pulses);
    for (let k = 0; k < quality.pulses; k++) this.pulses.push({ edge: Math.floor(this.rand() * this.edges.length), t: this.rand(), speed: 0.008 + this.rand() * 0.01, forward: this.rand() < 0.5 });
    this.group.add(this.neutralMesh, this.amberMesh, this.lines, this.pulseMesh);

    this.labelEls = copy.departments.map((d) => {
      const el = document.createElement('div');
      el.className = 'lab';
      el.dataset.name = d.name;
      overlay.appendChild(el);
      return el;
    });
    this.msgEl = document.createElement('div');
    this.msgEl.className = 'msg';
    this.msgEl.setAttribute('aria-hidden', 'true');
    overlay.appendChild(this.msgEl);

    addEventListener('resize', this.onResize);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; });
    this.io.observe(canvas);
    this.resize();
  }

  setProgress(p: number) {
    this.progress = p;
    if (!this.quality.animate) this.frame(performance.now());
  }

  setPointer(nx: number, ny: number) { this.pointer.set(nx, ny); }

  start() {
    const loop = (t: number) => { if (this.disposed) return; if (this.visible) this.frame(t); this.raf = requestAnimationFrame(loop); };
    if (this.quality.animate) this.raf = requestAnimationFrame(loop);
    else this.frame(performance.now());
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.io.disconnect();
    this.renderer.dispose();
    this.overlay.replaceChildren();
  }

  private buildNeurons() {
    const brain: Vec3[] = [];
    for (let n = 0; n < this.quality.neurons; n++) {
      const b = sampleBrainPoint(this.rand);
      brain.push(b);
      this.neurons.push({ a: v3(sampleScatterPoint(this.rand)), b: v3(b), off: new THREE.Vector3(), size: 0.07 * (0.6 + this.rand() * 0.8), amber: this.rand() < 0.1 });
      this.current.push(new THREE.Vector3());
    }
    this.labelIdx = farthestPointSample(brain, this.copy.departments.length);
    for (const i of this.labelIdx) { this.neurons[i].amber = true; this.neurons[i].size = Math.max(this.neurons[i].size, 0.1); }
    this.edges = buildEdges(brain, 3, 0.55).map(({ i, j }) => ({ i, j, bend: new THREE.Vector3(this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5).multiplyScalar(0.28), delay: this.rand() * 0.5 }));
  }

  private resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (w / h < 1) this.group.position.set(0.1, 1.0, -2.2);
    else this.group.position.set(1.1, 0.15, -0.4);
    if (!this.quality.animate) this.frame(performance.now());
  }

  private frame(now: number) {
    const dt = this.last ? Math.min(50, now - this.last) / 16.7 : 1;
    this.last = now;
    const state = scrollState(this.progress);
    const animate = this.quality.animate;
    if (animate) { this.group.rotation.y += 0.0011 * dt; this.group.rotation.x = Math.sin(now * 0.00015) * 0.06; }
    this.group.updateMatrixWorld();

    this.ray.setFromCamera(this.pointer, this.camera);
    this.ray.ray.intersectPlane(this.plane, this.hit);
    const local = this.hit.applyMatrix4(this.inv.copy(this.group.matrixWorld).invert());

    const m4 = this.m4, q = this.quat, s = this.scale, tmp = this.tmp;
    let iN = 0, iA = 0;
    this.neurons.forEach((n, idx) => {
      const p = this.current[idx].lerpVectors(n.a, n.b, state.order);
      if (animate) {
        const d = p.distanceTo(local);
        if (d < POINTER_RADIUS) n.off.addScaledVector(tmp.copy(p).sub(local).normalize(), ((POINTER_RADIUS - d) / POINTER_RADIUS) * 0.05 * dt);
        n.off.multiplyScalar(Math.pow(0.93, dt));
        p.add(n.off);
      }
      s.setScalar(n.size * (animate ? 1 + 0.12 * Math.sin(now * 0.002 + idx) : 1));
      m4.compose(p, q, s);
      if (n.amber) this.amberMesh.setMatrixAt(iA++, m4); else this.neutralMesh.setMatrixAt(iN++, m4);
    });
    this.neutralMesh.instanceMatrix.needsUpdate = true;
    this.amberMesh.instanceMatrix.needsUpdate = true;

    const arr = this.lines.geometry.attributes.position.array as Float32Array;
    const mid = this.mid;
    this.edges.forEach((e, n) => {
      const A = this.current[e.i], B = this.current[e.j];
      mid.addVectors(A, B).multiplyScalar(0.5).add(e.bend);
      const grow = Math.max(0, Math.min(1, (state.order - 0.35 - e.delay * 0.5) / 0.3));
      const base = n * SEGMENTS * 6;
      for (let k = 0; k < SEGMENTS; k++) {
        const o = base + k * 6;
        bezier(A, mid, B, (k / SEGMENTS) * grow, tmp); arr[o] = tmp.x; arr[o + 1] = tmp.y; arr[o + 2] = tmp.z;
        bezier(A, mid, B, ((k + 1) / SEGMENTS) * grow, tmp); arr[o + 3] = tmp.x; arr[o + 4] = tmp.y; arr[o + 5] = tmp.z;
      }
    });
    this.lines.geometry.attributes.position.needsUpdate = true;

    this.pulses.forEach((pl, n) => {
      if (animate) { pl.t += pl.speed * dt; if (pl.t > 1) { pl.t = 0; pl.edge = Math.floor(this.rand() * this.edges.length); pl.forward = this.rand() < 0.5; } }
      const e = this.edges[pl.edge];
      const A = this.current[e.i], B = this.current[e.j];
      mid.addVectors(A, B).multiplyScalar(0.5).add(e.bend);
      bezier(pl.forward ? A : B, mid, pl.forward ? B : A, pl.t, tmp);
      s.setScalar(animate ? 0.022 * state.fire * (1 - Math.abs(pl.t - 0.5)) : 0);
      m4.compose(tmp, q, s);
      this.pulseMesh.setMatrixAt(n, m4);
    });
    this.pulseMesh.instanceMatrix.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
    this.updateLabels(state, now);
  }

  private toScreen(v: THREE.Vector3) {
    const p = this.proj.copy(v).applyMatrix4(this.group.matrixWorld).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - p.y) / 2) * this.canvas.clientHeight, z: p.z };
  }

  /** The name and headline box, in canvas coordinates. */
  private textBox() {
    const t = this.canvas.parentElement?.querySelector('.hero-text')?.getBoundingClientRect();
    if (!t) return undefined;
    const c = this.canvas.getBoundingClientRect();
    return { left: t.left - c.left, top: t.top - c.top, right: t.right - c.left, bottom: t.bottom - c.top };
  }

  private updateLabels(state: ReturnType<typeof scrollState>, now: number) {
    const text = this.textBox();
    const width = this.canvas.clientWidth;
    const deps = this.copy.departments;
    this.labelIdx.forEach((ni, k) => {
      const el = this.labelEls[k];
      const sc = this.toScreen(this.current[ni]);
      const blocked = text
        ? { left: text.left - el.offsetWidth - 10, top: text.top - el.offsetHeight, right: text.right, bottom: text.bottom + el.offsetHeight }
        : { left: 0, top: 0, right: 0, bottom: 0 };
      const offRight = sc.x + el.offsetWidth + 10 > width;
      const v = labelVisibility({ state, screen: sc, blocked, index: k, timeMs: this.quality.animate ? now : 0 });
      const mode = v.mode === 'hidden' ? (el.dataset.mode ?? 'ok') : v.mode;
      if (el.dataset.mode !== mode) {
        el.dataset.mode = mode;
        el.classList.toggle('chaos', mode === 'chaos');
        el.innerHTML = '';
        const small = document.createElement('small');
        small.textContent = mode === 'chaos' ? deps[k].problem : deps[k].role;
        el.append(deps[k].name, small);
      }
      el.style.transform = `translate(${sc.x + 10}px, ${sc.y}px) translateY(-50%) rotate(${v.tiltDeg}deg)`;
      el.style.opacity = offRight ? '0' : String(v.opacity);
    });
    this.updateMessage(state, now);
  }

  private updateMessage(state: ReturnType<typeof scrollState>, now: number) {
    if (!this.quality.animate) { this.msgEl.style.opacity = '0'; return; }
    const names = this.copy.departments.map((d) => d.name);
    if (now >= this.nextMsgAt) {
      if (state.chaos > 0.6) {
        const m = this.copy.chaosMessages[Math.floor(this.rand() * this.copy.chaosMessages.length)];
        this.msg = { dept: names.indexOf(m.dept), until: now + MSG_VISIBLE_MS, chaos: true };
        this.msgEl.textContent = `${m.dept}: ${m.text}`;
        this.nextMsgAt = now + CHAOS_MSG_EVERY_MS;
      } else if (state.fire > 0.9) {
        const m = this.copy.flowMessages[Math.floor(this.rand() * this.copy.flowMessages.length)];
        this.msg = { dept: names.indexOf(m.to), until: now + MSG_VISIBLE_MS, chaos: false };
        this.msgEl.textContent = `${m.from} → ${m.to}: ${m.text}`;
        this.nextMsgAt = now + FLOW_MSG_EVERY_MS;
      }
    }
    const ok = this.msg && this.msg.dept >= 0 && now < this.msg.until && (this.msg.chaos ? state.chaos > 0.6 : state.fire > 0.9);
    if (!ok || !this.msg) { this.msgEl.style.opacity = '0'; return; }
    this.msgEl.classList.toggle('chaos', this.msg.chaos);
    const sc = this.toScreen(this.current[this.labelIdx[this.msg.dept]]);
    const half = this.msgEl.offsetWidth / 2;
    const x = Math.min(Math.max(sc.x, half + 8), this.canvas.clientWidth - half - 8);
    const text = this.textBox();
    const y = sc.y - 28;
    const covers = text && y > text.top - 30 && y < text.bottom && x + half > text.left && x - half < text.right;
    this.msgEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    this.msgEl.style.opacity = covers ? '0' : '1';
  }
}
