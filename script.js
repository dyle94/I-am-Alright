'use strict';
const INTERVAL_MS = 1000;
const sources = [1, 2, 3].map(n => `url("./assets/${n}.png")`);
const wall = document.querySelector('#wall');
const reveal = document.querySelector('#reveal');
const pauseButton = document.querySelector('#pause');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reducedMotion.matches;
let cells = [];
let selectedIndex = -1;
let covered = new Set();
let geometry;
let timer;
let layoutKey = '';

function revealBounds(index, columns, rows) {
  const column = Math.min(columns - 3, Math.max(0, index % columns - 1));
  const row = Math.min(rows - 3, Math.max(0, Math.floor(index / columns) - 1));
  return { column, row };
}

function selectCell(index) {
  if (selectedIndex >= 0 && cells[selectedIndex]) cells[selectedIndex].node.setAttribute('aria-pressed', 'false');
  selectedIndex = index;
  cells[index].node.setAttribute('aria-pressed', 'true');
  const { columns, visibleRows, gap, tileWidth, tileHeight, padding } = geometry;
  const { column, row } = revealBounds(index, columns, visibleRows);
  covered = new Set();
  for (let y = row; y < row + 3; y++) {
    for (let x = column; x < column + 3; x++) covered.add(y * columns + x);
  }
  // Match the actual rendered tile edges, including both internal grid gaps.
  const first = cells[row * columns + column].node.getBoundingClientRect();
  const last = cells[(row + 2) * columns + column + 2].node.getBoundingClientRect();
  const origin = wall.getBoundingClientRect();
  Object.assign(reveal.style, {
    left: `${first.left - origin.left}px`,
    top: `${first.top - origin.top}px`,
    width: `${last.right - first.left}px`,
    height: `${last.bottom - first.top}px`
  });
  reveal.hidden = false;
}

function layout() {
  const style = getComputedStyle(wall);
  const columns = Number(style.getPropertyValue('--columns'));
  const gap = parseFloat(style.columnGap) || 0;
  const padding = parseFloat(style.paddingLeft);
  const tileWidth = Math.max(1, (wall.clientWidth - padding * 2 - gap * (columns - 1)) / columns);
  const tileHeight = tileWidth * 1.25;
  const availableHeight = wall.clientHeight - padding * 2;
  const rows = Math.max(3, Math.ceil((availableHeight + gap) / (tileHeight + gap)));
  const visibleRows = Math.max(3, Math.floor((availableHeight + gap) / (tileHeight + gap)));
  geometry = { columns, visibleRows, gap, tileWidth, tileHeight, padding };
  const key = `${columns}:${rows}`;
  if (key !== layoutKey) {
    layoutKey = key;
    const previous = cells;
    const fragment = document.createDocumentFragment();
    cells = Array.from({ length: columns * rows }, (_, index) => {
      const node = document.createElement('button');
      const frame = previous[index]?.frame ?? Math.floor(Math.random() * 3);
      node.type = 'button';
      node.className = 'tile';
      node.setAttribute('aria-label', `사진 ${index + 1} — 특별 이미지 확대 보기`);
      node.setAttribute('aria-pressed', 'false');
      node.style.backgroundImage = sources[frame];
      node.addEventListener('click', () => selectCell(index));
      fragment.append(node);
      return { node, frame };
    });
    wall.replaceChildren(fragment);
  }
  if (selectedIndex >= 0) selectCell(Math.min(selectedIndex, cells.length - 1));
}

function advance() {
  cells.forEach((cell, index) => {
    if (covered.has(index)) return;
    cell.frame = (cell.frame + 1 + Math.floor(Math.random() * 2)) % 3;
    cell.node.style.backgroundImage = sources[cell.frame];
  });
}

function schedule() {
  clearInterval(timer);
  if (!paused && !document.hidden) timer = setInterval(advance, INTERVAL_MS);
  pauseButton.textContent = paused ? '▶' : 'Ⅱ';
  pauseButton.setAttribute('aria-label', paused ? '이미지 전환 재생' : '이미지 전환 일시정지');
  pauseButton.setAttribute('aria-pressed', String(paused));
}
pauseButton.addEventListener('click', () => { paused = !paused; schedule(); });
document.addEventListener('visibilitychange', schedule);
reducedMotion.addEventListener('change', event => { paused = event.matches; schedule(); });

// Reserve image dimensions in HTML, so the first bottom position is stable.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function startAtBottom() { window.scrollTo(0, document.documentElement.scrollHeight); }
layout();
startAtBottom();
requestAnimationFrame(startAtBottom);
window.addEventListener('pageshow', startAtBottom);
new ResizeObserver(layout).observe(wall);
Promise.all([1, 2, 3, 'Click'].map(n => new Promise(resolve => {
  const image = new Image();
  image.onload = resolve;
  image.onerror = resolve;
  image.src = `./assets/${n}.png`;
}))).then(schedule);
