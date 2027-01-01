import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Full-body articulated 3D character rig modeled strictly from the 4 ZIP reference photos:
 * - Ref 1: straight-on face, clear eyeglasses, maroon linen shirt, silver kada + purple band, dark left bracelet
 * - Ref 2: no-glasses direct stare, cream/tan loafers
 * - Ref 3: dark sunglasses smirk, curly black-brown hair silhouette
 * - Ref 4: full-body proportions, rolled-sleeve maroon shirt, loose washed dark-grey denim jeans
 *
 * Includes:
 * - Hierarchical skeletal rig (hips -> spine -> chest -> neck -> head -> jaw, arms, forearms, hands, legs, shins, feet)
 * - Procedural PBR linen, washed denim, skin, and hair textures (no stock photos)
 * - Articulated 3D eyelids (blinking), brows, eyes, lips, and hinged lower jaw (talking + horror unhinge)
 * - Animations: 'sitting' | 'walking' | 'idle' | 'horror_transform'
 * - Expressions: 'normal' | 'charming' | 'suspicious' | 'terrifying'
 * - Automatic GLTFLoader drop-in hook: if public/assets/auto-driver.glb is added later, it swaps seamlessly.
 */
export class DriverRig {
  constructor() {
    this.root = new THREE.Group();
    this.proceduralRoot = new THREE.Group();
    this.root.add(this.proceduralRoot);

    this.externalGLB = null;
    this.mixer = null;
    this.clips = {};
    this.activeAction = null;

    this.pose = 'sitting'; // 'sitting' | 'walking' | 'idle'
    this.expression = 'normal'; // 'normal' | 'charming' | 'suspicious' | 'terrifying'
    this.eyewear = 'sunglasses'; // 'sunglasses' | 'clear' | 'none'

    this._buildProceduralTextures();
    this._buildSkeleton();
    this.tryLoadExternalGLB('./assets/auto-driver.glb');
  }

  _makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  _buildProceduralTextures() {
    // 1. Maroon/burgundy woven linen shirt texture (matches refs 1, 2, 3, 4)
    const sc = this._makeCanvas(256, 256);
    const sx = sc.getContext('2d');
    sx.fillStyle = '#471e29';
    sx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      sx.fillStyle = y % 6 === 0 ? 'rgba(255,215,220,0.04)' : 'rgba(15,4,8,0.09)';
      sx.fillRect(0, y, 256, 1);
    }
    for (let x = 0; x < 256; x += 4) {
      sx.fillStyle = 'rgba(0,0,0,0.05)';
      sx.fillRect(x, 0, 1, 256);
    }
    // Center button placket + subtle buttons
    sx.fillStyle = '#36141d';
    sx.fillRect(118, 0, 20, 256);
    for (let by = 28; by < 245; by += 42) {
      sx.fillStyle = '#8b4958';
      sx.beginPath();
      sx.arc(128, by, 4, 0, Math.PI * 2);
      sx.fill();
    }
    this.shirtTex = new THREE.CanvasTexture(sc);
    this.shirtTex.colorSpace = THREE.SRGBColorSpace;

    // 2. Loose washed dark charcoal-grey denim texture (matches ref 4 baggy jeans!)
    const dc = this._makeCanvas(256, 256);
    const dx = dc.getContext('2d');
    dx.fillStyle = '#2d3034';
    dx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const shade = 34 + Math.floor(Math.random() * 34);
      dx.fillStyle = `rgba(${shade},${shade + 2},${shade + 4},0.35)`;
      dx.fillRect(Math.random() * 256, Math.random() * 256, 2, 1);
    }
    // Subtle vertical thigh fade matching ref 4
    const fade = dx.createLinearGradient(0, 0, 256, 0);
    fade.addColorStop(0, 'rgba(0,0,0,0.35)');
    fade.addColorStop(0.5, 'rgba(130,135,138,0.22)');
    fade.addColorStop(1, 'rgba(0,0,0,0.35)');
    dx.fillStyle = fade;
    dx.fillRect(0, 0, 256, 256);
    this.denimTex = new THREE.CanvasTexture(dc);
    this.denimTex.colorSpace = THREE.SRGBColorSpace;

    // 3. Natural warm skin texture (subtle grain so it never looks like flat plastic)
    const kc = this._makeCanvas(256, 256);
    const kx = kc.getContext('2d');
    kx.fillStyle = '#c28f6c';
    kx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      const a = 0.04 + Math.random() * 0.06;
      kx.fillStyle = Math.random() > 0.5 ? `rgba(255,215,185,${a})` : `rgba(110,62,42,${a})`;
      kx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    this.skinTex = new THREE.CanvasTexture(kc);
    this.skinTex.colorSpace = THREE.SRGBColorSpace;

    // 4. Clean curly dark hair texture
    const hc = this._makeCanvas(128, 128);
    const hx = hc.getContext('2d');
    hx.fillStyle = '#181412';
    hx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 240; i++) {
      hx.strokeStyle = i % 3 === 0 ? '#2b231e' : '#0f0c0b';
      hx.lineWidth = 2;
      hx.beginPath();
      hx.arc(Math.random() * 128, Math.random() * 128, 5 + Math.random() * 7, 0, Math.PI * 1.4);
      hx.stroke();
    }
    this.hairTex = new THREE.CanvasTexture(hc);
    this.hairTex.colorSpace = THREE.SRGBColorSpace;
  }

  _buildSkeleton() {
    this.skinMat = new THREE.MeshStandardMaterial({
      map: this.skinTex,
      roughness: 0.62,
      metalness: 0.02,
    });
    this.shirtMat = new THREE.MeshStandardMaterial({
      map: this.shirtTex,
      roughness: 0.86,
      metalness: 0.02,
    });
    const shirtPlainMat = new THREE.MeshStandardMaterial({
      color: 0x451c27,
      roughness: 0.88,
    });
    const undershirtMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1d,
      roughness: 0.92,
    });
    this.denimMat = new THREE.MeshStandardMaterial({
      map: this.denimTex,
      roughness: 0.92,
      metalness: 0.03,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      map: this.hairTex,
      roughness: 0.94,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0xc8bfa8, // cream/tan loafers from ref 2
      roughness: 0.72,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0x5c422c,
      roughness: 0.9,
    });

    // ─── HIPS (root bone at y = 0.90m standing height ~1.72m) ─────────────────
    this.hips = new THREE.Group();
    this.hips.position.set(0, 0.90, 0);
    this.proceduralRoot.add(this.hips);

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.16, 0.19), this.denimMat);
    this.hips.add(pelvis);

    // ─── LEGS (loose dark-grey straight baggy jeans matching ref 4) ─────────────
    this.legs = {};
    for (const side of [-1, 1]) {
      const key = side < 0 ? 'L' : 'R';
      const thighPivot = new THREE.Group();
      thighPivot.position.set(side * 0.095, -0.04, 0);
      this.hips.add(thighPivot);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.44, 12), this.denimMat);
      thigh.position.y = -0.22;
      thighPivot.add(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.44, 0);
      thighPivot.add(kneePivot);

      // Wide baggy cuff falling cleanly over loafers (matches ref 4!)
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.118, 0.40, 12), this.denimMat);
      shin.position.y = -0.20;
      kneePivot.add(shin);

      const footPivot = new THREE.Group();
      footPivot.position.set(0, -0.41, 0.02);
      kneePivot.add(footPivot);

      const loafer = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.075, 0.24), shoeMat);
      loafer.position.set(0, -0.015, 0.05);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.022, 0.245), soleMat);
      sole.position.set(0, -0.055, 0.05);
      footPivot.add(loafer, sole);

      this.legs[key] = { thighPivot, kneePivot, footPivot };
    }

    // ─── SPINE & CHEST (maroon rolled-sleeve linen shirt) ──────────────────────
    this.spine = new THREE.Group();
    this.spine.position.set(0, 0.08, 0);
    this.hips.add(this.spine);

    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.18), this.shirtMat);
    waist.position.y = 0.11;
    this.spine.add(waist);

    // Untucked curved hem flaps (matches ref 4 untucked loose shirt)
    const hemF = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.11, 0.04), this.shirtMat);
    hemF.position.set(0, 0.02, 0.092);
    const hemB = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.12, 0.04), shirtPlainMat);
    hemB.position.set(0, 0.015, -0.092);
    this.spine.add(hemF, hemB);

    this.chest = new THREE.Group();
    this.chest.position.set(0, 0.22, 0);
    this.spine.add(this.chest);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.30, 0.20), this.shirtMat);
    torso.position.y = 0.14;
    this.chest.add(torso);

    // Open V-collar showing subtle dark undershirt peek (exact match to refs 1 & 4!)
    const uShirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 0.04), undershirtMat);
    uShirt.position.set(0, 0.25, 0.09);
    this.chest.add(uShirt);

    const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.075, 0.04), shirtPlainMat);
    collarL.position.set(-0.075, 0.285, 0.075);
    collarL.rotation.z = 0.42;
    const collarR = collarL.clone();
    collarR.position.x = 0.075;
    collarR.rotation.z = -0.42;
    this.chest.add(collarL, collarR);

    // ─── ARMS (rolled-up cuffs + signature wrist accessories from refs 1 & 4) ─
    this.arms = {};
    for (const side of [-1, 1]) {
      const key = side < 0 ? 'L' : 'R';
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.21, 0.24, 0);
      this.chest.add(shoulder);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.056, 0.26, 10), shirtPlainMat);
      upperArm.position.y = -0.12;
      shoulder.add(upperArm);

      // Rolled-up linen cuff at elbow
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.016, 6, 12), shirtPlainMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.24;
      shoulder.add(cuff);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.25, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.24, 10), this.skinMat);
      forearm.position.y = -0.12;
      elbow.add(forearm);

      // Signature wrist accessories from ZIP photos!
      if (side === -1) {
        // Viewer's left = character's right wrist: silver steel kada + purple festival band (refs 1 & 4)
        const kada = new THREE.Mesh(
          new THREE.TorusGeometry(0.041, 0.0055, 6, 16),
          new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.22, metalness: 0.92 })
        );
        kada.rotation.x = Math.PI / 2;
        kada.position.y = -0.20;
        elbow.add(kada);

        const band = new THREE.Mesh(
          new THREE.CylinderGeometry(0.040, 0.040, 0.018, 12),
          new THREE.MeshStandardMaterial({ color: 0x5c2d91, roughness: 0.7 })
        );
        band.position.y = -0.17;
        elbow.add(band);
      } else {
        // Character's left wrist: dark beaded bracelet (refs 1 & 4)
        const beads = new THREE.Mesh(
          new THREE.TorusGeometry(0.040, 0.007, 6, 14),
          new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.3, metalness: 0.4 })
        );
        beads.rotation.x = Math.PI / 2;
        beads.position.y = -0.195;
        elbow.add(beads);
      }

      const handPivot = new THREE.Group();
      handPivot.position.set(0, -0.24, 0);
      elbow.add(handPivot);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.082, 0.028), this.skinMat);
      palm.position.y = -0.04;
      handPivot.add(palm);

      this.arms[key] = { shoulder, elbow, handPivot };
    }

    // ─── NECK & HEAD (real 3D articulated face, jaw, eyes, blinking lids) ──────
    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.30, 0);
    this.chest.add(this.neck);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.11, 10), this.skinMat);
    neckMesh.position.y = 0.04;
    this.neck.add(neckMesh);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.10, 0.01);
    this.neck.add(this.head);

    // Sculpted head cranium + jawline taper
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 20, 18), this.skinMat);
    cranium.scale.set(0.88, 1.04, 0.96);
    cranium.position.y = 0.12;
    this.head.add(cranium);

    // Ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), this.skinMat);
      ear.scale.set(0.55, 1.15, 0.72);
      ear.position.set(side * 0.102, 0.115, -0.01);
      this.head.add(ear);
    }

    // Subtle nose bridge + tip
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 8), this.skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.112, 0.112);
    this.head.add(nose);

    // Dark mouth interior cavity + pale teeth row (visible when talking or horror jaw drops!)
    const mouthCavity = new THREE.Mesh(
      new THREE.PlaneGeometry(0.068, 0.062),
      new THREE.MeshBasicMaterial({ color: 0x0b0204 })
    );
    mouthCavity.position.set(0, 0.055, 0.095);
    this.head.add(mouthCavity);

    const upperTeeth = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.012, 0.012),
      new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.35 })
    );
    upperTeeth.position.set(0, 0.068, 0.102);
    this.head.add(upperTeeth);

    // Articulated lower jaw + chin + lower lip (pivots open for talking & horror unhinging!)
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, 0.072, 0.025);
    this.head.add(this.jaw);

    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), this.skinMat);
    chin.scale.set(1.08, 0.62, 0.92);
    chin.position.set(0, -0.032, 0.042);
    this.jaw.add(chin);

    const lowerLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.013, 0.016),
      new THREE.MeshStandardMaterial({ color: 0x9b5a55, roughness: 0.55 })
    );
    lowerLip.position.set(0, -0.018, 0.078);
    this.jaw.add(lowerLip);

    const upperLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.012, 0.016),
      new THREE.MeshStandardMaterial({ color: 0x965450, roughness: 0.55 })
    );
    upperLip.position.set(0, 0.076, 0.104);
    this.head.add(upperLip);

    // 3D Eyes + blinking eyelids + articulated brows
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0ece6, roughness: 0.2 });
    this.irisMat = new THREE.MeshStandardMaterial({ color: 0x22150e, roughness: 0.15 });
    this.eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xff3b22, transparent: true, opacity: 0 });
    this.eyelids = [];
    this.brows = [];

    for (const side of [-1, 1]) {
      const ex = side * 0.036;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), whiteMat);
      eye.position.set(ex, 0.132, 0.092);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), this.irisMat);
      iris.position.set(ex, 0.132, 0.104);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), this.eyeGlowMat);
      glow.position.set(ex, 0.132, 0.108);
      this.head.add(eye, iris, glow);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.022), this.skinMat);
      lid.position.set(ex, 0.145, 0.096);
      lid.scale.y = 0.05;
      this.head.add(lid);
      this.eyelids.push(lid);

      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.009, 0.012),
        hairMat
      );
      brow.position.set(ex, 0.158, 0.098);
      this.head.add(brow);
      this.brows.push(brow);
    }

    // Eyewear sets from ZIP photos:
    // A) Clear transparent glasses (Ref 1)
    this.clearGlasses = new THREE.Group();
    const clearFrame = new THREE.MeshStandardMaterial({ color: 0xccd2da, transparent: true, opacity: 0.72, roughness: 0.15 });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0038, 6, 16), clearFrame);
      rim.position.set(side * 0.036, 0.132, 0.114);
      this.clearGlasses.add(rim);
    }
    const cBridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.005), clearFrame);
    cBridge.position.set(0, 0.135, 0.114);
    this.clearGlasses.add(cBridge);
    this.head.add(this.clearGlasses);

    // B) Dark rectangular gradient sunglasses (Refs 3 & 4)
    this.sunglasses = new THREE.Group();
    const sunFrame = new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.18, metalness: 0.75 });
    const sunLens = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.1, metalness: 0.85, transparent: true, opacity: 0.88 });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.008), sunLens);
      lens.position.set(side * 0.036, 0.132, 0.114);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.006, 0.01), sunFrame);
      topBar.position.set(side * 0.036, 0.150, 0.114);
      this.sunglasses.add(lens, topBar);
    }
    const sBridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.008), sunFrame);
    sBridge.position.set(0, 0.144, 0.114);
    this.sunglasses.add(sBridge);
    this.head.add(this.sunglasses);

    // Voluminous layered curly black-brown hair matching Refs 1, 2, 3, 4!
    const curls = [
      // Crown volume
      [0, 0.225, 0.00, 0.072], [-0.055, 0.215, 0.01, 0.064], [0.055, 0.215, 0.01, 0.064],
      [-0.08, 0.195, -0.02, 0.06], [0.08, 0.195, -0.02, 0.06],
      // Curly fringe over forehead (iconic across all 4 photos!)
      [0, 0.202, 0.078, 0.05], [-0.045, 0.195, 0.076, 0.046], [0.045, 0.195, 0.076, 0.046],
      [-0.076, 0.175, 0.058, 0.042], [0.076, 0.175, 0.058, 0.042],
      // Sides curling behind ears down to collar
      [-0.105, 0.155, -0.01, 0.052], [0.105, 0.155, -0.01, 0.052],
      [-0.105, 0.105, -0.04, 0.05], [0.105, 0.105, -0.04, 0.05],
      [-0.095, 0.055, -0.06, 0.046], [0.095, 0.055, -0.06, 0.046],
      // Back nape curls
      [0, 0.165, -0.095, 0.068], [-0.055, 0.145, -0.092, 0.06], [0.055, 0.145, -0.092, 0.06],
      [0, 0.095, -0.095, 0.062], [-0.05, 0.065, -0.09, 0.052], [0.05, 0.065, -0.09, 0.052],
      [0, 0.045, -0.088, 0.048],
    ];
    for (const [cx, cy, cz, cr] of curls) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), hairMat);
      puff.position.set(cx, cy, cz);
      puff.rotation.set(cx * 9, cy * 7, cz * 5);
      this.head.add(puff);
    }
  }

  /**
   * Drop-in GLB loader hook:
   * Export your sculpted photorealistic rigged character to public/assets/auto-driver.glb
   * and this rig swaps to it automatically without changing game code!
   */
  tryLoadExternalGLB(url) {
    const loader = new GLTFLoader();
    fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        // Vite SPA fallback serves index.html for missing assets — skip cleanly!
        if (!res.ok || ct.includes('text/html')) return;
        loader.load(url, (gltf) => {
          this.externalGLB = gltf.scene;
          this.proceduralRoot.visible = false;
          this.root.add(this.externalGLB);
          if (gltf.animations && gltf.animations.length) {
            this.mixer = new THREE.AnimationMixer(this.externalGLB);
            gltf.animations.forEach((clip) => {
              this.clips[clip.name.toLowerCase()] = this.mixer.clipAction(clip);
            });
          }
          console.info('[DriverRig] Loaded external rigged 3D model:', url);
        });
      })
      .catch(() => {
        // No external GLB present — use procedural articulated 3D rig cleanly
      });
  }

  update(dt, time, { pose = 'sitting', expression = 'normal', eyewear = 'sunglasses', talking = false, turnAround = 0, horrorBlend = 0 } = {}) {
    this.pose = pose;
    this.expression = expression;
    this.eyewear = eyewear;

    if (this.mixer) {
      this.mixer.update(dt);
      const targetKey = pose === 'walking' ? 'walk' : pose === 'sitting' ? 'sit' : 'idle';
      const action = this.clips[targetKey] || Object.values(this.clips)[0];
      if (action && action !== this.activeAction) {
        if (this.activeAction) this.activeAction.fadeOut(0.3);
        action.reset().fadeIn(0.3).play();
        this.activeAction = action;
      }
      return;
    }

    // Eyewear state matching the 4 ZIP photos
    this.sunglasses.visible = eyewear === 'sunglasses';
    this.clearGlasses.visible = eyewear === 'clear';

    // Subtle breathing cycle
    const breath = Math.sin(time * 2.2) * 0.015;
    this.chest.scale.set(1 + breath * 0.4, 1 + breath, 1 + breath * 0.4);

    // ─── Pose Animations ──────────────────────────────────────────────────────
    if (pose === 'sitting') {
      // Seated on auto driver saddle, reaching toward handlebar (-Z? Remember rig faces +Z, rotated PI inside auto)
      this.hips.position.y = 0.56;
      this.legs.L.thighPivot.rotation.x = -1.32;
      this.legs.R.thighPivot.rotation.x = -1.32;
      this.legs.L.kneePivot.rotation.x = 1.38;
      this.legs.R.kneePivot.rotation.x = 1.38;

      const armSwing = talking ? Math.sin(time * 4.5) * 0.08 : 0;
      this.arms.L.shoulder.rotation.x = -0.85 + armSwing;
      this.arms.R.shoulder.rotation.x = -0.85 - armSwing * 0.4;
      this.arms.L.elbow.rotation.x = -0.58;
      this.arms.R.elbow.rotation.x = -0.58;
    } else if (pose === 'walking') {
      const s = time * 6.4;
      this.hips.position.y = 0.90 + Math.abs(Math.sin(s)) * 0.04;
      this.legs.L.thighPivot.rotation.x = Math.sin(s) * 0.52;
      this.legs.R.thighPivot.rotation.x = -Math.sin(s) * 0.52;
      this.legs.L.kneePivot.rotation.x = Math.max(0, -Math.sin(s) * 0.55);
      this.legs.R.kneePivot.rotation.x = Math.max(0, Math.sin(s) * 0.55);
      this.arms.L.shoulder.rotation.x = -Math.sin(s) * 0.42;
      this.arms.R.shoulder.rotation.x = Math.sin(s) * 0.42;
      this.arms.L.elbow.rotation.x = -0.25;
      this.arms.R.elbow.rotation.x = -0.25;
    } else {
      // Relaxed standing aura pose (ref 4)
      this.hips.position.y = 0.90;
      this.legs.L.thighPivot.rotation.x = 0.02;
      this.legs.R.thighPivot.rotation.x = -0.02;
      this.legs.L.kneePivot.rotation.x = 0;
      this.legs.R.kneePivot.rotation.x = 0;
      this.arms.L.shoulder.rotation.x = 0.06;
      this.arms.R.shoulder.rotation.x = -0.04;
      this.arms.L.elbow.rotation.x = -0.15;
      this.arms.R.elbow.rotation.x = -0.12;
    }

    // Turn spine & head around toward passenger during horror climax
    this.spine.rotation.y = THREE.MathUtils.lerp(this.spine.rotation.y, turnAround * Math.PI * 0.38, 0.08);
    this.head.rotation.y = THREE.MathUtils.lerp(
      this.head.rotation.y,
      turnAround * Math.PI * 0.62 + (1 - turnAround) * Math.sin(time * 0.9) * 0.14,
      0.09
    );

    // ─── Facial Expressions (blinking, brows, jaw talking & horror unhinging!) ──
    const naturalBlink = time % 4.4 > 4.24 ? 1.0 : 0.0;
    let lidScale = 0.05 + naturalBlink * 1.15;
    let browTilt = 0;
    let browY = 0.158;
    let jawOpen = talking ? Math.abs(Math.sin(time * 12.0)) * 0.24 : 0.0;
    let headTiltZ = Math.sin(time * 0.7) * 0.04;

    if (expression === 'charming') {
      browTilt = 0.12;
      browY = 0.163;
      headTiltZ = 0.09;
      jawOpen = talking ? 0.08 + Math.abs(Math.sin(time * 10.5)) * 0.18 : 0.02;
    } else if (expression === 'suspicious') {
      lidScale = 0.38; // narrowed unblinking lock-on
      browTilt = -0.22;
      browY = 0.150;
      headTiltZ = -0.05;
    } else if (expression === 'terrifying' || horrorBlend > 0.65) {
      lidScale = 0.02; // wide unblinking stare!
      browTilt = -0.35;
      browY = 0.168;
      // Unnatural unhinged lower jaw opening toward passenger!
      jawOpen = 0.58 + Math.sin(time * 8.0) * 0.08;
      headTiltZ = 0.22 + (Math.sin(time * 17.3) > 0.85 ? (Math.random() - 0.5) * 0.12 : 0);
    }

    this.eyelids.forEach((l) => (l.scale.y = THREE.MathUtils.lerp(l.scale.y, lidScale, 0.28)));
    this.brows[0].rotation.z = THREE.MathUtils.lerp(this.brows[0].rotation.z, -browTilt, 0.2);
    this.brows[1].rotation.z = THREE.MathUtils.lerp(this.brows[1].rotation.z, browTilt, 0.2);
    this.brows.forEach((b) => (b.position.y = THREE.MathUtils.lerp(b.position.y, browY, 0.2)));
    this.jaw.rotation.x = THREE.MathUtils.lerp(this.jaw.rotation.x, jawOpen, 0.22);
    this.head.rotation.z = THREE.MathUtils.lerp(this.head.rotation.z, headTiltZ, 0.12);

    // Subtle horror skin desaturation + glowing ember pupils!
    if (horrorBlend > 0.35) {
      this.skinMat.color.setHex(0xb8b2c4);
      this.eyeGlowMat.opacity = Math.min(1, (horrorBlend - 0.35) * 1.6);
    } else {
      this.skinMat.color.setHex(0xffffff);
      this.eyeGlowMat.opacity = 0;
    }
  }
}
