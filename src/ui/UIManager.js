import { CHAPTERS } from '../data/dialogues.js';

export class UIManager {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks;
    this.typingTimer = null;
    this.fullTe = '';
    this.fullEn = '';
    this.isTyping = false;
    this.currentModal = null;
    this.fpsEl = null;
    this.toastTimer = null;
  }

  _el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  clear() {
    this._stopTyping();
    this.root.innerHTML = '';
    this.fpsEl = null;
  }

  showMainMenu({ hasSave, loopCount, unlockedEndings = [], settings }) {
    this.clear();
    const badges = [
      { id: 'ESCAPE', label: 'A: ESCAPE' },
      { id: 'LAST_RIDE', label: 'B: LAST RIDE' },
      { id: 'SECRET', label: 'C: SECRET' },
      { id: 'LOOP', label: 'D: LOOP' },
    ]
      .map((b) => {
        const got = unlockedEndings.includes(b.id);
        return `<span style="padding:3px 8px;border-radius:4px;font-family:'JetBrains Mono',monospace;font-size:0.62rem;letter-spacing:0.08em;border:1px solid ${got ? 'rgba(255,184,77,0.6)' : 'rgba(255,255,255,0.12)'};background:${got ? 'rgba(255,184,77,0.16)' : 'rgba(0,0,0,0.35)'};color:${got ? '#ffd789' : '#6c6f78'};">${got ? '✓ ' : ''}${b.label}</span>`;
      })
      .join('');
    const screen = this._el(`
      <div class="menu-screen">
        <div class="menu-left">
          <div class="menu-eyebrow">HYDERABAD • 11:30 PM • INTERACTIVE HORROR</div>
          <h1 class="menu-title">THE LAST<br/>AUTO</h1>
          <div class="menu-tagline">A RIDE YOU WILL NEVER FORGET.</div>
          <div class="menu-buttons">
            <button class="btn btn-primary" data-act="start">Start Game <span>▶</span></button>
            <button class="btn" data-act="continue" ${hasSave ? '' : 'disabled'}>Continue <span>↺</span></button>
            <button class="btn" data-act="settings">Settings <span>⚙</span></button>
            <button class="btn" data-act="howto">How to Play <span>?</span></button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:20px;">${badges}</div>
          <div class="menu-footer-note" style="margin-top:12px;">
            Best experienced with headphones • Meter: #${loopCount + 1} • Endings: ${unlockedEndings.length}/4 • Graphics: ${settings.quality.toUpperCase()}
          </div>
        </div>
        <div class="menu-driver-card">
          <img src="./assets/driver_aura.jpg" alt="Auto Anna" />
          <div class="menu-driver-meta">
            <div>
              <div class="name">AUTO ANNA</div>
              <div class="plate">NIGHT SHIFT • AVAILABLE</div>
            </div>
            <div class="plate">TS 09 UB 0047</div>
          </div>
        </div>
      </div>
    `);
    screen.querySelector('[data-act="start"]').onclick = () => this.cb.onStartNew();
    screen.querySelector('[data-act="continue"]').onclick = () => this.cb.onContinue();
    screen.querySelector('[data-act="settings"]').onclick = () => this.openSettings(settings);
    screen.querySelector('[data-act="howto"]').onclick = () => this.openHowToPlay();
    this.root.appendChild(screen);
  }

  showIntro() {
    this.clear();
    const el = this._el(`
      <div class="intro-overlay">
        <div class="intro-timestamp" id="intro-ts">HYDERABAD, 11:30 PM</div>
        <div class="intro-sub" id="intro-sub">RAINY NIGHT • NO CABS AVAILABLE</div>
        <button class="btn skip-btn" data-act="skip">Skip Intro →</button>
      </div>
    `);
    el.querySelector('[data-act="skip"]').onclick = () => this.cb.onSkipIntro();
    this.root.appendChild(el);
    return {
      setText: (ts, sub) => {
        const a = el.querySelector('#intro-ts');
        const b = el.querySelector('#intro-sub');
        if (a) a.textContent = ts;
        if (b) b.textContent = sub;
      },
    };
  }

  mountGameHUD(settings, story) {
    this.clear();
    const hud = this._el(`
      <div id="hud-wrap" style="position:absolute;inset:0;pointer-events:none;">
        <div class="hud-top">
          <div class="hud-badge" id="chapter-badge">
            <span class="hud-dot" id="hud-dot"></span>
            <span id="chapter-label">CH I • HYDERABAD</span>
            <span style="opacity:0.4">|</span>
            <span id="aura-label">AURA: 50</span>
            <span style="opacity:0.4">|</span>
            <span id="clue-label">CLUES: 0/4</span>
          </div>
          <div class="hud-controls">
            <button class="icon-btn" id="btn-blur" title="Toggle Speed Motion Blur">BLUR: ${settings.motionBlur ? 'ON' : 'OFF'}</button>
            <button class="icon-btn" id="btn-log">LOG</button>
            <button class="icon-btn" id="btn-settings">SETTINGS</button>
            <button class="icon-btn" id="btn-pause">PAUSE</button>
          </div>
        </div>

        <div class="interact-dock">
          <button class="dock-btn" data-dock="mirror">🪞 MIRROR</button>
          <button class="dock-btn" data-dock="phone">📱 PHONE</button>
          <button class="dock-btn" data-dock="clue">📄 NOTE</button>
          <button class="dock-btn" data-dock="door">🚪 LATCH</button>
        </div>

        <div class="interact-hint" id="interact-hint" style="display:none;"></div>
        <div id="dialogue-slot"></div>
        <div id="modal-slot"></div>
        <div id="chapter-slot"></div>
        <div id="toast-slot"></div>
        <div class="fps-pill" id="fps-pill" style="display:${settings.showFps ? 'block' : 'none'};">-- FPS</div>
      </div>
    `);

    hud.querySelector('#btn-blur').onclick = () => {
      const next = this.cb.onToggleMotionBlur();
      hud.querySelector('#btn-blur').textContent = `BLUR: ${next ? 'ON' : 'OFF'}`;
    };
    hud.querySelector('#btn-log').onclick = () => this.openHistory(story.history);
    hud.querySelector('#btn-settings').onclick = () => this.openSettings(this.cb.getSettings());
    hud.querySelector('#btn-pause').onclick = () => this.openPause();
    hud.querySelectorAll('[data-dock]').forEach((b) => {
      b.onclick = () => this.cb.onInteract(b.dataset.dock);
    });

    this.root.appendChild(hud);
    this.fpsEl = hud.querySelector('#fps-pill');
    this.updateHUDStats(story);
  }

  updateHUDStats(story) {
    const badge = document.getElementById('chapter-badge');
    const dot = document.getElementById('hud-dot');
    const label = document.getElementById('chapter-label');
    const auraLabel = document.getElementById('aura-label');
    const clueLabel = document.getElementById('clue-label');
    if (!label) return;
    const ch = CHAPTERS.find((c) => c.id === story.chapter) || CHAPTERS[0];
    label.textContent = `${ch.title} • ${story.chapter >= 4 ? 'ANANTHAGIRI FOREST' : 'HYDERABAD'}`;
    if (auraLabel) {
      auraLabel.textContent = story.chapter >= 3 ? `DANGER: ${Math.min(100, story.chapter * 20)}%` : `AURA: ${story.stats.aura || 50}`;
    }
    if (clueLabel) clueLabel.textContent = `CLUES: ${story.countClues()}/4`;
    const danger = story.chapter >= 4;
    badge?.classList.toggle('danger', danger);
    dot?.classList.toggle('danger', danger);
  }

  setInteractHint(text) {
    const el = document.getElementById('interact-hint');
    if (!el) return;
    if (text) {
      el.textContent = `CLICK • ${text.toUpperCase()}`;
      el.style.display = 'block';
    } else {
      el.style.display = 'none';
    }
  }

  setFps(fps, show) {
    if (!this.fpsEl) return;
    this.fpsEl.style.display = show ? 'block' : 'none';
    if (show) this.fpsEl.textContent = `${fps} FPS`;
  }

  showChapterBanner(chapterId) {
    const slot = document.getElementById('chapter-slot');
    const ch = CHAPTERS.find((c) => c.id === chapterId);
    if (!slot || !ch) return;
    slot.innerHTML = '';
    const card = this._el(`
      <div class="chapter-card">
        <div class="num">${ch.title}</div>
        <div class="ttl">${ch.subtitle}</div>
      </div>
    `);
    slot.appendChild(card);
    setTimeout(() => {
      if (slot.contains(card)) slot.removeChild(card);
    }, 2650);
  }

  toast(msg) {
    const slot = document.getElementById('toast-slot');
    if (!slot) return;
    clearTimeout(this.toastTimer);
    slot.innerHTML = `<div class="toast">${msg}</div>`;
    this.toastTimer = setTimeout(() => {
      slot.innerHTML = '';
    }, 2800);
  }

  _stopTyping() {
    if (this.typingTimer) {
      clearInterval(this.typingTimer);
      this.typingTimer = null;
    }
    this.isTyping = false;
  }

  showDialogue(node, settings, onChoose, onAdvance) {
    const slot = document.getElementById('dialogue-slot');
    if (!slot) return;
    this._stopTyping();

    const isHorror = node.chapter >= 4 || node.avatar === 'horror';
    const avSrc =
      node.avatar === 'horror'
        ? './assets/driver_horror.jpg'
        : node.avatar === 'stare'
        ? './assets/driver_stare_avatar.jpg'
        : './assets/driver_avatar.jpg';

    const showTe = settings.subtitles === 'bilingual';
    const wrap = this._el(`
      <div class="dialogue-wrap">
        <div class="dialogue-box ${isHorror ? 'horror' : ''}">
          <img class="dialogue-avatar" src="${avSrc}" alt="Auto Anna" title="Inspect Mirror" />
          <div class="dialogue-body">
            <div class="dialogue-header">
              <span class="speaker-name">${node.speaker}</span>
              <span class="speaker-mood">${node.mood || ''}</span>
            </div>
            ${showTe ? `<div class="dialogue-te" id="dlg-te"></div>` : ''}
            <div class="dialogue-en" id="dlg-en"></div>
            <div id="dlg-actions"></div>
          </div>
        </div>
      </div>
    `);
    wrap.querySelector('.dialogue-avatar').onclick = () => this.cb.onInteract('mirror');
    slot.innerHTML = '';
    slot.appendChild(wrap);

    this.fullTe = node.teText || '';
    this.fullEn = node.enText || '';
    const teEl = wrap.querySelector('#dlg-te');
    const enEl = wrap.querySelector('#dlg-en');
    const actEl = wrap.querySelector('#dlg-actions');

    const renderActions = () => {
      if (node.choices && node.choices.length) {
        const grid = this._el('<div class="choices-grid"></div>');
        node.choices.forEach((ch, idx) => {
          const btn = this._el(`
            <button class="choice-btn">
              <span class="choice-num">${idx + 1}</span>
              <span>${ch.text}</span>
            </button>
          `);
          btn.onclick = () => onChoose(ch);
          grid.appendChild(btn);
        });
        actEl.innerHTML = '';
        actEl.appendChild(grid);
      } else {
        const row = this._el(`
          <div class="continue-row">
            <button class="btn btn-primary btn-center" style="padding:8px 18px;font-size:0.76rem;">Continue ▸</button>
          </div>
        `);
        row.querySelector('button').onclick = () => onAdvance();
        actEl.innerHTML = '';
        actEl.appendChild(row);
      }
    };

    // Fast typewriter animation (click dialogue to skip typing instantly)
    let i = 0;
    const maxLen = Math.max(showTe ? this.fullTe.length : 0, this.fullEn.length);
    this.isTyping = true;
    const finishTyping = () => {
      this._stopTyping();
      if (teEl) teEl.textContent = this.fullTe;
      enEl.textContent = this.fullEn;
      renderActions();
    };

    wrap.querySelector('.dialogue-body').addEventListener('click', (e) => {
      if (this.isTyping && !e.target.closest('button')) finishTyping();
    });

    this.typingTimer = setInterval(() => {
      i += 3;
      if (teEl) teEl.textContent = this.fullTe.slice(0, i);
      enEl.textContent = this.fullEn.slice(0, i);
      if (i >= maxLen) {
        finishTyping();
      }
    }, 24);
  }

  closeModal() {
    const slot = document.getElementById('modal-slot');
    if (slot) slot.innerHTML = '';
    this.currentModal = null;
  }

  openPhone(story, onCallAttempt) {
    const slot = document.getElementById('modal-slot') || this.root;
    const offRoute = story.chapter >= 3;
    const bars = story.chapter >= 4 ? 'NO SIGNAL' : story.chapter === 3 ? '1 BAR (WEAK)' : '4G ••';
    const modal = this._el(`
      <div class="modal-backdrop">
        <div class="phone-frame">
          <div class="phone-status">
            <span>${story.chapter >= 4 ? '11:48 PM' : '11:36 PM'}</span>
            <span style="color:${story.chapter >= 4 ? '#ff5c5c' : '#7ae8be'}">${bars}</span>
          </div>
          <div class="phone-map">
            <div class="phone-route-line"></div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:0.65rem;color:${offRoute ? '#ff6c6c' : '#7ef0bc'};">
              ${offRoute ? '⚠ OFF ROUTE: ANANTHAGIRI FOREST' : 'GPS: HEADING WEST'}
            </div>
            <div style="position:absolute;bottom:10px;right:12px;font-family:'JetBrains Mono',monospace;font-size:0.6rem;color:#9bb3d4;">
              AUTO: TS 09 UB 0047
            </div>
          </div>
          <div class="phone-alert">
            <strong>LOCAL NEWS ALERT</strong><br/>
            Police warn of an unregistered yellow auto near Ananthagiri road after 11:30 PM. Three passengers reported missing this month.
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button class="btn btn-primary btn-center" id="ph-call">📞 Call Emergency 100</button>
            <button class="btn btn-center" id="ph-close">Put Phone Away</button>
          </div>
        </div>
      </div>
    `);
    modal.querySelector('#ph-call').onclick = () => {
      onCallAttempt();
      this.toast(story.chapter >= 4 ? 'CALL FAILED — NO NETWORK IN FOREST' : 'CALL DROPPED... SIGNAL INTERFERENCE!');
    };
    modal.querySelector('#ph-close').onclick = () => this.closeModal();
    slot.innerHTML = '';
    slot.appendChild(modal);
  }

  openMirrorCloseup(story) {
    const slot = document.getElementById('modal-slot');
    if (!slot) return;
    const img =
      story.chapter >= 5
        ? './assets/driver_horror.jpg'
        : story.chapter >= 3
        ? './assets/driver_stare.jpg'
        : './assets/driver_charming.jpg';
    const caption =
      story.chapter >= 5
        ? 'HE IS NOT BLINKING. HIS EYES ARE GLOWING.'
        : story.chapter >= 3
        ? 'Wait... why are his sunglasses missing in the mirror?'
        : 'He grins smoothly through the rear-view mirror.';
    const modal = this._el(`
      <div class="modal-backdrop">
        <div class="mirror-closeup">
          <img src="${img}" alt="Rear-View Mirror" />
          <div class="caption">
            <span>${caption}</span>
            <button class="icon-btn" id="m-close">LOOK AWAY</button>
          </div>
        </div>
      </div>
    `);
    modal.querySelector('#m-close').onclick = () => this.closeModal();
    slot.innerHTML = '';
    slot.appendChild(modal);
  }

  openClueNote(loopCount) {
    const slot = document.getElementById('modal-slot');
    if (!slot) return;
    const modal = this._el(`
      <div class="modal-backdrop">
        <div class="clue-paper">
          <div style="font-weight:700;font-size:0.95rem;margin-bottom:8px;">TS 09 UB 00${loopCount + 1}</div>
          <div style="color:#7c1414;font-weight:700;letter-spacing:0.12em;">||||| ||||| ||||| |||||</div>
          <div style="color:#7c1414;font-weight:700;letter-spacing:0.12em;">||||| ||||| ||||| ||</div>
          <div style="margin-top:12px;">COUNT: ${loopCount} — ALL AT 11:30 PM</div>
          <div>DESTINATION: ANANTHAGIRI</div>
          <div style="margin-top:12px;font-style:italic;color:#571717;">"If he takes off the sunglasses, DO NOT TRUST HIS SMILE."</div>
          <button class="btn btn-center" style="margin-top:18px;width:100%;background:#2a1715;color:#f3e6ca;" id="c-close">Hide Note</button>
        </div>
      </div>
    `);
    modal.querySelector('#c-close').onclick = () => this.closeModal();
    slot.innerHTML = '';
    slot.appendChild(modal);
  }

  openHistory(history) {
    const slot = document.getElementById('modal-slot');
    if (!slot) return;
    const items = history.length
      ? history
          .map(
            (h) =>
              `<div style="padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:0.82rem;">
                <span style="color:var(--amber);font-family:'JetBrains Mono',monospace;font-size:0.7rem;">CH ${h.chapter} • ${h.speaker}</span><br/>
                ${h.text}
              </div>`
          )
          .join('')
      : '<p style="color:var(--text-dim);font-size:0.85rem;">No conversation yet.</p>';
    const modal = this._el(`
      <div class="modal-backdrop">
        <div class="modal">
          <h2>CONVERSATION LOG</h2>
          ${items}
          <button class="btn btn-center" style="margin-top:16px;width:100%;" id="h-close">Close</button>
        </div>
      </div>
    `);
    modal.querySelector('#h-close').onclick = () => this.closeModal();
    slot.innerHTML = '';
    slot.appendChild(modal);
  }

  openSettings(settings) {
    const slot = document.getElementById('modal-slot') || this.root;
    const modal = this._el(`
      <div class="modal-backdrop" id="settings-bd">
        <div class="modal">
          <h2>SETTINGS</h2>
          <div class="setting-row">
            <span>Graphics Quality</span>
            <select id="s-quality">
              <option value="low" ${settings.quality === 'low' ? 'selected' : ''}>Low (Laptop Safe)</option>
              <option value="medium" ${settings.quality === 'medium' ? 'selected' : ''}>Medium (Balanced)</option>
              <option value="high" ${settings.quality === 'high' ? 'selected' : ''}>High (Full Reflections + Bloom)</option>
            </select>
          </div>
          <div class="setting-row">
            <span>Subtitles</span>
            <select id="s-subs">
              <option value="bilingual" ${settings.subtitles === 'bilingual' ? 'selected' : ''}>Telugu + English</option>
              <option value="english" ${settings.subtitles === 'english' ? 'selected' : ''}>English Only</option>
            </select>
          </div>
          <div class="setting-row">
            <span>Speed Motion Blur</span>
            <input type="checkbox" id="s-blur" ${settings.motionBlur ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Film Grain</span>
            <input type="checkbox" id="s-grain" ${settings.filmGrain ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Driver Voice (Speech Synth)</span>
            <input type="checkbox" id="s-voice" ${settings.voiceEnabled ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Show FPS Counter</span>
            <input type="checkbox" id="s-fps" ${settings.showFps ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span>Master Volume</span>
            <input type="range" id="s-master" min="0" max="1" step="0.05" value="${settings.masterVolume}" />
          </div>
          <div class="setting-row">
            <span>Ambience (Rain/Engine/Forest)</span>
            <input type="range" id="s-amb" min="0" max="1" step="0.05" value="${settings.ambienceVolume}" />
          </div>
          <div class="setting-row">
            <span>SFX & Horror Stings</span>
            <input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${settings.sfxVolume}" />
          </div>
          <button class="btn btn-primary btn-center" style="margin-top:18px;width:100%;" id="s-close">Save & Close</button>
        </div>
      </div>
    `);
    const read = () => ({
      quality: modal.querySelector('#s-quality').value,
      subtitles: modal.querySelector('#s-subs').value,
      motionBlur: modal.querySelector('#s-blur').checked,
      filmGrain: modal.querySelector('#s-grain').checked,
      voiceEnabled: modal.querySelector('#s-voice').checked,
      showFps: modal.querySelector('#s-fps').checked,
      masterVolume: parseFloat(modal.querySelector('#s-master').value),
      ambienceVolume: parseFloat(modal.querySelector('#s-amb').value),
      sfxVolume: parseFloat(modal.querySelector('#s-sfx').value),
    });
    modal.querySelectorAll('select, input').forEach((inp) => {
      inp.onchange = () => this.cb.onUpdateSettings(read());
    });
    modal.querySelector('#s-close').onclick = () => {
      this.cb.onUpdateSettings(read());
      if (document.getElementById('modal-slot')) this.closeModal();
      else modal.remove();
    };
    if (document.getElementById('modal-slot')) {
      slot.innerHTML = '';
      slot.appendChild(modal);
    } else {
      this.root.appendChild(modal);
    }
  }

  openHowToPlay() {
    const modal = this._el(`
      <div class="modal-backdrop">
        <div class="modal">
          <h2>HOW TO PLAY</h2>
          <p style="font-size:0.86rem;line-height:1.65;color:#d6d0c4;margin-bottom:14px;">
            You are a young woman travelling home across Hyderabad at <strong>11:30 PM</strong>. Auto Anna has hilarious rizz and questionable intentions...<br/><br/>
            • <strong>Look around:</strong> Move mouse or press <strong>A/D / Left/Right</strong> to look inside the auto.<br/>
            • <strong>Flirt / Reply:</strong> Click a choice or press keys <strong>1–4</strong>. Watch your <strong>AURA</strong> score!<br/>
            • <strong>Clues:</strong> Inspect the <strong>Mirror</strong>, <strong>Phone</strong>, <strong>Note</strong>, and <strong>Door Latch</strong> inside the auto.<br/>
            • <strong>Forest Run Escape:</strong> When he turns into the forest, kick the latch and <strong>RUN!</strong> Mash <strong>SPACE / W / Up</strong> to sprint, <strong>A/D</strong> to dodge logs, hold <strong>SHIFT</strong> to look back at his headlights!<br/>
            • <strong>4 Endings:</strong> Escape to the highway, shatter his mask (Secret), repeat The Loop, or get caught in The Last Ride.
          </p>
          <button class="btn btn-primary btn-center" style="width:100%;" id="htp-close">Got It</button>
        </div>
      </div>
    `);
    modal.querySelector('#htp-close').onclick = () => modal.remove();
    this.root.appendChild(modal);
  }

  openPause() {
    const slot = document.getElementById('modal-slot');
    if (!slot) return;
    const modal = this._el(`
      <div class="modal-backdrop">
        <div class="modal" style="text-align:center;">
          <h2>PAUSED</h2>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <button class="btn btn-primary btn-center" id="p-resume">Resume</button>
            <button class="btn btn-center" id="p-restart">Restart Ride</button>
            <button class="btn btn-center" id="p-menu">Main Menu</button>
          </div>
        </div>
      </div>
    `);
    modal.querySelector('#p-resume').onclick = () => {
      this.closeModal();
      this.cb.onResume();
    };
    modal.querySelector('#p-restart').onclick = () => this.cb.onStartNew();
    modal.querySelector('#p-menu').onclick = () => this.cb.onMainMenu();
    slot.innerHTML = '';
    slot.appendChild(modal);
  }

  showChaseHUD(chase) {
    this.clear();
    const el = this._el(`
      <div class="chase-hud">
        <div class="chase-danger-vignette" id="chase-vig"></div>
        <div class="chase-top">
          <div class="chase-stat">
            <div class="lbl">HIGHWAY ESCAPE</div>
            <div class="bar"><div class="fill goal" id="ch-goal-fill"></div></div>
            <div class="val" id="ch-dist">0 / ${chase.goal}m</div>
          </div>
          <div class="chase-stat">
            <div class="lbl" style="color:#ff7575;">AUTO ANNA BEHIND YOU</div>
            <div class="bar"><div class="fill danger" id="ch-gap-fill"></div></div>
            <div class="val" id="ch-gap">18m</div>
          </div>
          <div class="chase-stat">
            <div class="lbl">STAMINA</div>
            <div class="bar"><div class="fill stam" id="ch-stam-fill"></div></div>
            <div class="val" id="ch-stam">100%</div>
          </div>
        </div>
        <div id="toast-slot"></div>
        <div class="chase-controls">
          <button class="chase-btn" id="c-left">◀ LEFT [A]</button>
          <button class="chase-btn sprint" id="c-run">🏃‍♀️ RUN [SPACE]</button>
          <button class="chase-btn" id="c-right">RIGHT [D] ▶</button>
          <button class="chase-btn look" id="c-back">👀 LOOK BACK [SHIFT]</button>
        </div>
      </div>
    `);
    el.querySelector('#c-left').onclick = () => this.cb.onChaseSteer(-1);
    el.querySelector('#c-right').onclick = () => this.cb.onChaseSteer(1);
    el.querySelector('#c-run').onclick = () => this.cb.onChaseSprint();
    const backBtn = el.querySelector('#c-back');
    backBtn.onmousedown = () => this.cb.onChaseLookBack(true);
    backBtn.onmouseup = () => this.cb.onChaseLookBack(false);
    backBtn.onmouseleave = () => this.cb.onChaseLookBack(false);
    backBtn.ontouchstart = () => this.cb.onChaseLookBack(true);
    backBtn.ontouchend = () => this.cb.onChaseLookBack(false);
    this.root.appendChild(el);
  }

  updateChaseHUD(ch) {
    const pct = Math.min(100, (ch.distance / ch.goal) * 100);
    const goalFill = document.getElementById('ch-goal-fill');
    const dist = document.getElementById('ch-dist');
    const gapFill = document.getElementById('ch-gap-fill');
    const gap = document.getElementById('ch-gap');
    const stamFill = document.getElementById('ch-stam-fill');
    const stam = document.getElementById('ch-stam');
    const vig = document.getElementById('chase-vig');

    if (goalFill) goalFill.style.width = `${pct}%`;
    if (dist) dist.textContent = `${Math.floor(ch.distance)} / ${ch.goal}m`;
    const dangerPct = Math.min(100, Math.max(0, (1 - ch.monsterGap / 20) * 100));
    if (gapFill) gapFill.style.width = `${dangerPct}%`;
    if (gap) gap.textContent = `${Math.max(0, ch.monsterGap).toFixed(1)}m`;
    if (stamFill) stamFill.style.width = `${ch.stamina}%`;
    if (stam) stam.textContent = `${Math.floor(ch.stamina)}%`;
    if (vig) vig.style.opacity = `${Math.min(0.85, dangerPct / 100 * 0.9)}`;
  }

  /**
   * Dramatic non-graphic supernatural horror climax:
   * Shadowy monstrous jaws lunge over the horror face and snap shut into pitch black.
   */
  playMouthLungeSequence(onComplete) {
    this.clear();
    const overlay = this._el(`
      <div class="mouth-lunge-overlay">
        <img class="lunge-face" src="./assets/driver_horror.jpg" alt="" />
        <div class="jaw-top">
          <svg viewBox="0 0 1000 320" preserveAspectRatio="none">
            <path d="M0,0 L1000,0 L1000,190 L930,290 L860,195 L790,305 L720,190 L650,315 L580,195 L500,320 L420,195 L350,315 L280,190 L210,305 L140,195 L70,290 L0,190 Z" fill="#030205"/>
          </svg>
        </div>
        <div class="jaw-bottom">
          <svg viewBox="0 0 1000 320" preserveAspectRatio="none">
            <path d="M0,320 L1000,320 L1000,130 L930,30 L860,125 L790,15 L720,130 L650,5 L580,125 L500,0 L420,125 L350,5 L280,130 L210,15 L140,125 L70,30 L0,130 Z" fill="#030205"/>
          </svg>
        </div>
        <div class="lunge-text">CHOMP.</div>
      </div>
    `);
    this.root.appendChild(overlay);
    setTimeout(() => {
      overlay.classList.add('snap');
    }, 380);
    setTimeout(() => {
      overlay.classList.add('blackout');
    }, 640);
    setTimeout(() => {
      onComplete();
    }, 1250);
  }

  showEnding(ending, story, unlockedEndings = []) {
    this.clear();
    const isHorror = ending.tone === 'horror';
    const el = this._el(`
      <div class="ending-screen">
        <div class="ending-card">
          <div class="ending-code ${isHorror ? 'horror' : ''}">${ending.code} • ${ending.subtitle}</div>
          <h1 class="ending-title">${ending.title}</h1>
          <img class="ending-img" src="${ending.image}" alt="${ending.title}" />
          <div class="dialogue-te" style="font-size:1.05rem;">${ending.te}</div>
          <p style="font-size:0.9rem;line-height:1.62;color:#d0c9bd;max-width:600px;">${ending.en}</p>
          <div class="ending-stats">
            <span>CLUES: ${story.countClues()}/4</span>
            <span>AURA: ${story.stats.aura || 0}</span>
            <span>ESCAPE: ${story.stats.escapeOpportunity}</span>
            <span>ENDINGS: ${unlockedEndings.length}/4</span>
          </div>
          <div style="display:flex;gap:12px;margin-top:8px;">
            <button class="btn btn-primary btn-center" id="e-again">${ending.id === 'LOOP' ? 'Step Into Auto Again' : 'Play Again'}</button>
            <button class="btn btn-center" id="e-menu">Main Menu</button>
          </div>
        </div>
      </div>
    `);
    el.querySelector('#e-again').onclick = () => this.cb.onStartNew();
    el.querySelector('#e-menu').onclick = () => this.cb.onMainMenu();
    this.root.appendChild(el);
  }
}
