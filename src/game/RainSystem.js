import * as THREE from 'three';

/**
 * GPU-instanced rain system (single draw call for thousands of thin raindrops)
 * brightened when passing through headlights or streetlamp pools,
 * plus subtle wheel spray droplets behind the auto's rear wheels.
 */
export class RainSystem {
  constructor(count = 2600) {
    this.count = count;
    this.areaX = 28;
    this.areaY = 18;
    this.areaZ = 34;

    const geo = new THREE.PlaneGeometry(0.016, 0.72);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.85 },
        uLightPos: { value: new THREE.Vector3(0, 1.0, -3.0) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aOffset;
        attribute float aSpeed;
        uniform float uTime;
        uniform vec3 uLightPos;
        varying float vAlpha;
        varying float vUvY;

        void main() {
          vec3 pos = aOffset;
          pos.y = mod(pos.y - uTime * aSpeed * 18.0, 18.0) - 2.0;
          // Slight wind slant
          pos.x += sin(uTime * 0.4) * 0.45 + (pos.y - 6.0) * 0.04;

          vec4 instWorld = modelMatrix * vec4(pos, 1.0);
          vec3 toCam = normalize(cameraPosition - instWorld.xyz);
          vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
          vec3 worldVert = instWorld.xyz + right * position.x + vec3(0.08, 1.0, 0.0) * position.y;

          // Brighten drops passing near the headlight beam / street center
          float dLight = length(instWorld.xyz - uLightPos);
          float glow = 1.0 + 2.8 * exp(-dLight * dLight * 0.015);
          float dCam = length(instWorld.xyz - cameraPosition);
          float fadeCam = smoothstep(0.6, 3.0, dCam) * (1.0 - smoothstep(18.0, 32.0, dCam));

          vAlpha = clamp(glow * fadeCam * 0.24, 0.0, 0.65);
          vUvY = uv.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldVert, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uIntensity;
        varying float vAlpha;
        varying float vUvY;
        void main() {
          float tip = smoothstep(0.0, 0.25, vUvY) * smoothstep(1.0, 0.55, vUvY);
          vec3 col = mix(vec3(0.62, 0.76, 0.98), vec3(1.0, 0.94, 0.78), 0.32);
          gl_FragColor = vec4(col, vAlpha * tip * uIntensity);
        }
      `,
    });

    const instGeo = new THREE.InstancedBufferGeometry();
    instGeo.index = geo.index;
    instGeo.attributes.position = geo.attributes.position;
    instGeo.attributes.uv = geo.attributes.uv;

    const offsets = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      offsets[i * 3] = (Math.random() - 0.5) * this.areaX;
      offsets[i * 3 + 1] = Math.random() * this.areaY;
      offsets[i * 3 + 2] = (Math.random() - 0.5) * this.areaZ - 6;
      speeds[i] = 0.75 + Math.random() * 0.65;
    }
    instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    instGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));
    instGeo.instanceCount = count;

    this.mesh = new THREE.Mesh(instGeo, mat);
    this.mesh.frustumCulled = false;

    // Wheel spray particles behind rear wheels
    this.sprayCount = 90;
    const sprayGeo = new THREE.BufferGeometry();
    this.sprayPos = new Float32Array(this.sprayCount * 3);
    this.sprayVel = [];
    for (let i = 0; i < this.sprayCount; i++) {
      this.sprayPos[i * 3] = (i % 2 === 0 ? -0.68 : 0.68);
      this.sprayPos[i * 3 + 1] = 0.08 + Math.random() * 0.28;
      this.sprayPos[i * 3 + 2] = 0.8 + Math.random() * 2.5;
      this.sprayVel.push({
        side: i % 2 === 0 ? -1 : 1,
        life: Math.random(),
        speed: 0.9 + Math.random() * 1.1,
        spread: (Math.random() - 0.5) * 0.55,
      });
    }
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    const spCanvas = document.createElement('canvas');
    spCanvas.width = 64;
    spCanvas.height = 64;
    const spCtx = spCanvas.getContext('2d');
    const spGrad = spCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    spGrad.addColorStop(0, 'rgba(200,220,248,0.85)');
    spGrad.addColorStop(0.45, 'rgba(150,175,215,0.35)');
    spGrad.addColorStop(1, 'rgba(120,145,190,0)');
    spCtx.fillStyle = spGrad;
    spCtx.fillRect(0, 0, 64, 64);
    const sprayTex = new THREE.CanvasTexture(spCanvas);

    const sprayMat = new THREE.PointsMaterial({
      color: 0xb8cae2,
      map: sprayTex,
      size: 0.34,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.spray = new THREE.Points(sprayGeo, sprayMat);
    this.spray.frustumCulled = false;
  }

  setQuality(quality) {
    if (quality === 'low') this.mesh.geometry.instanceCount = Math.floor(this.count * 0.35);
    else if (quality === 'medium') this.mesh.geometry.instanceCount = Math.floor(this.count * 0.7);
    else this.mesh.geometry.instanceCount = this.count;
  }

  update(dt, time, autoPos, speed, intensity = 0.9) {
    this.mesh.position.set(autoPos.x, 0, autoPos.z);
    this.mesh.material.uniforms.uTime.value = time;
    this.mesh.material.uniforms.uIntensity.value = intensity;
    this.mesh.material.uniforms.uLightPos.value.set(autoPos.x, 1.0, autoPos.z - 6.0);

    // Update wheel spray behind rear wheels
    const showSpray = speed > 1.0;
    this.spray.visible = showSpray;
    if (showSpray) {
      this.spray.material.opacity = Math.min(0.32, speed * 0.024) * intensity;
      for (let i = 0; i < this.sprayCount; i++) {
        const v = this.sprayVel[i];
        v.life += dt * (1.1 + speed * 0.08) * v.speed;
        if (v.life > 1.0) v.life = 0;
        this.sprayPos[i * 3] = autoPos.x + v.side * (0.64 + v.life * 0.38) + v.spread * v.life;
        this.sprayPos[i * 3 + 1] = 0.06 + Math.sin(v.life * Math.PI) * 0.42;
        this.sprayPos[i * 3 + 2] = autoPos.z + 1.0 + v.life * (1.8 + speed * 0.14);
      }
      this.spray.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.spray.geometry.dispose();
    this.spray.material.dispose();
  }
}
