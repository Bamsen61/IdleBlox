export const VERSION = 14;
export const MAX_BOARD_SIZE = 30;
export const MAX_TRAY_SIZE = 10;

export const DEFAULTS = {
  width: 11, height: 11, sizes: [2, 3, 4, 5], colors: 3, count: 3,
  refill: 'immediate', rotate: false, mirror: false, blocks: false, favorLines: false,
};

function normalize(cells) {
  const left = Math.min(...cells.map(([x]) => x));
  const top = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]) => [x - left, y - top])
    .sort(([a, b], [c, d]) => b - d || a - c);
}

function rotate(cells, reverse = false) {
  return normalize(cells.map(([x, y]) => reverse ? [y, -x] : [-y, x]));
}

function mirror(cells, vertical = false) {
  return normalize(cells.map(([x, y]) => vertical ? [x, -y] : [-x, y]));
}

export function dimensions(cells) {
  return [Math.max(...cells.map(([x]) => x)) + 1, Math.max(...cells.map(([, y]) => y)) + 1];
}

export function orientations(cells, settings) {
  const unique = new Map();
  const variants = [cells];
  if (settings.mirror) {
    variants.push(mirror(cells));
    if (!settings.rotate) variants.push(mirror(cells, true), mirror(mirror(cells), true));
  }
  for (let shape of variants) {
    for (let turn = 0; turn < (settings.rotate ? 4 : 1); turn++) {
      unique.set(shape.join(';'), shape);
      if (settings.rotate) shape = rotate(shape);
    }
  }
  return [...unique.values()];
}

const shapes = [[], [[[0, 0]]]];
for (let size = 2; size <= 5; size++) {
  const unique = new Map();
  for (const shape of shapes[size - 1]) {
    for (const [x, y] of shape) {
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const next = [x + dx, y + dy];
        if (shape.some(([a, b]) => a === next[0] && b === next[1])) continue;
        const grown = normalize([...shape, next]);
        unique.set(grown.join(';'), grown);
      }
    }
  }
  shapes.push([...unique.values()]);
}

const blocks = [9, 6].map((size) =>
  Array.from({ length: size }, (_, i) => [i % 3, Math.floor(i / 3)]));

function uniqueForms(settings) {
  const candidates = settings.sizes.flatMap((size) => shapes[size]);
  if (settings.blocks) candidates.push(...blocks);
  const byOrientation = new Map();
  const forms = [];
  for (const cells of candidates) {
    let form = byOrientation.get(cells.join(';'));
    if (!form) {
      form = { starts: [], variants: orientations(cells, settings) };
      forms.push(form);
      for (const variant of form.variants) byOrientation.set(variant.join(';'), form);
    }
    form.starts.push(cells);
  }
  return forms;
}

function lineGaps(board) {
  const rows = board.map(() => []);
  const columns = board[0].map(() => []);
  board.forEach((row, y) => row.forEach((color, x) => {
    if (color) return;
    rows[y].push([x, y]);
    columns[x].push([x, y]);
  }));
  // The longest straight piece spans five cells. Both blocks span at most three.
  return [...rows, ...columns].filter((line) => line.length > 0 && line.length <= 5);
}

export class Game {
  constructor(settings = DEFAULTS, random = Math.random) {
    this.settings = settings;
    this.random = random;
    this.forms = uniqueForms(settings);
    this.board = Array.from({ length: settings.height }, () => Array(settings.width).fill(0));
    this.score = 0;
    this.finished = false;
    this.previous = null;
    this.deal();
  }

  deal() {
    this.tray = Array(this.settings.count).fill(null);
    this.refillTray();
  }

  canCompleteLine(cells, gaps) {
    return gaps.some((line) => {
      if (line.length > cells.length) return false;
      // A placement that completes this line must cover its first gap.
      const [[x, y]] = line;
      return cells.some(([dx, dy]) => {
        const left = x - dx;
        const top = y - dy;
        return line.every(([gx, gy]) => cells.some(([a, b]) => left + a === gx && top + b === gy))
          && this.fits(cells, left, top);
      });
    });
  }

  refillTray() {
    const occupied = new Set(this.tray.filter(Boolean).map((piece) => piece.cells.join(';')));
    const gaps = this.settings.favorLines ? lineGaps(this.board) : [];
    let tickets = [];
    for (const form of this.forms) {
      if (form.variants.some((cells) => occupied.has(cells.join(';')))) continue;
      tickets.push(form);
      if (gaps.length && form.variants.some((cells) => this.canCompleteLine(cells, gaps))) {
        tickets.push(form, form);
      }
    }
    const pick = (items) => items[Math.floor(this.random() * items.length)];
    for (let slot = 0; slot < this.tray.length && tickets.length; slot++) {
      if (this.tray[slot]) continue;
      const form = pick(tickets);
      this.tray[slot] = { cells: pick(form.starts), color: 1 + Math.floor(this.random() * this.settings.colors) };
      tickets = tickets.filter((entry) => entry !== form);
    }
  }

  transform(slot, method, reverse = false) {
    const piece = this.tray[slot];
    if (this.finished || !piece || !this.settings[method]) return;
    piece.cells = method === 'rotate' ? rotate(piece.cells, reverse) : mirror(piece.cells, reverse);
  }

  get canUndo() {
    return !this.finished && this.previous !== null;
  }

  undo() {
    if (!this.canUndo) return false;
    Object.assign(this, this.previous);
    this.previous = null;
    return true;
  }

  fits(cells, x, y) {
    return cells.every(([dx, dy]) => this.board[y + dy]?.[x + dx] === 0);
  }

  hasMove() {
    const { width, height } = this.settings;
    return this.tray.some((piece) => piece && orientations(piece.cells, this.settings).some((cells) => {
      const [w, h] = dimensions(cells);
      for (let y = 0; y <= height - h; y++) {
        for (let x = 0; x <= width - w; x++) {
          if (this.fits(cells, x, y)) return true;
        }
      }
      return false;
    }));
  }

  place(slot, x, y) {
    const piece = this.tray[slot];
    if (this.finished || !piece || !this.fits(piece.cells, x, y)) return null;

    this.previous = structuredClone({ board: this.board, tray: this.tray, score: this.score });
    const placed = piece.cells.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
    for (const { x, y } of placed) this.board[y][x] = piece.color;

    const { width, refill } = this.settings;
    const lines = [];
    this.board.forEach((row, y) => {
      if (row.every(Boolean)) lines.push(row.map((_, x) => ({ x, y })));
    });
    for (let column = 0; column < width; column++) {
      if (this.board.every(row => row[column])) lines.push(this.board.map((_, y) => ({ x: column, y })));
    }
    const byCell = new Map();
    const addPoints = ({ x, y }, value) => {
      const key = y * width + x;
      const award = byCell.get(key);
      if (award) award.value += value;
      else byCell.set(key, { x, y, value });
    };
    for (const cell of placed) addPoints(cell, 1);
    const cleared = [];
    const lineValue = 3 ** lines.length;
    for (const line of lines) {
      for (const cell of line) {
        addPoints(cell, lineValue);
        const { x, y } = cell;
        const color = this.board[y][x];
        if (!color) continue;
        cleared.push({ x, y, color });
        this.board[y][x] = 0;
      }
    }
    const awards = [...byCell.values()];
    const points = awards.reduce((sum, award) => sum + award.value, 0);
    this.score += points;
    this.tray[slot] = null;
    const won = this.board.every((row) => row.every((color) => color === 0));
    if (won) this.finished = true;
    else if (refill === 'immediate') this.refillTray();
    else if (this.tray.every((item) => !item)) this.deal();
    return { points, awards, cleared, won };
  }
}

export function localDate(date = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatScore(score) {
  return String(score).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
