import * as THREE from 'three';

function rand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(canvas, { repeatX = 1, repeatY = 1, color = true, anisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ProceduralTextures {
  constructor() {
    this.cache = {};
  }

  getWallTexture(variant = 0) {
    const key = `wall_${variant}`;
    if (this.cache[key]) return this.cache[key];

    const r = rand(101 + variant * 37);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');

    const palettes = [
      ['#5b4e43', '#493d33', '#362d26'], // warm stained ochre
      ['#465159', '#384148', '#2a3238'], // damp slate blue-grey
      ['#61433c', '#4d352f', '#382520'], // weathered terracotta
      ['#4f5448', '#3e4238', '#2e322a'], // mossy Hyderabad green-grey
      ['#5a5250', '#473f3d', '#352e2c'], // dusty concrete
    ];
    const pal = palettes[variant % palettes.length];
    ctx.fillStyle = pal[0];
    ctx.fillRect(0, 0, 512, 512);

    // Plaster blotches
    for (let i = 0; i < 420; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 10 + r() * 55;
      ctx.fillStyle = r() > 0.45 ? pal[1] : pal[2];
      ctx.globalAlpha = 0.08 + r() * 0.14;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rain drip stains from top
    for (let i = 0; i < 95; i++) {
      const x = r() * 512;
      const w = 2 + r() * 9;
      const len = 60 + r() * 340;
      const grad = ctx.createLinearGradient(x, 0, x, len);
      grad.addColorStop(0, 'rgba(12, 14, 18, 0.55)');
      grad.addColorStop(1, 'rgba(12, 14, 18, 0.0)');
      ctx.globalAlpha = 0.35 + r() * 0.4;
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w, len);
    }

    // Bottom dampness / grime
    const damp = ctx.createLinearGradient(0, 340, 0, 512);
    damp.addColorStop(0, 'rgba(10,12,10,0)');
    damp.addColorStop(1, 'rgba(10,12,10,0.68)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = damp;
    ctx.fillRect(0, 340, 512, 172);

    // Subtle hairline cracks
    ctx.strokeStyle = 'rgba(18,16,14,0.45)';
    for (let i = 0; i < 16; i++) {
      ctx.lineWidth = 0.8 + r() * 1.4;
      ctx.beginPath();
      let x = r() * 512;
      let y = r() * 512;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (r() - 0.5) * 44;
        y += r() * 36;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const tex = toTexture(c, { repeatX: 1, repeatY: 1 });
    this.cache[key] = tex;
    return tex;
  }

  getBrickTexture() {
    if (this.cache.brick) return this.cache.brick;
    const r = rand(404);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#25211f'; // mortar
    ctx.fillRect(0, 0, 512, 512);

    const bh = 28;
    const bw = 64;
    for (let row = 0; row < 512 / bh; row++) {
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col < 512 / bw + 1; col++) {
        const shade = Math.floor(62 + r() * 42);
        const green = Math.floor(34 + r() * 18);
        const blue = Math.floor(28 + r() * 16);
        ctx.fillStyle = `rgb(${shade},${green},${blue})`;
        ctx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    const damp = ctx.createLinearGradient(0, 280, 0, 512);
    damp.addColorStop(0, 'rgba(8,10,12,0)');
    damp.addColorStop(1, 'rgba(8,10,12,0.58)');
    ctx.fillStyle = damp;
    ctx.fillRect(0, 280, 512, 232);

    this.cache.brick = toTexture(c, { repeatX: 1, repeatY: 1 });
    return this.cache.brick;
  }

  getShutterTexture(variant = 0) {
    const key = `shutter_${variant}`;
    if (this.cache[key]) return this.cache[key];
    const r = rand(700 + variant * 19);
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const tints = ['#45515e', '#4d584d', '#5c4e48', '#3d4550'];
    ctx.fillStyle = tints[variant % tints.length];
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(0, y, 256, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(0, y + 5, 256, 3);
    }

    // Rust & grime spots
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(72, 38, 22, 0.25)';
      ctx.fillRect(r() * 256, r() * 256, 6 + r() * 28, 4 + r() * 14);
    }
    // Bottom padlock bar
    ctx.fillStyle = '#1e2228';
    ctx.fillRect(0, 224, 256, 32);

    const tex = toTexture(c);
    this.cache[key] = tex;
    return tex;
  }

  getRoadTextures() {
    if (this.cache.road) return this.cache.road;
    const r = rand(909);

    // Color map
    const c = makeCanvas(1024, 1024);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1c1f24';
    ctx.fillRect(0, 0, 1024, 1024);

    // Aggregate speckle
    for (let i = 0; i < 18000; i++) {
      const x = r() * 1024;
      const y = r() * 1024;
      const v = Math.floor(20 + r() * 44);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.38)`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Tar repair patches
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(12,14,18,${0.32 + r() * 0.28})`;
      ctx.fillRect(r() * 900, r() * 900, 60 + r() * 140, 40 + r() * 110);
    }

    // Tire wear tracks
    const trackGrad = (cx) => {
      const g = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(8,10,14,0.45)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      return g;
    };
    ctx.fillStyle = trackGrad(290);
    ctx.fillRect(200, 0, 180, 1024);
    ctx.fillStyle = trackGrad(734);
    ctx.fillRect(644, 0, 180, 1024);

    // Cracks
    ctx.strokeStyle = 'rgba(5,6,8,0.8)';
    for (let i = 0; i < 42; i++) {
      ctx.lineWidth = 1 + r() * 2.2;
      let x = r() * 1024;
      let y = r() * 1024;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (r() - 0.5) * 80;
        y += (r() - 0.5) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Worn yellow edge lines
    ctx.fillStyle = '#a88732';
    for (let y = 0; y < 1024; y += 8) {
      if (r() > 0.14) {
        ctx.globalAlpha = 0.42 + r() * 0.25;
        ctx.fillRect(46, y, 16, 8);
        ctx.fillRect(962, y, 16, 8);
      }
    }

    // Worn white center dashed line
    ctx.fillStyle = '#c8cbd2';
    for (let y = 40; y < 1024; y += 256) {
      for (let dy = 0; dy < 130; dy += 8) {
        if (r() > 0.12) {
          ctx.globalAlpha = 0.46 + r() * 0.28;
          ctx.fillRect(502, y + dy, 20, 8);
        }
      }
    }
    ctx.globalAlpha = 1;

    // Puddle mask (high value = wet mirror puddle, low value = rougher damp asphalt)
    const pCanvas = makeCanvas(512, 512);
    const pCtx = pCanvas.getContext('2d');
    pCtx.fillStyle = '#383838'; // damp baseline
    pCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 28; i++) {
      const px = r() * 512;
      const py = r() * 512;
      const rx = 28 + r() * 88;
      const ry = 40 + r() * 115;
      const g = pCtx.createRadialGradient(px, py, rx * 0.15, px, py, Math.max(rx, ry));
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.55, 'rgba(200,200,200,0.65)');
      g.addColorStop(1, 'rgba(40,40,40,0)');
      pCtx.fillStyle = g;
      pCtx.beginPath();
      pCtx.ellipse(px, py, rx, ry, r() * Math.PI, 0, Math.PI * 2);
      pCtx.fill();
    }

    this.cache.road = {
      map: toTexture(c, { repeatX: 1, repeatY: 1, color: true, anisotropy: 8 }),
      puddleMask: toTexture(pCanvas, { repeatX: 1, repeatY: 1, color: false, anisotropy: 4 }),
    };
    return this.cache.road;
  }

  getForestGroundTexture() {
    if (this.cache.forestGround) return this.cache.forestGround;
    const r = rand(1234);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181410';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const v = r();
      ctx.fillStyle =
        v < 0.45
          ? `rgba(28,22,16,${0.4 + r() * 0.3})`
          : v < 0.8
          ? `rgba(18,26,18,${0.35 + r() * 0.25})`
          : `rgba(48,36,24,${0.3 + r() * 0.2})`;
      ctx.fillRect(r() * 512, r() * 512, 3 + r() * 4, 3 + r() * 4);
    }
    this.cache.forestGround = toTexture(c, { repeatX: 8, repeatY: 18 });
    return this.cache.forestGround;
  }

  getBarkTexture() {
    if (this.cache.bark) return this.cache.bark;
    const r = rand(555);
    const c = makeCanvas(256, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#201a16';
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 240; i++) {
      const x = r() * 256;
      const w = 2 + r() * 6;
      ctx.fillStyle = r() > 0.5 ? '#120e0b' : '#302720';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, r() * 512, w, 30 + r() * 90);
    }
    ctx.globalAlpha = 1;
    this.cache.bark = toTexture(c, { repeatX: 1, repeatY: 2 });
    return this.cache.bark;
  }

  getShopSignTexture(index) {
    const key = `sign_${index}`;
    if (this.cache[key]) return this.cache[key];

    const signs = [
      { bg: '#161b2a', border: '#ffaa28', glow: '#ffbb44', te: 'శ్రీ బాలాజీ టీ స్టాల్', en: 'BALAJI TEA & TIFFINS' },
      { bg: '#2b0d14', border: '#ff3b5c', glow: '#ff6d87', te: 'హైదరాబాద్ బిర్యానీ', en: 'HYDERABAD BIRYANI HOUSE' },
      { bg: '#0b241d', border: '#27f0a3', glow: '#6bffc8', te: 'లక్ష్మీ మెడికల్స్ 24HRS', en: 'LAKSHMI MEDICAL STORE' },
      { bg: '#281808', border: '#ff8a1f', glow: '#ffb85c', te: 'రాజు పాన్ & కూల్ డ్రింక్స్', en: 'RAJU PAN SHOP' },
      { bg: '#13162b', border: '#4da8ff', glow: '#89c7ff', te: 'సాయి కిరాణా & జనరల్', en: 'SAI KIRANA STORES' },
      { bg: '#240f29', border: '#d958ff', glow: '#ec9cff', te: 'సిటీ మొబైల్ పాయింట్', en: 'MOBILE REPAIR & SIM' },
      { bg: '#2a110d', border: '#ff5233', glow: '#ff9075', te: 'బాబాయి హోటల్', en: 'NIGHT HOTEL • OPEN' },
      { bg: '#112214', border: '#9dff4a', glow: '#c8ff8c', te: 'కృష్ణ బేకరీ', en: 'KRISHNA BAKERY' },
    ];
    const s = signs[index % signs.length];
    const c = makeCanvas(512, 160);
    const ctx = c.getContext('2d');

    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, 512, 160);

    // Subtle dirt streaks
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, 'rgba(0,0,0,0.22)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 160);

    // Glowing border
    ctx.strokeStyle = s.border;
    ctx.lineWidth = 8;
    ctx.shadowColor = s.border;
    ctx.shadowBlur = 16;
    ctx.strokeRect(10, 10, 492, 140);

    // Telugu headline
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff9ec';
    ctx.shadowColor = s.glow;
    ctx.shadowBlur = 14;
    ctx.font = 'bold 38px "Noto Sans Telugu", sans-serif';
    ctx.fillText(s.te, 256, 62);

    // English subline
    ctx.fillStyle = s.glow;
    ctx.shadowBlur = 10;
    ctx.font = '700 24px "Inter", sans-serif';
    ctx.fillText(s.en, 256, 114);

    const tex = toTexture(c, { repeatX: 1, repeatY: 1, color: true });
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.cache[key] = tex;
    return tex;
  }

  getAutoPaintTexture(baseHex = '#e0a512') {
    const key = `autopaint_${baseHex}`;
    if (this.cache[key]) return this.cache[key];
    const r = rand(baseHex.charCodeAt(1) * 13);
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle brushed/worn variation + rain grime
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(20,16,8,0.06)';
      ctx.fillRect(r() * 512, r() * 512, 10 + r() * 48, 2 + r() * 14);
    }
    // Lower mud splatter
    const mud = ctx.createLinearGradient(0, 360, 0, 512);
    mud.addColorStop(0, 'rgba(28,22,14,0)');
    mud.addColorStop(1, 'rgba(28,22,14,0.48)');
    ctx.fillStyle = mud;
    ctx.fillRect(0, 360, 512, 152);

    // Tiny scratches
    ctx.strokeStyle = 'rgba(220,220,210,0.22)';
    for (let i = 0; i < 24; i++) {
      ctx.lineWidth = 1;
      const x = r() * 512;
      const y = r() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 12);
      ctx.stroke();
    }

    const tex = toTexture(c);
    this.cache[key] = tex;
    return tex;
  }

  getRexineSeatTexture() {
    if (this.cache.seat) return this.cache.seat;
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d1614';
    ctx.fillRect(0, 0, 256, 256);

    // Quilted diamond stitching
    ctx.strokeStyle = '#332520';
    ctx.lineWidth = 3;
    for (let i = -256; i < 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
    this.cache.seat = toTexture(c, { repeatX: 2, repeatY: 1 });
    return this.cache.seat;
  }

  getAutoMeterTexture(count = 47) {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0c0d0f';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#2d333a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = '#ff3838';
    ctx.shadowColor = '#ff2222';
    ctx.shadowBlur = 12;
    ctx.font = 'bold 46px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HIRED ${count}`, 128, 56);

    ctx.fillStyle = '#ffbb33';
    ctx.shadowColor = '#ffaa00';
    ctx.shadowBlur = 8;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('₹  --  NIGHT', 128, 100);

    return toTexture(c, { repeatX: 1, repeatY: 1, color: true });
  }

  getClueNoteTexture(count = 47) {
    const c = makeCanvas(256, 160);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d4c39e';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#2a1614';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText('TS 09 UB 00' + count, 18, 38);
    ctx.fillStyle = '#6e1919';
    ctx.font = 'bold 17px "Inter", sans-serif';
    ctx.fillText('||||| ||||| |||||', 18, 76);
    ctx.fillText('ANANTHAGIRI - 11:30', 18, 108);
    ctx.font = 'italic 15px "Inter", sans-serif';
    ctx.fillText('"DON\'T LOOK BACK"', 18, 138);
    return toTexture(c, { repeatX: 1, repeatY: 1, color: true });
  }
}
