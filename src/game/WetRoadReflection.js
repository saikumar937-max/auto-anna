import * as THREE from 'three';

/**
 * Half-resolution real planar reflection rendered from a mirrored camera
 * onto the wet road surface with puddle mask & animated rain ripples.
 */
export class WetRoadReflection {
  constructor(renderer, width, height, puddleMaskTexture, roadColorTexture) {
    this.renderer = renderer;
    this.rtScale = 0.5;
    this.renderTarget = new THREE.WebGLRenderTarget(
      Math.max(256, Math.floor(width * this.rtScale)),
      Math.max(256, Math.floor(height * this.rtScale)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true,
      }
    );

    this.virtualCamera = new THREE.PerspectiveCamera();
    this.textureMatrix = new THREE.Matrix4();
    this.enabled = true;

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tReflect: { value: this.renderTarget.texture },
        tDiffuse: { value: roadColorTexture },
        tPuddle: { value: puddleMaskTexture },
        uTextureMatrix: { value: this.textureMatrix },
        uTime: { value: 0 },
        uReflectStrength: { value: 0.72 },
        uFogColor: { value: new THREE.Color('#090d19') },
        uFogDensity: { value: 0.024 },
        uWetness: { value: 1.0 },
        uRepeat: { value: new THREE.Vector2(1, 20) },
        uScroll: { value: new THREE.Vector2(0, 0) },
        uHeadlightPos: { value: new THREE.Vector3(0, 0.9, 2.5) },
        uHeadlightDir: { value: new THREE.Vector3(0, -0.08, -1) },
        uHeadlightIntensity: { value: 1.0 },
        uIsForest: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uTextureMatrix;
        varying vec4 vReflectUv;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vFogDepth;

        void main() {
          vUv = uv;
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vReflectUv = uTextureMatrix * worldPosition;
          vec4 mvPosition = viewMatrix * worldPosition;
          vFogDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tReflect;
        uniform sampler2D tDiffuse;
        uniform sampler2D tPuddle;
        uniform float uTime;
        uniform float uReflectStrength;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uWetness;
        uniform vec2 uRepeat;
        uniform vec2 uScroll;
        uniform vec3 uHeadlightPos;
        uniform vec3 uHeadlightDir;
        uniform float uHeadlightIntensity;
        uniform float uIsForest;

        varying vec4 vReflectUv;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vFogDepth;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        // Subtle expanding concentric raindrop ripples (soft natural wet glints)
        float rippleRing(vec2 p, float t) {
          vec2 cell = floor(p);
          vec2 gv = fract(p) - 0.5;
          float h = hash21(cell);
          float life = fract(t * 0.72 + h * 6.28);
          float d = length(gv);
          float ring = smoothstep(0.11, 0.0, abs(d - life * 0.42)) * (1.0 - life);
          return ring * 0.35;
        }

        void main() {
          vec2 roadUv = vUv * uRepeat + uScroll;
          vec3 asphalt = texture2D(tDiffuse, roadUv).rgb;
          // Darken forest mud track relative to city asphalt
          vec3 forestTint = mix(vec3(1.0), vec3(0.46, 0.40, 0.34), uIsForest);
          asphalt *= forestTint;

          float puddle = texture2D(tPuddle, roadUv * vec2(1.0, 0.85)).r * uWetness;
          float sharpPuddle = smoothstep(0.42, 0.82, puddle);

          // Animated rain ripple distortion
          vec2 ruv = vWorldPos.xz * 1.15;
          float rip = rippleRing(ruv, uTime) + rippleRing(ruv * 1.45 + 3.1, uTime * 1.2) * 0.7;
          vec2 rippleDistort = vec2(sin(vWorldPos.x * 16.0 + uTime * 6.0), cos(vWorldPos.z * 14.0 - uTime * 5.0)) * 0.0022;
          rippleDistort += vec2(rip * 0.012);

          // Projective planar reflection UV
          vec2 refUv = vReflectUv.xy / max(0.0001, vReflectUv.w);
          refUv = clamp(refUv + rippleDistort * (0.4 + sharpPuddle * 0.8), 0.002, 0.998);

          // Sharp reflection inside puddles, blurred reflection on damp asphalt
          vec3 reflSharp = texture2D(tReflect, refUv).rgb;
          float blur = mix(0.012, 0.0018, sharpPuddle);
          vec3 reflBlur = (
            texture2D(tReflect, clamp(refUv + vec2(blur, 0.0), 0.002, 0.998)).rgb +
            texture2D(tReflect, clamp(refUv - vec2(blur, 0.0), 0.002, 0.998)).rgb +
            texture2D(tReflect, clamp(refUv + vec2(0.0, blur * 1.6), 0.002, 0.998)).rgb +
            texture2D(tReflect, clamp(refUv - vec2(0.0, blur * 1.6), 0.002, 0.998)).rgb
          ) * 0.25;
          vec3 refl = mix(reflBlur, reflSharp, sharpPuddle);

          // Dynamic headlight cone illumination on road
          vec3 toFrag = vWorldPos - uHeadlightPos;
          float dist = length(toFrag);
          vec3 dir = normalize(toFrag);
          float cone = smoothstep(0.68, 0.96, dot(dir, normalize(uHeadlightDir)));
          float atten = 1.0 / (1.0 + dist * dist * 0.018);
          float headlightMask = cone * atten * uHeadlightIntensity;
          vec3 headlightColor = vec3(1.18, 0.96, 0.68) * headlightMask * 2.1;

          // Subtle moonlight ambient on road so dark parts are never crushed pure black
          vec3 baseAmbient = vec3(0.11, 0.14, 0.22);
          vec3 roadLit = asphalt * (baseAmbient + headlightColor + vec3(0.06, 0.05, 0.08));

          // Fresnel-like boost for distant reflections
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(0.0, viewDir.y), 2.5);
          float reflectAmount = uReflectStrength * mix(0.22, 0.85, sharpPuddle) * (0.45 + 0.55 * fresnel);

          // Specular wet headlight streak & subtle oil-slick rainbow puddle sheen
          float specStreak = pow(max(0.0, headlightMask), 1.35) * (0.45 + 1.25 * sharpPuddle);
          vec3 sheen = vec3(
            0.5 + 0.5 * sin(vWorldPos.x * 2.1 + vWorldPos.z * 0.6),
            0.5 + 0.5 * sin(vWorldPos.x * 2.1 + vWorldPos.z * 0.6 + 2.1),
            0.5 + 0.5 * sin(vWorldPos.x * 2.1 + vWorldPos.z * 0.6 + 4.2)
          ) * sharpPuddle * 0.035;
          roadLit += vec3(1.0, 0.88, 0.65) * specStreak * 0.55 + sheen;

          // Ripple glint under lights
          roadLit += vec3(0.32, 0.40, 0.54) * rip * (0.06 + headlightMask * 0.48) * sharpPuddle;

          vec3 col = mix(roadLit, refl + roadLit * 0.30, clamp(reflectAmount, 0.0, 0.92));

          // Exponential FogExp2 matching scene
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const geo = new THREE.PlaneGeometry(11.5, 220, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.set(0, 0, -40);
    this.mesh.receiveShadow = true;
  }

  resize(width, height, scale = 0.5) {
    this.rtScale = scale;
    this.renderTarget.setSize(
      Math.max(128, Math.floor(width * scale)),
      Math.max(128, Math.floor(height * scale))
    );
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.material.uniforms.uReflectStrength.value = 0.12;
    } else {
      this.material.uniforms.uReflectStrength.value = 0.72;
    }
  }

  renderReflection(scene, camera) {
    if (!this.enabled) return;

    this.mesh.visible = false;

    const vCam = this.virtualCamera;
    vCam.fov = camera.fov;
    vCam.aspect = camera.aspect;
    vCam.near = camera.near;
    vCam.far = camera.far;
    vCam.updateProjectionMatrix();

    // Mirror camera position across y = 0 road plane
    vCam.position.copy(camera.position);
    vCam.position.y = -camera.position.y;

    // Mirror forward direction across y = 0
    const target = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    target.y = -target.y;

    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    up.y = -up.y;
    vCam.up.copy(up);
    vCam.lookAt(target);
    vCam.updateMatrixWorld();

    // Build texture projection matrix
    this.textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this.textureMatrix.multiply(vCam.projectionMatrix);
    this.textureMatrix.multiply(vCam.matrixWorldInverse);

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.clear();
    this.renderer.render(scene, vCam);
    this.renderer.setRenderTarget(prevTarget);

    this.mesh.visible = true;
  }

  update({ time, scrollZ, fogColor, fogDensity, headlightPos, headlightDir, headlightIntensity, isForest }) {
    const u = this.material.uniforms;
    u.uTime.value = time;
    u.uScroll.value.y = -scrollZ * 0.095;
    u.uFogColor.value.copy(fogColor);
    u.uFogDensity.value = fogDensity;
    if (headlightPos) u.uHeadlightPos.value.copy(headlightPos);
    if (headlightDir) u.uHeadlightDir.value.copy(headlightDir);
    u.uHeadlightIntensity.value = headlightIntensity;
    u.uIsForest.value = isForest;
  }

  dispose() {
    this.renderTarget.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
