// App.jsx
// Everything for Ctudy except PixiJS rendering: React bootstrap, Zustand store,
// IndexedDB persistence, all components, routing, and styles.

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import ReactDOM from 'react-dom/client';
import { create } from 'zustand';
import { openDB } from 'idb';
import * as PIXI from 'pixi.js';
import {
  TILE_W,
  TILE_H,
  gridToScreen,
  screenToGrid,
  CATALOG,
  getCatalogItem,
  getTerrainId,
  getTerrainRotation,
  UNBUILDABLE_TERRAIN,
  preloadSprites,
  getTexture,
  renderWorld,
  renderGhost,
  CameraController,
} from './city.js';

// ============================================================================
// Styles
// ============================================================================

const STYLE = `
:root {
  --bg-dark: #0e0e12;
  --bg-card: #1a1a22;
  --bg-surface: #22222e;
  --bg-elevated: #2a2a38;
  --text-primary: #e8e6f0;
  --text-secondary: #9896a8;
  --text-muted: #5e5c6e;
  --accent: #b8860b;
  --accent-light: #daa520;
  --accent-glow: rgba(184, 134, 11, 0.25);
  --success: #4ecdc4;
  --danger: #ff6b6b;
  --border: #2e2e3e;
  --nav-height: 64px;
  --font-display: 'Cinzel', serif;
  --font-body: 'Nunito', sans-serif;
}
* { box-sizing: border-box; }
html, body, #root { margin: 0; padding: 0; height: 100%; width: 100%; }
body { background: var(--bg-dark); color: var(--text-primary); font-family: var(--font-body); overflow: hidden; }
button { font-family: var(--font-body); cursor: pointer; border: none; outline: none; background: none; color: inherit; }
input, select, textarea { font-family: var(--font-body); background: var(--bg-surface); color: var(--text-primary); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; outline: none; }
input:focus, select:focus, textarea:focus { border-color: var(--accent); }
h1, h2, h3, h4 { font-family: var(--font-display); font-weight: 600; margin: 0; color: var(--text-primary); letter-spacing: 0.02em; }

.app-root {
  position: fixed; inset: 0;
  display: flex; flex-direction: column;
  background: var(--bg-dark);
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}
.page { flex: 1; overflow-y: auto; position: relative; padding-bottom: var(--nav-height); -webkit-overflow-scrolling: touch; }
.page.no-scroll { overflow: hidden; padding-bottom: 0; }

/* Bottom nav */
.bottom-nav {
  position: fixed;
  left: 0; right: 0;
  bottom: 0;
  height: calc(var(--nav-height) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  display: flex; align-items: stretch;
  background: rgba(14, 14, 18, 0.92);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-top: 1px solid var(--border);
  z-index: 100;
}
.nav-btn {
  flex: 1;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 3px;
  color: var(--text-muted);
  font-size: 10px; font-weight: 600; letter-spacing: 0.05em;
  text-transform: uppercase;
  transition: color 0.15s;
}
.nav-btn.active { color: var(--accent-light); }
.nav-btn svg { display: block; }

/* Header bar on city view */
.city-header {
  position: absolute; top: 0; left: 0; right: 0; z-index: 10;
  padding: 14px 16px;
  display: flex; justify-content: space-between; align-items: center;
  pointer-events: none;
}
.city-header > * { pointer-events: auto; }
.points-pill {
  display: flex; align-items: center; gap: 8px;
  background: rgba(26, 26, 34, 0.9);
  backdrop-filter: blur(12px);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 8px 16px 8px 10px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.4), 0 0 0 1px var(--accent-glow);
}
.points-pill .coin {
  width: 22px; height: 22px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, var(--accent-light), var(--accent) 70%);
  box-shadow: 0 0 10px var(--accent-glow);
  display: flex; align-items: center; justify-content: center;
  font-family: var(--font-display); font-weight: 700; font-size: 13px;
  color: #2a1a00;
}
.points-pill .value { font-family: var(--font-display); font-weight: 600; font-size: 16px; }

.streak-pill {
  display: flex; align-items: center; gap: 6px;
  background: rgba(26, 26, 34, 0.9);
  backdrop-filter: blur(12px);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 13px; font-weight: 600;
}

/* Canvas wrapper */
.city-canvas-wrap {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse 80% 50% at 50% 20%, rgba(184, 134, 11, 0.08), transparent 70%),
    radial-gradient(ellipse at 30% 80%, #14141c 0%, #0e0e12 60%);
}
.city-canvas-wrap canvas { display: block; width: 100%; height: 100%; touch-action: none; }

/* Shop button */
.shop-fab {
  position: absolute; right: 16px; bottom: calc(var(--nav-height) + env(safe-area-inset-bottom) + 80px);
  width: 56px; height: 56px; border-radius: 50%;
  background: linear-gradient(135deg, var(--accent-light), var(--accent));
  color: #1a1100;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 6px 20px rgba(184, 134, 11, 0.5), 0 2px 6px rgba(0,0,0,0.6);
  font-size: 26px;
  z-index: 20;
  transition: transform 0.15s;
}
.shop-fab:active { transform: scale(0.94); }

/* Inventory bar */
.inventory-bar {
  position: absolute; left: 0; right: 0;
  bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
  padding: 10px 12px;
  display: flex; gap: 8px; overflow-x: auto;
  background: linear-gradient(to top, rgba(14,14,18,0.92), rgba(14,14,18,0));
  scrollbar-width: none;
  z-index: 15;
}
.inventory-bar::-webkit-scrollbar { display: none; }
.inv-item {
  flex: 0 0 auto;
  width: 64px; height: 64px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 10px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  position: relative;
  padding: 4px;
  transition: border-color 0.15s, transform 0.1s;
}
.inv-item:active { transform: scale(0.95); }
.inv-item.selected { border-color: var(--accent-light); box-shadow: 0 0 0 2px var(--accent-glow); }
.inv-item .count-badge {
  position: absolute; top: -4px; right: -4px;
  min-width: 20px; height: 20px;
  background: var(--accent); color: #1a1100;
  border-radius: 999px; font-size: 11px; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  padding: 0 5px;
  border: 2px solid var(--bg-dark);
}
.inv-item-name { font-size: 9px; color: var(--text-secondary); text-align: center; line-height: 1; margin-top: 2px; }

/* Placement overlay controls */
.placement-controls {
  position: absolute; left: 50%; transform: translateX(-50%);
  bottom: calc(var(--nav-height) + env(safe-area-inset-bottom) + 90px);
  display: flex; gap: 10px;
  background: rgba(26,26,34,0.95);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 8px;
  box-shadow: 0 8px 24px rgba(0,0,0,0.6);
  z-index: 25;
}
.placement-controls button {
  padding: 10px 14px;
  font-weight: 600; font-size: 13px;
  border-radius: 8px;
  background: var(--bg-surface);
  color: var(--text-primary);
}
.placement-controls button.primary { background: var(--accent); color: #1a1100; }
.placement-controls button.danger { background: var(--bg-surface); color: var(--danger); }

/* Shop panel */
.shop-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 200;
  display: flex; justify-content: flex-end;
  animation: fade 0.15s ease;
}
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
.shop-panel {
  width: min(420px, 92vw);
  background: var(--bg-card);
  height: 100%;
  overflow-y: auto;
  border-left: 1px solid var(--border);
  box-shadow: -12px 0 40px rgba(0,0,0,0.6);
  animation: slideIn 0.25s cubic-bezier(.2,.9,.3,1);
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
}
@keyframes slideIn { from { transform: translateX(100%); } to { transform: translateX(0); } }
.shop-header { position: sticky; top: 0; background: var(--bg-card); padding: 16px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); z-index: 2; }
.shop-tier-heading { font-family: var(--font-display); color: var(--accent-light); font-size: 14px; letter-spacing: 0.15em; text-transform: uppercase; padding: 18px 16px 10px; }
.shop-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; padding: 0 12px 14px; }
.shop-card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px;
  display: flex; flex-direction: column;
  gap: 6px;
}
.shop-card .preview { height: 100px; background: radial-gradient(ellipse at center, #1a2a1a, #0e1410); border-radius: 8px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.shop-card .name { font-family: var(--font-display); font-size: 14px; }
.shop-card .desc { font-size: 11px; color: var(--text-muted); line-height: 1.3; min-height: 28px; }
.shop-card .buy-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 2px; }
.shop-card .cost { font-weight: 700; color: var(--accent-light); font-size: 13px; }
.shop-card button {
  padding: 6px 10px; border-radius: 6px; font-weight: 700; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase;
  background: var(--accent); color: #1a1100;
}
.shop-card button:disabled { background: var(--bg-elevated); color: var(--text-muted); cursor: not-allowed; }
.shop-card .owned-tag { font-size: 10px; color: var(--success); font-weight: 700; }

/* Shop kind tabs (Land / Buildings / Roofs) */
.shop-tabs { display: flex; gap: 4px; padding: 12px 16px 4px; background: var(--bg-card); position: sticky; top: 62px; z-index: 1; }
.shop-tabs button { flex: 1; padding: 9px 8px; border-radius: 8px; font-weight: 700; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-muted); background: var(--bg-surface); border: 1px solid var(--border); }
.shop-tabs button.active { color: var(--accent-light); border-color: var(--accent); background: rgba(184,134,11,0.1); }

/* Cell pickup / sell sheet (appears when tapping a placed tile) */
.cell-sheet-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 250; display: flex; align-items: flex-end; justify-content: center; animation: fade 0.15s ease; padding-bottom: calc(var(--nav-height) + env(safe-area-inset-bottom)); }
.cell-sheet { width: min(440px, 94vw); background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; margin: 16px; box-shadow: 0 16px 48px rgba(0,0,0,0.7); animation: sheetUp 0.2s cubic-bezier(.2,.9,.3,1); overflow: hidden; }
@keyframes sheetUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
.cell-sheet-head { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; border-bottom: 1px solid var(--border); }
.cell-sheet-head h3 { font-size: 14px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--accent-light); }
.cell-sheet-close { font-size: 24px; color: var(--text-muted); padding: 0 6px; }
.cell-sheet-row { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--border); }
.cell-sheet-row:last-child { border-bottom: none; }
.cell-sheet-row-info { flex: 1; min-width: 0; }
.cell-sheet-row-info .name { font-weight: 700; font-size: 14px; }
.cell-sheet-row-info .kind { font-size: 11px; color: var(--text-muted); letter-spacing: 0.08em; text-transform: uppercase; }
.cell-sheet-row-actions { display: flex; gap: 6px; }
.cell-sheet-row-actions button { padding: 8px 10px; border-radius: 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
.cell-sheet-row-actions button.ghost { background: var(--bg-surface); border: 1px solid var(--border); color: var(--text-primary); }
.cell-sheet-row-actions button.sell { background: var(--accent); color: #1a1100; }
.cell-sheet-row-actions button:disabled { opacity: 0.4; cursor: not-allowed; }

/* Study page */
.study-page { padding: 20px 16px 24px; }
.mode-tabs { display: flex; gap: 6px; background: var(--bg-card); padding: 4px; border-radius: 10px; margin-bottom: 18px; }
.mode-tabs button { flex: 1; padding: 10px; border-radius: 7px; font-weight: 600; font-size: 12px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }
.mode-tabs button.active { background: var(--bg-elevated); color: var(--text-primary); box-shadow: 0 0 0 1px var(--accent-glow); }

.field { margin-bottom: 14px; }
.field label { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted); margin-bottom: 6px; font-weight: 700; }
.field input, .field select, .field textarea { width: 100%; }

.subject-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.subject-chips button { padding: 8px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--bg-surface); border: 1px solid var(--border); color: var(--text-secondary); }
.subject-chips button.active { border-color: transparent; color: #0e0e12; }

.timer-big {
  margin: 24px 0;
  text-align: center;
  padding: 30px 20px;
  background:
    radial-gradient(ellipse at 50% 30%, rgba(184,134,11,0.12), transparent 70%),
    var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 20px;
}
.timer-big .phase-label { font-family: var(--font-display); font-size: 13px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent-light); margin-bottom: 4px; }
.timer-big .time-display { font-family: var(--font-display); font-size: 64px; font-weight: 600; color: var(--text-primary); letter-spacing: 0.03em; line-height: 1; }
.timer-big .sub { color: var(--text-muted); font-size: 12px; margin-top: 8px; }

.big-btn { display: block; width: 100%; padding: 16px; border-radius: 12px; font-family: var(--font-display); font-size: 15px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; background: linear-gradient(135deg, var(--accent-light), var(--accent)); color: #1a1100; box-shadow: 0 4px 16px var(--accent-glow); }
.big-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.ghost-btn { display: block; width: 100%; padding: 14px; border-radius: 12px; background: var(--bg-surface); border: 1px solid var(--border); color: var(--text-primary); font-weight: 600; }
.danger-btn { display: block; width: 100%; padding: 14px; border-radius: 12px; background: var(--bg-surface); border: 1px solid var(--danger); color: var(--danger); font-weight: 600; }

.row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

/* Session complete modal */
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 300; display: flex; align-items: center; justify-content: center; padding: 20px; animation: fade 0.15s; }
.modal { background: var(--bg-card); border: 1px solid var(--border); border-radius: 20px; padding: 28px; max-width: 360px; width: 100%; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.8); }
.modal h2 { font-family: var(--font-display); font-size: 22px; color: var(--accent-light); margin-bottom: 8px; }
.modal .earned { font-family: var(--font-display); font-size: 48px; font-weight: 700; color: var(--text-primary); margin: 16px 0 6px; }
.modal .earned-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: var(--text-muted); }
.modal .break-info { background: var(--bg-surface); border-radius: 10px; padding: 10px 14px; margin: 14px 0; font-size: 13px; color: var(--text-secondary); }

/* History */
.list-page { padding: 16px; }
.page-title { font-family: var(--font-display); font-size: 24px; padding: 12px 4px 16px; }

.session-card {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 14px;
  background: var(--bg-card); border: 1px solid var(--border);
  border-radius: 12px;
  margin-bottom: 10px;
}
.session-card .dot { width: 10px; height: 10px; border-radius: 50%; flex: 0 0 auto; box-shadow: 0 0 8px currentColor; }
.session-card .main { flex: 1; min-width: 0; }
.session-card .main .top { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
.session-card .subject-name { font-weight: 700; font-size: 14px; }
.session-card .time-meta { font-size: 11px; color: var(--text-muted); }
.session-card .task-note { font-size: 12px; color: var(--text-secondary); font-style: italic; }
.session-card .earned { font-family: var(--font-display); color: var(--accent-light); font-weight: 600; font-size: 14px; white-space: nowrap; }

.empty-state { text-align: center; padding: 60px 20px; color: var(--text-muted); }
.empty-state .icon { font-size: 42px; margin-bottom: 10px; }

/* Stats */
.stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; }
.stat-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 16px; }
.stat-card .label { font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--text-muted); font-weight: 700; margin-bottom: 6px; }
.stat-card .value { font-family: var(--font-display); font-size: 24px; font-weight: 600; color: var(--text-primary); }
.stat-card .sub { font-size: 11px; color: var(--text-secondary); margin-top: 2px; }

.breakdown { background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 16px; }
.breakdown h3 { font-size: 14px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--text-muted); margin-bottom: 14px; }
.breakdown .bar-row { margin-bottom: 10px; }
.breakdown .bar-row .top { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; }
.breakdown .bar-row .bar-bg { height: 10px; background: var(--bg-surface); border-radius: 5px; overflow: hidden; }
.breakdown .bar-row .bar-fill { height: 100%; border-radius: 5px; transition: width 0.3s; }

/* Settings */
.settings-page { padding: 16px; }
.settings-group { background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 14px; margin-bottom: 14px; }
.settings-group h3 { font-size: 13px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--accent-light); margin-bottom: 12px; }
.settings-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--border); }
.settings-row:last-child { border-bottom: none; }
.settings-row label { font-size: 14px; color: var(--text-primary); }
.settings-row input, .settings-row select { width: 100px; text-align: right; padding: 6px 10px; }
.settings-row.stack { flex-direction: column; align-items: stretch; gap: 8px; }
.toggle { width: 44px; height: 26px; border-radius: 13px; background: var(--bg-surface); position: relative; border: 1px solid var(--border); transition: background 0.15s; }
.toggle.on { background: var(--accent); }
.toggle .knob { position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: var(--text-primary); transition: left 0.15s; }
.toggle.on .knob { left: 20px; background: #1a1100; }

.subject-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--border); }
.subject-row:last-child { border-bottom: none; }
.subject-row .dot { width: 14px; height: 14px; border-radius: 50%; }
.subject-row .name { flex: 1; font-size: 14px; }
.subject-row button { color: var(--danger); font-size: 18px; padding: 4px 8px; }

.add-subject-row { display: flex; gap: 6px; margin-top: 10px; }
.add-subject-row input { flex: 1; }
.add-subject-row .color-swatch { width: 44px; height: 44px; border-radius: 8px; border: 1px solid var(--border); padding: 0; overflow: hidden; position: relative; }
.add-subject-row .color-swatch input { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: none; cursor: pointer; opacity: 0; }
.add-subject-row .color-swatch-visual { position: absolute; inset: 0; border-radius: 8px; }
.add-subject-row button.add { background: var(--accent); color: #1a1100; padding: 0 16px; border-radius: 8px; font-weight: 700; }

/* Toast */
.toast { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(var(--nav-height) + env(safe-area-inset-bottom) + 20px); background: var(--bg-elevated); border: 1px solid var(--accent); color: var(--text-primary); padding: 10px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; z-index: 400; animation: toastIn 0.2s; box-shadow: 0 4px 16px rgba(0,0,0,0.6); }
@keyframes toastIn { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }

/* Scrollbars */
.page::-webkit-scrollbar, .shop-panel::-webkit-scrollbar { width: 6px; }
.page::-webkit-scrollbar-thumb, .shop-panel::-webkit-scrollbar-thumb { background: var(--bg-elevated); border-radius: 3px; }
`;

// ============================================================================
// Constants and helpers
// ============================================================================

const DB_NAME = 'ctudy-db';
const DB_VERSION = 2;

const DEFAULT_SUBJECTS = [
  { id: 's_biology',   name: 'Biology',       color: '#4ecdc4' },
  { id: 's_geography', name: 'Geography',     color: '#8fbc8f' },
  { id: 's_ephe',      name: 'Physiology',    color: '#ff6b6b' },
  { id: 's_general',   name: 'General Study', color: '#b8860b' },
];

const SUBJECT_COLOR_PALETTE = [
  '#4ecdc4', '#ff6b6b', '#b8860b', '#8fbc8f', '#daa520',
  '#ff8b94', '#6f9eff', '#ffd56b', '#c78bff', '#5bd4a6',
];

function todayISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayISO(isoStr) {
  const d = new Date(isoStr + 'T00:00:00');
  d.setDate(d.getDate() - 1);
  return todayISO(d);
}

function formatSeconds(s) {
  s = Math.max(0, Math.floor(s));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatMinutes(totalSec) {
  const m = Math.floor(totalSec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}

function formatDateTime(ts) {
  const d = new Date(ts);
  const today = todayISO();
  const yest = yesterdayISO(today);
  const day = todayISO(d);
  const hhmm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (day === today) return `Today, ${hhmm}`;
  if (day === yest) return `Yesterday, ${hhmm}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${hhmm}`;
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================================
// IndexedDB persistence
// ============================================================================

let dbPromise = null;
function getDB() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (!db.objectStoreNames.contains('gameState')) {
          db.createObjectStore('gameState');
        }
        if (!db.objectStoreNames.contains('sessions')) {
          const s = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
          s.createIndex('byDate', 'date');
        }
        if (!db.objectStoreNames.contains('subjects')) {
          db.createObjectStore('subjects', { keyPath: 'id' });
        }
        // v1 -> v2: the city state shape changed from placedBuildings/inventory
        // of old building IDs to new terrain/structures/inventory of Kenney
        // catalog IDs. Wipe the old city state but keep sessions/subjects.
        if (oldVersion && oldVersion < 2) {
          try { db.transaction('gameState', 'readwrite').objectStore('gameState').clear(); } catch (e) {}
        }
      },
    });
  }
  return dbPromise;
}

async function dbGet(store, key) {
  const db = await getDB();
  return db.get(store, key);
}
async function dbPut(store, value, key) {
  const db = await getDB();
  return db.put(store, value, key);
}
async function dbGetAll(store) {
  const db = await getDB();
  return db.getAll(store);
}
async function dbDelete(store, key) {
  const db = await getDB();
  return db.delete(store, key);
}
async function dbAdd(store, value) {
  const db = await getDB();
  return db.add(store, value);
}

// Persist a slice of the store as a single gameState blob. Sessions and subjects
// live in their own object stores.
async function persistGameState(state) {
  try {
    const payload = {
      points: state.points,
      totalPointsEarned: state.totalPointsEarned,
      totalPointsSpent: state.totalPointsSpent,
      streakDays: state.streakDays,
      lastStudyDate: state.lastStudyDate,
      todayMinutes: state.todayMinutes,
      todayDate: state.todayDate,
      terrain: state.terrain,
      structures: state.structures,
      inventory: state.inventory,
      settings: state.settings,
      activeSession: state.activeSession,
      cityInitialized: state.cityInitialized,
    };
    await dbPut('gameState', payload, 'state');
  } catch (e) {
    console.error('persistGameState failed', e);
  }
}

// ============================================================================
// Zustand store
// ============================================================================

const useStore = create((set, get) => ({
  // Economy
  points: 0,
  totalPointsEarned: 0,
  totalPointsSpent: 0,

  // Streak
  streakDays: 0,
  lastStudyDate: null,
  todayMinutes: 0,
  todayDate: '',

  // Content
  sessions: [],
  subjects: [],

  // City — sparse tile maps keyed by "gx,gy"
  //  terrain:    { "gx,gy": terrainId }
  //  structures: { "gx,gy": { id, rotation: 'N'|'E'|'S'|'W', roofId?: string } }
  //  inventory:  [catalogItemId, ...]  (owned but not yet placed)
  terrain: {},
  structures: {},
  inventory: [],
  cityInitialized: false, // flipped true once the starter island is seeded

  // Settings
  settings: {
    dailyGoalMinutes: 120,
    defaultSessionType: 'pomodoro',
    pomodoroWork: 25,
    pomodoroBreak: 5,
    pomodoroLongBreak: 15,
    pomodoroRounds: 4,
    notifications: true,
  },

  // Active session
  activeSession: null,

  // UI — placement state
  // placingItem: id of the catalog item being placed (null if idle)
  // placingRotation: 'N'|'E'|'S'|'W'
  // continuous: when true, placing an item does not cancel placement mode if
  // the player still owns more of that item in inventory.
  shopOpen: false,
  placingItem: null,
  placingRotation: 'N',
  continuous: true,

  initialized: false,
  toast: null,

  // --------------------------------------------------------------------------
  init: async () => {
    try {
      const stateBlob = await dbGet('gameState', 'state');
      const sessions = (await dbGetAll('sessions')) || [];
      let subjects = (await dbGetAll('subjects')) || [];

      if (subjects.length === 0) {
        for (const s of DEFAULT_SUBJECTS) await dbPut('subjects', s);
        subjects = DEFAULT_SUBJECTS.slice();
      }

      const today = todayISO();
      let patch = {
        subjects,
        sessions: sessions.sort((a, b) => b.completedAt - a.completedAt),
        initialized: true,
      };

      if (stateBlob) {
        patch = { ...patch, ...stateBlob };
        if (stateBlob.todayDate !== today) {
          patch.todayMinutes = 0;
          patch.todayDate = today;
          if (stateBlob.lastStudyDate && stateBlob.lastStudyDate !== today && stateBlob.lastStudyDate !== yesterdayISO(today)) {
            patch.streakDays = 0;
          }
        }
      } else {
        patch.todayDate = today;
      }

      // First-run city seeding: a blank 3x3 grass island centered at the origin.
      // Runs when there's no saved city state (cityInitialized is falsy).
      if (!patch.cityInitialized) {
        const terrain = {};
        for (let gx = -1; gx <= 1; gx++) {
          for (let gy = -1; gy <= 1; gy++) {
            terrain[`${gx},${gy}`] = 'grass_block';
          }
        }
        patch.terrain = terrain;
        patch.structures = {};
        patch.inventory = [];
        patch.cityInitialized = true;
      }

      set(patch);
      await persistGameState({ ...get(), ...patch });
    } catch (e) {
      console.error('init failed', e);
      set({ initialized: true });
    }
  },

  // --------------------------------------------------------------------------
  completeSession: async ({ subjectId, taskNote, type, focusSeconds, completedFullPomodoro }) => {
    const state = get();
    const today = todayISO();
    const focusMin = focusSeconds / 60;

    let { streakDays, lastStudyDate, todayMinutes, todayDate } = state;
    if (todayDate !== today) {
      todayMinutes = 0;
      todayDate = today;
    }

    const prevToday = todayMinutes;
    const prevGoalHit = prevToday >= state.settings.dailyGoalMinutes;
    todayMinutes = prevToday + focusMin;
    const newGoalHit = todayMinutes >= state.settings.dailyGoalMinutes;

    if (lastStudyDate !== today) {
      if (lastStudyDate === yesterdayISO(today)) {
        streakDays = streakDays + 1;
      } else {
        streakDays = 1;
      }
      lastStudyDate = today;
    } else if (streakDays === 0) {
      streakDays = 1;
    }

    const streakBonus = Math.min(0.5, streakDays * 0.1);
    const pomodoroBonus = completedFullPomodoro ? 0.15 : 0;
    const basePts = focusMin * 10;
    let earned = basePts * (1 + streakBonus + pomodoroBonus);
    if (!prevGoalHit && newGoalHit) earned += 100;
    earned = Math.round(earned);

    const session = {
      subjectId: subjectId || null,
      taskNote: taskNote || '',
      type,
      focusSeconds: Math.round(focusSeconds),
      completedAt: Date.now(),
      date: today,
      pointsEarned: earned,
      completedFullPomodoro: !!completedFullPomodoro,
      streakBonusApplied: streakBonus,
      pomodoroBonusApplied: pomodoroBonus,
      goalBonusApplied: !prevGoalHit && newGoalHit ? 100 : 0,
    };

    try {
      const id = await dbAdd('sessions', session);
      session.id = id;
    } catch (e) {
      console.error('session save failed', e);
      session.id = uid('sess');
    }

    const newPoints = state.points + earned;
    const newTotalEarned = state.totalPointsEarned + earned;

    const patch = {
      points: newPoints,
      totalPointsEarned: newTotalEarned,
      streakDays,
      lastStudyDate,
      todayMinutes,
      todayDate,
      sessions: [session, ...state.sessions],
      activeSession: null,
    };

    set(patch);
    await persistGameState({ ...get() });
    return { earned, hitGoal: !prevGoalHit && newGoalHit, streakDays, session };
  },

  // --------------------------------------------------------------------------
  addSubject: async (name, color) => {
    const sub = { id: uid('subj'), name: name.trim(), color };
    await dbPut('subjects', sub);
    set({ subjects: [...get().subjects, sub] });
  },

  removeSubject: async (id) => {
    await dbDelete('subjects', id);
    set({ subjects: get().subjects.filter((s) => s.id !== id) });
  },

  // --------------------------------------------------------------------------
  // Shop purchase: drops the bought item into inventory. Placement is separate.
  purchaseItem: async (itemId) => {
    const state = get();
    const item = getCatalogItem(itemId);
    if (!item) return false;
    if (state.points < item.cost) return false;
    const patch = {
      points: state.points - item.cost,
      totalPointsSpent: state.totalPointsSpent + item.cost,
      inventory: [...state.inventory, itemId],
      toast: `Acquired ${item.name}`,
    };
    set(patch);
    await persistGameState({ ...get() });
    setTimeout(() => { if (get().toast === patch.toast) set({ toast: null }); }, 1800);
    return true;
  },

  // --------------------------------------------------------------------------
  // Placement validation: returns null if placement at (gx, gy) is OK, else an
  // error string. Each cell has:
  //   terrain: one terrainId
  //   structures: { stack: [ { id, rotation }, ... ], roofId? }
  //
  // Rules:
  //   terrain: tile must be empty AND adjacent to an existing terrain tile.
  //     Exception: first terrain ever placed is fine anywhere.
  //   structure / decor: tile has buildable terrain AND its stack is empty.
  //   towerBase: same as structure (starts a stack).
  //   towerTop: tile has a towerBase as its most recent stack element (so you
  //     can also put a castle_towerCenter between base and top, either order
  //     works as long as the top comes last).
  //   roof: tile has at least one stack element and no existing roof.
  validatePlacement: (itemId, gx, gy) => {
    const state = get();
    const item = getCatalogItem(itemId);
    if (!item) return 'Unknown item';
    const key = `${gx},${gy}`;

    if (item.kind === 'terrain') {
      if (state.terrain[key]) return 'Tile already claimed';
      const existingCount = Object.keys(state.terrain).length;
      if (existingCount === 0) return null;
      const neighbors = [[1,0],[-1,0],[0,1],[0,-1]];
      const adjacent = neighbors.some(([dx, dy]) => state.terrain[`${gx + dx},${gy + dy}`]);
      if (!adjacent) return 'Must be next to existing land';
      return null;
    }

    const t = state.terrain[key];
    const sd = state.structures[key];

    if (item.kind === 'structure' || item.kind === 'decor' || item.kind === 'towerBase') {
      if (!t) return 'No land here';
      if (UNBUILDABLE_TERRAIN.has(getTerrainId(t))) return 'Cannot build on water';
      // Special case: standalone castle towers (castle_tower, castle_towerBeige,
      // castle_towerBrown, castle_towerGreen, castle_towerPurple, castle_towerCenter)
      // can ALSO stack on top of a towerBase as a middle layer. This lets the
      // player build tall towers: Base -> Tower -> Top.
      const isStackableTower = itemId.startsWith('castle_tower') &&
        !itemId.endsWith('Base') && !itemId.endsWith('Top');
      if (sd && sd.stack && sd.stack.length > 0) {
        if (isStackableTower) {
          if (sd.roofId) return 'Remove the roof first';
          const last = sd.stack[sd.stack.length - 1];
          const lastItem = getCatalogItem(last.id);
          // Can stack onto a towerBase, or onto another stackable tower (so
          // you can make 3+ middle layers for really tall spires).
          const lastIsStackable = lastItem && (
            lastItem.kind === 'towerBase' ||
            (last.id.startsWith('castle_tower') &&
              !last.id.endsWith('Base') && !last.id.endsWith('Top'))
          );
          if (!lastIsStackable) return 'Can only stack towers on a tower base';
          return null;
        }
        return 'Tile already has a structure';
      }
      return null;
    }

    if (item.kind === 'towerTop') {
      if (!sd || !sd.stack || sd.stack.length === 0) return 'Need a tower base';
      if (sd.roofId) return 'Remove the roof first';
      const last = sd.stack[sd.stack.length - 1];
      const lastItem = getCatalogItem(last.id);
      // Can top a towerBase, or an already-stacked tower (so Base + Tower + Top works)
      const lastIsTowerOrBase = lastItem && (
        lastItem.kind === 'towerBase' ||
        (last.id.startsWith('castle_tower') &&
          !last.id.endsWith('Base') && !last.id.endsWith('Top'))
      );
      if (!lastIsTowerOrBase) {
        return 'Can only top a tower';
      }
      return null;
    }

    if (item.kind === 'roof') {
      if (!sd || !sd.stack || sd.stack.length === 0) return 'Nothing to roof';
      if (sd.roofId) return 'Already has a roof';
      return null;
    }

    return 'Unknown kind';
  },

  // --------------------------------------------------------------------------
  placeItem: async (itemId, gx, gy) => {
    const state = get();
    const err = state.validatePlacement(itemId, gx, gy);
    if (err) {
      set({ toast: err });
      setTimeout(() => { if (get().toast === err) set({ toast: null }); }, 1400);
      return false;
    }
    const invIdx = state.inventory.indexOf(itemId);
    if (invIdx === -1) {
      set({ toast: 'Not in inventory', placingItem: null });
      return false;
    }
    const newInv = state.inventory.slice();
    newInv.splice(invIdx, 1);

    const item = getCatalogItem(itemId);
    const key = `${gx},${gy}`;
    let terrain = state.terrain;
    let structures = state.structures;

    if (item.kind === 'terrain') {
      // Store rotation alongside the id so terrain tiles like rivers, paths,
      // and corners render in the orientation the player chose.
      const rot = state.placingRotation || 'N';
      terrain = { ...terrain, [key]: rot === 'N' ? itemId : { id: itemId, rotation: rot } };
    } else if (item.kind === 'roof') {
      const existing = structures[key] || { stack: [] };
      structures = { ...structures, [key]: { ...existing, roofId: itemId } };
    } else {
      // structure, decor, towerBase, towerTop — all append to the stack.
      const existing = structures[key] || { stack: [] };
      const layer = { id: itemId, rotation: state.placingRotation || 'N' };
      structures = {
        ...structures,
        [key]: { ...existing, stack: [...existing.stack, layer] },
      };
    }

    const stillHas = newInv.includes(itemId);
    const nextPlacing = (state.continuous && stillHas) ? itemId : null;

    set({
      inventory: newInv,
      terrain,
      structures,
      placingItem: nextPlacing,
      placingRotation: nextPlacing ? state.placingRotation : 'N',
    });
    await persistGameState({ ...get() });
    return true;
  },

  // --------------------------------------------------------------------------
  // Pick up a layer at a cell. Pickup order (top-down):
  //   1. roof (if present)
  //   2. top stack layer
  //   3. terrain (only if stack is empty)
  // Caller can force `layer: 'roof' | 'stackTop' | 'terrain'`.
  pickupAt: async (gx, gy, { layer = 'auto' } = {}) => {
    const state = get();
    const key = `${gx},${gy}`;
    const sd = state.structures[key];
    const te = state.terrain[key];

    let target = layer;
    if (target === 'auto') {
      if (sd && sd.roofId) target = 'roof';
      else if (sd && sd.stack && sd.stack.length > 0) target = 'stackTop';
      else if (te) target = 'terrain';
      else return false;
    }

    if (target === 'roof' && sd && sd.roofId) {
      const { roofId, ...rest } = sd;
      const structures = { ...state.structures, [key]: rest };
      set({ structures, inventory: [...state.inventory, roofId] });
      await persistGameState({ ...get() });
      return true;
    }
    if (target === 'stackTop' && sd && sd.stack && sd.stack.length > 0) {
      const newStack = sd.stack.slice(0, -1);
      const popped = sd.stack[sd.stack.length - 1];
      let structures;
      if (newStack.length === 0 && !sd.roofId) {
        structures = { ...state.structures };
        delete structures[key];
      } else {
        structures = { ...state.structures, [key]: { ...sd, stack: newStack } };
      }
      set({ structures, inventory: [...state.inventory, popped.id] });
      await persistGameState({ ...get() });
      return true;
    }
    if (target === 'terrain' && te && (!sd || !sd.stack || sd.stack.length === 0)) {
      const terrain = { ...state.terrain };
      delete terrain[key];
      set({ terrain, inventory: [...state.inventory, getTerrainId(te)] });
      await persistGameState({ ...get() });
      return true;
    }
    return false;
  },

  // Sell a layer for 60% of its catalog cost. Same priority order as pickup.
  sellAt: async (gx, gy, { layer = 'auto' } = {}) => {
    const state = get();
    const key = `${gx},${gy}`;
    const sd = state.structures[key];
    const te = state.terrain[key];

    let target = layer;
    if (target === 'auto') {
      if (sd && sd.roofId) target = 'roof';
      else if (sd && sd.stack && sd.stack.length > 0) target = 'stackTop';
      else if (te) target = 'terrain';
      else return false;
    }

    let soldId = null;
    let structures = state.structures;
    let terrain = state.terrain;

    if (target === 'roof' && sd && sd.roofId) {
      soldId = sd.roofId;
      const { roofId, ...rest } = sd;
      structures = { ...structures, [key]: rest };
    } else if (target === 'stackTop' && sd && sd.stack && sd.stack.length > 0) {
      const popped = sd.stack[sd.stack.length - 1];
      soldId = popped.id;
      const newStack = sd.stack.slice(0, -1);
      if (newStack.length === 0 && !sd.roofId) {
        structures = { ...structures };
        delete structures[key];
      } else {
        structures = { ...structures, [key]: { ...sd, stack: newStack } };
      }
    } else if (target === 'terrain' && te && (!sd || !sd.stack || sd.stack.length === 0)) {
      soldId = getTerrainId(te);
      terrain = { ...terrain };
      delete terrain[key];
    } else {
      return false;
    }

    const item = getCatalogItem(soldId);
    const refund = item ? Math.round(item.cost * 0.6) : 0;

    set({
      structures,
      terrain,
      points: state.points + refund,
      toast: `Sold for ${refund.toLocaleString()}`,
    });
    await persistGameState({ ...get() });
    setTimeout(() => { if (get().toast && get().toast.startsWith('Sold')) set({ toast: null }); }, 1800);
    return true;
  },

  // --------------------------------------------------------------------------
  // Dev cheat: grant points for testing. Use sparingly.
  devGrantPoints: async (amount = 100000) => {
    const state = get();
    set({
      points: state.points + amount,
      totalPointsEarned: state.totalPointsEarned + amount,
      toast: `+${amount.toLocaleString()} (dev)`,
    });
    await persistGameState({ ...get() });
    setTimeout(() => { if (get().toast && get().toast.startsWith('+')) set({ toast: null }); }, 1800);
  },

  // --------------------------------------------------------------------------
  toggleShop: () => set({ shopOpen: !get().shopOpen }),
  closeShop: () => set({ shopOpen: false }),

  startPlacing: (itemId) => set({
    placingItem: itemId,
    placingRotation: 'N',
    shopOpen: false,
  }),
  rotatePlacement: () => {
    const order = ['N', 'E', 'S', 'W'];
    const cur = get().placingRotation || 'N';
    const next = order[(order.indexOf(cur) + 1) % 4];
    set({ placingRotation: next });
  },
  cancelPlacement: () => set({ placingItem: null, placingRotation: 'N' }),
  setContinuous: (on) => set({ continuous: !!on }),

  // --------------------------------------------------------------------------
  updateSettings: async (patch) => {
    set({ settings: { ...get().settings, ...patch } });
    await persistGameState({ ...get() });
  },

  // --------------------------------------------------------------------------
  setActiveSession: async (session) => {
    set({ activeSession: session });
    await persistGameState({ ...get() });
  },
  clearActiveSession: async () => {
    set({ activeSession: null });
    await persistGameState({ ...get() });
  },

  // --------------------------------------------------------------------------
  setToast: (msg) => {
    set({ toast: msg });
    if (msg) setTimeout(() => { if (get().toast === msg) set({ toast: null }); }, 2000);
  },
}));

// ============================================================================
// SVG Icons
// ============================================================================

function Icon({ name, active }) {
  const stroke = active ? 'currentColor' : 'currentColor';
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'city':
      return (
        <svg {...common}>
          <path d="M3 21V9l4-3 4 3v12" />
          <path d="M11 21V13l5-3 5 3v8" />
          <path d="M3 21h18" />
          <path d="M7 13v.01M7 17v.01M15 15v.01M18 15v.01M15 18v.01M18 18v.01" />
        </svg>
      );
    case 'study':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'history':
      return (
        <svg {...common}>
          <path d="M3 3v6h6" />
          <path d="M3.5 13A9 9 0 1 0 6 5.3L3 8" />
          <path d="M12 8v4l3 2" />
        </svg>
      );
    case 'stats':
      return (
        <svg {...common}>
          <path d="M4 20V10" />
          <path d="M10 20V4" />
          <path d="M16 20v-7" />
          <path d="M22 20H2" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      );
    case 'shop':
      return (
        <svg {...common}>
          <path d="M3 3h2l2.4 12.1a2 2 0 0 0 2 1.6H17a2 2 0 0 0 2-1.6L21 7H6" />
          <circle cx="9" cy="20" r="1.5" />
          <circle cx="17" cy="20" r="1.5" />
        </svg>
      );
    case 'rotate':
      return (
        <svg {...common}>
          <path d="M21 12a9 9 0 1 1-3-6.7" />
          <path d="M21 4v5h-5" />
        </svg>
      );
    case 'fire':
      return (
        <svg {...common}>
          <path d="M12 3c0 4 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 1-5-2 1-4 3-4 7a7 7 0 1 0 14 0c0-6-7-7-7-11z" />
        </svg>
      );
    default:
      return null;
  }
}

// ============================================================================
// City View (PixiJS mount)
// ============================================================================

function CityView() {
  const wrapRef = useRef(null);
  const appRef = useRef(null);
  const worldRef = useRef(null);
  const tileLayerRef = useRef(null);
  const ghostLayerRef = useRef(null);
  const cameraRef = useRef(null);
  const hoverRef = useRef({ gx: 0, gy: 0, has: false });
  const [spritesReady, setSpritesReady] = useState(false);

  const terrain = useStore((s) => s.terrain);
  const structures = useStore((s) => s.structures);
  const placingItem = useStore((s) => s.placingItem);
  const placingRotation = useStore((s) => s.placingRotation);
  const placeItem = useStore((s) => s.placeItem);

  // --- Init PixiJS once on mount ---
  useEffect(() => {
    if (!wrapRef.current) return;
    let destroyed = false;
    const wrap = wrapRef.current;

    const setup = async () => {
      // Compute sprite bases currently referenced by the save state. This
      // ensures that on reload, any placed castle/tree/etc. sprites are in the
      // FIRST preload wave, not the background wave. Otherwise renderWorld
      // silently skips sprites whose textures aren't loaded yet, and the
      // structures appear to disappear until phase 2 finishes (hence the
      // "castle comes back when I switch tabs" bug).
      const state = useStore.getState();
      const needed = new Set();
      for (const tId of Object.values(state.terrain || {})) {
        const it = getCatalogItem(tId);
        if (it) needed.add(it.sprite);
      }
      for (const sd of Object.values(state.structures || {})) {
        if (sd.stack) {
          for (const layer of sd.stack) {
            const it = getCatalogItem(layer.id);
            if (it) needed.add(it.sprite);
          }
        }
        if (sd.roofId) {
          const it = getCatalogItem(sd.roofId);
          if (it) needed.add(it.sprite);
        }
      }
      // Anything in the inventory too — so shop/placement previews work
      // immediately for returning players with a stocked inventory.
      for (const id of state.inventory || []) {
        const it = getCatalogItem(id);
        if (it) needed.add(it.sprite);
      }

      // Schedule a re-render for when phase 2 finishes, in case anything
      // referenced only via the shop or future placement is referenced before
      // its texture loads. Defensive fix; shouldn't fire often.
      const onPhase2 = () => {
        // Force a re-render by calling renderWorld with current state.
        const tiles = tileLayerRef.current;
        if (!tiles) return;
        const s = useStore.getState();
        renderWorld(tiles, { terrain: s.terrain, structures: s.structures });
      };

      await preloadSprites(import.meta.env.BASE_URL || '', Array.from(needed), onPhase2);
      if (destroyed) return;
      setSpritesReady(true);

      const rect = wrap.getBoundingClientRect();
      const app = new PIXI.Application({
        width: rect.width || window.innerWidth,
        height: rect.height || window.innerHeight,
        backgroundAlpha: 0,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        autoDensity: true,
      });
      if (destroyed) {
        app.destroy(true);
        return;
      }
      wrap.appendChild(app.view);
      appRef.current = app;

      const world = new PIXI.Container();
      world.sortableChildren = true;
      app.stage.addChild(world);
      worldRef.current = world;

      const tiles = new PIXI.Container();
      tiles.sortableChildren = true;
      world.addChild(tiles);
      tileLayerRef.current = tiles;

      const ghost = new PIXI.Container();
      ghost.zIndex = 999;
      world.addChild(ghost);
      ghostLayerRef.current = ghost;

      const cam = new CameraController(app, world);
      cameraRef.current = cam;
      requestAnimationFrame(() => {
        if (cameraRef.current) cameraRef.current.centerOnGrid(0, 0);
      });

      const ro = new ResizeObserver(() => {
        const r = wrap.getBoundingClientRect();
        app.renderer.resize(r.width, r.height);
      });
      ro.observe(wrap);

      // Translate a pointer event into world/grid coords.
      const hoverFromEvent = (e) => {
        const r = app.view.getBoundingClientRect();
        const sx = e.clientX - r.left;
        const sy = e.clientY - r.top;
        const w = worldRef.current;
        const wx = (sx - w.x) / w.scale.x;
        const wy = (sy - w.y) / w.scale.y;
        return screenToGrid(wx, wy);
      };

      const onMove = (e) => {
        if (!useStore.getState().placingItem) return;
        const { gx, gy } = hoverFromEvent(e);
        if (hoverRef.current.has && hoverRef.current.gx === gx && hoverRef.current.gy === gy) return;
        hoverRef.current = { gx, gy, has: true };
        drawGhost();
      };

      const onUp = (e) => {
        if (cameraRef.current && cameraRef.current.wasDragged()) return;
        const { gx, gy } = hoverFromEvent(e);
        const state = useStore.getState();
        if (state.placingItem) {
          placeItem(state.placingItem, gx, gy);
          return;
        }
        // Not placing: check for a tap on a structure or terrain for the pickup
        // dialog. We do this from the CityPage layer so the React state can show
        // a proper sheet, but we do a lightweight "does this cell have anything"
        // check here to dispatch the event.
        const key = `${gx},${gy}`;
        const hasAnything = state.terrain[key] || state.structures[key];
        if (hasAnything) {
          window.dispatchEvent(new CustomEvent('ctudy-cell-tap', { detail: { gx, gy } }));
        }
      };

      app.view.addEventListener('pointermove', onMove);
      app.view.addEventListener('pointerup', onUp);

      // Stash cleanup fn for the unmount effect
      app._cleanup = () => {
        ro.disconnect();
        app.view.removeEventListener('pointermove', onMove);
        app.view.removeEventListener('pointerup', onUp);
      };
    };

    setup();

    return () => {
      destroyed = true;
      const app = appRef.current;
      if (app && app._cleanup) app._cleanup();
      if (cameraRef.current) cameraRef.current.destroy();
      if (app) app.destroy(true, { children: true, texture: false, baseTexture: false });
      appRef.current = null;
      worldRef.current = null;
      tileLayerRef.current = null;
      ghostLayerRef.current = null;
      cameraRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Re-render the world whenever terrain / structures change ---
  useEffect(() => {
    if (!spritesReady) return;
    const tiles = tileLayerRef.current;
    if (!tiles) return;
    renderWorld(tiles, { terrain, structures });
  }, [terrain, structures, spritesReady]);

  // --- Draw the ghost preview sprite for placement mode ---
  const drawGhost = useCallback(() => {
    const gh = ghostLayerRef.current;
    if (!gh) return;
    gh.removeChildren().forEach((c) => c.destroy({ children: true }));
    const state = useStore.getState();
    if (!state.placingItem || !hoverRef.current.has) return;
    const { gx, gy } = hoverRef.current;
    const valid = !state.validatePlacement(state.placingItem, gx, gy);
    renderGhost(gh, state.placingItem, state.placingRotation || 'N', gx, gy, valid, state);
  }, []);

  useEffect(() => {
    drawGhost();
  }, [placingItem, placingRotation, terrain, structures, drawGhost]);

  return (
    <div ref={wrapRef} className="city-canvas-wrap">
      {!spritesReady && (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          color: 'var(--text-muted)', fontSize: 12, letterSpacing: '0.1em',
        }}>
          loading tiles…
        </div>
      )}
    </div>
  );
}

// ============================================================================
// City page (with header, FAB, inventory)
// ============================================================================

function CityPage() {
  const points = useStore((s) => s.points);
  const streakDays = useStore((s) => s.streakDays);
  const inventory = useStore((s) => s.inventory);
  const placingItem = useStore((s) => s.placingItem);
  const startPlacing = useStore((s) => s.startPlacing);
  const cancelPlacement = useStore((s) => s.cancelPlacement);
  const rotatePlacement = useStore((s) => s.rotatePlacement);
  const toggleShop = useStore((s) => s.toggleShop);
  const terrain = useStore((s) => s.terrain);
  const structures = useStore((s) => s.structures);
  const pickupAt = useStore((s) => s.pickupAt);
  const sellAt = useStore((s) => s.sellAt);

  // Pickup/sell sheet. `cell` is { gx, gy } when open.
  const [cell, setCell] = useState(null);

  useEffect(() => {
    const onCellTap = (e) => {
      if (useStore.getState().placingItem) return;
      setCell(e.detail);
    };
    window.addEventListener('ctudy-cell-tap', onCellTap);
    return () => window.removeEventListener('ctudy-cell-tap', onCellTap);
  }, []);

  const invGroups = useMemo(() => {
    const map = new Map();
    for (const id of inventory) map.set(id, (map.get(id) || 0) + 1);
    return Array.from(map.entries())
      .map(([id, count]) => ({ id, count, def: getCatalogItem(id) }))
      .filter((g) => g.def)
      .sort((a, b) => {
        const order = { terrain: 0, structure: 1, decor: 2, towerBase: 3, towerTop: 4, roof: 5 };
        const k = (order[a.def.kind] ?? 9) - (order[b.def.kind] ?? 9);
        if (k !== 0) return k;
        return a.def.cost - b.def.cost;
      });
  }, [inventory]);

  const placingDef = placingItem ? getCatalogItem(placingItem) : null;

  // Build the sell/pickup sheet content. The cell may have:
  //  - A terrain tile
  //  - A structure stack (list of layers, bottom to top)
  //  - A roof capping the stack
  const cellInfo = useMemo(() => {
    if (!cell) return null;
    const key = `${cell.gx},${cell.gy}`;
    const t = terrain[key] ? getCatalogItem(getTerrainId(terrain[key])) : null;
    const sd = structures[key];
    const stackDefs = sd && sd.stack ? sd.stack.map((l) => ({ layer: l, def: getCatalogItem(l.id) })) : [];
    const rDef = sd && sd.roofId ? getCatalogItem(sd.roofId) : null;
    return { key, t, sd, stackDefs, rDef };
  }, [cell, terrain, structures]);

  return (
    <div className="page no-scroll">
      <CityView />

      <div className="city-header">
        <div className="points-pill">
          <span className="coin">C</span>
          <span className="value">{points.toLocaleString()}</span>
        </div>
        {streakDays > 0 && (
          <div className="streak-pill">
            <span style={{ color: '#ff8844' }}><Icon name="fire" /></span>
            <span>{streakDays}</span>
          </div>
        )}
      </div>

      <button className="shop-fab" onClick={toggleShop} aria-label="Open shop">
        <Icon name="shop" />
      </button>

      {invGroups.length > 0 && !placingItem && (
        <div className="inventory-bar">
          {invGroups.map((g) => (
            <button
              key={g.id}
              className="inv-item"
              onClick={() => startPlacing(g.id)}
              title={g.def.name}
            >
              <MiniBuildingPreview itemId={g.id} size={48} />
              {g.count > 1 && <span className="count-badge">{g.count}</span>}
            </button>
          ))}
        </div>
      )}

      {placingItem && placingDef && (
        <div className="placement-controls">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px' }}>
            <MiniBuildingPreview itemId={placingItem} size={36} />
            <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{placingDef.name}</span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Tap a tile to place</span>
            </div>
          </div>
          {(() => {
            // Show the rotate button unless this item looks identical across
            // all 4 rotations (plain square ground tiles). Everything else has
            // directional N/E/S/W variants — paths, rivers, corners, buildings,
            // roofs, decor, towers all benefit from rotation.
            const SYMMETRIC = new Set([
              'grass_block', 'grass_center', 'dirt_center', 'dirt_low',
              'water_center', 'water_fall', 'rocks_grass', 'rocks_dirt',
              'furrow_end',
            ]);
            if (SYMMETRIC.has(placingItem)) return null;
            return (
              <button onClick={rotatePlacement}>
                <Icon name="rotate" /> Rotate
              </button>
            );
          })()}
          <button className="danger" onClick={cancelPlacement}>Done</button>
        </div>
      )}

      {cell && cellInfo && (
        <div className="cell-sheet-overlay" onClick={() => setCell(null)}>
          <div className="cell-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="cell-sheet-head">
              <h3>Tile ({cell.gx}, {cell.gy})</h3>
              <button onClick={() => setCell(null)} className="cell-sheet-close">×</button>
            </div>

            {/* Roof caps the stack: shown first (top-most) */}
            {cellInfo.rDef && (
              <div className="cell-sheet-row">
                <MiniBuildingPreview itemId={cellInfo.rDef.id} size={44} />
                <div className="cell-sheet-row-info">
                  <div className="name">{cellInfo.rDef.name}</div>
                  <div className="kind">Roof</div>
                </div>
                <div className="cell-sheet-row-actions">
                  <button className="ghost" onClick={async () => { await pickupAt(cell.gx, cell.gy, { layer: 'roof' }); setCell(null); }}>Pick up</button>
                  <button className="sell" onClick={async () => { await sellAt(cell.gx, cell.gy, { layer: 'roof' }); setCell(null); }}>Sell {Math.round(cellInfo.rDef.cost * 0.6)}</button>
                </div>
              </div>
            )}

            {/* Stack layers: render top-down. Only the top layer has active buttons. */}
            {cellInfo.stackDefs.slice().reverse().map((entry, i) => {
              const isTop = i === 0;
              const blocked = !isTop || !!cellInfo.rDef;
              const kindLabel = entry.def
                ? { structure: 'Structure', decor: 'Decor', towerBase: 'Tower Base', towerTop: 'Tower Top' }[entry.def.kind] || 'Layer'
                : 'Layer';
              return (
                <div key={i} className="cell-sheet-row">
                  {entry.def && <MiniBuildingPreview itemId={entry.def.id} size={44} />}
                  <div className="cell-sheet-row-info">
                    <div className="name">{entry.def?.name || entry.layer.id}</div>
                    <div className="kind">{kindLabel}</div>
                  </div>
                  <div className="cell-sheet-row-actions">
                    <button className="ghost" disabled={blocked} onClick={async () => { await pickupAt(cell.gx, cell.gy, { layer: 'stackTop' }); setCell(null); }}>Pick up</button>
                    <button className="sell" disabled={blocked} onClick={async () => { await sellAt(cell.gx, cell.gy, { layer: 'stackTop' }); setCell(null); }}>Sell {entry.def ? Math.round(entry.def.cost * 0.6) : 0}</button>
                  </div>
                </div>
              );
            })}

            {/* Terrain: the base. Disabled if anything is on top. */}
            {cellInfo.t && (
              <div className="cell-sheet-row">
                <MiniBuildingPreview itemId={cellInfo.t.id} size={44} />
                <div className="cell-sheet-row-info">
                  <div className="name">{cellInfo.t.name}</div>
                  <div className="kind">Terrain</div>
                </div>
                <div className="cell-sheet-row-actions">
                  <button className="ghost" disabled={cellInfo.stackDefs.length > 0 || !!cellInfo.rDef} onClick={async () => { await pickupAt(cell.gx, cell.gy, { layer: 'terrain' }); setCell(null); }}>Pick up</button>
                  <button className="sell" disabled={cellInfo.stackDefs.length > 0 || !!cellInfo.rDef} onClick={async () => { await sellAt(cell.gx, cell.gy, { layer: 'terrain' }); setCell(null); }}>Sell {Math.round(cellInfo.t.cost * 0.6)}</button>
                </div>
              </div>
            )}

            <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '8px 14px' }}>
              Sell returns 60% of the item's cost. Pick up returns it to inventory without refund. Remove upper layers first.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Mini Building Preview (renders a small PIXI app for shop/inventory)
// ============================================================================

// Previews just point at the sprite PNG directly. No PixiJS offscreen renderer
// needed since the assets are static PNGs in /public/sprites/.
function MiniBuildingPreview({ itemId, size = 80 }) {
  const item = getCatalogItem(itemId);
  if (!item) return <div style={{ width: size, height: size }} />;
  const base = (import.meta.env.BASE_URL || '');
  const src = `${base}sprites/${item.sprite}_N.png`;
  return (
    <div style={{
      width: size,
      height: size,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}>
      <img
        src={src}
        alt=""
        style={{
          maxWidth: '100%',
          maxHeight: '100%',
          objectFit: 'contain',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
        draggable={false}
      />
    </div>
  );
}

// ============================================================================
// Shop Panel
// ============================================================================

function ShopPanel() {
  const shopOpen = useStore((s) => s.shopOpen);
  const closeShop = useStore((s) => s.closeShop);
  const points = useStore((s) => s.points);
  const inventory = useStore((s) => s.inventory);
  const terrain = useStore((s) => s.terrain);
  const structures = useStore((s) => s.structures);
  const purchaseItem = useStore((s) => s.purchaseItem);

  // Tabs: land | buildings (structure+decor combined) | towers | roofs
  const [tab, setTab] = useState('land');

  if (!shopOpen) return null;

  // Count owned copies across inventory + placed world (terrain + every stack
  // layer + any roof).
  const countsOwned = new Map();
  for (const id of inventory) countsOwned.set(id, (countsOwned.get(id) || 0) + 1);
  for (const tVal of Object.values(terrain)) {
    const tId = getTerrainId(tVal);
    countsOwned.set(tId, (countsOwned.get(tId) || 0) + 1);
  }
  for (const sd of Object.values(structures)) {
    if (sd.stack) {
      for (const layer of sd.stack) {
        countsOwned.set(layer.id, (countsOwned.get(layer.id) || 0) + 1);
      }
    }
    if (sd.roofId) countsOwned.set(sd.roofId, (countsOwned.get(sd.roofId) || 0) + 1);
  }

  // Map tab name to which kinds it shows.
  const tabKinds = {
    land: ['terrain'],
    buildings: ['structure', 'decor'],
    towers: ['towerBase', 'towerTop'],
    roofs: ['roof'],
  };
  const kinds = tabKinds[tab] || [];
  const items = CATALOG.filter((c) => kinds.includes(c.kind));
  const tierName = (t) => ({ 1: 'Humble', 2: 'Rising', 3: 'Grand' }[t]);
  const byTier = { 1: [], 2: [], 3: [] };
  for (const c of items) byTier[c.tier].push(c);

  return (
    <div className="shop-overlay" onClick={closeShop}>
      <div className="shop-panel" onClick={(e) => e.stopPropagation()}>
        <div className="shop-header">
          <h2 style={{ fontSize: 20 }}>Market</h2>
          <div className="points-pill">
            <span className="coin">C</span>
            <span className="value">{points.toLocaleString()}</span>
          </div>
          <button onClick={closeShop} style={{ fontSize: 24, padding: '4px 10px', color: 'var(--text-secondary)' }}>×</button>
        </div>

        <div className="shop-tabs">
          <button className={tab === 'land' ? 'active' : ''} onClick={() => setTab('land')}>Land</button>
          <button className={tab === 'buildings' ? 'active' : ''} onClick={() => setTab('buildings')}>Buildings</button>
          <button className={tab === 'towers' ? 'active' : ''} onClick={() => setTab('towers')}>Towers</button>
          <button className={tab === 'roofs' ? 'active' : ''} onClick={() => setTab('roofs')}>Roofs</button>
        </div>

        {tab === 'towers' && (
          <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '8px 16px 0', lineHeight: 1.4 }}>
            Tower bases form the foundation. Stack a tower top on a base to finish it. You can also stack an already-built tower on a base as a middle piece.
          </div>
        )}

        {[1, 2, 3].map((tier) => {
          if (byTier[tier].length === 0) return null;
          return (
            <div key={tier}>
              <div className="shop-tier-heading">— {tierName(tier)} —</div>
              <div className="shop-grid">
                {byTier[tier].map((c) => {
                  const owned = countsOwned.get(c.id) || 0;
                  const canAfford = points >= c.cost;
                  return (
                    <div key={c.id} className="shop-card">
                      <div className="preview">
                        <MiniBuildingPreview itemId={c.id} size={100} />
                      </div>
                      <div className="name">{c.name}</div>
                      <div className="desc">{c.desc}</div>
                      <div className="buy-row">
                        <span className="cost">{c.cost.toLocaleString()}</span>
                        {owned > 0 && <span className="owned-tag">x{owned}</span>}
                        <button disabled={!canAfford} onClick={() => purchaseItem(c.id)}>Buy</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// Study Page (timer)
// ============================================================================

function StudyPage() {
  const settings = useStore((s) => s.settings);
  const subjects = useStore((s) => s.subjects);
  const activeSession = useStore((s) => s.activeSession);
  const setActiveSession = useStore((s) => s.setActiveSession);
  const clearActiveSession = useStore((s) => s.clearActiveSession);
  const completeSession = useStore((s) => s.completeSession);

  // Form fields
  const [mode, setMode] = useState(activeSession?.type || settings.defaultSessionType);
  const [subjectId, setSubjectId] = useState(activeSession?.subjectId || subjects[0]?.id || null);
  const [taskNote, setTaskNote] = useState(activeSession?.taskNote || '');
  const [customWork, setCustomWork] = useState(activeSession?.customWork || 45);
  const [customBreak, setCustomBreak] = useState(activeSession?.customBreak || 10);

  // Active timer state (also mirrored to refs to avoid stale closures)
  const [running, setRunning] = useState(!!activeSession?.running);
  const [phase, setPhase] = useState(activeSession?.phase || 'work');
  const [elapsed, setElapsed] = useState(0); // seconds into current phase
  const [roundsCompleted, setRoundsCompleted] = useState(activeSession?.roundsCompleted || 0);
  const [completedFull, setCompletedFull] = useState(activeSession?.completedFullPomodoro || false);
  const [result, setResult] = useState(null); // completion modal payload
  const [awayMsg, setAwayMsg] = useState(null);

  // Refs (avoid stale closures)
  const phaseRef = useRef(activeSession?.phase || 'work');
  const roundsRef = useRef(activeSession?.roundsCompleted || 0);
  const completedFullRef = useRef(activeSession?.completedFullPomodoro || false);
  const phaseStartRef = useRef(activeSession?.phaseStartTime || null);
  const focusAccumRef = useRef(activeSession?.focusAccumSeconds || 0);
  const startTimeRef = useRef(activeSession?.sessionStartTime || null);
  const modeRef = useRef(mode);
  const customWorkRef = useRef(customWork);
  const customBreakRef = useRef(customBreak);
  const subjectIdRef = useRef(subjectId);
  const taskNoteRef = useRef(taskNote);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { customWorkRef.current = customWork; }, [customWork]);
  useEffect(() => { customBreakRef.current = customBreak; }, [customBreak]);
  useEffect(() => { subjectIdRef.current = subjectId; }, [subjectId]);
  useEffect(() => { taskNoteRef.current = taskNote; }, [taskNote]);

  // Phase duration resolver — reads from refs or current mode
  function getPhaseDuration(phaseVal, modeVal) {
    if (modeVal === 'pomodoro') {
      if (phaseVal === 'work') return settings.pomodoroWork * 60;
      if (phaseVal === 'break') return settings.pomodoroBreak * 60;
      if (phaseVal === 'longbreak') return settings.pomodoroLongBreak * 60;
    }
    if (modeVal === 'custom') {
      if (phaseVal === 'work') return customWorkRef.current * 60;
      if (phaseVal === 'break') return customBreakRef.current * 60;
    }
    // open session: no target duration
    return null;
  }

  // Handle phase completion — must read from refs
  const handlePhaseComplete = useCallback(() => {
    const curMode = modeRef.current;
    const curPhase = phaseRef.current;
    const phaseStart = phaseStartRef.current;
    const now = Date.now();
    const phaseSec = phaseStart ? Math.floor((now - phaseStart) / 1000) : 0;

    if (curPhase === 'work') {
      focusAccumRef.current += phaseSec;
    }

    if (curMode === 'pomodoro') {
      if (curPhase === 'work') {
        const newRounds = roundsRef.current + 1;
        roundsRef.current = newRounds;
        setRoundsCompleted(newRounds);
        const isLongBreak = newRounds % settings.pomodoroRounds === 0;
        if (isLongBreak) {
          completedFullRef.current = true;
          setCompletedFull(true);
        }
        const nextPhase = isLongBreak ? 'longbreak' : 'break';
        phaseRef.current = nextPhase;
        phaseStartRef.current = Date.now();
        setPhase(nextPhase);
        setElapsed(0);
        setActiveSession({
          running: true,
          type: curMode,
          subjectId: subjectIdRef.current,
          taskNote: taskNoteRef.current,
          customWork: customWorkRef.current,
          customBreak: customBreakRef.current,
          phase: nextPhase,
          phaseStartTime: phaseStartRef.current,
          sessionStartTime: startTimeRef.current,
          focusAccumSeconds: focusAccumRef.current,
          roundsCompleted: newRounds,
          completedFullPomodoro: completedFullRef.current,
        });
      } else {
        // break ended, back to work
        phaseRef.current = 'work';
        phaseStartRef.current = Date.now();
        setPhase('work');
        setElapsed(0);
        setActiveSession({
          running: true,
          type: curMode,
          subjectId: subjectIdRef.current,
          taskNote: taskNoteRef.current,
          customWork: customWorkRef.current,
          customBreak: customBreakRef.current,
          phase: 'work',
          phaseStartTime: phaseStartRef.current,
          sessionStartTime: startTimeRef.current,
          focusAccumSeconds: focusAccumRef.current,
          roundsCompleted: roundsRef.current,
          completedFullPomodoro: completedFullRef.current,
        });
      }
    } else if (curMode === 'custom') {
      if (curPhase === 'work') {
        phaseRef.current = 'break';
        phaseStartRef.current = Date.now();
        setPhase('break');
        setElapsed(0);
        setActiveSession({
          running: true,
          type: curMode,
          subjectId: subjectIdRef.current,
          taskNote: taskNoteRef.current,
          customWork: customWorkRef.current,
          customBreak: customBreakRef.current,
          phase: 'break',
          phaseStartTime: phaseStartRef.current,
          sessionStartTime: startTimeRef.current,
          focusAccumSeconds: focusAccumRef.current,
          roundsCompleted: roundsRef.current,
          completedFullPomodoro: completedFullRef.current,
        });
      } else {
        phaseRef.current = 'work';
        phaseStartRef.current = Date.now();
        setPhase('work');
        setElapsed(0);
        setActiveSession({
          running: true,
          type: curMode,
          subjectId: subjectIdRef.current,
          taskNote: taskNoteRef.current,
          customWork: customWorkRef.current,
          customBreak: customBreakRef.current,
          phase: 'work',
          phaseStartTime: phaseStartRef.current,
          sessionStartTime: startTimeRef.current,
          focusAccumSeconds: focusAccumRef.current,
          roundsCompleted: roundsRef.current,
          completedFullPomodoro: completedFullRef.current,
        });
      }
    }

    // Try a notification
    if (settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Ctudy', {
          body: curPhase === 'work' ? 'Work phase done — take a break.' : 'Break over — back to it.',
          icon: './icon-192.png',
          silent: false,
        });
      } catch {}
    }
  }, [setActiveSession, settings.notifications, settings.pomodoroRounds]);

  // Ticking effect — runs every 500ms while running. Reads wall clock to be resilient.
  useEffect(() => {
    if (!running) return;

    const tick = () => {
      const start = phaseStartRef.current;
      if (!start) return;
      const now = Date.now();
      const e = Math.floor((now - start) / 1000);
      setElapsed(e);

      const dur = getPhaseDuration(phaseRef.current, modeRef.current);
      if (dur !== null && e >= dur) {
        handlePhaseComplete();
      }
    };

    tick();
    const iv = setInterval(tick, 500);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, handlePhaseComplete, settings.pomodoroWork, settings.pomodoroBreak, settings.pomodoroLongBreak]);

  // On mount: restore from activeSession if present
  useEffect(() => {
    const s = useStore.getState().activeSession;
    if (s?.running) {
      phaseRef.current = s.phase;
      roundsRef.current = s.roundsCompleted || 0;
      completedFullRef.current = !!s.completedFullPomodoro;
      phaseStartRef.current = s.phaseStartTime;
      focusAccumRef.current = s.focusAccumSeconds || 0;
      startTimeRef.current = s.sessionStartTime;
      setMode(s.type);
      setSubjectId(s.subjectId);
      setTaskNote(s.taskNote || '');
      if (s.customWork) setCustomWork(s.customWork);
      if (s.customBreak) setCustomBreak(s.customBreak);
      setPhase(s.phase);
      setRoundsCompleted(s.roundsCompleted || 0);
      setCompletedFull(!!s.completedFullPomodoro);
      setRunning(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Visibility API — show "away for X" if away > 10s
  useEffect(() => {
    let hiddenAt = null;
    const onVis = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && running) {
        const awaySec = Math.floor((Date.now() - hiddenAt) / 1000);
        if (awaySec > 10) {
          const m = Math.floor(awaySec / 60);
          const s = awaySec % 60;
          const label = m > 0 ? `${m}m ${s}s` : `${s}s`;
          setAwayMsg(`You were away for ${label}`);
          setTimeout(() => setAwayMsg(null), 4000);
        }
        hiddenAt = null;
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [running]);

  const startSession = async () => {
    if (settings.notifications && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch {}
    }
    const now = Date.now();
    phaseRef.current = 'work';
    roundsRef.current = 0;
    completedFullRef.current = false;
    phaseStartRef.current = now;
    focusAccumRef.current = 0;
    startTimeRef.current = now;
    setPhase('work');
    setRoundsCompleted(0);
    setCompletedFull(false);
    setElapsed(0);
    setRunning(true);
    await setActiveSession({
      running: true,
      type: mode,
      subjectId,
      taskNote,
      customWork,
      customBreak,
      phase: 'work',
      phaseStartTime: now,
      sessionStartTime: now,
      focusAccumSeconds: 0,
      roundsCompleted: 0,
      completedFullPomodoro: false,
    });
  };

  const endSession = async () => {
    // Critical: read phase from ref, not state
    const curPhase = phaseRef.current;
    const start = phaseStartRef.current;
    const elapsedSec = start ? Math.floor((Date.now() - start) / 1000) : 0;
    let focus = focusAccumRef.current;
    if (curPhase === 'work') focus += elapsedSec;

    setRunning(false);

    if (focus < 30) {
      // Too short to record — just clear
      try { await clearActiveSession(); } catch {}
      setResult({ tooShort: true });
      return;
    }

    try {
      const out = await completeSession({
        subjectId: subjectIdRef.current,
        taskNote: taskNoteRef.current,
        type: modeRef.current,
        focusSeconds: focus,
        completedFullPomodoro: completedFullRef.current,
      });
      setResult({ ...out, focusSeconds: focus });
    } catch (e) {
      console.error(e);
      // Still show completion screen with calculated points estimate
      const focusMin = focus / 60;
      const streakBonus = Math.min(0.5, useStore.getState().streakDays * 0.1);
      const pbonus = completedFullRef.current ? 0.15 : 0;
      const est = Math.round(focusMin * 10 * (1 + streakBonus + pbonus));
      setResult({ earned: est, focusSeconds: focus, error: true });
      try { await clearActiveSession(); } catch {}
    }
  };

  const dismissResult = () => {
    setResult(null);
  };

  // Derived display
  const dur = getPhaseDuration(phase, mode);
  let displayTime;
  if (mode === 'open' || dur === null) {
    const effective = running ? (focusAccumRef.current + (phase === 'work' ? elapsed : 0)) : 0;
    displayTime = formatSeconds(effective);
  } else {
    const remaining = Math.max(0, dur - elapsed);
    displayTime = formatSeconds(remaining);
  }

  const phaseLabel = running
    ? (phase === 'work' ? 'Focus' : phase === 'break' ? 'Break' : 'Long Break')
    : 'Ready';

  return (
    <div className="page">
      <div className="study-page">
        <h1 className="page-title" style={{ padding: 0, marginBottom: 14 }}>Study</h1>

        {!running && (
          <>
            <div className="mode-tabs" role="tablist">
              <button className={mode === 'pomodoro' ? 'active' : ''} onClick={() => setMode('pomodoro')}>Pomodoro</button>
              <button className={mode === 'custom' ? 'active' : ''} onClick={() => setMode('custom')}>Custom</button>
              <button className={mode === 'open' ? 'active' : ''} onClick={() => setMode('open')}>Open</button>
            </div>

            <div className="field">
              <label>Subject</label>
              <div className="subject-chips">
                {subjects.map((s) => (
                  <button
                    key={s.id}
                    className={subjectId === s.id ? 'active' : ''}
                    style={subjectId === s.id ? { background: s.color } : {}}
                    onClick={() => setSubjectId(s.id)}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Task (optional)</label>
              <input
                type="text"
                placeholder="What are you working on?"
                value={taskNote}
                onChange={(e) => setTaskNote(e.target.value)}
                maxLength={120}
              />
            </div>

            {mode === 'custom' && (
              <div className="row-2">
                <div className="field">
                  <label>Work (min)</label>
                  <input type="number" min="1" max="240" value={customWork} onChange={(e) => setCustomWork(Math.max(1, Math.min(240, parseInt(e.target.value) || 1)))} />
                </div>
                <div className="field">
                  <label>Break (min)</label>
                  <input type="number" min="1" max="60" value={customBreak} onChange={(e) => setCustomBreak(Math.max(1, Math.min(60, parseInt(e.target.value) || 1)))} />
                </div>
              </div>
            )}

            {mode === 'pomodoro' && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12, textAlign: 'center' }}>
                {settings.pomodoroWork}m work — {settings.pomodoroBreak}m break — long break every {settings.pomodoroRounds} rounds
              </div>
            )}

            <div style={{ height: 14 }} />
            <button className="big-btn" onClick={startSession} disabled={!subjectId}>Begin Session</button>
          </>
        )}

        {running && (
          <>
            <div className="timer-big">
              <div className="phase-label">{phaseLabel}</div>
              <div className="time-display">{displayTime}</div>
              <div className="sub">
                {mode === 'pomodoro' && `Round ${roundsCompleted + (phase === 'work' ? 1 : 0)} of ${settings.pomodoroRounds}`}
                {mode === 'custom' && `Custom · ${customWork}m / ${customBreak}m`}
                {mode === 'open' && 'Open session — finish whenever'}
              </div>
            </div>

            {awayMsg && (
              <div style={{ textAlign: 'center', padding: '8px 12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, marginBottom: 12, fontSize: 13, color: 'var(--text-secondary)' }}>
                {awayMsg}
              </div>
            )}

            <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginBottom: 12 }}>
              Focus time so far: {formatMinutes(focusAccumRef.current + (phase === 'work' ? elapsed : 0))}
            </div>

            <button className="danger-btn" onClick={endSession}>End Session</button>
          </>
        )}
      </div>

      {result && (
        <div className="modal-overlay" onClick={dismissResult}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            {result.tooShort ? (
              <>
                <h2>Session Too Short</h2>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                  Need at least 30 seconds of focus time to count. No worries — start another.
                </p>
                <div style={{ height: 16 }} />
                <button className="big-btn" onClick={dismissResult}>Alright</button>
              </>
            ) : (
              <>
                <h2>Session Complete</h2>
                <div className="earned-label">You earned</div>
                <div className="earned">+{result.earned.toLocaleString()}</div>
                <div className="earned-label">points</div>
                <div className="break-info">
                  {formatMinutes(result.focusSeconds)} of focus
                  {result.hitGoal && <><br/>🏆 Daily goal hit — +100 bonus</>}
                  {result.streakDays > 0 && <><br/>🔥 {result.streakDays}-day streak</>}
                  {result.error && <><br/>(Saved locally, sync on next open)</>}
                </div>
                <button className="big-btn" onClick={dismissResult}>Back to City</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// History Page
// ============================================================================

function HistoryPage() {
  const sessions = useStore((s) => s.sessions);
  const subjects = useStore((s) => s.subjects);

  const subjectMap = useMemo(() => {
    const m = new Map();
    for (const s of subjects) m.set(s.id, s);
    return m;
  }, [subjects]);

  return (
    <div className="page">
      <div className="list-page">
        <h1 className="page-title">History</h1>
        {sessions.length === 0 ? (
          <div className="empty-state">
            <div className="icon">📜</div>
            <p>No sessions yet. Build your first one.</p>
          </div>
        ) : (
          sessions.map((s) => {
            const subj = subjectMap.get(s.subjectId);
            return (
              <div key={s.id} className="session-card">
                <div className="dot" style={{ background: subj?.color || '#888', color: subj?.color || '#888' }} />
                <div className="main">
                  <div className="top">
                    <span className="subject-name">{subj?.name || 'Unknown'}</span>
                    <span className="time-meta">{formatMinutes(s.focusSeconds)}</span>
                  </div>
                  {s.taskNote && <div className="task-note">{s.taskNote}</div>}
                  <div className="time-meta">{formatDateTime(s.completedAt)} · {s.type}</div>
                </div>
                <div className="earned">+{s.pointsEarned.toLocaleString()}</div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Stats Page
// ============================================================================

function StatsPage() {
  const sessions = useStore((s) => s.sessions);
  const subjects = useStore((s) => s.subjects);
  const streakDays = useStore((s) => s.streakDays);
  const totalPointsEarned = useStore((s) => s.totalPointsEarned);

  const totalFocus = sessions.reduce((a, b) => a + (b.focusSeconds || 0), 0);

  const perSubject = useMemo(() => {
    const map = new Map();
    for (const s of subjects) map.set(s.id, { subj: s, seconds: 0 });
    for (const sess of sessions) {
      const m = map.get(sess.subjectId);
      if (m) m.seconds += sess.focusSeconds || 0;
    }
    const arr = Array.from(map.values()).filter((x) => x.seconds > 0);
    arr.sort((a, b) => b.seconds - a.seconds);
    return arr;
  }, [sessions, subjects]);

  const maxSec = perSubject[0]?.seconds || 1;

  return (
    <div className="page">
      <div className="list-page">
        <h1 className="page-title">Stats</h1>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="label">Total Focus</div>
            <div className="value">{formatMinutes(totalFocus)}</div>
          </div>
          <div className="stat-card">
            <div className="label">Points Earned</div>
            <div className="value">{totalPointsEarned.toLocaleString()}</div>
          </div>
          <div className="stat-card">
            <div className="label">Streak</div>
            <div className="value">{streakDays} day{streakDays === 1 ? '' : 's'}</div>
          </div>
          <div className="stat-card">
            <div className="label">Sessions</div>
            <div className="value">{sessions.length}</div>
          </div>
        </div>

        <div className="breakdown">
          <h3>By Subject</h3>
          {perSubject.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: 10 }}>
              No data yet
            </div>
          ) : (
            perSubject.map((x) => (
              <div key={x.subj.id} className="bar-row">
                <div className="top">
                  <span>{x.subj.name}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{formatMinutes(x.seconds)}</span>
                </div>
                <div className="bar-bg">
                  <div className="bar-fill" style={{ width: `${(x.seconds / maxSec) * 100}%`, background: x.subj.color }} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Settings Page
// ============================================================================

function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const subjects = useStore((s) => s.subjects);
  const updateSettings = useStore((s) => s.updateSettings);
  const addSubject = useStore((s) => s.addSubject);
  const removeSubject = useStore((s) => s.removeSubject);

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(SUBJECT_COLOR_PALETTE[0]);

  const addNew = () => {
    if (!newName.trim()) return;
    addSubject(newName, newColor);
    setNewName('');
    const nextIdx = (SUBJECT_COLOR_PALETTE.indexOf(newColor) + 1) % SUBJECT_COLOR_PALETTE.length;
    setNewColor(SUBJECT_COLOR_PALETTE[nextIdx]);
  };

  return (
    <div className="page">
      <div className="settings-page">
        <h1 className="page-title">Settings</h1>

        <div className="settings-group">
          <h3>Goals</h3>
          <div className="settings-row">
            <label>Daily goal (min)</label>
            <input
              type="number"
              min="10" max="720"
              value={settings.dailyGoalMinutes}
              onChange={(e) => updateSettings({ dailyGoalMinutes: Math.max(10, Math.min(720, parseInt(e.target.value) || 10)) })}
            />
          </div>
          <div className="settings-row">
            <label>Default mode</label>
            <select
              value={settings.defaultSessionType}
              onChange={(e) => updateSettings({ defaultSessionType: e.target.value })}
            >
              <option value="pomodoro">Pomodoro</option>
              <option value="custom">Custom</option>
              <option value="open">Open</option>
            </select>
          </div>
        </div>

        <div className="settings-group">
          <h3>Pomodoro</h3>
          <div className="settings-row">
            <label>Work (min)</label>
            <input type="number" min="5" max="90" value={settings.pomodoroWork} onChange={(e) => updateSettings({ pomodoroWork: Math.max(5, Math.min(90, parseInt(e.target.value) || 25)) })} />
          </div>
          <div className="settings-row">
            <label>Break (min)</label>
            <input type="number" min="1" max="30" value={settings.pomodoroBreak} onChange={(e) => updateSettings({ pomodoroBreak: Math.max(1, Math.min(30, parseInt(e.target.value) || 5)) })} />
          </div>
          <div className="settings-row">
            <label>Long break (min)</label>
            <input type="number" min="5" max="60" value={settings.pomodoroLongBreak} onChange={(e) => updateSettings({ pomodoroLongBreak: Math.max(5, Math.min(60, parseInt(e.target.value) || 15)) })} />
          </div>
          <div className="settings-row">
            <label>Rounds per set</label>
            <input type="number" min="2" max="10" value={settings.pomodoroRounds} onChange={(e) => updateSettings({ pomodoroRounds: Math.max(2, Math.min(10, parseInt(e.target.value) || 4)) })} />
          </div>
        </div>

        <div className="settings-group">
          <h3>Notifications</h3>
          <div className="settings-row">
            <label>Phase change alerts</label>
            <button
              className={`toggle ${settings.notifications ? 'on' : ''}`}
              onClick={async () => {
                const next = !settings.notifications;
                await updateSettings({ notifications: next });
                if (next && 'Notification' in window && Notification.permission === 'default') {
                  try { await Notification.requestPermission(); } catch {}
                }
              }}
              aria-label="Toggle notifications"
            >
              <span className="knob" />
            </button>
          </div>
        </div>

        <div className="settings-group">
          <h3>Subjects</h3>
          {subjects.map((s) => (
            <div key={s.id} className="subject-row">
              <span className="dot" style={{ background: s.color }} />
              <span className="name">{s.name}</span>
              <button
                onClick={() => {
                  if (window.confirm(`Remove subject "${s.name}"? Past sessions will keep their tag.`)) {
                    removeSubject(s.id);
                  }
                }}
                aria-label="Remove subject"
              >×</button>
            </div>
          ))}

          <div className="add-subject-row">
            <input
              type="text"
              placeholder="New subject name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addNew(); }}
              maxLength={40}
            />
            <label className="color-swatch">
              <span className="color-swatch-visual" style={{ background: newColor }} />
              <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} />
            </label>
            <button className="add" onClick={addNew}>Add</button>
          </div>
        </div>

        <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 11, padding: 12 }}>
          Ctudy v1.0 · your city, your focus
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Bottom Navigation
// ============================================================================

function BottomNav({ tab, setTab }) {
  const tabs = [
    { id: 'city', label: 'City', icon: 'city' },
    { id: 'study', label: 'Study', icon: 'study' },
    { id: 'history', label: 'History', icon: 'history' },
    { id: 'stats', label: 'Stats', icon: 'stats' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ];
  return (
    <nav className="bottom-nav" role="navigation">
      {tabs.map((t) => (
        <button
          key={t.id}
          className={`nav-btn ${tab === t.id ? 'active' : ''}`}
          onClick={() => setTab(t.id)}
          aria-label={t.label}
        >
          <Icon name={t.icon} active={tab === t.id} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

// ============================================================================
// Root App
// ============================================================================

function App() {
  const [tab, setTab] = useState('city');
  const init = useStore((s) => s.init);
  const initialized = useStore((s) => s.initialized);
  const toast = useStore((s) => s.toast);

  useEffect(() => { init(); }, [init]);

  if (!initialized) {
    return (
      <div className="app-root" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 32, color: 'var(--accent-light)', letterSpacing: '0.1em' }}>Ctudy</div>
          <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4, letterSpacing: '0.1em' }}>loading your kingdom…</div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-root">
      <style>{STYLE}</style>
      {tab === 'city' && <CityPage />}
      {tab === 'study' && <StudyPage />}
      {tab === 'history' && <HistoryPage />}
      {tab === 'stats' && <StatsPage />}
      {tab === 'settings' && <SettingsPage />}
      <BottomNav tab={tab} setTab={setTab} />
      <ShopPanel />
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

// ============================================================================
// Bootstrap
// ============================================================================

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
