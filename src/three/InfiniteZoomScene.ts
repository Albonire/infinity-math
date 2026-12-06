import * as THREE from 'three';
import { MATH_ERAS } from '../data/mathEras';
import {
  EraTexturePair,
  createLinenWeaveTexture,
  generateEraTextures,
} from '../art/eraPainter';
import { createImpastoMaterial } from './impastoShader';
import {
  computeCyclicLayers,
  getActiveEraIndex,
  wrapIndex,
} from '../utils/zoomMath';

const PLANE_SIZE = 10.6;
const SLOT_COUNT = 4;
const AUTO_DRIFT_SPEED = 0.165; // Calm, contemplative storybook drift (eras per second)

export interface InfiniteZoomCallbacks {
  onEraChange: (activeEraIndex: number, zoomProgress: number) => void;
  onContextLost: (lost: boolean) => void;
}

interface PoolSlot {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

const _lightVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class InfiniteZoomScene {
  private container: HTMLElement;
  private callbacks: InfiniteZoomCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private linenTexture: THREE.CanvasTexture;
  private placeholderColor: THREE.DataTexture;
  private placeholderData: THREE.DataTexture;
  private sharedPlaneGeo: THREE.PlaneGeometry;

  // 4-slot reusable render pool allows unbounded cyclic infinite zoom (2026 -> 20.000 a. C. forever!)
  private slots: PoolSlot[] = [];
  private eraTextures: Array<EraTexturePair | null> = new Array(MATH_ERAS.length).fill(null);

  private textureSize: number;
  private maxAnisotropy: number;
  private bgQueueTimer: number | null = null;

  // Motion & interactive zoom state
  private targetZoom = 0;
  private currentZoom = 0;
  private pointerTargetX = 0;
  private pointerTargetY = 0;
  private pointerX = 0;
  private pointerY = 0;
  private isPaused = false;
  private reducedMotion = false;
  private lastTickMs = 0;
  private lastNotifiedEra = -1;
  private lastNotifiedMs = 0;

  // Loop & software-WebGL pacing
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;

  private handleResizeBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    callbacks: InfiniteZoomCallbacks,
    opts: { initialEra: number; initialPaused: boolean; reducedMotion: boolean }
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.targetZoom = opts.initialEra;
    this.currentZoom = opts.initialEra;
    this.isPaused = opts.initialPaused;
    this.reducedMotion = opts.reducedMotion;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setClearColor('#f5f0e3', 1);

    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('data-testid', 'infinity-zoom-canvas');
    container.appendChild(this.renderer.domElement);

    const isNarrowMobile = Math.min(window.innerWidth, window.innerHeight) < 520;
    this.textureSize = this.isSoftwareGl ? 896 : isNarrowMobile ? 896 : 1024;
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f5f0e3');

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 35);
    this.updateCameraFraming(width, height);

    this.linenTexture = createLinenWeaveTexture(512);
    this.placeholderColor = new THREE.DataTexture(new Uint8Array([245, 239, 225, 255]), 1, 1);
    this.placeholderColor.colorSpace = THREE.SRGBColorSpace;
    this.placeholderColor.needsUpdate = true;

    this.placeholderData = new THREE.DataTexture(new Uint8Array([45, 50, 0, 255]), 1, 1);
    this.placeholderData.needsUpdate = true;

    this.sharedPlaneGeo = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, 1, 1);

    for (let s = 0; s < SLOT_COUNT; s++) {
      const material = createImpastoMaterial(
        this.placeholderColor,
        this.placeholderData,
        this.linenTexture,
        this.textureSize
      );
      const mesh = new THREE.Mesh(this.sharedPlaneGeo, material);
      mesh.visible = false;
      this.scene.add(mesh);
      this.slots.push({ mesh, material });
    }

    // Paint initial visible scenes immediately for instant zero-pop first paint
    this.ensureTexturesAround(Math.round(this.currentZoom));
    this.applySceneState(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.handleContextRestoredBound = () => {
      this.callbacks.onContextLost(false);
      this.requestRender();
    };

    window.addEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    if (!this.isSoftwareGl) {
      this.scheduleNextBackgroundEra();
    }

    this.lastTickMs = performance.now();
    if (this.isSoftwareGl) {
      // On software WebGL, draw crisp initial frame and stay responsive on-demand (never starve Chromium!)
      this.requestRender();
    } else {
      this.startGpuLoop();
    }
  }

  private ensureEraTexture(rawIndex: number): void {
    const idx = wrapIndex(rawIndex, MATH_ERAS.length);
    if (this.eraTextures[idx]) return;
    this.eraTextures[idx] = generateEraTextures(idx, this.textureSize, this.maxAnisotropy);
  }

  private ensureTexturesAround(centerIndex: number): void {
    this.ensureEraTexture(centerIndex);
    this.ensureEraTexture(centerIndex + 1);
    this.ensureEraTexture(centerIndex + 2);
    if (!this.isSoftwareGl) {
      this.ensureEraTexture(centerIndex - 1);
    }
  }

  private scheduleNextBackgroundEra(): void {
    if (this.disposed) return;
    const nextMissing = this.eraTextures.findIndex((t) => t === null);
    if (nextMissing === -1) return;

    this.bgQueueTimer = window.setTimeout(() => {
      if (this.disposed) return;
      this.ensureEraTexture(nextMissing);
      this.scheduleNextBackgroundEra();
    }, 28);
  }

  public nudgeZoom(delta: number): void {
    this.targetZoom += delta;
    this.ensureTexturesAround(Math.round(this.targetZoom));
    if (this.isSoftwareGl) {
      this.currentZoom = this.targetZoom;
      this.requestRender();
    }
  }

  public setZoom(zoom: number): void {
    this.targetZoom = zoom;
    this.ensureTexturesAround(Math.round(zoom));
    if (this.isSoftwareGl) {
      this.currentZoom = zoom;
      this.requestRender();
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.lastTickMs = performance.now();
    if (this.isSoftwareGl) {
      this.requestRender();
    }
  }

  public setPointer(normX: number, normY: number): void {
    this.pointerTargetX = Math.max(-1, Math.min(1, normX));
    this.pointerTargetY = Math.max(-1, Math.min(1, normY));
    if (this.isSoftwareGl) {
      this.requestRender();
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (this.isSoftwareGl) {
      this.requestRender();
    }
  }

  private updateCameraFraming(width: number, height: number): void {
    const aspect = Math.max(0.35, width / Math.max(1, height));
    this.camera.aspect = aspect;
    // Frame full illustrated scenery & characters cleanly on both desktop landscape and mobile portrait
    // (Max safe z for PLANE_SIZE=10.6 at fov=45deg is 12.79, keeping 100% full-bleed canvas edge-to-edge)
    if (aspect < 0.85) {
      this.camera.position.z = Math.min(11.35, Math.max(7.8, 5.4 / aspect));
    } else {
      this.camera.position.z = 6.1;
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.updateCameraFraming(width, height);
    if (this.isSoftwareGl) {
      this.requestRender();
    }
  }

  private applySceneState(dt: number): void {
    const safeDt = Math.min(0.08, Math.max(0.0, dt));

    // Gentle contemplative auto-zoom drift on GPU when unpaused and reduced motion is off
    if (!this.isPaused && !this.reducedMotion && !this.isSoftwareGl) {
      this.targetZoom += safeDt * AUTO_DRIFT_SPEED;
    }

    if (this.reducedMotion || this.isSoftwareGl) {
      this.currentZoom = this.targetZoom;
      this.pointerX = this.pointerTargetX;
      this.pointerY = this.pointerTargetY;
    } else {
      this.currentZoom = THREE.MathUtils.damp(this.currentZoom, this.targetZoom, 6.8, safeDt);
      this.pointerX = THREE.MathUtils.damp(this.pointerX, this.pointerTargetX, 4.8, safeDt);
      this.pointerY = THREE.MathUtils.damp(this.pointerY, this.pointerTargetY, 4.8, safeDt);
    }

    // Subtle hand-held atelier viewing parallax & directional light graze across paper/crayon grain
    const motionAmp = this.reducedMotion ? 0.12 : 1.0;
    const camX = this.pointerX * 0.18 * motionAmp;
    const camY = this.pointerY * 0.12 * motionAmp;
    this.camera.position.x = camX;
    this.camera.position.y = camY;
    this.camera.lookAt(camX * 0.25, camY * 0.25, -0.4);

    _lightVec
      .set(-0.36 + this.pointerX * 0.28 * motionAmp, 0.44 + this.pointerY * 0.22 * motionAmp, 0.88)
      .normalize();

    const eraCount = MATH_ERAS.length;
    const activeEraIdx = getActiveEraIndex(this.currentZoom, eraCount);
    this.ensureTexturesAround(Math.round(this.currentZoom));

    const activeSlots = computeCyclicLayers(this.currentZoom, eraCount);

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const spec = activeSlots[i];
      if (!spec) {
        slot.mesh.visible = false;
        continue;
      }

      const pair = this.eraTextures[spec.eraIndex];
      slot.mesh.visible = true;
      slot.mesh.position.set(0, 0, spec.z);
      slot.mesh.scale.setScalar(spec.scale);
      slot.mesh.renderOrder = spec.renderOrder;

      const u = slot.material.uniforms;
      u.uColorMap.value = pair ? pair.colorTexture : this.placeholderColor;
      u.uDataMap.value = pair ? pair.dataTexture : this.placeholderData;
      u.uOpacity.value = spec.opacity;
      u.uLayerScale.value = spec.scale;
      (u.uLightDir.value as THREE.Vector3).copy(_lightVec);
    }

    // Notify React UI only when the active era changes (or <= 6Hz)
    const now = performance.now();
    if (activeEraIdx !== this.lastNotifiedEra || now - this.lastNotifiedMs > 180) {
      this.lastNotifiedEra = activeEraIdx;
      this.lastNotifiedMs = now;
      this.callbacks.onEraChange(activeEraIdx, this.currentZoom);
    }
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = window.requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;
      const now = performance.now();
      const dt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;

      this.applySceneState(dt);
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (!this.disposed && this.renderDirty) {
          this.requestRender();
        }
      };
      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  private startGpuLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;
      this.applySceneState(dt);
      this.renderer.render(this.scene, this.camera);
      this.frameId = window.requestAnimationFrame(tick);
    };
    this.frameId = window.requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.bgQueueTimer !== null) {
      window.clearTimeout(this.bgQueueTimer);
    }

    window.removeEventListener('resize', this.handleResizeBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    for (const slot of this.slots) {
      slot.material.dispose();
    }
    for (const pair of this.eraTextures) {
      if (pair) {
        pair.colorTexture.dispose();
        pair.dataTexture.dispose();
      }
    }

    this.sharedPlaneGeo.dispose();
    this.linenTexture.dispose();
    this.placeholderColor.dispose();
    this.placeholderData.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
