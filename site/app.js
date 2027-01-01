import { DEFAULTS, Game, MAX_BOARD_SIZE, MAX_TRAY_SIZE, VERSION, dimensions, formatScore, localDate } from './game.js';

const byId = (id) => document.getElementById(id);
const board = byId('board');
const frame = board.parentElement;
const tray = byId('tray');
const effects = byId('effects');
const status = byId('status');
const floating = byId('drag-piece');
const settingsForm = byId('settings-form');
const fields = settingsForm.elements;
const sizes = [...settingsForm.querySelectorAll('[name="sizes"]')];
const stuckDialog = byId('stuck-dialog');
const finishedDialog = byId('finished-dialog');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const scoresKey = 'idleblox.scores';
const settingsKey = 'idleblox.settings';
const pickupPulse = 30;
const dropPulse = 45;
const clearPattern = [dropPulse, 45, 95, 45, 115];
const touchGap = 22;

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function validateSettings(saved) {
  const bounded = (key, limit) => Number.isInteger(saved[key]) && saved[key] >= 1 && saved[key] <= limit
    ? saved[key] : DEFAULTS[key];
  const allowedSizes = Array.isArray(saved.sizes) ? [...new Set(saved.sizes.filter((size) =>
    Number.isInteger(size) && size >= 1 && size <= 5))] : [];
  return {
    width: bounded('width', MAX_BOARD_SIZE), height: bounded('height', MAX_BOARD_SIZE),
    sizes: allowedSizes.length || saved.blocks === true ? allowedSizes : DEFAULTS.sizes,
    blocks: saved.blocks === true,
    favorLines: saved.favorLines === true,
    onlyPlaceable: saved.onlyPlaceable === true,
    colors: bounded('colors', 5), count: bounded('count', MAX_TRAY_SIZE),
    refill: saved.refill === 'batch' ? 'batch' : 'immediate',
    rotate: saved.rotate === true, mirror: saved.mirror === true,
  };
}

const savedScores = load(scoresKey, []);
const scores = Array.isArray(savedScores) ? savedScores.filter((entry) => entry &&
  /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && Number.isSafeInteger(entry.score) && entry.score >= 0)
  .sort((a, b) => b.score - a.score).slice(0, 10) : [];

let game;
let selection = null;
let drag = null;
let tiles = [];
let highlighted = [];
let cursor = null;
let keyboardBoard = false;
const score = byId('score');
const holdTime = 500;
const flightTime = 750;
let scoreFrame;
let displayedScore;
let waves = [];
let afterCount;

function vibrate(pattern) {
  navigator.vibrate?.(pattern);
}

function pieceElement(piece) {
  const element = document.createElement('span');
  const [width, height] = dimensions(piece.cells);
  element.className = 'piece';
  element.style.setProperty('--piece-width', width);
  element.style.setProperty('--piece-height', height);
  for (const [x, y] of piece.cells) {
    const block = document.createElement('span');
    block.className = 'block';
    block.dataset.color = piece.color;
    block.style.gridColumn = x + 1;
    block.style.gridRow = y + 1;
    element.append(block);
  }
  element.setAttribute('aria-hidden', 'true');
  return element;
}

const controls = [
  ['rotate', false, 'Roter med klokken', 'M20 4v6h-6 M20 10a8 8 0 1 0-2 8'],
  ['mirror', false, 'Speilvend vannrett', 'M3 12h18 M8 7l-5 5 5 5 M16 7l5 5-5 5'],
  ['mirror', true, 'Speilvend loddrett', 'M12 3v18 M7 8l5-5 5 5 M7 16l5 5 5-5'],
  ['rotate', true, 'Roter mot klokken', 'M4 4v6h6 M4 10a8 8 0 1 1 2 8'],
];

function renderTray() {
  const { count } = game.settings;
  byId('undo').disabled = !game.canUndo;
  byId('undo').hidden = game.finished;
  byId('undo-stuck').hidden = !game.canUndo;
  tray.classList.toggle('with-controls', !game.finished && (game.settings.rotate || game.settings.mirror));
  tray.style.setProperty('--tray-columns', count <= 5 ? count : Math.ceil(count / 2));
  tray.replaceChildren(...game.tray.map((piece, slot) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slot';
    button.dataset.slot = slot;
    button.disabled = !piece || game.finished;
    button.setAttribute('aria-label', piece ? `Brikke ${slot + 1}, ${piece.cells.length} kvadrat` : `Tom plass ${slot + 1}`);
    if (piece) button.append(pieceElement(piece));
    const card = document.createElement('div');
    card.className = 'card';
    card.append(button);
    if (!button.disabled) {
      for (const [method, reverse, label, path] of controls) {
        if (!game.settings[method]) continue;
        const control = document.createElement('button');
        control.type = 'button';
        control.className = `control ${method}${reverse ? ' reverse' : ''}`;
        control.title = label;
        control.setAttribute('aria-label', `${label}, brikke ${slot + 1}`);
        control.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
        control.addEventListener('click', () => {
          if (drag) return;
          game.transform(slot, method, reverse);
          button.replaceChildren(pieceElement(piece));
          selection = slot;
          clearPreview();
          updateSelection();
        });
        card.append(control);
      }
    }
    return card;
  }));
  updateSelection();
}

function updateSelection() {
  for (const button of tray.querySelectorAll('.slot')) {
    button.setAttribute('aria-pressed', Number(button.dataset.slot) === selection);
  }
}

function renderBoard() {
  tiles.forEach((row, y) => row.forEach((tile, x) => {
    const color = game.board[y][x];
    const points = game.cellPoints[y][x];
    if (points >= 100) tile.dataset.digits = 3;
    else delete tile.dataset.digits;
    if (points) tile.dataset.points = points;
    else delete tile.dataset.points;
    if (color) tile.dataset.color = color;
    else delete tile.dataset.color;
  }));
}

function resetScore() {
  cancelAnimationFrame(scoreFrame);
  waves = [];
  afterCount = null;
  effects.replaceChildren();
  displayedScore = game.score;
  score.value = formatScore(displayedScore);
}

function countScore(now) {
  let remaining = 0;
  waves = waves.filter(({ arrival, amount, duration }) => {
    const progress = Math.max(0, (now - arrival) / duration);
    if (progress >= 1) return false;
    remaining += amount - Math.floor(amount * progress);
    return true;
  });
  const total = game.score - remaining;
  if (total !== displayedScore) {
    displayedScore = total;
    score.value = formatScore(total);
  }
  if (waves.length) scoreFrame = requestAnimationFrame(countScore);
  else {
    const done = afterCount;
    afterCount = null;
    done?.();
  }
}

function animateScore({ awards, points }) {
  if (reducedMotion.matches) {
    resetScore();
    return;
  }
  const target = score.getBoundingClientRect();
  const rect = board.getBoundingClientRect();
  const w = rect.width / game.settings.width;
  const h = rect.height / game.settings.height;
  const now = performance.now();
  if (!waves.length) scoreFrame = requestAnimationFrame(countScore);
  waves.push({ amount: points, arrival: now + holdTime + flightTime, duration: Math.min(600, points * 24) });
  for (const { x, y, value } of awards) {
    const label = document.createElement('span');
    label.className = 'award';
    label.textContent = value;
    label.style.gridColumn = x + 1;
    label.style.gridRow = y + 1;
    label.style.fontSize = `${Math.min(24, w * .85 / String(value).length, h * .72)}px`;
    const dx = target.left + target.width / 2 - rect.left - (x + .5) * w;
    const dy = target.top + target.height / 2 - rect.top - (y + .5) * h;
    effects.append(label);
    label.animate([
      { opacity: 1, transform: 'translate(0, 0) scale(1)' },
      { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.55)` },
    ], { delay: holdTime, duration: flightTime, easing: 'ease-in', fill: 'both' }).onfinish = () => label.remove();
  }
}

function clearPreview() {
  for (const tile of highlighted) {
    delete tile.dataset.preview;
    delete tile.dataset.cursor;
  }
  highlighted = [];
}

function preview(x, y, showCursor = false) {
  clearPreview();
  const piece = game.tray[selection];
  if (piece) {
    const valid = game.fits(piece.cells, x, y);
    for (const [dx, dy] of piece.cells) {
      const tile = tiles[y + dy]?.[x + dx];
      if (!tile) continue;
      tile.dataset.preview = valid ? 'valid' : 'invalid';
      highlighted.push(tile);
    }
  } else if (showCursor && tiles[y]?.[x]) {
    const tile = tiles[y][x];
    tile.dataset.cursor = '';
    highlighted.push(tile);
  }
}

function select(slot) {
  selection = selection === slot ? null : slot;
  if (selection !== null) vibrate(pickupPulse);
  clearPreview();
  updateSelection();
}

function checkMoves() {
  if (game.hasMove()) {
    if (stuckDialog.open) stuckDialog.close();
  } else if (!stuckDialog.open) {
    byId('redeal').hidden = game.settings.onlyPlaceable;
    stuckDialog.querySelector('.dialog-note').textContent = game.settings.onlyPlaceable
      ? 'Ingen av de valgte brikkeformene får plass på brettet.'
      : 'Trekk nye brikker og behold brettet og poengene, eller avslutt og lagre poengsummen.';
    stuckDialog.showModal();
  }
}

function start(settings) {
  clearPreview();
  game = new Game(settings);
  resetScore();
  selection = null;
  cursor = { x: 0, y: 0 };
  status.textContent = '';
  byId('play-again').hidden = true;
  byId('instructions').hidden = false;
  frame.style.setProperty('--columns', settings.width);
  frame.style.setProperty('--rows', settings.height);
  board.setAttribute('aria-label', `Spillbrett, ${settings.width} kolonner og ${settings.height} rader`);
  tiles = game.board.map((row, y) => row.map((_, x) => {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.dataset.x = x;
    tile.dataset.y = y;
    tile.setAttribute('aria-hidden', 'true');
    return tile;
  }));
  board.replaceChildren(...tiles.flat());
  renderBoard();
  renderTray();
  checkMoves();
}

function fireworks(cleared) {
  if (reducedMotion.matches) return;
  const animate = cleared.map(({ x, y, color }) => {
    const burst = document.createElement('div');
    burst.className = 'burst';
    burst.dataset.color = color;
    burst.style.gridColumn = x + 1;
    burst.style.gridRow = y + 1;
    for (let index = 0; index < 5; index++) {
      const angle = (index + Math.random()) * Math.PI * 2 / 5;
      const distance = 14 + Math.random() * 15;
      const spark = document.createElement('span');
      spark.className = 'spark';
      spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
      spark.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
      burst.append(spark);
    }
    return burst;
  });
  effects.append(...animate);
  setTimeout(() => animate.forEach((burst) => burst.remove()), 450);
}

function place(x, y) {
  if (selection === null) return;
  const result = game.place(selection, x, y);
  vibrate(result?.cleared.length ? clearPattern : dropPulse);
  if (!result) {
    status.textContent = 'Brikken passer ikke her.';
    return;
  }

  selection = null;
  clearPreview();
  renderBoard();
  fireworks(result.cleared);
  if (result.points) animateScore(result);
  if (result.won) {
    finishRound(true);
    return;
  }

  renderTray();
  status.textContent = !result.points ? 'Brikke plassert.' : `Brikke plassert. ${formatScore(result.points)} poeng. Totalt ${formatScore(game.score)}.`;
  if (waves.length) afterCount = checkMoves;
  else checkMoves();
}

function followPointer(event) {
  const { width, height, left, top } = board.getBoundingClientRect();
  const cell = width / game.settings.width;
  const row = height / game.settings.height;
  const [columns, rows] = dimensions(game.tray[selection].cells);
  const x = event.clientX - columns * cell / 2;
  const pieceHeight = rows * row;
  const fingerOffset = event.pointerType === 'touch' ? pieceHeight + touchGap : pieceHeight / 2;
  const y = event.clientY - fingerOffset;
  floating.style.setProperty('--unit', `${cell}px`);
  floating.style.transform = `translate(${x}px, ${y}px)`;
  drag.x = Math.round((x - left) / cell);
  drag.y = Math.round((y - top) / row);
  preview(drag.x, drag.y);
}

tray.addEventListener('pointerdown', (event) => {
  const button = event.target.closest('.slot');
  if (!button || button.disabled || event.button !== 0 || drag) return;
  const slot = Number(button.dataset.slot);
  drag = { button, slot, pointerId: event.pointerId, left: event.clientX, top: event.clientY, moving: false };
  button.setPointerCapture(event.pointerId);
});

window.addEventListener('pointermove', (event) => {
  if (drag?.pointerId !== event.pointerId) return;
  if (!drag.moving) {
    if (Math.hypot(event.clientX - drag.left, event.clientY - drag.top) < 6) return;
    drag.moving = true;
    selection = drag.slot;
    vibrate(pickupPulse);
    updateSelection();
    drag.button.classList.add('dragging');
    floating.replaceChildren(pieceElement(game.tray[selection]));
    floating.hidden = false;
  }
  followPointer(event);
});

function finishPointer(event) {
  if (drag?.pointerId !== event.pointerId) return;
  const released = event.type === 'pointerup';
  if (released && drag.moving) followPointer(event);
  const { moving, slot, x, y, button } = drag;
  drag = null;
  button.classList.remove('dragging');
  floating.hidden = true;
  clearPreview();
  if (moving) {
    if (released) place(x, y);
    selection = null;
    updateSelection();
  } else if (released) {
    select(slot);
  }
}

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  window.addEventListener(type, finishPointer);
}

tray.addEventListener('click', (event) => {
  const button = event.target.closest('.slot');
  if (!button || button.disabled || event.detail !== 0) return;
  select(Number(button.dataset.slot));
  if (selection !== null) {
    keyboardBoard = true;
    board.focus();
  }
});

board.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (tile && !drag) place(Number(tile.dataset.x), Number(tile.dataset.y));
});

board.addEventListener('focus', () => {
  if (keyboardBoard) preview(cursor.x, cursor.y, true);
});
board.addEventListener('blur', () => {
  keyboardBoard = false;
  if (!drag) clearPreview();
});
board.addEventListener('keydown', (event) => {
  if (drag) return;
  const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (Object.hasOwn(offsets, event.key)) {
    const [dx, dy] = offsets[event.key];
    cursor.x = Math.max(0, Math.min(game.settings.width - 1, cursor.x + dx));
    cursor.y = Math.max(0, Math.min(game.settings.height - 1, cursor.y + dy));
    keyboardBoard = true;
    status.textContent = `Rad ${cursor.y + 1}, kolonne ${cursor.x + 1}.`;
  } else if (event.key === 'Enter' || event.key === ' ') {
    place(cursor.x, cursor.y);
  } else if (event.key === 'Escape') {
    selection = null;
    updateSelection();
  } else {
    return;
  }
  event.preventDefault();
  preview(cursor.x, cursor.y, true);
});

function undo() {
  if (drag || !game.undo()) return;
  resetScore();
  selection = null;
  clearPreview();
  renderBoard();
  renderTray();
  checkMoves();
  status.textContent = 'Siste plassering er angret.';
}

byId('undo').addEventListener('click', undo);
byId('undo-stuck').addEventListener('click', undo);

function fillSettings() {
  const settings = game.settings;
  for (const name of ['width', 'height', 'colors', 'count', 'refill']) fields[name].value = settings[name];
  for (const option of sizes) option.checked = settings.sizes.includes(Number(option.value));
  sizes[0].setCustomValidity('');
  fields.blocks.checked = settings.blocks;
  fields.favorLines.checked = settings.favorLines;
  fields.onlyPlaceable.checked = settings.onlyPlaceable;
  fields.rotate.checked = settings.rotate;
  fields.mirror.checked = settings.mirror;
}

function renderScores() {
  byId('empty-scores').hidden = scores.length > 0;
  byId('scores').replaceChildren(...scores.map(({ date, score }) => {
    const entry = document.createElement('li');
    entry.textContent = `${date}: ${formatScore(score)}`;
    return entry;
  }));
}

for (const button of document.querySelectorAll('[data-dialog]')) {
  button.addEventListener('click', () => {
    if (drag) return;
    if (button.dataset.dialog === 'settings-dialog') fillSettings();
    else renderScores();
    byId(button.dataset.dialog).showModal();
  });
}
for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}
for (const name of ['width', 'height']) {
  fields[name].min = 1;
  fields[name].max = MAX_BOARD_SIZE;
}
fields.count.max = MAX_TRAY_SIZE;
settingsForm.addEventListener('change', (event) => {
  if (['sizes', 'blocks'].includes(event.target.name)) sizes[0].setCustomValidity('');
});
settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(settingsForm);
  const chosenSizes = form.getAll('sizes').map(Number);
  const blocks = form.has('blocks');
  if (chosenSizes.length === 0 && !blocks) {
    sizes[0].setCustomValidity('Velg minst én brikkestørrelse eller aktiver blokker.');
    sizes[0].reportValidity();
    return;
  }
  const settings = validateSettings({
    width: Number(form.get('width')), height: Number(form.get('height')), sizes: chosenSizes,
    colors: Number(form.get('colors')), count: Number(form.get('count')), refill: form.get('refill'),
    blocks, favorLines: form.has('favorLines'), rotate: form.has('rotate'), mirror: form.has('mirror'),
    onlyPlaceable: form.has('onlyPlaceable'),
  });
  save(settingsKey, settings);
  settingsForm.closest('dialog').close();
  start(settings);
});

stuckDialog.addEventListener('cancel', (event) => event.preventDefault());
byId('redeal').addEventListener('click', () => {
  selection = null;
  clearPreview();
  game.deal();
  renderTray();
  checkMoves();
  if (stuckDialog.open) status.textContent = 'Ingen av de nye brikkene passer.';
});
function finishRound(won) {
  game.finished = true;
  selection = null;
  clearPreview();
  renderTray();
  byId('play-again').hidden = false;
  byId('instructions').hidden = true;
  const date = localDate();
  scores.push({ date, score: game.score });
  scores.sort((a, b) => b.score - a.score);
  scores.splice(10);
  const stored = save(scoresKey, scores);
  byId('finished-title').textContent = won ? 'Gratulerer!' : 'Runden er avsluttet';
  const finalDate = byId('final-date');
  finalDate.dateTime = finalDate.textContent = date;
  byId('final-score').textContent = formatScore(game.score);
  byId('score-storage').hidden = stored;
  if (stuckDialog.open) stuckDialog.close();
  if (waves.length) afterCount = () => finishedDialog.showModal();
  else finishedDialog.showModal();
}

byId('finish').addEventListener('click', () => {
  if (!game.finished) finishRound(false);
});
byId('restart').addEventListener('click', () => {
  finishedDialog.close();
  start(game.settings);
});
byId('play-again').addEventListener('click', () => start(game.settings));

byId('version').textContent = `v${VERSION}`;
start(validateSettings(load(settingsKey, DEFAULTS)));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(`./sw.js?v=${VERSION}`).catch((error) => {
    console.warn('Kunne ikke registrere service worker.', error);
  });
}
