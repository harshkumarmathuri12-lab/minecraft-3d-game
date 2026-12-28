import './styles/main.css';
import { Game } from './core/Game.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const game = new Game(canvas, uiRoot);

// Expose minimal read-only debug handle on window for diagnostics
window.__TERRAFORGE__ = game;
