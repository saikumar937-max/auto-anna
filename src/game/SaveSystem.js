const SAVE_KEY = 'the_last_auto_save_v1';
const SETTINGS_KEY = 'the_last_auto_settings_v1';
const LOOP_KEY = 'the_last_auto_loop_count_v1';
const ENDINGS_KEY = 'the_last_auto_endings_v1';

export const DEFAULT_SETTINGS = {
  settingsVersion: 2,
  quality: 'high', // 'low' | 'medium' | 'high'
  motionBlur: true,
  filmGrain: true,
  subtitles: 'bilingual', // 'bilingual' | 'english'
  masterVolume: 0.85,
  ambienceVolume: 0.8,
  sfxVolume: 0.9,
  voiceEnabled: true,
  showFps: false,
};

export class SaveSystem {
  static loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      // Upgrade older saved defaults directly to High graphics
      if (!parsed.settingsVersion || parsed.settingsVersion < 2) {
        parsed.quality = 'high';
        parsed.settingsVersion = 2;
      }
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  static saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }

  static hasSave() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
  }

  static saveProgress(data) {
    try {
      const payload = {
        ...data,
        savedAt: Date.now(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  static loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  static clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
  }

  static getLoopCount() {
    try {
      const val = parseInt(localStorage.getItem(LOOP_KEY) || '46', 10);
      return Number.isFinite(val) ? val : 46;
    } catch {
      return 46;
    }
  }

  static incrementLoopCount() {
    const next = this.getLoopCount() + 1;
    try {
      localStorage.setItem(LOOP_KEY, String(next));
    } catch {
      // ignore
    }
    return next;
  }

  static getUnlockedEndings() {
    try {
      const raw = localStorage.getItem(ENDINGS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  static unlockEnding(id) {
    if (!id) return this.getUnlockedEndings();
    const list = new Set(this.getUnlockedEndings());
    list.add(id);
    const out = Array.from(list);
    try {
      localStorage.setItem(ENDINGS_KEY, JSON.stringify(out));
    } catch {
      // ignore
    }
    return out;
  }
}
