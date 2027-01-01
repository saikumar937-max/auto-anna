import * as THREE from 'three';
import { SaveSystem } from './SaveSystem.js';
import { AudioEngine } from './AudioEngine.js';
import { ProceduralTextures } from './ProceduralTextures.js';
import { WorldBuilder } from './WorldBuilder.js';
import { AutoBuilder } from './AutoBuilder.js';
import { WetRoadReflection } from './WetRoadReflection.js';
import { RainSystem } from './RainSystem.js';
import { PostProcessing } from './PostProcessing.js';
import { StoryManager } from './StoryManager.js';
import { UIManager } from '../ui/UIManager.js';

export class GameEngine {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.settings = SaveSystem.loadSettings();
    this.audio = new AudioEngine();
    this.story = new StoryManager();

    this.mode = 'menu'; // 'menu' | 'intro' | 'playing' | 'chase' | 'paused' | 'ending'
    this.lastFrameTime = performance.now();
    this.elapsed = 0;
    this.scrollZ = 0;
    this.introTime = 0;
    this.lastChapterShown = 0;

    // Playable 3D forest escape chase state
    this.chase = {
      distance: 0,
      goal: 160,
      monsterGap: 18, // meters behind player! 0 = caught!
      stamina: 100,
      speed: 7.5,
      lane: 0, // -1 left, 0 center, 1 right
      laneX: 0,
      lookBack: false,
      dodges: 0,
      stumbles: 0,
      stepTimer: 0,
      obstacles: [],
      spawnTimer: 1.0,
      highwayBeacon: null,
      obstacleGroup: new THREE.Group(),
    };

    // Animated scene targets
    this.sceneState = {
      speed: 7.5,
      targetSpeed: 7.5,
      forestBlend: 0,
      targetForestBlend: 0,
      stareBlend: 0,
      targetStareBlend: 0,
      horrorBlend: 0,
      targetHorrorBlend: 0,
      flicker: 0,
      glitch: 0,
      mirrorDesync: 0,
      driverTurnAround: 0,
      driverTalking: false,
      engineRunning: true,
      headlightIntensity: 1.0,
      flash: 0,
      aberration: 0,
      shake: 0,
    };

    // Player camera look-around inside auto
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.keys = {};
    this.pointer = new THREE.Vector2();
    this.raycaster = new THREE.Raycaster();
    this.hoveredInteract = null;

    // FPS tracking & periodic lightning timer
    this.fpsFrames = 0;
    this.fpsLast = performance.now();
    this.nextLightning = 6.5;

    this.ui = new UIManager(uiRoot, {
      onStartNew: () => this.startNewGame(),
      onContinue: () => this.continueGame(),
      onSkipIntro: () => this.beginPlayFromIntro(),
      onResume: () => this.setPaused(false),
      onMainMenu: () => this.goToMainMenu(),
      onToggleMotionBlur: () => {
        this.settings.motionBlur = !this.settings.motionBlur;
        this.applySettings();
        return this.settings.motionBlur;
      },
      onUpdateSettings: (next) => {
        this.settings = { ...this.settings, ...next };
        this.applySettings();
      },
      getSettings: () => this.settings,
      onInteract: (id) => this.interactWith(id),
      onChaseSprint: () => this.chaseSprintBoost(),
      onChaseSteer: (dir) => this.chaseSteer(dir),
      onChaseLookBack: (flag) => { this.chase.lookBack = flag; },
    });

    this.initScene();
    this.bindEvents();
    this.applySettings();
    this.goToMainMenu();
    this.animate();
  }

  initScene() {
    const w = window.innerWidth;
    const h = window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    // ACES filmic tone mapping + sRGB conversion handled in PostProcessing ColorGradePass!
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color('#090d1a');
    this.scene.background = this.fogColor;
    this.fog = new THREE.FogExp2('#090d1a', 0.022);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 240);
    this.camera.position.set(2.4, 2.2, 5.2);

    // Subtle night lighting
    this.hemi = new THREE.HemisphereLight(0x3a4f78, 0x161214, 0.95);
    this.scene.add(this.hemi);

    this.moonLight = new THREE.DirectionalLight(0x7c97c7, 0.65);
    this.moonLight.position.set(-14, 24, -18);
    this.scene.add(this.moonLight);

    // Procedural textures & builders
    this.textures = new ProceduralTextures();
    this.world = new WorldBuilder(this.textures);
    this.scene.add(this.world.skyMesh);
    this.scene.add(this.world.cityGroup);
    this.scene.add(this.world.forestGroup);

    const roadTex = this.textures.getRoadTextures();
    this.roadReflect = new WetRoadReflection(this.renderer, w, h, roadTex.puddleMask, roadTex.map);
    this.scene.add(this.roadReflect.mesh);

    this.auto = new AutoBuilder(this.textures);
    this.auto.setLoopCount(SaveSystem.getLoopCount() + 1);
    this.scene.add(this.auto.group);

    this.rain = new RainSystem(3600);
    this.scene.add(this.rain.mesh);
    this.scene.add(this.rain.spray);

    // Chase obstacles & realistic Highway Rescue Gantry Arch + Patrol Beacon
    this.scene.add(this.chase.obstacleGroup);
    const gantry = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.5, metalness: 0.7 });
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), steelMat);
    postL.position.set(-5.2, 3.8, 0);
    const postR = postL.clone();
    postR.position.x = 5.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.75, 0.5), steelMat);
    beam.position.set(0, 7.2, 0);
    gantry.add(postL, postR, beam);

    // Signboard: "HIGHWAY • POLICE OUTPOST"
    const hc = document.createElement('canvas');
    hc.width = 512;
    hc.height = 96;
    const hx = hc.getContext('2d');
    hx.fillStyle = '#0c4f32';
    hx.fillRect(0, 0, 512, 96);
    hx.strokeStyle = '#ffffff';
    hx.lineWidth = 6;
    hx.strokeRect(4, 4, 504, 88);
    hx.fillStyle = '#ffffff';
    hx.font = 'bold 34px "Inter", sans-serif';
    hx.textAlign = 'center';
    hx.fillText('NH-44 HIGHWAY  •  SAFE ZONE', 256, 58);
    const hTex = new THREE.CanvasTexture(hc);
    hTex.colorSpace = THREE.SRGBColorSpace;
    const hSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 1.55),
      new THREE.MeshStandardMaterial({ map: hTex, emissiveMap: hTex, emissive: new THREE.Color('#caffdf'), emissiveIntensity: 1.65 })
    );
    hSign.position.set(0, 7.2, 0.28);
    gantry.add(hSign);

    // Warm overhead floodlights + flashing patrol beacon
    for (const fx of [-2.8, 0, 2.8]) {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe49e })
      );
      lamp.position.set(fx, 6.45, 0.2);
      gantry.add(lamp);
    }
    this.chaseBeaconLight = new THREE.PointLight(0xffd27a, 18, 42);
    this.chaseBeaconLight.position.set(0, 5.5, 2.0);
    gantry.add(this.chaseBeaconLight);

    this.chase.patrolRed = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff2b38 })
    );
    this.chase.patrolRed.position.set(-1.1, 8.05, 0);
    this.chase.patrolBlue = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0x3b8bff })
    );
    this.chase.patrolBlue.position.set(1.1, 8.05, 0);
    gantry.add(this.chase.patrolRed, this.chase.patrolBlue);

    gantry.position.set(0, 0, -55);
    gantry.visible = false;
    this.chase.highwayBeacon = gantry;
    this.scene.add(this.chase.highwayBeacon);
    this.nextForestSfx = 3.2;

    this.post = new PostProcessing(this.renderer, this.scene, this.camera, w, h);
  }

  applySettings() {
    SaveSystem.saveSettings(this.settings);
    const q = this.settings.quality;

    const dpr = q === 'low' ? 1.0 : q === 'medium' ? Math.min(window.devicePixelRatio || 1, 1.35) : Math.min(window.devicePixelRatio || 1, 2.0);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.roadReflect.setEnabled(q !== 'low');
    this.roadReflect.resize(window.innerWidth, window.innerHeight, q === 'high' ? 0.65 : 0.38);

    this.rain.setQuality(q);
    this.post.setQuality(q);
    this.post.motionBlurEnabled = this.settings.motionBlur;
    this.post.filmGrainEnabled = this.settings.filmGrain;
    this.post.resize(window.innerWidth, window.innerHeight);

    this.audio.updateVolumes(this.settings);
    this.ui.setFps('--', this.settings.showFps);
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.roadReflect.resize(w, h, this.settings.quality === 'high' ? 0.65 : 0.38);
      this.post.resize(w, h);
    });

    window.addEventListener('mousemove', (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      this.pointer.set(nx, ny);
      if (this.mode === 'playing') {
        this.targetYaw = THREE.MathUtils.clamp(-nx * 0.48, -0.58, 0.58);
        this.targetPitch = THREE.MathUtils.clamp(ny * 0.24 + 0.06, -0.22, 0.32);
        this.checkHoverInteract();
      }
    });

    window.addEventListener('click', (e) => {
      if (this.mode !== 'playing') return;
      if (e.target !== this.canvas) return;
      if (this.hoveredInteract) {
        this.interactWith(this.hoveredInteract.userData.interactId);
      }
    });

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'Escape') {
        if (document.getElementById('modal-slot')?.innerHTML) {
          this.ui.closeModal();
        } else if (this.mode === 'playing') {
          this.setPaused(true);
        } else if (this.mode === 'paused') {
          this.setPaused(false);
        }
      }
      if (this.mode === 'playing' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        const btns = document.querySelectorAll('.choice-btn');
        if (btns[idx]) btns[idx].click();
      }
      if (this.mode === 'chase') {
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
          e.preventDefault();
          this.chaseSprintBoost();
        }
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.chaseSteer(-1);
        if (e.code === 'KeyD' || e.code === 'ArrowRight') this.chaseSteer(1);
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.chase.lookBack = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.chase.lookBack = false;
    });
  }

  checkHoverInteract() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.auto.interactables, false);
    if (hits.length > 0 && hits[0].distance < 3.5) {
      this.hoveredInteract = hits[0].object;
      this.ui.setInteractHint(this.hoveredInteract.userData.label);
      this.canvas.style.cursor = 'pointer';
    } else {
      this.hoveredInteract = null;
      this.ui.setInteractHint(null);
      this.canvas.style.cursor = 'default';
    }
  }

  goToMainMenu() {
    this.mode = 'menu';
    this.auto.group.position.set(0, 0, 0);
    this.auto.group.visible = true;
    this.clearChaseObstacles();
    this.chase.highwayBeacon.visible = false;
    this.audio.stopSpeech();
    Object.assign(this.sceneState, {
      targetSpeed: 4.5,
      targetForestBlend: 0,
      targetStareBlend: 0,
      targetHorrorBlend: 0,
      flicker: 0,
      glitch: 0,
      driverTurnAround: 0,
      driverTalking: false,
      engineRunning: true,
      headlightIntensity: 1.0,
      shake: 0,
    });
    this.ui.showMainMenu({
      hasSave: SaveSystem.hasSave(),
      loopCount: SaveSystem.getLoopCount(),
      unlockedEndings: SaveSystem.getUnlockedEndings(),
      settings: this.settings,
    });
  }

  startNewGame() {
    this.audio.init();
    this.audio.playChoiceClick();
    this.story.reset();
    SaveSystem.clearSave();
    this.auto.setLoopCount(SaveSystem.getLoopCount() + 1);
    this.lastChapterShown = 0;

    // Cinematic intro!
    this.mode = 'intro';
    this.introTime = 0;
    this.auto.group.position.set(0, 0, -14);
    Object.assign(this.sceneState, {
      speed: 8.5,
      targetSpeed: 8.5,
      forestBlend: 0,
      targetForestBlend: 0,
      stareBlend: 0,
      targetStareBlend: 0,
      horrorBlend: 0,
      targetHorrorBlend: 0,
      flicker: 0,
      glitch: 0,
      driverTurnAround: 0,
      engineRunning: true,
      headlightIntensity: 1.0,
      shake: 0,
    });
    this.introUI = this.ui.showIntro();
  }

  continueGame() {
    this.audio.init();
    const save = SaveSystem.loadProgress();
    if (!save) return this.startNewGame();
    this.story.load(save);
    this.auto.group.position.set(0, 0, 0);
    this.lastChapterShown = 0;
    this.mode = 'playing';
    this.ui.mountGameHUD(this.settings, this.story);
    this.presentNode(this.story.getNode());
  }

  beginPlayFromIntro() {
    this.auto.group.position.set(0, 0, 0);
    this.mode = 'playing';
    this.ui.mountGameHUD(this.settings, this.story);
    this.presentNode(this.story.getNode('ch1_greet'));
  }

  setPaused(flag) {
    if (flag) {
      this.mode = 'paused';
      this.audio.stopSpeech();
    } else {
      this.mode = 'playing';
    }
  }

  interactWith(id) {
    this.audio.init();
    if (id === 'phone') {
      this.audio.playPhoneBeep(this.story.chapter >= 4);
      const isNew = this.story.discoverClue('phone');
      this.ui.updateHUDStats(this.story);
      if (isNew) this.ui.toast('CLUE DISCOVERED: Missing Passengers Alert');
      this.ui.openPhone(this.story, () => this.audio.playPhoneBeep(true));
    } else if (id === 'mirror') {
      if (this.story.chapter >= 3) {
        this.audio.playHorrorSting(0.5);
        this.sceneState.glitch = 0.6;
        const isNew = this.story.discoverClue('mirror');
        this.ui.updateHUDStats(this.story);
        if (isNew) this.ui.toast('CLUE DISCOVERED: Reflection Anomaly');
      }
      this.ui.openMirrorCloseup(this.story);
    } else if (id === 'clue') {
      this.audio.playChoiceClick();
      const isNew = this.story.discoverClue('note');
      this.ui.updateHUDStats(this.story);
      if (isNew) this.ui.toast('CLUE DISCOVERED: Torn Note #47');
      this.ui.openClueNote(SaveSystem.getLoopCount());
    } else if (id === 'door') {
      this.audio.playDoorLatch();
      const isNew = this.story.discoverClue('door');
      this.ui.updateHUDStats(this.story);
      if (this.story.chapter <= 2) {
        this.ui.toast('Side metal bar is loose. Easy to open if needed.');
      } else if (this.story.chapter === 3) {
        this.ui.toast('CLUE: Latch feels stiff — he slid a bolt from the front!');
      } else {
        this.ui.toast(isNew ? 'CLUE: You found the hidden latch pin!' : 'The latch is jammed — push hard when the auto stops!');
      }
    }
  }

  presentNode(node) {
    if (!node) return;
    if (node.chapter !== this.lastChapterShown) {
      this.lastChapterShown = node.chapter;
      this.ui.showChapterBanner(node.chapter);
    }

    // Apply scene directives
    const sc = node.scene || {};
    if (sc.speed !== undefined) this.sceneState.targetSpeed = sc.speed;
    if (sc.forestBlend !== undefined) this.sceneState.targetForestBlend = sc.forestBlend;
    if (sc.stareBlend !== undefined) this.sceneState.targetStareBlend = sc.stareBlend;
    if (sc.horrorBlend !== undefined) this.sceneState.targetHorrorBlend = sc.horrorBlend;
    if (sc.flicker !== undefined) this.sceneState.flicker = sc.flicker;
    if (sc.glitch !== undefined) this.sceneState.glitch = sc.glitch;
    if (sc.mirrorDesync !== undefined) this.sceneState.mirrorDesync = sc.mirrorDesync;
    if (sc.driverTurnAround !== undefined) this.sceneState.driverTurnAround = sc.driverTurnAround;
    if (sc.engineRunning !== undefined) this.sceneState.engineRunning = sc.engineRunning;
    if (sc.headlightIntensity !== undefined) this.sceneState.headlightIntensity = sc.headlightIntensity;

    // Trigger SFX
    if (node.sfx === 'horn') this.audio.playHorn();
    if (node.sfx === 'phone_nosig') this.audio.playPhoneBeep(true);
    if (node.sfx === 'latch') this.audio.playDoorLatch();
    if (node.sfx === 'sting_low') {
      this.audio.playHorrorSting(0.45);
      this.sceneState.aberration = 0.7;
    }
    if (node.sfx === 'sting_mid') {
      this.audio.playHorrorSting(0.75);
      this.sceneState.flash = 0.25;
      this.sceneState.aberration = 1.0;
      this.sceneState.shake = 0.12;
    }
    if (node.sfx === 'sting_high') {
      this.audio.playHorrorSting(1.0);
      this.sceneState.flash = 0.48;
      this.sceneState.aberration = 1.6;
      this.sceneState.shake = 0.25;
    }

    this.story.recordLine(node.speaker, node.enText);
    this.ui.updateHUDStats(this.story);
    this.sceneState.driverTalking = true;
    this.audio.speakDriver(node.enText, !!node.creepyVoice);

    this.ui.showDialogue(
      node,
      this.settings,
      (choice) => {
        this.audio.playChoiceClick();
        if (choice.sfx === 'latch') this.audio.playDoorLatch();
        this.story.recordLine('YOU', choice.text);
        const res = this.story.choose(choice);
        if (res.auraTag) this.ui.toast(res.auraTag);
        if (res.openPhone) {
          this.interactWith('phone');
        }
        if (res.startChase) {
          this.startForestChase();
        } else if (res.ending) {
          this.triggerEnding(res.ending, { mouthLunge: res.mouthLunge || res.ending.id === 'LAST_RIDE' });
        } else if (res.nextNode) {
          this.presentNode(res.nextNode);
        }
      },
      () => {
        this.audio.playChoiceClick();
        const nextNode = this.story.advance();
        if (nextNode) this.presentNode(nextNode);
      }
    );
  }

  // ─── PLAYABLE 3D FOREST RUN & ESCAPE CHASE ─────────────────────────────────
  clearChaseObstacles() {
    const g = this.chase.obstacleGroup;
    while (g.children.length > 0) g.remove(g.children[0]);
    this.chase.obstacles = [];
  }

  startForestChase() {
    this.audio.init();
    this.audio.stopSpeech();
    this.audio.playDoorLatch();
    this.audio.playHorrorSting(0.85);
    this.clearChaseObstacles();

    this.mode = 'chase';
    this.chase.distance = 0;
    this.chase.goal = 150;
    this.chase.monsterGap = 15 + Math.min(8, this.story.stats.escapeOpportunity * 1.4);
    this.chase.stamina = 100;
    this.chase.speed = 9.0;
    this.chase.lane = 0;
    this.chase.laneX = 0;
    this.chase.lookBack = false;
    this.chase.dodges = 0;
    this.chase.stumbles = 0;
    this.chase.spawnTimer = 0.7;
    this.chase.highwayBeacon.visible = true;

    this.sceneState.forestBlend = 1.0;
    this.sceneState.targetForestBlend = 1.0;
    this.sceneState.horrorBlend = 0.85;
    this.sceneState.targetHorrorBlend = 0.92;
    this.sceneState.engineRunning = true;
    this.sceneState.headlightIntensity = 1.2;

    // Position the chasing yellow auto right behind the running player!
    this.auto.group.position.set(0, 0, this.chase.monsterGap);
    this.auto.group.visible = true;

    this.ui.showChaseHUD(this.chase);
    this.ui.toast('RUN!! MASH [SPACE] TO SPRINT • [A/D] DODGE TREES!');
  }

  chaseSprintBoost() {
    if (this.mode !== 'chase') return;
    if (this.chase.stamina < 8) return;
    this.chase.stamina = Math.max(0, this.chase.stamina - 6.5);
    this.chase.speed = Math.min(18.5, this.chase.speed + 2.8);
    this.chase.monsterGap = Math.min(26, this.chase.monsterGap + 0.55);
    this.audio.playFootstep(0.18);
  }

  chaseSteer(dir) {
    if (this.mode !== 'chase') return;
    this.chase.lane = Math.max(-1, Math.min(1, this.chase.lane + dir));
  }

  spawnChaseObstacle() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const isLog = Math.random() > 0.4;
    const mat = new THREE.MeshStandardMaterial({
      color: isLog ? 0x3b2a1e : 0x1e2420,
      emissive: new THREE.Color(isLog ? '#220e06' : '#330a0a'),
      emissiveIntensity: 0.45,
      roughness: 0.95,
    });
    const mesh = isLog
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 2.35, 8), mat)
      : new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), mat);
    if (isLog) {
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(lane * 2.55, 0.35, -52);
    } else {
      mesh.position.set(lane * 2.55, 0.78, -52);
    }
    this.chase.obstacleGroup.add(mesh);
    this.chase.obstacles.push({ mesh, lane, hit: false, passed: false });
  }

  updateChase(dt) {
    const ch = this.chase;
    // Regenerate stamina slowly; decay sprint speed back to jog
    ch.stamina = Math.min(100, ch.stamina + dt * 14.5);
    ch.speed = Math.max(6.4, ch.speed - dt * 2.8);
    this.sceneState.targetSpeed = ch.speed;

    // Move forward & pull NH-44 Highway Rescue Gantry closer!
    ch.distance += ch.speed * dt;
    const remaining = Math.max(0, ch.goal - ch.distance);
    ch.highwayBeacon.position.set(0, 0, -Math.max(4, Math.min(60, remaining * 0.65)));
    if (this.chase.patrolRed && this.chase.patrolBlue) {
      const flashPatrol = Math.sin(this.elapsed * 12) > 0;
      this.chase.patrolRed.visible = flashPatrol;
      this.chase.patrolBlue.visible = !flashPatrol;
    }

    // Smooth lane steering
    ch.laneX += (ch.lane * 2.55 - ch.laneX) * Math.min(1, dt * 10);

    // Auto Anna's monstrous auto roars closer constantly
    const monsterSpeed = 10.6 + (ch.distance / ch.goal) * 2.2;
    ch.monsterGap = Math.max(0, ch.monsterGap + (ch.speed - monsterSpeed) * dt);
    this.auto.group.position.set(ch.laneX * 0.45, 0, Math.max(2.2, ch.monsterGap * 0.65));

    // Footsteps rhythm
    ch.stepTimer += dt * (ch.speed * 0.45);
    if (ch.stepTimer >= 1.0) {
      ch.stepTimer = 0;
      this.audio.playFootstep(0.11);
    }

    // Spawn & scroll obstacles
    ch.spawnTimer -= dt;
    if (ch.spawnTimer <= 0 && remaining > 14) {
      this.spawnChaseObstacle();
      ch.spawnTimer = 1.05 + Math.random() * 0.75;
    }

    for (let i = ch.obstacles.length - 1; i >= 0; i--) {
      const ob = ch.obstacles[i];
      ob.mesh.position.z += ch.speed * dt;
      if (!ob.hit && ob.mesh.position.z > -1.0 && ob.mesh.position.z < 1.0) {
        if (Math.abs(ob.lane * 2.55 - ch.laneX) < 1.15) {
          ob.hit = true;
          ch.stumbles += 1;
          ch.speed = Math.max(4.0, ch.speed - 4.2);
          ch.monsterGap = Math.max(0, ch.monsterGap - 4.8);
          this.sceneState.shake = 0.28;
          this.sceneState.flash = 0.28;
          this.audio.playStumble();
          this.audio.playHorn();
          this.ui.toast('TRIPPED! HE IS RIGHT BEHIND YOU!');
        }
      }
      if (!ob.passed && ob.mesh.position.z > 1.5) {
        ob.passed = true;
        if (!ob.hit) ch.dodges += 1;
      }
      if (ob.mesh.position.z > 10) {
        ch.obstacleGroup.remove(ob.mesh);
        ch.obstacles.splice(i, 1);
      }
    }

    this.ui.updateChaseHUD(ch);

    // Check WIN (escaped to highway!) or CAUGHT (monster mouth lunge!)
    if (ch.distance >= ch.goal) {
      this.clearChaseObstacles();
      ch.highwayBeacon.visible = false;
      this.auto.group.position.set(0, 0, 0);
      const ending =
        this.story.countClues() >= 2
          ? this.story.resolveEnding('ending_secret_attempt')
          : this.story.resolveEnding('ending_escape_attempt');
      this.ui.toast('YOU REACHED THE HIGHWAY!');
      this.triggerEnding(ending, { mouthLunge: false });
    } else if (ch.monsterGap <= 0.1) {
      this.clearChaseObstacles();
      ch.highwayBeacon.visible = false;
      this.triggerEnding(this.story.resolveEnding('ending_trapped_mouth'), { mouthLunge: true });
    }
  }

  triggerEnding(ending, { mouthLunge = false } = {}) {
    this.mode = 'ending';
    this.audio.stopSpeech();
    SaveSystem.clearSave();
    const unlocked = SaveSystem.unlockEnding(ending.id);

    if (mouthLunge) {
      // Terrifying non-graphic supernatural mouth-lunge climax + snap blackout!
      this.audio.playMouthSnap();
      this.sceneState.flash = 0.6;
      this.sceneState.aberration = 2.0;
      this.sceneState.shake = 0.42;
      this.ui.playMouthLungeSequence(() => {
        this.ui.showEnding(ending, this.story, unlocked);
      });
      return;
    }

    if (ending.tone === 'horror' || ending.tone === 'loop') {
      this.audio.playHorrorSting(1.0);
      this.audio.playEerieChuckle();
      this.sceneState.flash = 0.55;
      this.sceneState.targetHorrorBlend = 1.0;
      this.sceneState.driverTurnAround = 1.0;
    } else {
      this.sceneState.targetHorrorBlend = 0.15;
      this.sceneState.targetSpeed = 0;
    }
    setTimeout(() => {
      this.ui.showEnding(ending, this.story, unlocked);
    }, 650);
  }

  updateCamera(dt) {
    const t = this.elapsed;
    if (this.mode === 'menu') {
      // Hero rear-quarter cinematic shot of the wet glowing Hyderabad street + auto!
      const sway = Math.sin(t * 0.28) * 0.55;
      this.camera.position.set(2.3 + sway, 1.85 + Math.sin(t * 0.4) * 0.1, 4.9);
      this.camera.lookAt(0, 1.15, -3.5);
      return;
    }

    if (this.mode === 'intro') {
      this.introTime += dt;
      if (this.introTime < 3.4) {
        // Auto rolls forward out of misty rain toward camera
        const p = this.introTime / 3.4;
        this.auto.group.position.z = THREE.MathUtils.lerp(-14, 0, 1 - Math.pow(1 - p, 2.2));
        this.camera.position.set(2.1 - p * 0.6, 1.5 + Math.sin(t * 0.5) * 0.05, 5.2 - p * 1.4);
        this.camera.lookAt(0, 1.0, this.auto.group.position.z);
        this.sceneState.targetSpeed = THREE.MathUtils.lerp(8, 0.4, p);
      } else if (this.introTime < 6.4) {
        // Camera glides smoothly THROUGH the open passenger side doorway into the rear seat!
        const p = (this.introTime - 3.4) / 3.0;
        const smooth = p * p * (3 - 2 * p);
        this.introUI?.setText('STEPPING INSIDE...', 'TS 09 UB 0047');
        this.auto.group.position.z = 0;
        // Arc in from right side (+1.95) through the open door (x=0.6, z=0.45) to passenger seat (-0.18, 1.54, 0.78)
        const camX = p < 0.5
          ? THREE.MathUtils.lerp(2.0, 0.85, p * 2)
          : THREE.MathUtils.lerp(0.85, -0.18, (p - 0.5) * 2);
        const camZ = p < 0.5
          ? THREE.MathUtils.lerp(1.4, 0.48, p * 2)
          : THREE.MathUtils.lerp(0.48, 0.78, (p - 0.5) * 2);
        this.camera.position.set(camX, THREE.MathUtils.lerp(1.48, 1.54, smooth), camZ);
        this.camera.lookAt(
          THREE.MathUtils.lerp(0.0, -0.05, smooth),
          THREE.MathUtils.lerp(1.42, 1.62, smooth),
          THREE.MathUtils.lerp(-0.4, -5.2, smooth)
        );
      } else {
        this.beginPlayFromIntro();
      }
      return;
    }

    if (this.mode === 'chase') {
      // Dramatic sprinting bob camera on the wet forest road!
      const bob = Math.abs(Math.sin(t * (7.5 + this.chase.speed * 0.35))) * 0.16;
      const sway = Math.cos(t * 4.2) * 0.08;
      const sx = (Math.random() - 0.5) * this.sceneState.shake;
      this.sceneState.shake = Math.max(0, this.sceneState.shake - dt * 0.65);
      this.camera.position.set(this.chase.laneX + sway + sx, 1.48 + bob, 0.0);
      if (this.chase.lookBack) {
        this.camera.lookAt(this.auto.group.position.x, 1.25, this.auto.group.position.z);
      } else {
        this.camera.lookAt(this.chase.laneX * 0.5, 1.55 + bob * 0.4, -22.0);
      }
      return;
    }

    // Playing / Ending: First-person passenger POV inside the auto-rickshaw
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) this.targetYaw = Math.min(0.62, this.targetYaw + dt * 1.4);
    if (this.keys['ArrowRight'] || this.keys['KeyD']) this.targetYaw = Math.max(-0.62, this.targetYaw - dt * 1.4);

    this.lookYaw += (this.targetYaw - this.lookYaw) * Math.min(1, dt * 6);
    this.lookPitch += (this.targetPitch - this.lookPitch) * Math.min(1, dt * 6);

    const shakeAmt = this.sceneState.shake;
    const sx = (Math.random() - 0.5) * shakeAmt;
    const sy = (Math.random() - 0.5) * shakeAmt;
    this.sceneState.shake = Math.max(0, shakeAmt - dt * 0.45);

    // Subtle breathing / auto-ride bob inside the back seat (left side looking cleanly past driver's shoulder!)
    this.camera.position.set(
      -0.18 + sx,
      1.54 + Math.sin(t * 2.1) * 0.007 + sy,
      0.78
    );

    const lookDist = 6.0;
    const tx = -0.05 - Math.sin(this.lookYaw) * lookDist;
    const ty = 1.62 + Math.sin(this.lookPitch) * 2.4;
    const tz = 0.78 - Math.cos(this.lookYaw) * lookDist;
    this.camera.lookAt(tx, ty, tz);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const nowPerf = performance.now();
    const dt = Math.min((nowPerf - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = nowPerf;
    if (this.mode !== 'paused') {
      this.elapsed += dt;
    }

    const st = this.sceneState;
    if (this.mode !== 'paused') {
      st.speed += (st.targetSpeed - st.speed) * Math.min(1, dt * 1.6);
      st.forestBlend += (st.targetForestBlend - st.forestBlend) * Math.min(1, dt * 0.55);
      st.stareBlend += (st.targetStareBlend - st.stareBlend) * Math.min(1, dt * 0.8);
      st.horrorBlend += (st.targetHorrorBlend - st.horrorBlend) * Math.min(1, dt * 0.7);
      st.flash = Math.max(0, st.flash - dt * 1.6);
      st.aberration = Math.max(0, st.aberration - dt * 1.2);
      st.glitch = Math.max(st.horrorBlend > 0.5 ? 0.08 : 0, st.glitch - dt * 0.25);

      this.scrollZ += st.speed * dt;
    }

    // Smoothly darken exponential fog color as we enter the deep forest
    const cityFog = new THREE.Color('#0b1020');
    const forestFog = new THREE.Color('#04080a');
    this.fogColor.copy(cityFog).lerp(forestFog, st.forestBlend);
    this.fog.color.copy(this.fogColor);
    this.fog.density = THREE.MathUtils.lerp(0.022, 0.044, st.forestBlend);
    this.scene.background = this.fogColor;

    // Periodic realistic lightning flashes + rolling distant thunder + forest owl/crickets!
    if (this.mode !== 'paused') {
      this.nextLightning -= dt;
      if (this.nextLightning <= 0) {
        const inHorror = this.sceneState.forestBlend > 0.25 || this.sceneState.horrorBlend > 0.25;
        this.nextLightning = inHorror ? 4.5 + Math.random() * 6.5 : 11.0 + Math.random() * 10.0;
        this.sceneState.flash = Math.max(this.sceneState.flash, inHorror ? 0.42 : 0.18);
        this.audio.playThunder();
      }
      if (this.sceneState.forestBlend > 0.45) {
        this.nextForestSfx -= dt;
        if (this.nextForestSfx <= 0) {
          this.nextForestSfx = 2.8 + Math.random() * 4.0;
          if (Math.random() > 0.45) this.audio.playCricketChirp();
          else this.audio.playOwlHoot();
        }
      }
    }

    // Flickering headlights in horror climax
    let hlInt = st.headlightIntensity;
    if (st.horrorBlend > 0.65 && Math.sin(this.elapsed * 19.3) * Math.sin(this.elapsed * 6.7) > 0.52) {
      hlInt *= 0.22;
    }

    if (this.mode === 'chase') {
      this.updateChase(dt);
    }

    this.updateCamera(dt);
    this.world.update(this.mode === 'paused' ? 0 : dt, this.elapsed, st.speed, {
      forestBlend: st.forestBlend,
      flickerIntensity: st.flicker,
      horrorLevel: st.horrorBlend,
    });
    this.auto.update(dt, this.elapsed, {
      speed: st.speed,
      steer: this.lookYaw * 0.35,
      headlightIntensity: hlInt,
      stareBlend: st.stareBlend,
      horrorBlend: st.horrorBlend,
      glitch: st.glitch,
      driverTalking: st.driverTalking,
      driverTurnAround: st.driverTurnAround,
      mirrorDesync: st.mirrorDesync,
      lookYaw: this.lookYaw,
    });
    this.rain.update(dt, this.elapsed, this.auto.group.position, st.speed, 0.85 + st.forestBlend * 0.3);

    this.roadReflect.update({
      time: this.elapsed,
      scrollZ: this.scrollZ,
      fogColor: this.fogColor,
      fogDensity: this.fog.density,
      headlightPos: new THREE.Vector3(this.auto.group.position.x, 0.92, this.auto.group.position.z - 1.38),
      headlightDir: new THREE.Vector3(0, -0.08, -1),
      headlightIntensity: hlInt,
      isForest: st.forestBlend,
    });

    // Real half-res planar reflection render pass
    this.roadReflect.renderReflection(this.scene, this.camera);

    // Post-processing: Bloom -> Speed Motion Blur -> ACES Color Grade + Film Grain
    this.post.update({
      time: this.elapsed,
      speed: st.speed,
      horrorLevel: st.horrorBlend,
      flash: st.flash,
      aberration: st.aberration,
    });
    this.post.render();

    // Update procedural audio engine
    this.audio.update(this.elapsed, {
      speed: st.speed,
      forestBlend: st.forestBlend,
      horrorLevel: this.mode === 'playing' ? Math.max(st.horrorBlend, this.story.getHorrorLevel() * 0.65) : 0,
      engineRunning: st.engineRunning && this.mode !== 'paused',
    });

    // FPS counter update
    this.fpsFrames++;
    const now = performance.now();
    if (now - this.fpsLast >= 500) {
      const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLast));
      this.ui.setFps(fps, this.settings.showFps);
      this.fpsFrames = 0;
      this.fpsLast = now;
    }
  }
}
