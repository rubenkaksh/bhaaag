import './lobby.css';
import {
  GRAPHICS_TIERS,
  TIER_INFO,
  loadGraphicsTier,
  saveGraphicsTier,
} from '../render/graphicsTier';
import type { GraphicsTier } from '../render/graphicsTier';
import { classicLevels, loadSelection, lobbyLevels, saveSelection } from '../../app/modes/levels';
import type { LevelEntry, Selection } from '../../app/modes/levels';
import { MODE_IDS, lobbyModes } from '../../app/modes/registry';
import { hasLocalBuilderLevel } from '../../content/builder/store';
import { ORIENT_LABEL, ORIENT_PREFS } from './orientation';
import type { OrientationControl } from './orientation';
import { icon, iconSprite, levelIcon, tierIcon } from './lobbyIcons';

// Lobby / start page (T273). DOM + inline SVG icons; the backdrop is one small webp per orientation.
// The game is created by the caller on the first PLAY, so nothing ticks
// behind the lobby; Esc or the MENU button comes back here.

// Backdrop: a painted plate (CSS background, lobby.css) over a sunset gradient while it loads.
const ART = '<div id="lobby-art" aria-hidden="true"></div>';

/** Controls, as icons (owner 2026-11-25: jump and move are icons, the aim hint is gone). Shown on the loading screen. */
const row = (cls: string, ic: string, name: string, how: string): string =>
  `<div class="${cls}">${icon(ic)}<b>${name}</b> <span>${how}</span></div>`;
const HINTS =
  '<div class="how">' +
  row('desk', 'move', 'Move', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>') +
  row('desk', 'jump', 'Jump', '<kbd>Space</kbd>') +
  row('desk', 'hook', 'Hook', '<kbd>E</kbd> or click') +
  row('desk', 'brake', 'Brake', 'hold <kbd>R</kbd>') +
  row('desk', 'climb', 'Climb', 'hold <kbd>F</kbd> at a ledge') +
  row('desk', 'menu', 'Menu', '<kbd>Esc</kbd>') +
  row('touch-only', 'move', 'Move', 'left thumb') +
  row('touch-only', 'jump', 'Jump', 'big button') +
  row('touch-only', 'hook', 'Hook', 'double tap JUMP') +
  row('touch-only', 'brake', 'Brake / Climb', 'hold the button') +
  '</div>';

export type LobbyHandlers = {
  onPlay: (sel: Selection) => void;
  onMenu: () => void;
  getBestLabel: (sel: Selection) => string;
  orientation?: OrientationControl; // Auto / Landscape / Portrait switch (touch devices only)
};

export type Lobby = {
  show: () => void;
  hide: () => void;
  visible: () => boolean;
  setBusy: (label: string | null) => void;
  notice: (text: string | null) => void;
};

export function createLobby(root: HTMLElement, h: LobbyHandlers): Lobby {
  const lobby = document.createElement('div');
  lobby.id = 'lobby';
  lobby.innerHTML =
    ART +
    '<div class="head"><h1>Bhaaag</h1><p class="tag">Slide the Kathmandu rooftops at sunset</p></div>' +
    '<div class="mid">' +
    '<div id="lobby-mode" role="radiogroup" aria-label="Game mode">' +
    lobbyModes()
      .map(
        (m) =>
          `<button type="button" role="radio" data-mode="${m.id}" aria-label="${m.label}">${icon(m.id, 'ic-mode')}<span>${m.label}</span></button>`,
      )
      .join('') +
    '</div>' +
    '<div id="lobby-level" role="radiogroup" aria-label="Classic level"></div>' +
    '<button id="lobby-play" type="button">PLAY</button><p id="lobby-best"></p><p id="lobby-notice" role="alert" hidden></p>' +
    '<div id="lobby-gfx" role="radiogroup" aria-label="Graphics quality"><span class="lbl">Graphics</span>' +
    GRAPHICS_TIERS.map(
      (t, i) =>
        `<button type="button" role="radio" data-tier="${t}" title="${TIER_INFO[t].desc}" aria-label="${TIER_INFO[t].label} graphics">${tierIcon(i + 1)}<span>${TIER_INFO[t].label}</span></button>`,
    ).join('') +
    '</div><p id="lobby-gfx-desc"></p>' +
    '<div id="lobby-orient" role="radiogroup" aria-label="Screen orientation"><span class="lbl">Screen</span>' +
    ORIENT_PREFS.map(
      (o) =>
        `<button type="button" role="radio" data-orient="${o}" aria-label="${ORIENT_LABEL[o]}">${icon(o)}<span>${ORIENT_LABEL[o]}</span></button>`,
    ).join('') +
    '</div></div>';
  root.insertAdjacentHTML('beforeend', iconSprite());
  root.appendChild(lobby);

  // Loading screen (owner 2026-11-25): after PLAY the control hints show here, not in the lobby.
  // Plain sunset gradient for now; the final background waits for the owner's reference art.
  const loading = document.createElement('div');
  loading.id = 'loading';
  loading.className = 'off';
  loading.setAttribute('role', 'status');
  loading.innerHTML = '<p class="ld-label"></p><div class="ld-bar"><i></i></div>' + HINTS;
  root.appendChild(loading);
  const loadingLabel = loading.querySelector<HTMLElement>('.ld-label');

  const playQ = lobby.querySelector<HTMLButtonElement>('#lobby-play');
  const bestQ = lobby.querySelector<HTMLElement>('#lobby-best');
  const noticeQ = lobby.querySelector<HTMLElement>('#lobby-notice');
  if (playQ === null || bestQ === null || noticeQ === null) throw new Error('lobby markup');
  const playBtn: HTMLButtonElement = playQ;
  const bestEl: HTMLElement = bestQ;
  const noticeEl: HTMLElement = noticeQ;

  // Graphics tier (graphics-spec "Implemented tiers"): saved at once; a running scene applies
  // it live via GRAPHICS_TIER_EVENT. The lobby doubles as the pause menu (Esc / MENU).
  const gfxDesc = lobby.querySelector<HTMLElement>('#lobby-gfx-desc');
  const gfxBtns = lobby.querySelectorAll<HTMLButtonElement>('#lobby-gfx button');
  function showTier(tier: GraphicsTier): void {
    for (const b of gfxBtns) b.setAttribute('aria-checked', String(b.dataset.tier === tier));
    if (gfxDesc !== null) gfxDesc.textContent = TIER_INFO[tier].desc;
  }
  for (const b of gfxBtns) {
    b.addEventListener('click', () => {
      const t = GRAPHICS_TIERS.find((x) => x === b.dataset.tier);
      if (t === undefined) return;
      saveGraphicsTier(t);
      showTier(t);
    });
  }
  showTier(loadGraphicsTier());

  // Screen orientation: Auto follows the device; Landscape / Portrait lock it (or rotate the game with CSS
  // where the browser cannot lock). Touch devices only; saved by the control itself.
  const orientRow = lobby.querySelector<HTMLElement>('#lobby-orient');
  const orientBtns = lobby.querySelectorAll<HTMLButtonElement>('#lobby-orient button');
  const orient = h.orientation;
  if (orientRow !== null) {
    if (orient === undefined || !orient.supported) orientRow.style.display = 'none';
    else {
      const showOrient = (): void => {
        for (const b of orientBtns)
          b.setAttribute('aria-checked', String(b.dataset.orient === orient.pref()));
      };
      for (const b of orientBtns) {
        b.addEventListener('click', () => {
          const o = ORIENT_PREFS.find((x) => x === b.dataset.orient);
          if (o !== undefined) orient.setPref(o); // inside the tap: fullscreen + lock are allowed here
        });
      }
      orient.onChange(showOrient);
      showOrient();
    }
  }

  // Mode (Classic / Dragon Chase) plus Classic's level row: saved at once; PLAY / RESUME starts the choice.
  const modeBtns = lobby.querySelectorAll<HTMLButtonElement>('#lobby-mode button');
  const levelRow = lobby.querySelector<HTMLElement>('#lobby-level');
  if (levelRow === null) throw new Error('lobby markup');
  const levelEl: HTMLElement = levelRow;
  let levels: LevelEntry[] = classicLevels(hasLocalBuilderLevel());
  let sel: Selection = loadSelection(
    new URLSearchParams(location.search),
    levels,
    undefined,
    MODE_IDS,
  );
  function renderLevels(): void {
    levels = classicLevels(hasLocalBuilderLevel());
    levelEl.innerHTML = lobbyLevels(levels)
      .map(
        (l) =>
          `<button type="button" role="radio" data-level="${l.id}" aria-label="${l.label}">${icon(levelIcon(l.id, l.builder))}<span>${l.label}</span></button>`,
      )
      .join('');
    for (const b of levelEl.querySelectorAll<HTMLButtonElement>('button')) {
      b.addEventListener('click', () => {
        sel = { mode: 'classic', level: b.dataset.level ?? sel.level };
        saveSelection(sel);
        showMode();
      });
    }
  }
  function showMode(): void {
    for (const b of modeBtns) b.setAttribute('aria-checked', String(b.dataset.mode === sel.mode));
    levelEl.style.display = sel.mode === 'classic' ? '' : 'none';
    for (const b of levelEl.querySelectorAll('button'))
      b.setAttribute('aria-checked', String(b.dataset.level === sel.level));
    bestEl.textContent = h.getBestLabel(sel);
  }
  for (const b of modeBtns) {
    b.addEventListener('click', () => {
      sel = { mode: b.dataset.mode ?? sel.mode, level: sel.level };
      saveSelection(sel);
      showMode();
    });
  }
  renderLevels();

  const menu = document.createElement('button');
  menu.id = 'menu-btn';
  menu.type = 'button';
  menu.className = 'off';
  menu.textContent = 'MENU';
  menu.setAttribute('aria-label', 'Back to lobby');
  root.appendChild(menu);

  let shown = true;
  let started = false;

  function show(): void {
    shown = true;
    renderLevels();
    showMode();
    playBtn.textContent = started ? 'RESUME' : 'PLAY';
    lobby.classList.remove('off');
    menu.classList.add('off');
    playBtn.focus({ preventScroll: true });
  }

  function hide(): void {
    shown = false;
    started = true;
    lobby.classList.add('off');
    menu.classList.remove('off');
  }

  playBtn.addEventListener('click', () => {
    h.onPlay(sel);
  });
  menu.addEventListener('click', () => {
    h.onMenu();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !shown) h.onMenu();
  });

  showMode();
  show();
  function setBusy(label: string | null): void {
    if (label !== null) {
      playBtn.disabled = true;
      playBtn.textContent = label;
      if (loadingLabel !== null) loadingLabel.textContent = label;
      loading.classList.remove('off');
    } else {
      playBtn.disabled = false;
      playBtn.textContent = started ? 'RESUME' : 'PLAY';
      loading.classList.add('off');
    }
  }
  function notice(text: string | null): void {
    noticeEl.textContent = text ?? '';
    noticeEl.hidden = text === null;
  }
  return { show, hide, visible: () => shown, setBusy, notice };
}
