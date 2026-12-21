export const VERSION = 7;
export const MAX_BOARD_SIZE = 30;
export const MAX_TRAY_SIZE = 10;

export const DEFAULTS = {
  width: 11, height: 11, sizes: [2, 3, 4, 5], colors: 3, count: 3,
  refill: 'immediate', rotate: false, mirror: false, blocks: false,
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

function randomPiece(settings, random, tray) {
  const occupied = new Set();
  for (const piece of tray) {
    if (!piece) continue;
    for (const shape of orientations(piece.cells, settings)) occupied.add(shape.join(';'));
  }

  const groups = settings.sizes.map((size) => shapes[size]);
  if (settings.blocks) groups.push(blocks);
  const available = groups.map((group) =>
    group.filter((shape) => !occupied.has(shape.join(';'))))
    .filter((options) => options.length > 0);
  if (!available.length) return null;

  const pick = (items) => items[Math.floor(random() * items.length)];
  return { cells: pick(pick(available)), color: 1 + Math.floor(random() * settings.colors) };
}

export class Game {
  constructor(settings = DEFAULTS, random = Math.random) {
    this.settings = settings;
    this.random = random;
    this.board = Array.from({ length: settings.height }, () => Array(settings.width).fill(0));
    this.score = 0;
    this.finished = false;
    this.previous = null;
    this.deal();
  }

  deal() {
    this.tray = [];
    for (let slot = 0; slot < this.settings.count; slot++) {
      this.tray.push(randomPiece(this.settings, this.random, this.tray));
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
    for (const [dx, dy] of piece.cells) this.board[y + dy][x + dx] = piece.color;
    const cleared = new Map();
    let points = piece.cells.length;
    const scoreLine = (line) => {
      const colors = line.map(([x, y]) => this.board[y][x]);
      if (colors.includes(0)) return;
      points += line.length * (colors.every((color) => color === colors[0]) ? 50 : 10);
      line.forEach(([x, y], index) => cleared.set(`${x},${y}`, { x, y, color: colors[index] }));
    };

    const { width, height, refill } = this.settings;
    for (let row = 0; row < height; row++) {
      scoreLine(Array.from({ length: width }, (_, column) => [column, row]));
    }
    for (let column = 0; column < width; column++) {
      scoreLine(Array.from({ length: height }, (_, row) => [column, row]));
    }
    for (const { x, y } of cleared.values()) this.board[y][x] = 0;
    this.score += points;
    this.tray[slot] = null;
    const won = this.board.every((row) => row.every((color) => color === 0));
    if (won) this.finished = true;
    else if (refill === 'immediate') this.tray[slot] = randomPiece(this.settings, this.random, this.tray);
    else if (this.tray.every((item) => !item)) this.deal();
    return { points, cleared: [...cleared.values()], won };
  }
}

export function localDate(date = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatScore(score) {
  return String(score).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
