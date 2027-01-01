import * as THREE from 'three';
import { DriverRig } from './DriverRig.js';

/**
 * Detailed procedural Bajaj-style Indian Auto-Rickshaw with full interior,
 * animated driver (maroon shirt, curly hair, sunglasses from uploaded reference photos),
 * shader-driven Rear-View Mirror that switches/blends between charming, staring, and horror photos,
 * plus clickable interactive objects (phone, door latch, mirror, clue note).
 */
export class AutoBuilder {
  constructor(textures) {
    this.textures = textures;
    this.group = new THREE.Group();
    this.interactables = [];
    this.wheels = [];
    this.headlightBulbs = [];
    this.headlightSpots = [];
    this.tailLights = [];

    this.loader = new THREE.TextureLoader();
    this.texCharm = this.loader.load('./assets/driver_charming.jpg');
    this.texStare = this.loader.load('./assets/driver_stare.jpg');
    this.texHorror = this.loader.load('./assets/driver_horror.jpg');
    this.texFace = this.loader.load('./assets/driver_face_tex.jpg');
    [this.texCharm, this.texStare, this.texHorror, this.texFace].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
    });

    this.buildChassis();
    this.buildWheels();
    this.buildInterior();
    this.buildDriver();
    this.buildLights();
    this.buildRearViewMirror();
    this.buildInteractables();
  }

  buildChassis() {
    const yellowPaint = new THREE.MeshStandardMaterial({
      map: this.textures.getAutoPaintTexture('#e3a710'),
      roughness: 0.42,
      metalness: 0.25,
    });
    const greenTrim = new THREE.MeshStandardMaterial({
      map: this.textures.getAutoPaintTexture('#166037'),
      roughness: 0.48,
      metalness: 0.2,
    });
    const blackCanopy = new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.88,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x2a2e35,
      roughness: 0.35,
      metalness: 0.82,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbfd8f5,
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    });

    // Floor pan
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 2.55), steelMat);
    floor.position.set(0, 0.34, 0.05);
    this.group.add(floor);

    // Front rounded nose panel (facing -Z forward)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.92, 0.56), yellowPaint);
    nose.position.set(0, 0.84, -1.06);
    this.group.add(nose);

    const noseGreenBand = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.32, 0.58), greenTrim);
    noseGreenBand.position.set(0, 0.62, -1.06);
    this.group.add(noseGreenBand);

    // Front mudguard
    const mudguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.26, 12, 1, true, 0, Math.PI),
      yellowPaint
    );
    mudguard.rotation.z = Math.PI / 2;
    mudguard.rotation.y = Math.PI / 2;
    mudguard.position.set(0, 0.42, -1.16);
    this.group.add(mudguard);

    // Lower rear body shell
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.95, 0.14), yellowPaint);
    backWall.position.set(0, 0.86, 1.24);
    this.group.add(backWall);

    const rearGreenBand = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.36, 0.16), greenTrim);
    rearGreenBand.position.set(0, 0.56, 1.24);
    this.group.add(rearGreenBand);

    // Back canopy upper panel (with tiny rear window)
    const backUpper = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.65, 0.1), blackCanopy);
    backUpper.position.set(0, 1.66, 1.24);
    this.group.add(backUpper);

    // Side body half-panels (passenger rear zone + front low step)
    for (const side of [-1, 1]) {
      const sideRear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 1.22), yellowPaint);
      sideRear.position.set(side * 0.70, 0.70, 0.62);
      this.group.add(sideRear);

      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 1.24), greenTrim);
      sideStripe.position.set(side * 0.70, 0.50, 0.62);
      this.group.add(sideStripe);

      // Front windshield A-pillar
      const pillarF = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.05, 8), steelMat);
      pillarF.position.set(side * 0.62, 1.48, -0.84);
      pillarF.rotation.x = 0.24;
      this.group.add(pillarF);

      // Mid divider pillar behind driver
      const pillarM = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.56, 8), steelMat);
      pillarM.position.set(side * 0.67, 1.18, -0.05);
      this.group.add(pillarM);

      // Rear canopy pillar
      const pillarR = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.02, 8), steelMat);
      pillarR.position.set(side * 0.67, 1.48, 1.18);
      this.group.add(pillarR);

      // Side half-curtain rolled up under roof
      const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), blackCanopy);
      flap.rotation.x = Math.PI / 2;
      flap.position.set(side * 0.68, 1.88, 0.2);
      this.group.add(flap);

      // Side-view wing mirror
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), steelMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(side * 0.78, 1.24, -0.86);
      this.group.add(arm);
      const wingM = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.04), steelMat);
      wingM.position.set(side * 0.94, 1.24, -0.86);
      this.group.add(wingM);
    }

    // Black rain canopy roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.1, 2.26), blackCanopy);
    roof.position.set(0, 1.98, 0.16);
    this.group.add(roof);

    // Slight roof curve dome
    const roofDome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.74, 2.24, 12, 1, false, 0, Math.PI),
      blackCanopy
    );
    roofDome.rotation.z = Math.PI / 2;
    roofDome.rotation.y = Math.PI / 2;
    roofDome.scale.set(1, 0.18, 1);
    roofDome.position.set(0, 2.02, 0.16);
    this.group.add(roofDome);

    // Windshield glass + frame
    const windTop = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.09, 0.09), yellowPaint);
    windTop.position.set(0, 1.94, -0.74);
    this.group.add(windTop);

    // Windshield glass with realistic animated raindrop streaks + corner condensation
    this.windshieldMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uHorror: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uHorror;
        varying vec2 vUv;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          // Vertical sliding rain streaks on glass (sleek crystal-clear dark night streaks)
          vec2 grid = vec2(vUv.x * 28.0, vUv.y * 6.5 + uTime * 1.4);
          vec2 id = floor(grid);
          vec2 gv = fract(grid) - 0.5;
          float n = hash(id);
          float drop = smoothstep(0.14, 0.02, length(vec2(gv.x * 2.4, (gv.y - (n - 0.5) * 0.6) * 0.7)));
          float trail = smoothstep(0.06, 0.0, abs(gv.x)) * smoothstep(-0.4, 0.5, gv.y) * step(0.72, n);
          float rainAlpha = (drop * 0.28 + trail * 0.12) * step(0.48, n);

          // Subtle cold glass fog around windshield borders only (center stays crystal clear!)
          vec2 ec = (vUv - 0.5) * 2.0;
          float fogEdge = smoothstep(0.72, 1.32, length(ec)) * (0.08 + uHorror * 0.10);

          vec3 glassCol = mix(vec3(0.32, 0.42, 0.58), vec3(0.55, 0.18, 0.18), uHorror * 0.32);
          float a = clamp(0.02 + rainAlpha + fogEdge, 0.0, 0.34);
          gl_FragColor = vec4(glassCol, a);
        }
      `,
    });
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.78), this.windshieldMat);
    windshield.position.set(0, 1.54, -0.85);
    windshield.rotation.x = 0.24;
    this.group.add(windshield);

    // Wiper blade
    this.wiper = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.48, 0.02), steelMat);
    this.wiper.geometry.translate(0, 0.22, 0);
    this.wiper.position.set(0, 1.18, -0.94);
    this.group.add(this.wiper);

    // Registration plate on rear (TS 09 UB 0047)
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 256;
    plateCanvas.height = 64;
    const pCtx = plateCanvas.getContext('2d');
    pCtx.fillStyle = '#e8b920';
    pCtx.fillRect(0, 0, 256, 64);
    pCtx.strokeStyle = '#111';
    pCtx.lineWidth = 4;
    pCtx.strokeRect(2, 2, 252, 60);
    pCtx.fillStyle = '#111';
    pCtx.font = 'bold 28px "JetBrains Mono", monospace';
    pCtx.textAlign = 'center';
    pCtx.fillText('TS 09 UB 0047', 128, 42);
    const plateTex = new THREE.CanvasTexture(plateCanvas);
    plateTex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.14),
      new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45 })
    );
    plate.position.set(0, 0.56, 1.33);
    this.group.add(plate);
  }

  buildWheels() {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.92 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x7a808a, roughness: 0.38, metalness: 0.72 });

    const makeWheel = (x, y, z) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.15, 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      wg.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 10), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);
      wg.position.set(x, y, z);
      this.group.add(wg);
      this.wheels.push(wg);
    };

    makeWheel(0, 0.28, -1.16); // front single wheel
    makeWheel(-0.74, 0.28, 0.96); // rear left
    makeWheel(0.74, 0.28, 0.96); // rear right
  }

  buildInterior() {
    const seatMat = new THREE.MeshStandardMaterial({
      map: this.textures.getRexineSeatTexture(),
      roughness: 0.65,
      metalness: 0.08,
    });
    const dashMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      roughness: 0.7,
    });

    // Passenger rear bench seat + backrest
    const pSeat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.16, 0.54), seatMat);
    pSeat.position.set(0, 0.62, 0.88);
    this.group.add(pSeat);
    const pBack = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.56, 0.14), seatMat);
    pBack.position.set(0, 0.96, 1.13);
    pBack.rotation.x = -0.1;
    this.group.add(pBack);

    // Driver front saddle seat
    const dSeat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.42), seatMat);
    dSeat.position.set(0, 0.64, -0.22);
    this.group.add(dSeat);

    // Partition bar behind driver seat
    const barMat = new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.4, metalness: 0.75 });
    const barH = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.32, 8), barMat);
    barH.rotation.z = Math.PI / 2;
    barH.position.set(0, 0.94, 0.02);
    this.group.add(barH);

    // Dashboard & glowing auto meter
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.36), dashMat);
    dash.position.set(0, 1.06, -0.78);
    this.group.add(dash);

    this.meterTex = this.textures.getAutoMeterTexture(47);
    this.meterMat = new THREE.MeshStandardMaterial({
      map: this.meterTex,
      emissiveMap: this.meterTex,
      emissive: new THREE.Color('#ff5544'),
      emissiveIntensity: 1.55,
      roughness: 0.3,
    });
    const meter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.1), this.meterMat);
    meter.position.set(0.32, 1.24, -0.74);
    this.group.add(meter);

    // Steering handlebar
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 8), barMat);
    stem.position.set(0, 0.92, -0.68);
    stem.rotation.x = 0.22;
    this.group.add(stem);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 8), barMat);
    handlebar.rotation.z = Math.PI / 2;
    handlebar.position.set(0, 1.15, -0.62);
    this.group.add(handlebar);

    // Warm fairy-light / festival LED strip inside canopy roof (iconic Indian auto vibe!)
    this.cabinLightMat = new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: new THREE.Color('#ff9d2b'),
      emissiveIntensity: 2.2,
    });
    for (let i = -2; i <= 2; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), this.cabinLightMat);
      bulb.position.set(i * 0.26, 1.91, -0.14);
      this.group.add(bulb);
    }

    // Marigold garland hanging from top mirror bar
    const flowerColors = [0xff8c1a, 0xffb81c, 0xd43b15];
    for (let i = 0; i < 7; i++) {
      const angle = (i / 6) * Math.PI;
      const fx = Math.cos(angle) * 0.34;
      const fy = 1.88 - Math.sin(angle) * 0.1;
      const f = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 6, 6),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % 3], roughness: 0.9 })
      );
      f.position.set(fx, fy, -0.62);
      this.group.add(f);
    }

    // Subtle interior warm fill light (dims/shifts red in horror climax)
    this.cabinPointLight = new THREE.PointLight(0xffa94d, 1.35, 3.8);
    this.cabinPointLight.position.set(0, 1.76, -0.18);
    this.group.add(this.cabinPointLight);

    // Subtle dashboard bounce on driver's face
    this.dashLight = new THREE.PointLight(0xff6b33, 0.75, 2.0);
    this.dashLight.position.set(0.24, 1.34, -0.58);
    this.group.add(this.dashLight);
  }

  buildDriver() {
    // Full-body articulated 3D rig modeled from the 4 ZIP reference photos
    // (includes automatic GLTFLoader drop-in slot for public/assets/auto-driver.glb)
    this.driverRig = new DriverRig();
    this.driver = this.driverRig.root;
    // Rotate Math.PI so rig (+Z face) looks forward out the windshield (-Z)
    this.driver.rotation.y = Math.PI;
    this.driver.position.set(0.06, 0.14, -0.22);
    this.group.add(this.driver);
  }

  buildLights() {
    // Front twin/classic auto headlight bulbs
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color('#ffda88'),
      emissiveIntensity: 3.6,
    });
    const headHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e2228, metalness: 0.7, roughness: 0.35 })
    );
    headHousing.rotation.x = Math.PI / 2;
    headHousing.position.set(0, 0.86, -1.36);
    this.group.add(headHousing);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), bulbMat);
    bulb.position.set(0, 0.86, -1.435);
    bulb.rotation.y = Math.PI;
    this.group.add(bulb);
    this.headlightBulbs.push(bulbMat);

    // Real dynamic headlight beam pointing down the wet street/forest
    const spot = new THREE.SpotLight(0xffe0a3, 42, 48, Math.PI / 4.8, 0.65, 1.35);
    spot.position.set(0, 0.92, -1.38);
    spot.target.position.set(0, 0.2, -16);
    this.group.add(spot, spot.target);
    this.headlightSpots.push(spot);

    // Volumetric fake headlight cone haze (smooth Fresnel fade, narrow apex at bulb -> wide down road!)
    const coneGeo = new THREE.ConeGeometry(4.2, 18, 24, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, -9);
    // Flip apex to sit right at the headlight bulb (-1.45) and flare forward toward -Z
    coneGeo.scale(1, 1, -1);
    coneGeo.translate(0, 0, -18);
    this.beamConeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uIntensity: { value: 0.085 },
        uColor: { value: new THREE.Color('#ffdca0') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalV = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float lenFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
          float edgeFade = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.8);
          gl_FragColor = vec4(uColor, lenFade * edgeFade * uIntensity);
        }
      `,
    });
    const cone = new THREE.Mesh(coneGeo, this.beamConeMat);
    cone.position.set(0, 0.88, -1.42);
    this.group.add(cone);

    // Rear red tail lights
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: new THREE.Color('#ff1c1c'),
      emissiveIntensity: 2.8,
    });
    for (const side of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), tailMat);
      tl.position.set(side * 0.56, 0.66, 1.32);
      this.group.add(tl);
    }
    this.tailLights.push(tailMat);

    const tailGlow = new THREE.PointLight(0xff2820, 2.2, 6);
    tailGlow.position.set(0, 0.65, 1.65);
    this.group.add(tailGlow);
  }

  /**
   * Working rear-view mirror mounted above the windshield!
   * Blends smoothly between the user's charming photo, unblinking stare photo, and horror reveal photo.
   */
  buildRearViewMirror() {
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x16181c,
      roughness: 0.4,
      metalness: 0.65,
    });
    this.mirrorGroup = new THREE.Group();
    this.mirrorGroup.position.set(-0.08, 1.81, -0.56);

    // Mirror mounting stalk
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), frameMat);
    stalk.position.set(0, 0.12, -0.02);
    this.mirrorGroup.add(stalk);

    // Housing bezel
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.26, 0.045), frameMat);
    this.mirrorGroup.add(housing);

    // Custom shader face showing driver reflection with creepy anomaly effects!
    this.mirrorMat = new THREE.ShaderMaterial({
      uniforms: {
        tCharm: { value: this.texCharm },
        tStare: { value: this.texStare },
        tHorror: { value: this.texHorror },
        uStareBlend: { value: 0.0 },
        uHorrorBlend: { value: 0.0 },
        uTime: { value: 0.0 },
        uGlitch: { value: 0.0 },
        uBlink: { value: 0.0 },
        uBrightness: { value: 1.0 },
        uOffset: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tCharm;
        uniform sampler2D tStare;
        uniform sampler2D tHorror;
        uniform float uStareBlend;
        uniform float uHorrorBlend;
        uniform float uTime;
        uniform float uGlitch;
        uniform float uBlink;
        uniform float uBrightness;
        uniform vec2 uOffset;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv + uOffset;
          // Subtle horror glitch horizontal slice
          if (uGlitch > 0.02) {
            float band = step(0.5, sin(uv.y * 28.0 + uTime * 34.0));
            uv.x += (band - 0.5) * uGlitch * 0.09;
          }
          uv = clamp(uv, 0.01, 0.99);

          vec3 cCharm = texture2D(tCharm, uv).rgb;
          vec3 cStare = texture2D(tStare, uv).rgb;
          vec3 cHorror = texture2D(tHorror, uv).rgb;

          vec3 col = mix(cCharm, cStare, uStareBlend);
          col = mix(col, cHorror, uHorrorBlend);

          // Unnatural mirror blink dark bar (stops blinking during horror!)
          if (uBlink > 0.01) {
            float eyeBand = 1.0 - smoothstep(0.0, 0.22, abs(uv.y - 0.52));
            col *= (1.0 - eyeBand * uBlink * 0.92);
          }

          // Subtle rain/night glass reflection streak & dark bezel vignette
          float sweep = smoothstep(0.2, 0.5, fract(uv.x * 0.4 + uv.y * 0.3 + uTime * 0.08));
          col += vec3(0.08, 0.06, 0.04) * (1.0 - sweep) * 0.35;

          // Edge glass tint
          vec2 ec = (vUv - 0.5) * 2.0;
          float edge = 1.0 - smoothstep(0.68, 1.08, length(ec));
          col *= mix(0.45, 1.0, edge) * uBrightness;

          // Subtle red pulse in climax
          col += vec3(0.16, 0.01, 0.01) * uHorrorBlend * (0.5 + 0.5 * sin(uTime * 6.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.215), this.mirrorMat);
    mirrorGlass.position.set(0, 0, 0.025);
    mirrorGlass.userData = { interactId: 'mirror', label: 'Rear-View Mirror' };
    this.mirrorGroup.add(mirrorGlass);
    this.interactables.push(mirrorGlass);

    this.group.add(this.mirrorGroup);
  }

  buildInteractables() {
    // 1. Passenger Smartphone resting on seat edge (clickable in 3D + HUD button)
    const phoneGroup = new THREE.Group();
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.015, 0.20),
      new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.25, metalness: 0.8 })
    );
    const phoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.095, 0.175),
      new THREE.MeshStandardMaterial({
        color: 0x1b3c58,
        emissive: new THREE.Color('#3088d6'),
        emissiveIntensity: 1.4,
      })
    );
    phoneScreen.rotation.x = -Math.PI / 2;
    phoneScreen.position.y = 0.009;
    phoneScreen.userData = { interactId: 'phone', label: 'Check Phone (GPS)' };
    phoneGroup.add(phoneBody, phoneScreen);
    phoneGroup.position.set(-0.34, 0.72, 0.62);
    phoneGroup.rotation.y = 0.25;
    this.group.add(phoneGroup);
    this.phoneScreenMat = phoneScreen.material;
    this.interactables.push(phoneScreen);

    // 2. Side Metal Door Latch / Safety Bar on right side (check lock / escape)
    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.14, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0x8d96a3,
        emissive: new THREE.Color('#ffaa33'),
        emissiveIntensity: 0.25,
        roughness: 0.35,
        metalness: 0.85,
      })
    );
    latch.position.set(0.65, 0.96, 0.32);
    latch.userData = { interactId: 'door', label: 'Door Latch / Exit' };
    this.group.add(latch);
    this.latchMat = latch.material;
    this.interactables.push(latch);

    // 3. Hidden Clue Note tucked behind the driver partition bar / meter edge
    const noteTex = this.textures.getClueNoteTexture(47);
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.11),
      new THREE.MeshStandardMaterial({
        map: noteTex,
        emissiveMap: noteTex,
        emissive: new THREE.Color('#ffe0aa'),
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    note.position.set(0.42, 0.96, 0.04);
    note.rotation.z = -0.18;
    note.userData = { interactId: 'clue', label: 'Torn Note' };
    this.group.add(note);
    this.clueMesh = note;
    this.interactables.push(note);
  }

  setLoopCount(count) {
    if (this.meterTex) this.meterTex.dispose();
    this.meterTex = this.textures.getAutoMeterTexture(count);
    this.meterMat.map = this.meterTex;
    this.meterMat.emissiveMap = this.meterTex;
    this.meterMat.needsUpdate = true;
  }

  update(dt, time, state) {
    const {
      speed = 0,
      steer = 0,
      headlightIntensity = 1.0,
      stareBlend = 0,
      horrorBlend = 0,
      glitch = 0,
      driverTalking = false,
      driverTurnAround = 0, // 0 = facing road, 1 = turned fully toward passenger!
      mirrorDesync = 0,
      lookYaw = 0,
    } = state;

    // Spin wheels smoothly
    const wheelSpin = speed * dt * 2.8;
    for (const w of this.wheels) {
      w.rotation.x -= wheelSpin;
    }

    // Subtle chassis vibration from 3-stroke engine + road bumps
    const idleVib = 0.008 + Math.min(0.022, speed * 0.002);
    this.group.position.y = Math.sin(time * 34) * idleVib + Math.sin(time * 7.2) * (speed > 0.5 ? 0.015 : 0.002);
    this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, steer * 0.04 + Math.sin(time * 3.1) * (speed > 1 ? 0.008 : 0), 0.1);

    // Wiper sweep in rain + glass raindrop shader time
    this.wiper.rotation.z = Math.sin(time * 3.2) * 0.88;
    if (this.windshieldMat) {
      this.windshieldMat.uniforms.uTime.value = time;
      this.windshieldMat.uniforms.uHorror.value = horrorBlend;
    }

    // Headlight flicker & volumetric cone
    this.headlightSpots[0].intensity = 42 * headlightIntensity;
    this.headlightBulbs[0].emissiveIntensity = 3.6 * headlightIntensity;
    this.beamConeMat.uniforms.uIntensity.value = 0.085 * headlightIntensity;

    // Cabin light shifts from warm amber comfort -> flickering eerie crimson-white
    if (horrorBlend > 0.2) {
      const f = Math.sin(time * 22) > 0.55 ? 0.25 : 1.0;
      this.cabinPointLight.color.setHex(horrorBlend > 0.6 ? 0xd83024 : 0xc07040);
      this.cabinPointLight.intensity = (1.1 - horrorBlend * 0.25) * f;
      this.cabinLightMat.emissive.setHex(horrorBlend > 0.6 ? 0xcc2222 : 0xff7722);
      this.cabinLightMat.emissiveIntensity = 1.6 * f;
      this.dashLight.color.setHex(0xff2211);
      this.dashLight.intensity = 1.2 * f;
    } else {
      this.cabinPointLight.color.setHex(0xffa94d);
      this.cabinPointLight.intensity = 1.35;
      this.cabinLightMat.emissive.setHex(0xff9d2b);
      this.cabinLightMat.emissiveIntensity = 2.1;
      this.dashLight.color.setHex(0xff6b33);
      this.dashLight.intensity = 0.75;
    }

    // Drive full-body articulated 3D DriverRig (sitting / expressions / eyewear / horror jaw unhinge!)
    const expr =
      horrorBlend > 0.55
        ? 'terrifying'
        : stareBlend > 0.5
        ? 'suspicious'
        : driverTalking
        ? 'charming'
        : 'normal';
    const eyewear =
      horrorBlend > 0.4 || stareBlend > 0.65
        ? 'none'
        : stareBlend > 0.2
        ? 'clear'
        : 'sunglasses';

    this.driverRig.update(dt, time, {
      pose: 'sitting',
      expression: expr,
      eyewear,
      talking: driverTalking,
      turnAround: driverTurnAround,
      horrorBlend,
    });

    // Update Rear-View Mirror Shader
    const mu = this.mirrorMat.uniforms;
    mu.uTime.value = time;
    mu.uStareBlend.value += (stareBlend - mu.uStareBlend.value) * 0.08;
    mu.uHorrorBlend.value += (horrorBlend - mu.uHorrorBlend.value) * 0.08;
    mu.uGlitch.value = glitch;

    // Blink naturally when charming; stop blinking completely in horror!
    const blinkCycle = time % 4.3;
    const naturalBlink = stareBlend < 0.5 && horrorBlend < 0.2 && blinkCycle > 4.12 ? 1.0 : 0.0;
    mu.uBlink.value = naturalBlink;
    mu.uBrightness.value = 0.95 + Math.sin(time * 1.5) * 0.05 + horrorBlend * 0.25;
    // Subtle eerie parallax/desync + micro twitch in Chapter 5 horror reveal!
    const twitch = horrorBlend > 0.75 && Math.sin(time * 13.7) > 0.92 ? (Math.random() - 0.5) * 0.032 : 0;
    mu.uOffset.value.set(
      lookYaw * -0.025 + Math.sin(time * 0.9) * mirrorDesync * 0.04 + twitch,
      Math.cos(time * 1.1) * mirrorDesync * 0.02 + twitch * 0.6
    );

    // Gentle pulse on phone screen notification
    this.phoneScreenMat.emissiveIntensity = 1.1 + Math.sin(time * 3.5) * 0.45;
  }
}
