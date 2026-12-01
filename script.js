/* Mini Arcade — game collection */
const $ = s => document.querySelector(s);
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[R(0, a.length - 1)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => c != null && n.append(c));
  return n;
}
const btn = (label, fn, cls = 'game-button') => h('button', { type: 'button', class: cls, onclick: fn }, label);
const canvasPos = (c, e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * c.width / (r.width || c.width), y: (e.clientY - r.top) * c.height / (r.height || c.height) }; };

/* ---------- Game catalogue ---------- */
const GAMES = [
  { id: '2048', name: '2048', cat: 'Numbers', icon: '🔢', desc: 'Slide and merge tiles to reach 2048.', tint: '#dcfce7', best: [false, ' pts'] },
  { id: 'mines', name: 'Minesweeper', cat: 'Numbers', icon: '💣', desc: 'Clear the field without hitting a mine.', tint: '#fee2e2', best: [true, ' sec'] },
  { id: 'sudoku', name: 'Sudoku Mini', cat: 'Numbers', icon: '🧮', desc: 'Fill every row, column and box with 1–9.', tint: '#dbeafe', best: [true, ' sec'] },
  { id: 'fifteen', name: '15 Puzzle', cat: 'Numbers', icon: '🧩', desc: 'Slide tiles into numerical order.', tint: '#fef3c7', best: [true, ' moves'] },
  { id: 'lights', name: 'Lights Out', cat: 'Numbers', icon: '💡', desc: 'Switch off every light on the board.', tint: '#fef3c7', best: [true, ' moves'] },
  { id: 'guess', name: 'Number Guess', cat: 'Numbers', icon: '🎯', desc: 'Find the secret number in fewer guesses.', tint: '#dcfce7', best: [true, ' guesses'] },
  { id: 'snake', name: 'Snake', cat: 'Classic', icon: '🐍', desc: 'Eat, grow and avoid your own tail.', tint: '#dcfce7', best: [false, ' pts'] },
  { id: 'breakout', name: 'Breakout', cat: 'Classic', icon: '🧱', desc: 'Bounce the ball and clear the bricks.', tint: '#fee2e2', best: [false, ' pts'] },
  { id: 'pong', name: 'Pong', cat: 'Classic', icon: '🏓', desc: 'First to five points beats the computer.', tint: '#fee2e2', best: [false, ' wins'] },
  { id: 'ttt', name: 'Tic-Tac-Toe', cat: 'Classic', icon: '⭕', desc: 'Beat the computer at three in a row.', tint: '#fee2e2', best: [false, ' wins'] },
  { id: 'memory', name: 'Memory Match', cat: 'Memory', icon: '🧠', desc: 'Find all matching pairs.', tint: '#fef3c7', best: [true, ' moves'] },
  { id: 'simon', name: 'Simon Says', cat: 'Memory', icon: '🎨', desc: 'Repeat the growing color sequence.', tint: '#dcfce7', best: [false, ' level'] },
  { id: 'sequence', name: 'Sequence Recall', cat: 'Memory', icon: '🔁', desc: 'Remember the digits, then type them back.', tint: '#fef3c7', best: [false, ' level'] },
  { id: 'wordle', name: 'Word Guess', cat: 'Words', icon: '🔤', desc: 'Guess the five-letter hidden word.', tint: '#ccfbf1', best: [true, ' guesses'] },
  { id: 'hangman', name: 'Hangman', cat: 'Words', icon: '🪢', desc: 'Guess the word before you run out of tries.', tint: '#ccfbf1', best: [true, ' misses'] },
  { id: 'typing', name: 'Typing Sprint', cat: 'Words', icon: '⌨️', desc: 'Type a sentence fast and accurately.', tint: '#ccfbf1', best: [false, ' WPM'] },
  { id: 'reaction', name: 'Reaction Test', cat: 'Quick', icon: '⚡', desc: 'Tap the moment the panel turns green.', tint: '#ffe4e6', best: [true, ' ms'] },
  { id: 'click', name: 'Click Sprint', cat: 'Quick', icon: '👆', desc: 'How many clicks in ten seconds?', tint: '#ffe4e6', best: [false, ' clicks'] },
  { id: 'rps', name: 'Rock Paper Scissors', cat: 'Quick', icon: '✊', desc: 'A quick match against the computer.', tint: '#ffe4e6', best: [false, ' wins'] },
  { id: 'math', name: 'Math Sprint', cat: 'Quick', icon: '➗', desc: 'Solve as many sums as you can in 30s.', tint: '#ffe4e6', best: [false, ' correct'] }
];

/* ---------- Session plumbing ---------- */
let state = { category: 'All', favOnly: false, query: '' };
let favorites = store.get('favs', []);
let played = store.get('played', []);
let session = null;

function makeCtx(id, root) {
  const cleanups = [];
  const meta = GAMES.find(g => g.id === id);
  return {
    root,
    status: t => { $('#game-status').textContent = t; },
    hint: t => root.append(h('p', { class: 'game-hint' }, t)),
    best(v) {
      const key = 'best_' + id, old = store.get(key, null);
      if (old === null || (meta.best[0] ? v < old : v > old)) store.set(key, v);
      updateBestLine(id);
    },
    listen(target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); },
    timer(fn, ms) { const t = setInterval(fn, ms); cleanups.push(() => clearInterval(t)); return t; },
    later(fn, ms) { const t = setTimeout(fn, ms); cleanups.push(() => clearTimeout(t)); return t; },
    frame(fn) { let raf; const loop = t => { fn(t); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); cleanups.push(() => cancelAnimationFrame(raf)); },
    destroy() { cleanups.splice(0).forEach(f => f()); }
  };
}

function updateBestLine(id) {
  const g = GAMES.find(x => x.id === id), v = store.get('best_' + id, null);
  $('#game-best').textContent = `Best: ${v == null ? '—' : v + g.best[1]}`;
}

function endSession() { if (session) { session.ctx.destroy(); session = null; } }

function startGame(id) {
  endSession();
  const root = $('#game-stage');
  root.innerHTML = '';
  const ctx = makeCtx(id, root);
  session = { id, ctx };
  ctx.status('Have fun!');
  updateBestLine(id);
  GAME_FNS[id](ctx);
}

function renderGrid() {
  const q = state.query.trim().toLowerCase();
  const list = GAMES.filter(g => (state.category === 'All' || g.cat === state.category) &&
    (!state.favOnly || favorites.includes(g.id)) &&
    (!q || g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q)));
  $('#section-label').textContent = state.favOnly ? 'Favorites' : state.category === 'All' ? 'All games' : state.category;
  $('#game-count').textContent = `(${list.length})`;
  $('#favorite-count').textContent = favorites.length;
  $('#played-count').textContent = played.length;
  $('#game-grid').innerHTML = list.map(g => {
    const fav = favorites.includes(g.id);
    return `<div class="col"><article class="game-card" data-cat="${g.cat}" data-id="${g.id}" tabindex="0" role="button" aria-label="Play ${g.name}">
      <div class="d-flex justify-content-between align-items-start">
        <div class="game-icon" style="--tint:${g.tint};background:${g.tint}">${g.icon}</div>
        <button type="button" class="fav-btn ${fav ? 'saved' : ''}" data-fav="${g.id}" aria-label="Favorite ${g.name}" aria-pressed="${fav}">${fav ? '♥' : '♡'}</button>
      </div>
      <h3>${g.name}</h3><p>${g.desc}</p>
      <div class="d-flex justify-content-between align-items-center mt-auto pt-3">
        <span class="tag" data-cat="${g.cat}">${g.cat}</span><span class="play-label">Play ↗</span>
      </div></article></div>`;
  }).join('') || '<div class="col-12"><p class="game-hint text-center py-5">No games match. Try another search or category.</p></div>';
}

function toggleFavorite(id) {
  favorites = favorites.includes(id) ? favorites.filter(x => x !== id) : [...favorites, id];
  store.set('favs', favorites);
  renderGrid();
}

/* ---------- Games ---------- */
function game2048(ctx) {
  const board = Array(16).fill(0);
  let score = 0, over = false;
  const scoreEl = h('b', { class: 'score-line' }, 'Score: 0');
  const grid = h('div', { class: 'board board-2048' });
  const addTile = () => { const e = board.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (e.length) board[pick(e)] = Math.random() < 0.9 ? 2 : 4; };
  const canMove = () => board.some((v, i) => !v || (i % 4 < 3 && board[i + 1] === v) || (i < 12 && board[i + 4] === v));
  const draw = () => { grid.innerHTML = board.map(v => `<div class="tile" data-v="${v}">${v || ''}</div>`).join(''); scoreEl.textContent = `Score: ${score}`; };
  function slide(dir) {
    const before = board.join(); let gained = 0;
    for (let n = 0; n < 4; n++) {
      let idx = [0, 1, 2, 3].map(k => (dir === 'left' || dir === 'right') ? n * 4 + k : k * 4 + n);
      if (dir === 'right' || dir === 'down') idx.reverse();
      const vals = idx.map(i => board[i]).filter(Boolean), out = [];
      for (let k = 0; k < vals.length; k++) {
        if (vals[k] === vals[k + 1]) { out.push(vals[k] * 2); gained += vals[k] * 2; k++; } else out.push(vals[k]);
      }
      while (out.length < 4) out.push(0);
      idx.forEach((i, k) => { board[i] = out[k]; });
    }
    score += gained;
    return board.join() !== before;
  }
  const move = dir => {
    if (over || !slide(dir)) return;
    addTile(); draw(); ctx.best(score);
    if (!canMove()) { over = true; ctx.status(`Game over · Score ${score}`); }
    else ctx.status(board.includes(2048) ? 'You reached 2048! Keep going…' : `Score ${score}`);
  };
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
  ctx.listen(document, 'keydown', e => { const d = KEYS[e.key]; if (d) { e.preventDefault(); move(d); } });
  let sx = 0, sy = 0;
  ctx.listen(grid, 'touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  ctx.listen(grid, 'touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }, { passive: true });
  const pad = h('div', { class: 'dpad' }, h('span'), btn('▲', () => move('up')), h('span'),
    btn('◀', () => move('left')), h('span'), btn('▶', () => move('right')),
    h('span'), btn('▼', () => move('down')), h('span'));
  ctx.root.append(h('div', { class: 'game-row' }, scoreEl), grid, pad);
  addTile(); addTile(); draw();
  ctx.hint('Combine equal tiles to reach 2048. Use arrow keys, WASD, the pad or swipe.');
}

function gameMines(ctx) {
  const W = 8, N = 64, MINES = 10;
  let mines = null, shown = Array(N).fill(false), flags = Array(N).fill(false), over = false, flagMode = false, t0 = 0;
  const nbrs = i => { const r = Math.floor(i / W), c = i % W, out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && rr < W && cc >= 0 && cc < W) out.push(rr * W + cc); } return out; };
  const countAt = i => nbrs(i).filter(j => mines[j]).length;
  const place = safe => {
    const avoid = new Set([safe, ...nbrs(safe)]);
    mines = Array(N).fill(false);
    shuffle([...Array(N).keys()].filter(i => !avoid.has(i))).slice(0, MINES).forEach(i => { mines[i] = true; });
    t0 = Date.now();
  };
  const counter = h('b');
  const timeEl = h('span', { class: 'game-hint' }, 'Time 0s');
  const modeBtn = btn('⛏ Dig', () => {
    flagMode = !flagMode; modeBtn.classList.toggle('active', flagMode); modeBtn.textContent = flagMode ? '🚩 Flag' : '⛏ Dig';
  });
  const grid = h('div', { class: 'mine-grid' });
  const draw = () => {
    grid.innerHTML = Array.from({ length: N }, (_, i) => {
      let cls = 'mine-cell', txt = '';
      if (shown[i]) {
        cls += ' revealed';
        if (mines[i]) { cls += ' mine'; txt = '💣'; }
        else { const n = countAt(i); if (n) { txt = n; cls += ' n' + n; } }
      } else if (flags[i]) txt = '🚩';
      return `<button type="button" class="${cls}" data-i="${i}" aria-label="cell ${i + 1}">${txt}</button>`;
    }).join('');
    counter.textContent = `💣 ${MINES - flags.filter(Boolean).length}`;
  };
  const reveal = i => {
    if (over || shown[i] || flags[i]) return;
    if (!mines) place(i);
    if (mines[i]) {
      over = true; mines.forEach((m, k) => { if (m) shown[k] = true; });
      ctx.status('💥 Boom! That was a mine. Restart to try again.'); return draw();
    }
    const stack = [i];
    while (stack.length) {
      const k = stack.pop();
      if (shown[k] || flags[k]) continue;
      shown[k] = true;
      if (countAt(k) === 0) nbrs(k).forEach(j => { if (!shown[j]) stack.push(j); });
    }
    if (shown.filter(Boolean).length === N - MINES) {
      over = true; const secs = Math.round((Date.now() - t0) / 1000);
      ctx.status(`Field cleared in ${secs}s! 🎉`); ctx.best(secs);
    }
    draw();
  };
  const toggleFlag = i => { if (over || shown[i]) return; flags[i] = !flags[i]; draw(); };
  ctx.listen(grid, 'click', e => { const b = e.target.closest('[data-i]'); if (b) flagMode ? toggleFlag(+b.dataset.i) : reveal(+b.dataset.i); });
  ctx.listen(grid, 'contextmenu', e => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); toggleFlag(+b.dataset.i); } });
  ctx.timer(() => { if (mines && !over) timeEl.textContent = `Time ${Math.floor((Date.now() - t0) / 1000)}s`; }, 1000);
  ctx.root.append(h('div', { class: 'game-row' }, counter, modeBtn, timeEl), grid);
  draw();
  ctx.status('Clear the field. Your first tap is always safe.');
  ctx.hint('Tap to dig · Right-click or use Flag mode to mark mines');
}

function gameSudoku(ctx) {
  const BASE = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
  const map = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const solution = [...BASE].map(d => map[+d - 1]);
  const givens = new Set(shuffle([...Array(81).keys()]).slice(0, 36));
  const start = Date.now();
  const grid = h('div', { class: 'sudoku-grid' });
  const cells = solution.map((v, i) => {
    const given = givens.has(i), c = i % 9, r = Math.floor(i / 9);
    const cls = ['sudoku-cell', given ? 'given' : '', c === 2 || c === 5 ? 'bc-r' : '', r === 2 || r === 5 ? 'bc-b' : ''].join(' ');
    const inp = h('input', { class: cls, inputmode: 'numeric', maxlength: '1', autocomplete: 'off', 'aria-label': `row ${r + 1} column ${c + 1}`, value: given ? String(v) : '', disabled: given });
    grid.append(inp);
    return inp;
  });
  const clashes = i => {
    const r = Math.floor(i / 9), c = i % 9, v = cells.map(x => x.value ? +x.value : 0);
    return v.some((x, j) => j !== i && x && x === v[i] && (Math.floor(j / 9) === r || j % 9 === c ||
      (Math.floor(Math.floor(j / 9) / 3) === Math.floor(r / 3) && Math.floor((j % 9) / 3) === Math.floor(c / 3))));
  };
  const check = () => {
    let bad = 0;
    cells.forEach((cell, i) => { const clash = cell.value && clashes(i); cell.classList.toggle('bad', !!clash); if (clash) bad++; });
    const full = cells.every(x => x.value);
    if (full && !bad) { const s = Math.round((Date.now() - start) / 1000); ctx.status(`Solved in ${s} seconds! 🎉`); ctx.best(s); }
    else ctx.status(bad ? `${bad} cell(s) clash — highlighted in red.` : 'No clashes so far. Keep going!');
  };
  ctx.listen(grid, 'input', e => { e.target.value = e.target.value.replace(/[^1-9]/g, '').slice(-1); check(); });
  ctx.listen(grid, 'keydown', e => {
    const i = cells.indexOf(e.target); if (i < 0) return;
    const r = Math.floor(i / 9), c = i % 9;
    const j = { ArrowLeft: c > 0 && i - 1, ArrowRight: c < 8 && i + 1, ArrowUp: r > 0 && i - 9, ArrowDown: r < 8 && i + 9 }[e.key];
    if (j !== undefined && j !== false) { e.preventDefault(); cells[j].focus(); }
  });
  ctx.root.append(grid, h('div', { class: 'game-row' }, btn('Check', check)));
  ctx.hint('Fill the empty cells with digits 1–9. Each row, column and box needs every digit once.');
  check();
}

function gameFifteen(ctx) {
  const adj = z => { const r = Math.floor(z / 4), c = z % 4, o = []; if (r > 0) o.push(z - 4); if (r < 3) o.push(z + 4); if (c > 0) o.push(z - 1); if (c < 3) o.push(z + 1); return o; };
  const t = [...Array(15).keys()].map(k => k + 1).concat(0);
  let z = 15, last = -1;
  for (let k = 0; k < 300; k++) { const n = pick(adj(z).filter(x => x !== last)); [t[z], t[n]] = [t[n], t[z]]; last = z; z = n; }
  let moves = 0, solved = false;
  const grid = h('div', { class: 'board-15' });
  const draw = () => { grid.innerHTML = t.map((v, i) => `<button type="button" class="tile15${v ? '' : ' blank'}" data-i="${i}">${v || ''}</button>`).join(''); };
  const tryMove = i => {
    const b = t.indexOf(0);
    if (solved || !adj(b).includes(i)) return;
    [t[b], t[i]] = [t[i], t[b]]; moves++; draw();
    if (t.every((v, k) => v === (k + 1) % 16)) { solved = true; ctx.status(`Solved in ${moves} moves! 🎉`); ctx.best(moves); }
    else ctx.status(`Moves: ${moves}`);
  };
  ctx.listen(grid, 'click', e => { const b = e.target.closest('[data-i]'); if (b) tryMove(+b.dataset.i); });
  ctx.listen(document, 'keydown', e => {
    const b = t.indexOf(0), tgt = { ArrowUp: b + 4, ArrowDown: b - 4, ArrowLeft: b + 1, ArrowRight: b - 1 }[e.key];
    if (tgt !== undefined) { e.preventDefault(); tryMove(tgt); }
  });
  ctx.root.append(grid); draw(); ctx.status('Moves: 0');
  ctx.hint('Tap a tile next to the gap, or use the arrow keys.');
}

function gameLights(ctx) {
  const press = (a, i) => [i, i - 5, i + 5, i % 5 ? i - 1 : -1, i % 5 < 4 ? i + 1 : -1].forEach(k => { if (k >= 0 && k < 25) a[k] = !a[k]; });
  let lights, moves = 0, solved = false;
  do { lights = Array(25).fill(false); for (let i = 0; i < 25; i++) if (Math.random() < 0.5) press(lights, i); } while (!lights.some(Boolean));
  const grid = h('div', { class: 'lights-grid' });
  const draw = () => { grid.innerHTML = lights.map((on, i) => `<button type="button" class="light-cell${on ? ' on' : ''}" data-i="${i}" aria-label="light ${i + 1}"></button>`).join(''); };
  ctx.listen(grid, 'click', e => {
    const b = e.target.closest('[data-i]'); if (!b || solved) return;
    press(lights, +b.dataset.i); moves++; draw();
    if (!lights.some(Boolean)) { solved = true; ctx.status(`All lights out in ${moves} moves! 🎉`); ctx.best(moves); }
    else ctx.status(`Moves: ${moves}`);
  });
  ctx.root.append(grid); draw(); ctx.status('Moves: 0');
  ctx.hint('Tap a light to toggle it and its neighbours. Turn them all off.');
}

function gameGuess(ctx) {
  const target = R(1, 100);
  let tries = 0, done = false;
  const input = h('input', { class: 'game-input', type: 'number', min: '1', max: '100', placeholder: '1 – 100', inputmode: 'numeric' });
  const history = h('div', { class: 'chip-row' });
  const submit = () => {
    if (done) return;
    const v = Number(input.value);
    if (input.value === '' || !Number.isInteger(v) || v < 1 || v > 100) return ctx.status('Pick a whole number from 1 to 100.');
    tries++; history.append(h('span', { class: 'chip' }, v)); input.value = '';
    if (v === target) { done = true; input.disabled = true; ctx.status(`Correct in ${tries} ${tries === 1 ? 'guess' : 'guesses'}! 🎉`); ctx.best(tries); return; }
    const gap = Math.abs(v - target);
    ctx.status((gap <= 3 ? 'Boiling hot! ' : gap <= 10 ? 'Warm. ' : 'Cold. ') + (v < target ? 'Go higher ↑' : 'Go lower ↓'));
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  ctx.root.append(h('div', { class: 'game-row' }, input, btn('Guess', submit)), history);
  ctx.status('Find the hidden number from 1 to 100.');
  ctx.later(() => input.focus(), 300);
}

function gameSnake(ctx) {
  const N = 20, CELL = 20, SIZE = N * CELL;
  const c = h('canvas', { class: 'game-canvas', width: SIZE, height: SIZE, role: 'img', 'aria-label': 'Snake board' });
  const g = c.getContext('2d');
  let snake, dir, queue, food, score, running = false, alive = true;
  const spawn = () => { let f; do { f = { x: R(0, N - 1), y: R(0, N - 1) }; } while (snake.some(s => s.x === f.x && s.y === f.y)); return f; };
  const reset = () => { snake = [{ x: 6, y: 10 }, { x: 5, y: 10 }, { x: 4, y: 10 }]; dir = { x: 1, y: 0 }; queue = []; score = 0; food = spawn(); running = false; alive = true; };
  const draw = () => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, SIZE, SIZE);
    g.fillStyle = '#f1f5f9'; for (let i = 0; i < N; i++) { g.fillRect(i * CELL, 0, 1, SIZE); g.fillRect(0, i * CELL, SIZE, 1); }
    g.fillStyle = '#dc2626'; g.beginPath(); g.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 3, 0, Math.PI * 2); g.fill();
    snake.forEach((s, i) => { g.fillStyle = i ? '#22c55e' : '#15803d'; g.fillRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4); });
    if (!running) {
      g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, SIZE / 2 - 22, SIZE, 44);
      g.fillStyle = alive ? '#15803d' : '#dc2626'; g.font = '700 20px DM Sans, sans-serif'; g.textAlign = 'center';
      g.fillText(alive ? 'Press an arrow key to start' : 'Game over', SIZE / 2, SIZE / 2 + 7);
    }
  };
  const step = () => {
    if (!running || !alive) return;
    if (queue.length) dir = queue.shift();
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    const eats = head.x === food.x && head.y === food.y;
    const body = eats ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || body.some(s => s.x === head.x && s.y === head.y)) {
      alive = false; running = false; ctx.status(`Game over · Score ${score}`); ctx.best(score); return draw();
    }
    snake.unshift(head);
    if (eats) { score++; food = spawn(); ctx.status(`Score ${score}`); ctx.best(score); } else snake.pop();
    draw();
  };
  const turn = d => {
    if (!alive) return;
    if (!running) { running = true; ctx.status(`Score ${score}`); }
    const last = queue.length ? queue[queue.length - 1] : dir;
    if ((d.x === last.x && d.y === last.y) || (d.x === -last.x && d.y === -last.y) || queue.length >= 3) return;
    queue.push(d);
  };
  const DIRS = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
  const toDir = ([x, y]) => ({ x, y });
  ctx.listen(document, 'keydown', e => {
    if (e.key === ' ') { e.preventDefault(); if (alive) { running = !running; draw(); ctx.status(running ? `Score ${score}` : 'Paused · press Space'); } return; }
    const d = DIRS[e.key] || DIRS[e.key.toLowerCase()];
    if (d) { e.preventDefault(); turn(toDir(d)); }
  });
  let sx = 0, sy = 0;
  ctx.listen(c, 'touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  ctx.listen(c, 'touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) turn(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
  }, { passive: true });
  const pad = h('div', { class: 'dpad' }, h('span'), btn('▲', () => turn({ x: 0, y: -1 })), h('span'),
    btn('◀', () => turn({ x: -1, y: 0 })), h('span'), btn('▶', () => turn({ x: 1, y: 0 })),
    h('span'), btn('▼', () => turn({ x: 0, y: 1 })), h('span'));
  reset(); draw();
  ctx.timer(step, 120);
  ctx.root.append(c, pad);
  ctx.status('Press an arrow key to start');
  ctx.hint('Arrow keys / WASD or the pad · Space pauses');
}

function gameBreakout(ctx) {
  const W = 480, H = 320, PW = 84, PH = 12, PY = H - 24, R0 = 7, SPEED = 5, BW = (W - 56) / 10, BH = 14;
  const c = h('canvas', { class: 'game-canvas', width: W, height: H, role: 'img', 'aria-label': 'Breakout court' });
  const g = c.getContext('2d');
  const COLORS = ['#dc2626', '#f97316', '#eab308', '#16a34a', '#0d9488'];
  const bricks = [];
  for (let r = 0; r < 5; r++) for (let k = 0; k < 10; k++) bricks.push({ x: 10 + k * (BW + 4), y: 40 + r * (BH + 6), row: r, alive: true });
  let px = (W - PW) / 2, bx = 0, by = 0, vx = 0, vy = 0, live = false, score = 0, lives = 3, over = false, last = 0;
  const park = () => { live = false; vx = vy = 0; bx = px + PW / 2; by = PY - R0 - 1; };
  const launch = () => { if (over || live) return; live = true; const a = Math.random() * 0.8 - 0.4; vx = SPEED * Math.sin(a); vy = -SPEED * Math.cos(a); };
  const showStatus = () => ctx.status(`Lives ${'♥'.repeat(lives)} · Score ${score}`);
  ctx.listen(c, 'pointermove', e => { px = clamp(canvasPos(c, e).x - PW / 2, 0, W - PW); });
  ctx.listen(c, 'pointerdown', launch);
  ctx.listen(document, 'keydown', e => {
    if (e.key === 'ArrowLeft') { px = Math.max(0, px - 24); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { px = Math.min(W - PW, px + 24); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); launch(); }
  });
  const update = s => {
    if (over) return;
    if (!live) { park(); return; }
    bx += vx * s; by += vy * s;
    if (bx < R0) { bx = R0; vx = Math.abs(vx); }
    if (bx > W - R0) { bx = W - R0; vx = -Math.abs(vx); }
    if (by < R0) { by = R0; vy = Math.abs(vy); }
    if (vy > 0 && by + R0 >= PY && by + R0 <= PY + PH + SPEED && bx >= px - R0 && bx <= px + PW + R0) {
      const ang = ((bx - (px + PW / 2)) / (PW / 2)) * (Math.PI / 3) * 0.9;
      vx = SPEED * Math.sin(ang); vy = -SPEED * Math.cos(ang); by = PY - R0;
    }
    if (by - R0 > H) {
      lives--;
      if (lives <= 0) { over = true; ctx.status(`Game over · Score ${score}`); ctx.best(score); return; }
      park(); showStatus(); return;
    }
    for (const b of bricks) {
      if (!b.alive) continue;
      const cx = clamp(bx, b.x, b.x + BW), cy = clamp(by, b.y, b.y + BH), dx = bx - cx, dy = by - cy;
      if (dx * dx + dy * dy <= R0 * R0) {
        b.alive = false; score += 10;
        if (Math.abs(dx) > Math.abs(dy)) vx = -vx; else vy = -vy;
        showStatus(); break;
      }
    }
    if (!bricks.some(b => b.alive)) { over = true; ctx.status(`Cleared the wall! Score ${score}`); ctx.best(score); }
  };
  const draw = () => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    bricks.forEach(b => { if (b.alive) { g.fillStyle = COLORS[b.row]; g.fillRect(b.x, b.y, BW, BH); } });
    g.fillStyle = '#16a34a'; g.fillRect(px, PY, PW, PH);
    g.beginPath(); g.arc(bx, by, R0, 0, Math.PI * 2); g.fillStyle = '#0f172a'; g.fill();
    if (!live && !over) overlay(g, W, H, 'Click or press Space to launch');
    if (over) overlay(g, W, H, lives > 0 ? 'You cleared the wall!' : 'Game over');
  };
  ctx.frame(t => { const s = last ? Math.min(t - last, 50) / 16.67 : 1; last = t; update(s); draw(); });
  ctx.root.append(c); park(); showStatus();
  ctx.hint('Move the mouse, touch or use ← → to steer. Click, tap or press Space to launch.');
}

function overlay(g, W, H, text) {
  g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, H / 2 - 22, W, 44);
  g.fillStyle = '#0f172a'; g.font = '700 18px DM Sans, sans-serif'; g.textAlign = 'center'; g.fillText(text, W / 2, H / 2 + 6);
}

function gamePong(ctx) {
  const W = 480, H = 320, PH = 64, PW = 10, RB = 6, TARGET = 5, PX = 14, CX = W - 24;
  const c = h('canvas', { class: 'game-canvas', width: W, height: H, role: 'img', 'aria-label': 'Pong court' });
  const g = c.getContext('2d');
  let py = (H - PH) / 2, cy = (H - PH) / 2, bx = W / 2, by = H / 2, vx = 0, vy = 0, ps = 0, cs = 0, over = false, waitUntil = 0, last = 0;
  const keys = { up: false, down: false };
  const serve = dir => { bx = W / 2; by = R(60, H - 60); vx = dir * 3.4; vy = (Math.random() * 2 - 1) * 2.4; waitUntil = performance.now() + 900; };
  const point = playerWon => {
    if (playerWon) ps++; else cs++;
    if (ps >= TARGET || cs >= TARGET) {
      over = true; const won = ps > cs;
      if (won) { const total = store.get('pong_wins', 0) + 1; store.set('pong_wins', total); ctx.best(total); }
      return ctx.status(won ? `You win ${ps}–${cs}! 🏆` : `CPU wins ${cs}–${ps}. Restart for a rematch.`);
    }
    ctx.status(`You ${ps} · CPU ${cs}`);
    serve(playerWon ? 1 : -1);
  };
  const update = s => {
    if (keys.up) py -= 6 * s; if (keys.down) py += 6 * s;
    py = clamp(py, 0, H - PH);
    cy = clamp(cy + clamp(by - PH / 2 - cy, -2.9 * s, 2.9 * s), 0, H - PH);
    if (over || performance.now() < waitUntil) return;
    bx += vx * s; by += vy * s;
    if (by - RB < 0) { by = RB; vy = Math.abs(vy); }
    if (by + RB > H) { by = H - RB; vy = -Math.abs(vy); }
    if (vx < 0 && bx - RB <= PX + PW && bx - RB >= PX - RB * 2 && by >= py - RB && by <= py + PH + RB) {
      bx = PX + PW + RB; vx = Math.min(-vx * 1.05, 9); vy = ((by - (py + PH / 2)) / (PH / 2)) * 4.5;
    }
    if (vx > 0 && bx + RB >= CX && bx + RB <= CX + PW + RB * 2 && by >= cy - RB && by <= cy + PH + RB) {
      bx = CX - RB; vx = -Math.min(vx * 1.05, 9); vy = ((by - (cy + PH / 2)) / (PH / 2)) * 4.5;
    }
    if (bx < -RB) point(false);
    else if (bx > W + RB) point(true);
  };
  const draw = () => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.setLineDash([8, 8]); g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.setLineDash([]);
    g.font = '700 40px Space Grotesk, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#cbd5e1';
    g.fillText(ps, W / 4, 60); g.fillText(cs, (3 * W) / 4, 60);
    g.fillStyle = '#16a34a'; g.fillRect(PX, py, PW, PH);
    g.fillStyle = '#dc2626'; g.fillRect(CX, cy, PW, PH);
    g.beginPath(); g.arc(bx, by, RB, 0, Math.PI * 2); g.fillStyle = '#0f172a'; g.fill();
    if (over) overlay(g, W, H, ps > cs ? 'You won the match!' : 'CPU won the match');
  };
  ctx.listen(c, 'pointermove', e => { py = clamp(canvasPos(c, e).y - PH / 2, 0, H - PH); });
  const isUp = e => e.key === 'ArrowUp' || e.key === 'w', isDown = e => e.key === 'ArrowDown' || e.key === 's';
  ctx.listen(document, 'keydown', e => { if (isUp(e)) { keys.up = true; e.preventDefault(); } if (isDown(e)) { keys.down = true; e.preventDefault(); } });
  ctx.listen(document, 'keyup', e => { if (isUp(e)) keys.up = false; if (isDown(e)) keys.down = false; });
  ctx.frame(t => { const s = last ? Math.min(t - last, 50) / 16.67 : 1; last = t; update(s); draw(); });
  ctx.root.append(c);
  serve(Math.random() < 0.5 ? 1 : -1);
  ctx.status('First to five points. Move the mouse or use ↑ ↓.');
  ctx.hint('You are the green paddle on the left.');
}

function gameTTT(ctx) {
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const board = Array(9).fill(''), grid = h('div', { class: 'ttt-grid' });
  let busy = false, over = false, wins = 0;
  const winner = b => { for (const [x, y, z] of LINES) if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x]; return b.every(Boolean) ? 'draw' : null; };
  const threat = (b, mark) => { for (const line of LINES) { const v = line.map(i => b[i]); if (v.filter(x => x === mark).length === 2 && v.includes('')) return line[v.indexOf('')]; } return -1; };
  const cpuPick = b => {
    let m = threat(b, 'O'); if (m >= 0) return m;
    m = threat(b, 'X'); if (m >= 0) return m;
    if (!b[4]) return 4;
    const corners = [0, 2, 6, 8].filter(i => !b[i]);
    return corners.length ? pick(corners) : pick(b.map((v, i) => v ? -1 : i).filter(i => i >= 0));
  };
  const draw = () => { grid.innerHTML = board.map((v, i) => `<button type="button" class="game-button" style="width:80px;height:80px;font:700 2rem 'Space Grotesk';color:${v === 'X' ? '#dc2626' : '#16a34a'}" data-i="${i}" aria-label="cell ${i + 1}">${v}</button>`).join(''); grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,80px);gap:8px'; };
  const finish = res => {
    over = true;
    if (res === 'X') { wins++; ctx.best(wins); ctx.status(`You win! 🎉 Wins: ${wins}`); }
    else ctx.status(res === 'O' ? 'Computer wins this round. Restart to play again.' : 'Draw! Restart for another round.');
  };
  ctx.listen(grid, 'click', e => {
    const b = e.target.closest('[data-i]');
    if (!b || busy || over) return;
    const i = +b.dataset.i; if (board[i]) return;
    board[i] = 'X'; draw();
    const res = winner(board); if (res) return finish(res);
    busy = true; ctx.status('Computer is thinking…');
    ctx.later(() => { board[cpuPick(board)] = 'O'; busy = false; draw(); const r = winner(board); if (r) finish(r); else ctx.status('Your move'); }, 350);
  });
  ctx.root.append(grid); draw(); ctx.status('Your move');
  ctx.hint('You are X. Get three in a row.');
}

function gameMemory(ctx) {
  const SET = ['🍋', '🍒', '🚀', '⭐', '🎲', '🐸', '🍀', '🎧'];
  const cards = shuffle([...SET, ...SET]), grid = h('div', { class: 'memory-grid' });
  let open = [], matched = new Set(), moves = 0, lock = false;
  const draw = () => {
    grid.innerHTML = cards.map((v, i) => { const up = open.includes(i) || matched.has(i); return `<button type="button" class="memory-card ${matched.has(i) ? 'matched' : up ? 'open' : ''}" data-i="${i}" aria-label="card ${i + 1}">${up ? v : '?'}</button>`; }).join('');
  };
  ctx.listen(grid, 'click', e => {
    const b = e.target.closest('[data-i]'); if (!b || lock) return;
    const i = +b.dataset.i; if (open.includes(i) || matched.has(i)) return;
    open.push(i); draw();
    if (open.length < 2) return;
    moves++; lock = true;
    const [a, c] = open;
    if (cards[a] === cards[c]) {
      matched.add(a); matched.add(c); open = []; lock = false; draw();
      if (matched.size === cards.length) { ctx.status(`Solved in ${moves} moves! 🎉`); ctx.best(moves); }
      else ctx.status(`Moves: ${moves}`);
    } else {
      ctx.status(`Moves: ${moves}`);
      ctx.later(() => { open = []; lock = false; draw(); }, 700);
    }
  });
  ctx.root.append(grid); draw(); ctx.status('Moves: 0');
  ctx.hint('Flip two cards at a time and find every pair.');
}

function gameSimon(ctx) {
  const pads = [0, 1, 2, 3].map(i => h('button', { type: 'button', class: `simon-pad p${i}`, 'aria-label': `Pad ${i + 1}`, onclick: () => press(i) }));
  let seq = [], pos = 0, busy = false, over = false;
  const flash = (i, ms) => { pads[i].classList.add('lit'); ctx.later(() => pads[i].classList.remove('lit'), ms); };
  const playback = () => {
    busy = true; startBtn.disabled = true;
    let k = 0;
    const step = () => {
      if (k >= seq.length) { busy = false; pos = 0; return ctx.status(`Your turn · Level ${seq.length}`); }
      flash(seq[k++], 380); ctx.later(step, 620);
    };
    ctx.later(step, 400);
  };
  const nextRound = () => { seq.push(R(0, 3)); playback(); };
  const press = i => {
    if (busy || over || !seq.length) return;
    flash(i, 180);
    if (seq[pos] !== i) {
      over = true; ctx.status(`Wrong pad! You reached level ${seq.length - 1}.`); ctx.best(seq.length - 1);
      startBtn.textContent = 'Play again'; startBtn.disabled = false; return;
    }
    pos++;
    if (pos === seq.length) { busy = true; ctx.best(seq.length); ctx.status(`Level ${seq.length} ✓ next…`); ctx.later(nextRound, 800); }
  };
  const startBtn = btn('Start', () => {
    if (busy || (seq.length && !over)) return;
    over = false; seq = []; pos = 0; startBtn.textContent = 'Start'; nextRound();
  }, 'primary-button');
  ctx.root.append(h('div', { class: 'simon-grid' }, ...pads), startBtn);
  ctx.status('Press Start to play');
  ctx.hint('Watch the pads light up, then repeat the sequence.');
}

function gameSequence(ctx) {
  let level = 0, seq = [], phase = 'idle';
  const LABEL = { idle: 'Start', show: 'Memorize…', input: 'Check', over: 'Try again' };
  const digits = h('div', { class: 'digit-row' });
  const input = h('input', { class: 'game-input', inputmode: 'numeric', placeholder: 'Type the digits', autocomplete: 'off', disabled: true });
  const setPhase = p => { phase = p; actionBtn.textContent = LABEL[p]; actionBtn.disabled = p === 'show'; input.disabled = p !== 'input'; };
  const nextLevel = () => {
    level++;
    seq = Array.from({ length: level + 2 }, () => R(1, 9));
    input.value = '';
    digits.innerHTML = seq.map(d => `<span>${d}</span>`).join('');
    setPhase('show');
    ctx.status(`Level ${level} · memorize ${seq.length} digits`);
    ctx.later(() => {
      digits.innerHTML = seq.map(() => '<span style="color:#a8a29e">?</span>').join('');
      setPhase('input'); ctx.status('Type the digits you saw'); input.focus();
    }, 1400 + seq.length * 350);
  };
  const check = () => {
    if (phase !== 'input') return;
    if (input.value.replace(/\D/g, '') === seq.join('')) {
      ctx.best(level); setPhase('show'); ctx.status('Perfect! Next level…');
      ctx.later(nextLevel, 900);
    } else {
      setPhase('over'); digits.innerHTML = seq.map(d => `<span>${d}</span>`).join('');
      ctx.status(`Not quite — it was ${seq.join(' ')}. You reached level ${level - 1}.`);
    }
  };
  const actionBtn = btn('Start', () => { if (phase === 'idle' || phase === 'over') { level = 0; nextLevel(); } else check(); }, 'primary-button');
  input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
  input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 12); });
  ctx.root.append(digits, input, actionBtn);
  setPhase('idle');
  ctx.status('Press Start to play');
  ctx.hint('Digits flash briefly. Type them back in order.');
}

function gameWordle(ctx) {
  const WORDS = ['PLANT', 'BRICK', 'SMILE', 'CRANE', 'SHARE', 'LIGHT', 'MOUSE', 'GRAPE', 'WORLD', 'NIGHT', 'CHESS', 'PIXEL', 'RIVER', 'STONE', 'CLOUD', 'MAGIC', 'HONEY', 'TIGER'];
  const answer = pick(WORDS), rows = [];
  let over = false;
  const board = h('div', { class: 'wordle-board' });
  const input = h('input', { class: 'game-input text-upper', maxlength: '5', autocomplete: 'off', placeholder: 'Five letters', 'aria-label': 'Your guess' });
  const score = guess => {
    const res = Array(5).fill('absent'), counts = {};
    for (let i = 0; i < 5; i++) { if (guess[i] === answer[i]) res[i] = 'correct'; else counts[answer[i]] = (counts[answer[i]] || 0) + 1; }
    for (let i = 0; i < 5; i++) if (res[i] !== 'correct' && counts[guess[i]] > 0) { res[i] = 'present'; counts[guess[i]]--; }
    return res;
  };
  const draw = () => {
    let html = '';
    for (let r = 0; r < 6; r++) {
      const row = rows[r];
      html += '<div class="wordle-row">' + Array.from({ length: 5 }, (_, i) => row ? `<div class="wtile ${row.res[i]}">${row.word[i]}</div>` : '<div class="wtile"></div>').join('') + '</div>';
    }
    board.innerHTML = html;
  };
  const submit = () => {
    if (over) return;
    const v = input.value.trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(v)) return ctx.status('Enter exactly five letters.');
    rows.push({ word: v, res: score(v) }); input.value = ''; draw();
    if (v === answer) { over = true; input.disabled = true; ctx.status(`Solved in ${rows.length} ${rows.length === 1 ? 'guess' : 'guesses'}! 🎉`); ctx.best(rows.length); }
    else if (rows.length >= 6) { over = true; input.disabled = true; ctx.status(`Out of guesses. The word was ${answer}.`); }
    else ctx.status(`${6 - rows.length} guesses left`);
  };
  input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  ctx.root.append(board, h('div', { class: 'game-row' }, input, btn('Guess', submit)));
  draw(); ctx.status('6 guesses · 5 letters');
  ctx.hint('Green = right spot · Amber = in the word · Gray = not in the word');
}

function gameHangman(ctx) {
  const WORDS = ['ARCADE', 'PUZZLE', 'KEYBOARD', 'BROWSER', 'PIXEL', 'CANVAS', 'ROBOT', 'GAMING', 'JOYSTICK', 'COMPUTER'];
  const word = pick(WORDS), used = new Set();
  let misses = 0, over = false;
  const PARTS = ['<circle cx="112" cy="50" r="15"/>', '<line x1="112" y1="65" x2="112" y2="110"/>', '<line x1="112" y1="80" x2="92" y2="98"/>', '<line x1="112" y1="80" x2="132" y2="98"/>', '<line x1="112" y1="110" x2="96" y2="138"/>', '<line x1="112" y1="110" x2="128" y2="138"/>'];
  const fig = h('div', { class: 'hangman' });
  const wordEl = h('div', { class: 'hangman-word' });
  const keyBtns = {};
  const keys = h('div', { class: 'keyboard' }, ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(ch => (keyBtns[ch] = btn(ch, () => guess(ch), 'key-btn'))));
  const draw = () => {
    fig.innerHTML = `<svg viewBox="0 0 160 170" role="img" aria-label="${misses} of 6 misses"><g stroke="#94a3b8" stroke-width="4" stroke-linecap="round" fill="none"><line x1="12" y1="162" x2="148" y2="162"/><line x1="40" y1="162" x2="40" y2="12"/><line x1="40" y1="12" x2="112" y2="12"/><line x1="112" y1="12" x2="112" y2="34"/></g><g stroke="#dc2626" stroke-width="4" stroke-linecap="round" fill="none">${PARTS.slice(0, misses).join('')}</g></svg>`;
    wordEl.textContent = [...word].map(c => used.has(c) ? c : '_').join(' ');
    for (const ch in keyBtns) keyBtns[ch].disabled = used.has(ch) || over;
  };
  const guess = ch => {
    if (over || used.has(ch)) return;
    used.add(ch);
    if (!word.includes(ch)) misses++;
    if ([...word].every(c => used.has(c))) { over = true; ctx.status(`You got it! Misses: ${misses} 🎉`); ctx.best(misses); }
    else if (misses >= 6) { over = true; ctx.status(`Out of tries! The word was ${word}.`); }
    else ctx.status(`Misses ${misses}/6`);
    draw();
  };
  ctx.listen(document, 'keydown', e => { const k = e.key.toUpperCase(); if (/^[A-Z]$/.test(k)) guess(k); });
  ctx.root.append(fig, wordEl, keys); draw(); ctx.status('Misses 0/6');
  ctx.hint('Type a letter or tap one. Six misses and the figure is complete.');
}

function gameTyping(ctx) {
  const PHRASES = ['The quick brown fox jumps over the lazy dog.', 'Pack my box with five dozen liquor jugs.', 'How vexingly quick daft zebras jump!', 'Sphinx of black quartz, judge my vow.', 'Bright vixens jump; dozy fowl quack.'];
  const phrase = pick(PHRASES);
  const display = h('p', { class: 'typing-text' });
  const input = h('input', { class: 'game-input wide', maxlength: String(phrase.length), autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Start typing the sentence…', 'aria-label': 'Type the sentence' });
  let start = 0, done = false;
  const paint = () => {
    const v = input.value;
    display.innerHTML = [...phrase].map((ch, i) => {
      const cls = i < v.length ? (v[i] === ch ? 'ok' : 'bad') : i === v.length ? 'cur' : '';
      return `<span class="${cls}">${ch === ' ' ? '&nbsp;' : ch}</span>`;
    }).join('');
  };
  const finish = () => {
    done = true; input.disabled = true;
    const mins = Math.max((Date.now() - start) / 60000, 1 / 600);
    const wpm = Math.round((phrase.length / 5) / mins);
    const correct = [...phrase].filter((ch, i) => input.value[i] === ch).length;
    const acc = Math.round((correct / phrase.length) * 100);
    if (acc === 100) { ctx.best(wpm); ctx.status(`${wpm} WPM · 100% accuracy 🎉`); }
    else ctx.status(`${wpm} WPM · ${acc}% accuracy — aim for 100% to set a record`);
  };
  input.addEventListener('paste', e => e.preventDefault());
  input.addEventListener('input', () => {
    if (done) return;
    if (!start && input.value) start = Date.now();
    paint();
    if (input.value.length >= phrase.length) finish();
  });
  ctx.root.append(display, input);
  paint(); ctx.status('Start typing to begin the clock');
  ctx.later(() => input.focus(), 300);
  ctx.hint('Accuracy counts. Pasting is disabled.');
}

function gameReaction(ctx) {
  const box = h('button', { type: 'button', class: 'react-box' }, 'Tap to start');
  let state = 'idle', t0 = 0, token = 0;
  const set = (cls, text) => { box.className = `react-box ${cls}`; box.textContent = text; };
  box.addEventListener('click', () => {
    if (state === 'wait') { token++; state = 'early'; set('early', 'Too soon! Tap to retry'); return ctx.status('Too early — wait for green.'); }
    if (state === 'go') {
      const ms = Math.round(performance.now() - t0); state = 'idle';
      set('result', `${ms} ms · tap to go again`); ctx.status(`Reaction: ${ms} ms`); ctx.best(ms); return;
    }
    state = 'wait'; const my = ++token;
    set('wait', 'Wait for green…'); ctx.status('Wait…');
    ctx.later(() => { if (my !== token) return; state = 'go'; t0 = performance.now(); set('go', 'TAP!'); }, R(1200, 4000));
  });
  ctx.root.append(box);
  ctx.status('Tap the box to start a round');
  ctx.hint('Wait until the panel turns green, then tap as fast as you can.');
}

function gameClick(ctx) {
  let n = 0, left = 10, timerId = null, done = false;
  const count = h('div', { class: 'big-count' }, '0');
  const go = h('button', { type: 'button', class: 'click-btn' }, 'Start');
  const tick = () => {
    left--;
    if (left > 0) return ctx.status(`${left}s left · ${n} clicks`);
    clearInterval(timerId); done = true; go.disabled = true; go.textContent = 'Done';
    ctx.status(`Time! ${n} clicks`); ctx.best(n);
  };
  go.addEventListener('click', () => {
    if (done) return;
    if (!timerId) timerId = ctx.timer(tick, 1000);
    n++; count.textContent = n; go.textContent = 'CLICK!';
    ctx.status(`${left}s left · ${n} clicks`);
  });
  ctx.root.append(count, go);
  ctx.status('Press Start to begin the 10 seconds');
  ctx.hint('Click as many times as you can in ten seconds.');
}

function gameRPS(ctx) {
  const CH = [{ e: '✊', n: 'Rock' }, { e: '✋', n: 'Paper' }, { e: '✌️', n: 'Scissors' }];
  let you = 0, cpu = 0;
  const arena = h('div', { class: 'rps-arena' }, '❔ vs ❔');
  const tally = h('p', { class: 'game-hint' }, 'You 0 · CPU 0');
  const play = i => {
    const c = R(0, 2);
    let res;
    if (i === c) res = 'Draw';
    else if ((i - c + 3) % 3 === 1) { res = 'You win!'; you++; }
    else { res = 'CPU wins'; cpu++; }
    arena.textContent = `${CH[i].e} vs ${CH[c].e} — ${res}`;
    tally.textContent = `You ${you} · CPU ${cpu}`;
    ctx.status(res); ctx.best(you);
  };
  ctx.root.append(h('div', { class: 'game-row' }, ...CH.map((c, i) => btn(`${c.e} ${c.n}`, () => play(i)))), arena, tally);
  ctx.hint('Best of as many rounds as you like.');
}

function gameMath(ctx) {
  let correct = 0, left = 30, running = false, q = null, timerId = null;
  const sum = h('div', { class: 'math-q' }, 'Ready?');
  const input = h('input', { class: 'game-input', type: 'number', inputmode: 'numeric', placeholder: 'Answer', disabled: true });
  const makeQ = () => {
    const op = pick(['+', '-', '×']);
    if (op === '+') { const a = R(2, 30), b = R(2, 30); return { text: `${a} + ${b}`, ans: a + b }; }
    if (op === '-') { const a = R(5, 40), b = R(1, a - 1); return { text: `${a} − ${b}`, ans: a - b }; }
    const a = R(2, 12), b = R(2, 12); return { text: `${a} × ${b}`, ans: a * b };
  };
  const next = () => { q = makeQ(); sum.textContent = `${q.text} = ?`; input.value = ''; input.focus(); };
  const finish = () => {
    clearInterval(timerId); running = false; input.disabled = true; sum.textContent = 'Time!';
    ctx.status(`Finished · ${correct} correct`); ctx.best(correct);
  };
  const begin = () => {
    if (running || left <= 0) return;
    running = true; startBtn.disabled = true; input.disabled = false; next();
    ctx.status(`${left}s · 0 correct`);
    timerId = ctx.timer(() => { left--; if (left > 0) ctx.status(`${left}s · ${correct} correct`); else finish(); }, 1000);
  };
  const submit = () => {
    if (!running || input.value === '') return;
    if (Number(input.value) === q.ans) { correct++; ctx.status(`${left}s · ${correct} correct`); next(); }
    else { input.select(); ctx.status('Not quite — try the next one!'); }
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  const startBtn = btn('Start', begin, 'primary-button');
  ctx.root.append(sum, input, h('div', { class: 'game-row' }, startBtn, btn('Submit', submit)));
  ctx.status('Press Start — 30 seconds');
}

const GAME_FNS = {
  '2048': game2048, mines: gameMines, sudoku: gameSudoku, fifteen: gameFifteen, lights: gameLights,
  guess: gameGuess, snake: gameSnake, breakout: gameBreakout, pong: gamePong, ttt: gameTTT,
  memory: gameMemory, simon: gameSimon, sequence: gameSequence, wordle: gameWordle, hangman: gameHangman,
  typing: gameTyping, reaction: gameReaction, click: gameClick, rps: gameRPS, math: gameMath
};

/* ---------- Page wiring ---------- */
$('#filters').addEventListener('click', e => {
  const b = e.target.closest('[data-category]'); if (!b) return;
  state.category = b.dataset.category; state.favOnly = false;
  document.querySelectorAll('#filters .filter-btn').forEach(x => x.classList.toggle('active', x === b));
  $('#show-favorites').classList.remove('active'); $('#show-favorites').setAttribute('aria-pressed', 'false');
  renderGrid();
});
$('#search').addEventListener('input', e => { state.query = e.target.value; renderGrid(); });
$('#show-favorites').addEventListener('click', e => {
  state.favOnly = !state.favOnly;
  e.currentTarget.classList.toggle('active', state.favOnly);
  e.currentTarget.setAttribute('aria-pressed', state.favOnly);
  renderGrid();
});
$('#game-grid').addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) return toggleFavorite(f.dataset.fav);
  const c = e.target.closest('[data-id]');
  if (c) openGame(c.dataset.id);
});
$('#game-grid').addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-id]')) { e.preventDefault(); openGame(e.target.dataset.id); }
});

const modalEl = $('#game-modal');
const modal = new bootstrap.Modal(modalEl);
modalEl.addEventListener('hidden.bs.modal', () => { endSession(); renderGrid(); });
$('#restart-game').addEventListener('click', () => { if (session) startGame(session.id); });

function openGame(id) {
  const g = GAMES.find(x => x.id === id);
  if (!g) return;
  played = [id, ...played.filter(x => x !== id)].slice(0, 12);
  store.set('played', played);
  $('#game-title').textContent = g.name;
  $('#game-category').textContent = g.cat.toUpperCase();
  $('#game-description').textContent = g.desc;
  startGame(id);
  renderGrid();
  modal.show();
}

renderGrid();
