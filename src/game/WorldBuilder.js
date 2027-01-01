import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function bakeVertexColors(geo, worldOffset, lights) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const lDir = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).add(worldOffset);
    n.fromBufferAttribute(nrm, i).normalize();

    // Cool night sky ambient base (never pure black!)
    let r = 0.20;
    let gr = 0.25;
    let b = 0.38;

    // Slight upward sky hemisphere bounce
    const up = Math.max(0, n.y * 0.5 + 0.5);
    r += 0.04 * up;
    gr += 0.06 * up;
    b += 0.12 * up;

    for (let j = 0; j < lights.length; j++) {
      const L = lights[j];
      lDir.subVectors(L.pos, v);
      const distSq = lDir.lengthSq();
      const rangeSq = L.range * L.range;
      if (distSq > rangeSq) continue;
      const dist = Math.sqrt(distSq) + 0.001;
      lDir.divideScalar(dist);
      const ndl = Math.max(0.18, n.dot(lDir));
      const atten = Math.pow(1.0 - dist / L.range, 1.8) * L.intensity;
      r += L.color.r * ndl * atten;
      gr += L.color.g * ndl * atten;
      b += L.color.b * ndl * atten;
    }

    colors[i * 3] = Math.min(1.5, r);
    colors[i * 3 + 1] = Math.min(1.5, gr);
    colors[i * 3 + 2] = Math.min(1.5, b);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

export class WorldBuilder {
  constructor(textures) {
    this.textures = textures;
    this.cityGroup = new THREE.Group();
    this.forestGroup = new THREE.Group();
    this.lampBulbs = [];
    this.signMeshes = [];
    this.windowGlows = [];
    this.forestEyes = [];
    this.fogWisps = [];

    this.segmentLength = 18;
    this.numCitySegs = 9;
    this.citySegments = [];
    this.numForestSegs = 10;
    this.forestSegments = [];

    this.buildSky();
    this.buildCitySegments();
    this.buildForestSegments();
  }

  buildSky() {
    const skyGeo = new THREE.SphereGeometry(180, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#040711') },
        uHorizonColor: { value: new THREE.Color('#13192b') },
        uMoonDir: { value: new THREE.Vector3(-0.35, 0.38, -0.85).normalize() },
        uForest: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uMoonDir;
        uniform float uForest;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 horizon = mix(uHorizonColor, vec3(0.03, 0.06, 0.08), uForest);
          vec3 col = mix(horizon, uTopColor, pow(h, 0.52));
          // City light-pollution amber glow low on horizon
          float glow = (1.0 - uForest) * exp(-h * 7.5) * 0.14;
          col += vec3(0.45, 0.28, 0.14) * glow;
          // Eerie hazy moon behind clouds
          float m = max(0.0, dot(normalize(vDir), uMoonDir));
          col += vec3(0.55, 0.68, 0.90) * pow(m, 90.0) * 0.85;
          col += vec3(0.16, 0.22, 0.34) * pow(m, 9.0) * 0.25;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
  }

  buildCitySegments() {
    const signColors = [
      new THREE.Color('#ffaa33'),
      new THREE.Color('#ff3d60'),
      new THREE.Color('#27f0a3'),
      new THREE.Color('#ff8c24'),
      new THREE.Color('#4ca8ff'),
      new THREE.Color('#da5cff'),
      new THREE.Color('#ff5533'),
      new THREE.Color('#9dff4a'),
    ];
    const lampWarm = new THREE.Color('#ffba66');

    const wallMats = [0, 1, 2, 3, 4].map(
      (i) =>
        new THREE.MeshStandardMaterial({
          map: this.textures.getWallTexture(i),
          vertexColors: true,
          roughness: 0.9,
          metalness: 0.04,
        })
    );
    const brickMat = new THREE.MeshStandardMaterial({
      map: this.textures.getBrickTexture(),
      vertexColors: true,
      roughness: 0.94,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.22,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x3b3d42,
      roughness: 0.85,
    });
    const wireMat = new THREE.MeshBasicMaterial({ color: 0x090b10 });

    for (let s = 0; s < this.numCitySegs; s++) {
      const seg = new THREE.Group();
      const rand = seededRand(1000 + s * 97);
      const zStart = -s * this.segmentLength;
      seg.position.z = zStart;

      // Sidewalks
      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 0.22, this.segmentLength),
          sidewalkMat
        );
        sw.position.set(side * 7.6, 0.11, 0);
        seg.add(sw);
      }

      // Compute baked lights for this segment (2 streetlamps + 2 colored shop signs)
      const bakedLights = [];
      const lampPositions = [];
      for (const side of [-1, 1]) {
        const lx = side * 5.65;
        const lz = side < 0 ? -4.2 : 4.2;
        lampPositions.push({ x: lx, z: lz, side });
        bakedLights.push({
          pos: new THREE.Vector3(lx, 5.2, lz),
          color: lampWarm,
          range: 14.5,
          intensity: 1.55,
        });
      }

      // Build procedural shops on both sides, collecting static parts per material to merge
      const wallBuckets = wallMats.map(() => []);
      const brickBucket = [];
      const trimBucket = [];
      const localSigns = [];
      const localWindows = [];

      for (const side of [-1, 1]) {
        let cursor = -this.segmentLength / 2;
        while (cursor < this.segmentLength / 2 - 2.0) {
          const w = Math.min(4.2 + rand() * 3.8, this.segmentLength / 2 - cursor);
          const h = 5.4 + rand() * 6.2;
          const depth = 4.5 + rand() * 2.5;
          const centerZ = cursor + w / 2;
          const faceX = side * (7.2 + rand() * 0.6);
          const centerX = faceX + side * (depth / 2);

          // Main building body
          const bodyGeo = new THREE.BoxGeometry(depth, h, w - 0.12);
          bodyGeo.translate(centerX, h / 2, centerZ);
          const matIdx = Math.floor(rand() * wallMats.length);

          const signIdx = Math.floor(rand() * 8);
          const signCol = signColors[signIdx];
          if (rand() > 0.28) {
            bakedLights.push({
              pos: new THREE.Vector3(faceX - side * 0.8, 3.35, centerZ),
              color: signCol,
              range: 8.5,
              intensity: 1.35,
            });
          }

          if (rand() > 0.72) {
            brickBucket.push(bodyGeo);
          } else {
            wallBuckets[matIdx].push(bodyGeo);
          }

          // Parapet / roof cornice
          const corn = new THREE.BoxGeometry(depth + 0.35, 0.32, w + 0.02);
          corn.translate(centerX - side * 0.12, h + 0.14, centerZ);
          trimBucket.push(corn);

          // Awning / chhajja over shopfront
          const awning = new THREE.BoxGeometry(1.15, 0.14, w - 0.35);
          awning.translate(faceX - side * 0.55, 2.95, centerZ);
          trimBucket.push(awning);

          // Upper balcony on taller buildings
          if (h > 7.4 && rand() > 0.35) {
            const balFloor = new THREE.BoxGeometry(1.1, 0.16, w * 0.68);
            balFloor.translate(faceX - side * 0.55, 5.2, centerZ);
            trimBucket.push(balFloor);
            const rail = new THREE.BoxGeometry(0.08, 0.85, w * 0.68);
            rail.translate(faceX - side * 1.04, 5.65, centerZ);
            trimBucket.push(rail);
          }

          // Rolling shop shutter
          const shutterMat = new THREE.MeshStandardMaterial({
            map: this.textures.getShutterTexture(Math.floor(rand() * 4)),
            roughness: 0.72,
            metalness: 0.45,
          });
          const shutter = new THREE.Mesh(
            new THREE.PlaneGeometry(w * 0.74, 2.55),
            shutterMat
          );
          shutter.position.set(faceX - side * 0.05, 1.32, centerZ);
          shutter.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
          seg.add(shutter);

          // Glowing readable shop signboard (Telugu + English)
          if (rand() > 0.22) {
            const signTex = this.textures.getShopSignTexture(signIdx);
            const sW = Math.min(w * 0.86, 4.1);
            const sH = 1.08;
            const signMat = new THREE.MeshStandardMaterial({
              map: signTex,
              emissiveMap: signTex,
              emissive: new THREE.Color('#ffffff'),
              emissiveIntensity: 1.55 + rand() * 0.55,
              roughness: 0.4,
            });
            const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, sH, sW), signMat);
            signMesh.position.set(faceX - side * 0.35, 3.58, centerZ);
            seg.add(signMesh);
            localSigns.push({ mesh: signMesh, baseIntensity: signMat.emissiveIntensity, phase: rand() * 6.28 });
          }

          // Windows (some warmly lit, some dark)
          const floors = Math.floor((h - 4.0) / 2.6);
          for (let f = 0; f < floors; f++) {
            const numWin = w > 5.4 ? 2 : 1;
            for (let wi = 0; wi < numWin; wi++) {
              const wz = centerZ + (numWin === 2 ? (wi === 0 ? -1.1 : 1.1) : 0);
              const wy = 4.9 + f * 2.5;
              const isLit = rand() > 0.56;
              const winColor = rand() > 0.35 ? 0xffcb7a : 0x7cb8ff;
              const winMat = new THREE.MeshStandardMaterial({
                color: isLit ? winColor : 0x11151d,
                emissive: isLit ? new THREE.Color(winColor) : new THREE.Color(0x000000),
                emissiveIntensity: isLit ? 1.15 + rand() * 0.6 : 0,
                roughness: 0.25,
                metalness: 0.6,
              });
              const win = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.15), winMat);
              win.position.set(faceX - side * 0.04, wy, wz);
              win.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
              seg.add(win);
              if (isLit) localWindows.push({ mat: winMat, base: winMat.emissiveIntensity, phase: rand() * 6.28 });

              // Window frame
              const frame = new THREE.BoxGeometry(0.14, 1.25, 1.05);
              frame.translate(faceX - side * 0.06, wy, wz);
              trimBucket.push(frame);
            }
          }

          cursor += w;
        }
      }

      // Bake vertex colors and merge static building geometries per material
      const zero = new THREE.Vector3(0, 0, 0);
      wallBuckets.forEach((geos, idx) => {
        if (!geos.length) return;
        const baked = geos.map((g) => bakeVertexColors(g, zero, bakedLights));
        const merged = mergeGeometries(baked, false);
        baked.forEach((g) => g.dispose());
        if (merged) seg.add(new THREE.Mesh(merged, wallMats[idx]));
      });
      if (brickBucket.length) {
        const baked = brickBucket.map((g) => bakeVertexColors(g, zero, bakedLights));
        const merged = mergeGeometries(baked, false);
        baked.forEach((g) => g.dispose());
        if (merged) seg.add(new THREE.Mesh(merged, brickMat));
      }
      if (trimBucket.length) {
        const baked = trimBucket.map((g) => bakeVertexColors(g, zero, bakedLights));
        const merged = mergeGeometries(baked, false);
        baked.forEach((g) => g.dispose());
        if (merged) seg.add(new THREE.Mesh(merged, trimMat));
      }

      // Streetlights (emissive warm sodium lamps)
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.6, metalness: 0.7 });
      const localBulbs = [];
      for (const lp of lampPositions) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), poleMat);
        pole.position.set(lp.x, 3.1, lp.z);
        seg.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.09), poleMat);
        arm.position.set(lp.x - lp.side * 0.85, 6.1, lp.z);
        seg.add(arm);

        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0xffe4aa,
          emissive: new THREE.Color('#ffba55'),
          emissiveIntensity: 3.1,
          roughness: 0.2,
        });
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.26), bulbMat);
        bulb.position.set(lp.x - lp.side * 1.55, 5.98, lp.z);
        seg.add(bulb);

        // Soft radial glowing pool disc on the sidewalk/ground below
        if (!this._lampPoolTex) {
          const pc = document.createElement('canvas');
          pc.width = 128;
          pc.height = 128;
          const pctx = pc.getContext('2d');
          const pg = pctx.createRadialGradient(64, 64, 4, 64, 64, 62);
          pg.addColorStop(0, 'rgba(255,190,95,0.65)');
          pg.addColorStop(0.5, 'rgba(255,165,65,0.18)');
          pg.addColorStop(1, 'rgba(255,140,40,0)');
          pctx.fillStyle = pg;
          pctx.fillRect(0, 0, 128, 128);
          this._lampPoolTex = new THREE.CanvasTexture(pc);
        }
        const poolGeo = new THREE.PlaneGeometry(7.2, 7.2);
        poolGeo.rotateX(-Math.PI / 2);
        const poolMat = new THREE.MeshBasicMaterial({
          map: this._lampPoolTex,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.position.set(lp.x - lp.side * 1.4, 0.03, lp.z);
        seg.add(pool);

        localBulbs.push({ mat: bulbMat, poolMat, base: 3.1, phase: rand() * 12 });
      }

      // Overhead sagging power wires spanning across street
      for (let wi = 0; wi < 2; wi++) {
        const wz = wi === 0 ? -4.2 : 4.2;
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          const x = THREE.MathUtils.lerp(-6.8, 6.8, t);
          const sag = Math.sin(t * Math.PI) * (0.85 + wi * 0.35);
          pts.push(new THREE.Vector3(x, 6.65 - sag, wz));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const wireGeo = new THREE.TubeGeometry(curve, 12, 0.025, 4, false);
        seg.add(new THREE.Mesh(wireGeo, wireMat));
      }

      this.lampBulbs.push(...localBulbs);
      this.signMeshes.push(...localSigns);
      this.windowGlows.push(...localWindows);
      this.citySegments.push({ group: seg, localSigns, localWindows, localBulbs });
      this.cityGroup.add(seg);
    }
  }

  buildForestSegments() {
    const barkMat = new THREE.MeshStandardMaterial({
      map: this.textures.getBarkTexture(),
      roughness: 0.96,
      color: 0x625850,
    });
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0x101c16,
      roughness: 0.95,
    });
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.getForestGroundTexture(),
      roughness: 0.98,
    });
    const bushMat = new THREE.MeshStandardMaterial({
      color: 0x121d14,
      roughness: 0.95,
    });

    for (let s = 0; s < this.numForestSegs; s++) {
      const seg = new THREE.Group();
      const rand = seededRand(5000 + s * 131);
      seg.position.z = -s * this.segmentLength;

      // Muddy forest banks flanking the narrow road
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(
          new THREE.PlaneGeometry(24, this.segmentLength + 0.5),
          groundMat
        );
        bank.rotation.x = -Math.PI / 2;
        bank.position.set(side * 16.4, 0.04, 0);
        seg.add(bank);
      }

      // Dense gnarled trees on both sides
      for (const side of [-1, 1]) {
        const treeCount = 7;
        for (let t = 0; t < treeCount; t++) {
          const tx = side * (4.6 + rand() * 14.5);
          const tz = (rand() - 0.5) * this.segmentLength;
          const height = 8.5 + rand() * 9.5;
          const trunkRad = 0.24 + rand() * 0.34;

          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(trunkRad * 0.45, trunkRad * 1.1, height, 6),
            barkMat
          );
          trunk.position.set(tx, height / 2, tz);
          trunk.rotation.z = (rand() - 0.5) * 0.16 - side * 0.08;
          trunk.rotation.x = (rand() - 0.5) * 0.1;
          seg.add(trunk);

          // Branches curving slightly toward the road like an eerie tunnel
          const brCount = 2 + Math.floor(rand() * 2);
          for (let b = 0; b < brCount; b++) {
            const brLen = 2.4 + rand() * 2.8;
            const br = new THREE.Mesh(
              new THREE.CylinderGeometry(0.05, 0.13, brLen, 5),
              barkMat
            );
            br.position.set(tx - side * (brLen * 0.35), height * (0.55 + b * 0.14), tz);
            br.rotation.z = side * (0.75 + rand() * 0.45);
            br.rotation.y = (rand() - 0.5) * 0.9;
            seg.add(br);
          }

          // Layered dark canopy clusters
          const canopy = new THREE.Mesh(
            new THREE.IcosahedronGeometry(2.1 + rand() * 1.7, 0),
            foliageMat
          );
          canopy.scale.set(1.2, 0.72, 1.2);
          canopy.position.set(tx - side * 0.4, height * 0.88, tz);
          seg.add(canopy);
        }

        // Bushes/undergrowth near roadside
        for (let b = 0; b < 6; b++) {
          const bx = side * (4.1 + rand() * 3.8);
          const bz = (rand() - 0.5) * this.segmentLength;
          const bush = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.55 + rand() * 0.55, 0),
            bushMat
          );
          bush.scale.set(1.3, 0.75, 1.1);
          bush.position.set(bx, 0.32, bz);
          seg.add(bush);
        }
      }

      // Eerie faint glowing eyes peeking from between trees in select segments
      if (s % 2 === 1) {
        const side = s % 4 === 1 ? -1 : 1;
        const eyeGroup = new THREE.Group();
        const eyeMat = new THREE.MeshBasicMaterial({
          color: 0xffaa33,
          transparent: true,
          opacity: 0.0,
        });
        const leftE = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
        const rightE = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
        leftE.position.x = -0.11;
        rightE.position.x = 0.11;
        eyeGroup.add(leftE, rightE);
        eyeGroup.position.set(side * (6.2 + rand() * 2.5), 1.65 + rand() * 0.8, (rand() - 0.5) * 6);
        seg.add(eyeGroup);
        this.forestEyes.push({ group: eyeGroup, mat: eyeMat, phase: rand() * 10 });
      }

      // Low soft radial fog wisps drifting organically across the forest road
      if (!this._mistTex) {
        const mc = document.createElement('canvas');
        mc.width = 256;
        mc.height = 128;
        const mctx = mc.getContext('2d');
        const mg = mctx.createRadialGradient(128, 64, 8, 128, 64, 118);
        mg.addColorStop(0, 'rgba(130,158,180,0.42)');
        mg.addColorStop(0.45, 'rgba(92,120,142,0.18)');
        mg.addColorStop(1, 'rgba(40,60,78,0)');
        mctx.fillStyle = mg;
        mctx.fillRect(0, 0, 256, 128);
        this._mistTex = new THREE.CanvasTexture(mc);
      }
      const wispGeo = new THREE.PlaneGeometry(18, 5.8);
      const wispMat = new THREE.MeshBasicMaterial({
        map: this._mistTex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wisp = new THREE.Mesh(wispGeo, wispMat);
      wisp.position.set((rand() - 0.5) * 4, 1.5, (rand() - 0.5) * 8);
      seg.add(wisp);
      this.fogWisps.push({ mesh: wisp, baseX: wisp.position.x, phase: rand() * 6.28 });

      // Roadside creepy red reflector hazard posts
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.92, 0.14),
          new THREE.MeshStandardMaterial({ color: 0xd0cec4, roughness: 0.9 })
        );
        post.position.set(side * 4.35, 0.46, side < 0 ? -5.0 : 5.0);
        seg.add(post);
        const refl = new THREE.Mesh(
          new THREE.PlaneGeometry(0.12, 0.18),
          new THREE.MeshBasicMaterial({ color: 0xff2222 })
        );
        refl.position.set(side * 4.35, 0.72, (side < 0 ? -5.0 : 5.0) + 0.08);
        seg.add(refl);
      }

      // Eerie milestone stone ("ANANTHAGIRI") on every 3rd segment
      if (s % 3 === 0) {
        if (!this._milestoneTex) {
          const stc = document.createElement('canvas');
          stc.width = 128;
          stc.height = 160;
          const sx = stc.getContext('2d');
          sx.fillStyle = '#c8c2b0';
          sx.fillRect(0, 0, 128, 160);
          sx.fillStyle = '#8e1b1b';
          sx.fillRect(0, 0, 128, 42);
          sx.fillStyle = '#fff';
          sx.font = 'bold 14px "Inter", sans-serif';
          sx.textAlign = 'center';
          sx.fillText('FOREST ZONE', 64, 26);
          sx.fillStyle = '#1b1a18';
          sx.font = 'bold 16px "JetBrains Mono", monospace';
          sx.fillText('NO SIGNAL', 64, 82);
          sx.font = 'bold 24px "JetBrains Mono", monospace';
          sx.fillText('12 KM', 64, 122);
          this._milestoneTex = new THREE.CanvasTexture(stc);
          this._milestoneTex.colorSpace = THREE.SRGBColorSpace;
        }
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.85, 0.24),
          new THREE.MeshStandardMaterial({ map: this._milestoneTex, roughness: 0.92 })
        );
        stone.position.set(-4.95, 0.42, 0);
        stone.rotation.y = 0.24;
        seg.add(stone);
      }

      this.forestSegments.push(seg);
      this.forestGroup.add(seg);
    }

    // Forest starts hidden until transition
    this.forestGroup.visible = false;
  }

  update(dt, time, speed, { forestBlend = 0, flickerIntensity = 0, horrorLevel = 0 }) {
    this.skyMesh.material.uniforms.uForest.value = forestBlend;

    // Cross-fade city vs forest segments smoothly by visibility & scroll
    const showCity = forestBlend < 0.88;
    const showForest = forestBlend > 0.05;
    this.cityGroup.visible = showCity;
    this.forestGroup.visible = showForest;

    const totalCityLen = this.numCitySegs * this.segmentLength;
    const totalForestLen = this.numForestSegs * this.segmentLength;

    if (showCity) {
      for (const s of this.citySegments) {
        s.group.position.z += speed * dt;
        if (s.group.position.z > 24) {
          s.group.position.z -= totalCityLen;
        }
        // As we approach outskirts/forest, progressively darken signs & flicker lamps
        const cityDim = THREE.MathUtils.clamp(1.0 - forestBlend * 1.15, 0.05, 1.0);
        for (const sg of s.localSigns) {
          const flick =
            flickerIntensity > 0.05
              ? (Math.sin(time * 28 + sg.phase) > 0.72 - flickerIntensity * 0.45 ? 0.18 : 1.0)
              : 1.0;
          sg.mesh.material.emissiveIntensity = sg.baseIntensity * cityDim * flick;
        }
        for (const w of s.localWindows) {
          w.mat.emissiveIntensity = w.base * cityDim;
        }
        for (const b of s.localBulbs) {
          const flick =
            flickerIntensity > 0.05
              ? (Math.sin(time * 19 + b.phase) * Math.sin(time * 7.3 + b.phase) > 0.42 ? 0.15 : 1.0)
              : 1.0;
          b.mat.emissiveIntensity = b.base * cityDim * flick;
          b.poolMat.opacity = 0.22 * cityDim * flick;
        }
      }
    }

    if (showForest) {
      for (const seg of this.forestSegments) {
        seg.position.z += speed * dt;
        if (seg.position.z > 24) {
          seg.position.z -= totalForestLen;
        }
      }
      // Drift fog wisps organically
      for (const fw of this.fogWisps) {
        fw.mesh.position.x = fw.baseX + Math.sin(time * 0.35 + fw.phase) * 2.8;
        fw.mesh.material.opacity = (0.18 + horrorLevel * 0.16) * Math.min(1, forestBlend * 1.4);
      }
      // Distant forest eyes blink subtly
      for (const fe of this.forestEyes) {
        const pulse = Math.max(0, Math.sin(time * 0.9 + fe.phase));
        fe.mat.opacity = forestBlend * (0.25 + horrorLevel * 0.55) * (pulse > 0.15 ? 0.85 : 0.0);
      }
    }
  }
}
