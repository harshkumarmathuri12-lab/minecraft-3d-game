import * as THREE from 'three';
import { GRAPHICS_PRESETS } from '../core/Constants.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.webgl = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'default',
    });
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.shadowMap.enabled = false;
    this.webgl.shadowMap.type = THREE.BasicShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 260);
    this.scene.add(this.camera);

    this.pixelRatioCap = 1.5;
    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  applyQualityPreset(qualityKey) {
    const preset = GRAPHICS_PRESETS[qualityKey] || GRAPHICS_PRESETS.medium;
    this.pixelRatioCap = preset.pixelRatioCap;
    this.webgl.shadowMap.enabled = preset.shadows;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
    return preset;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.webgl.setSize(w, h, false);
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
  }

  render() {
    this.webgl.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.webgl.dispose();
  }
}
