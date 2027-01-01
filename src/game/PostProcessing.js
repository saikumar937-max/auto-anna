import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform vec2 uCenter;
    varying vec2 vUv;

    void main() {
      if (uStrength < 0.001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }
      vec2 dir = vUv - uCenter;
      float dist = length(dir);
      // Keep center/auto sharp; streak the edges as speed rises
      float edgeMask = smoothstep(0.18, 0.65, dist);
      vec2 stepUv = dir * uStrength * edgeMask * 0.04;

      vec4 sum = texture2D(tDiffuse, vUv) * 0.30;
      sum += texture2D(tDiffuse, clamp(vUv - stepUv * 1.0, 0.0, 1.0)) * 0.22;
      sum += texture2D(tDiffuse, clamp(vUv - stepUv * 2.0, 0.0, 1.0)) * 0.16;
      sum += texture2D(tDiffuse, clamp(vUv - stepUv * 3.0, 0.0, 1.0)) * 0.12;
      sum += texture2D(tDiffuse, clamp(vUv - stepUv * 4.0, 0.0, 1.0)) * 0.10;
      sum += texture2D(tDiffuse, clamp(vUv + stepUv * 0.8, 0.0, 1.0)) * 0.10;
      gl_FragColor = sum;
    }
  `,
};

const ColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uExposure: { value: 1.08 },
    uGrainAmount: { value: 0.032 },
    uVignette: { value: 0.48 },
    uHorrorTint: { value: 0.0 },
    uFlash: { value: 0.0 },
    uAberration: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uExposure;
    uniform float uGrainAmount;
    uniform float uVignette;
    uniform float uHorrorTint;
    uniform float uFlash;
    uniform float uAberration;
    varying vec2 vUv;

    // ACES Filmic tone mapping
    vec3 acesFilm(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      // Subtle chromatic aberration on horror spikes
      vec3 col;
      if (uAberration > 0.0005) {
        vec2 off = center * uAberration * 0.012;
        col.r = texture2D(tDiffuse, clamp(vUv + off, 0.0, 1.0)).r;
        col.g = texture2D(tDiffuse, vUv).g;
        col.b = texture2D(tDiffuse, clamp(vUv - off, 0.0, 1.0)).b;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      col *= uExposure;

      // Lift blacks slightly so the road is never crushed pure black
      col = max(col, vec3(0.010, 0.014, 0.024));

      // ACES filmic tone map
      col = acesFilm(col);

      // Color grade: slightly blue shadows, warm golden highlights
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.90, 0.96, 1.10);
      vec3 highlightTint = vec3(1.07, 1.01, 0.92);
      col *= mix(shadowTint, highlightTint, smoothstep(0.08, 0.78, luma));

      // Horror shift: cold sickly teal + subtle crimson pulse
      vec3 horrorGrade = vec3(col.r * 1.18, col.g * 0.84, col.b * 1.08);
      col = mix(col, horrorGrade, uHorrorTint * 0.72);

      // Subtle cold shivering mist vignette along bottom edge during deep forest horror
      float coldMist = smoothstep(0.32, 0.0, vUv.y) * uHorrorTint * (0.09 + 0.04 * sin(uTime * 2.2));
      col = mix(col, vec3(0.08, 0.14, 0.20), coldMist);

      // Linear -> sRGB
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));

      // Soft dark vignette
      float vig = smoothstep(0.92, 0.25, dist * (1.0 + uVignette * 0.55));
      col *= mix(1.0 - uVignette * 0.68, 1.0, vig);

      // Film grain
      if (uGrainAmount > 0.0001) {
        float g = (hash(vUv * 820.0 + fract(uTime * 17.3)) - 0.5) * uGrainAmount;
        col += g;
      }

      // Flash (lightning / scare pulse)
      col += vec3(0.75, 0.85, 1.0) * uFlash;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export class PostProcessing {
  constructor(renderer, scene, camera, width, height) {
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Gentle cinematic bloom — bright signs & headlights glow without blurring text
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.42, // strength
      0.48, // radius
      0.68  // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.motionBlurPass = new ShaderPass(MotionBlurShader);
    this.composer.addPass(this.motionBlurPass);

    this.colorGradePass = new ShaderPass(ColorGradeShader);
    this.composer.addPass(this.colorGradePass);

    this.motionBlurEnabled = true;
    this.filmGrainEnabled = true;
  }

  resize(width, height) {
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  setQuality(quality) {
    this.bloomPass.enabled = quality !== 'low';
    this.bloomPass.strength = quality === 'high' ? 0.44 : 0.28;
    this.bloomPass.radius = quality === 'high' ? 0.48 : 0.36;
  }

  update({ time, speed, horrorLevel, flash, aberration }) {
    const targetBlur = this.motionBlurEnabled ? Math.min(0.85, Math.max(0, (speed - 3.5) / 14)) : 0;
    this.motionBlurPass.uniforms.uStrength.value += (targetBlur - this.motionBlurPass.uniforms.uStrength.value) * 0.1;

    const cg = this.colorGradePass.uniforms;
    cg.uTime.value = time;
    cg.uGrainAmount.value = this.filmGrainEnabled ? 0.028 + horrorLevel * 0.032 : 0.0;
    cg.uHorrorTint.value = horrorLevel;
    cg.uVignette.value = 0.45 + horrorLevel * 0.35;
    cg.uFlash.value = flash;
    cg.uAberration.value = aberration;
  }

  render() {
    this.composer.render();
  }

  dispose() {
    this.composer.dispose();
  }
}
