import { DIALOGUE_NODES } from '../data/dialogues.js';
import { ENDINGS } from '../data/endings.js';
import { SaveSystem } from './SaveSystem.js';

export class StoryManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.nodeId = 'ch1_greet';
    this.chapter = 1;
    this.stats = {
      trust: 0,
      suspicion: 0,
      driverInterest: 0,
      playerAwareness: 0,
      escapeOpportunity: 0,
      clues: 0,
      aura: 50,
    };
    this.memory = {};
    this.discoveredClues = {
      mirror: false,
      phone: false,
      note: false,
      door: false,
    };
    this.history = [];
    this.loopCount = SaveSystem.getLoopCount();
  }

  load(save) {
    if (!save) return false;
    this.nodeId = save.nodeId || 'ch1_greet';
    this.chapter = save.chapter || 1;
    this.stats = { ...this.stats, ...(save.stats || {}) };
    this.memory = { ...(save.memory || {}) };
    this.discoveredClues = { ...this.discoveredClues, ...(save.discoveredClues || {}) };
    this.history = save.history || [];
    return true;
  }

  toJSON() {
    return {
      nodeId: this.nodeId,
      chapter: this.chapter,
      stats: this.stats,
      memory: this.memory,
      discoveredClues: this.discoveredClues,
      history: this.history.slice(-24),
    };
  }

  getNode(id = this.nodeId) {
    const raw = DIALOGUE_NODES[id];
    if (!raw) return null;
    return {
      ...raw,
      id,
      teText: typeof raw.te === 'function' ? raw.te(this.memory) : raw.te,
      enText: typeof raw.en === 'function' ? raw.en(this.memory) : raw.en,
    };
  }

  applyEffects(effects = {}) {
    for (const [k, v] of Object.entries(effects)) {
      if (k in this.stats) this.stats[k] += v;
    }
  }

  discoverClue(clueId) {
    if (this.discoveredClues[clueId]) return false;
    this.discoveredClues[clueId] = true;
    this.stats.clues += 1;
    this.stats.playerAwareness += 1;
    if (clueId === 'door') this.stats.escapeOpportunity += 2;
    this.save();
    return true;
  }

  countClues() {
    return Object.values(this.discoveredClues).filter(Boolean).length;
  }

  recordLine(speaker, enText) {
    this.history.push({ speaker, text: enText, chapter: this.chapter });
  }

  choose(choice) {
    if (choice.effects) this.applyEffects(choice.effects);
    if (choice.memory) Object.assign(this.memory, choice.memory);
    if (choice.revealClue) this.discoverClue(choice.revealClue);

    if (choice.action === 'start_chase') {
      return { startChase: true, auraTag: choice.auraTag };
    }

    if (choice.action) {
      return { ending: this.resolveEnding(choice.action), mouthLunge: choice.action === 'ending_trapped_mouth' };
    }

    if (choice.next) {
      this.nodeId = choice.next;
      const nextNode = this.getNode(choice.next);
      if (nextNode) this.chapter = nextNode.chapter;
      this.save();
      return { nextNode, openPhone: !!choice.openPhone, auraTag: choice.auraTag };
    }
    return {};
  }

  advance() {
    const node = this.getNode();
    if (!node || !node.next) return null;
    this.nodeId = node.next;
    const nextNode = this.getNode(node.next);
    if (nextNode) this.chapter = nextNode.chapter;
    this.save();
    return nextNode;
  }

  resolveEnding(action) {
    const clues = this.countClues();
    const { escapeOpportunity, playerAwareness, trust } = this.stats;

    if (action === 'ending_secret_attempt') {
      if (clues >= 2 || playerAwareness >= 6) {
        return ENDINGS.SECRET;
      }
      if (escapeOpportunity >= 5) return ENDINGS.ESCAPE;
      return ENDINGS.LAST_RIDE;
    }

    if (action === 'ending_trapped_mouth') {
      return ENDINGS.LAST_RIDE;
    }

    if (action === 'ending_escape_attempt') {
      if (escapeOpportunity >= 4 || playerAwareness >= 5) {
        return ENDINGS.ESCAPE;
      }
      return ENDINGS.LAST_RIDE;
    }

    if (action === 'ending_loop_attempt') {
      if (trust >= 3 || clues < 2) {
        this.loopCount = SaveSystem.incrementLoopCount();
        return ENDINGS.LOOP;
      }
      return ENDINGS.LAST_RIDE;
    }

    return ENDINGS.LAST_RIDE;
  }

  getHorrorLevel() {
    switch (this.chapter) {
      case 1: return 0.0;
      case 2: return 0.08;
      case 3: return 0.34;
      case 4: return 0.68;
      case 5: return 0.96;
      default: return 0.0;
    }
  }

  save() {
    SaveSystem.saveProgress(this.toJSON());
  }
}
