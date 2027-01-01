import './style.css';
import { GameEngine } from './game/GameEngine.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-layer');
  if (!canvas || !uiRoot) return;
  window.__THE_LAST_AUTO__ = new GameEngine(canvas, uiRoot);
});
