'use strict';

/* ── Spin Wheel V1 ── */

/* ── State ── */
const PALLETTE = [
  '#e94560','#0f3460','#f5c518','#533483','#00b894',
  '#e17055','#0984e3','#6c5ce7','#fdcb6e','#00cec9',
  '#fd79a8','#636e72','#d63031','#55efc4','#a29bfe',
  '#e84393','#00b894','#b2bec3','#fab1a0','#81ecec'
];

const CHOICE_EMOJIS = ['🍕','🍜','🍣','🥗','🍔','🌮','🍛','🥩','🍝','🥟','🎬','📺','🎮','📚','🎵','✈️','🏖️','🏔️','🎯','💤'];
const PRESETS = {
  yesno:     { label: 'Yes/No',   choices: [{e:'👍',l:'Yes'},{e:'👎',l:'No'}] },
  lunch:     { label: '今日のランチ', choices: [
    {e:'🍜',l:'ラーメン'},{e:'🍣',l:'寿司'},{e:'🍕',l:'ピザ'},
    {e:'🥗',l:'サラダ'},{e:'🍔',l:'ハンバーガー'},{e:'🍛',l:'カレー'}
  ]},
  movie:     { label: '映画選び', choices: [
    {e:'🎬',l:'アクション'},{e:'😂',l:'コメディ'},{e:'😱',l:'ホラー'},
    {e:'💕',l:'恋愛'},{e:'🤖',l:'SF'},{e:'🎭',l:'ドラマ'}
  ]}
};

const MAX_CHOICES = 20;
const STORAGE_KEY = 'spin_wheel_v1';

const S = {
  choices: [    // {emoji, label, colorIndex}
    {emoji:'🍕', label:'ラーメン', colorIndex:0},
    {emoji:'🍣', label:'寿司', colorIndex:1},
    {emoji:'🍜', label:'うどん', colorIndex:2},
    {emoji:'🥗', label:'サラダ', colorIndex:3},
    {emoji:'🍔', label:'ハンバーガー', colorIndex:4},
    {emoji:'🍛', label:'カレー', colorIndex:5},
  ],
  history: [],   // {choice, timestamp}
  currentRotation: 0,
  isSpinning: false,
  editIndex: -1, // -1 = adding new
  editEmoji: '🍕',
  editLabel: '',
  editColorIndex: 0,
};

/* ── DOM ── */
const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

/* ── Persistence ── */
function loadData() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (d) {
      if (d.choices) S.choices = d.choices;
      if (d.history) S.history = d.history;
    }
  } catch(e) {}
}

function saveData() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({choices:S.choices, history:S.history})); }
  catch(e) {}
}

/* ── Canvas Drawing ── */
let canvasCtx = null;
let canvasEl = null;

function initCanvas() {
  canvasEl = $('wheelCanvas');
  canvasCtx = canvasEl.getContext('2d');
  requestAnimationFrame(drawWheel);
}

function drawWheel() {
  const ctx = canvasCtx;
  const el = canvasEl;
  const dpr = window.devicePixelRatio || 1;
  const size = Math.min(el.clientWidth, el.clientHeight);
  el.width = size * dpr;
  el.height = size * dpr;
  ctx.scale(dpr, dpr);

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;

  ctx.clearRect(0, 0, size, size);
  const n = S.choices.length;
  if (n === 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#333';
    ctx.fill();
    ctx.fillStyle = '#888';
    ctx.font = `${size * 0.09}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('選択肢を追加', cx, cy);
    return;
  }

  const arc = (Math.PI * 2) / n;

  for (let i = 0; i < n; i++) {
    const startAngle = S.currentRotation + i * arc;
    const endAngle = startAngle + arc;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = PALLETTE[S.choices[i].colorIndex % PALLETTE.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Labels
  ctx.save();
  ctx.font = `bold ${size * 0.065}px 'Noto Sans JP',sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < n; i++) {
    const midAngle = S.currentRotation + i * arc + arc / 2;
    const labelR = r * 0.7;
    const lx = cx + Math.cos(midAngle) * labelR;
    const ly = cy + Math.sin(midAngle) * labelR;

    // Emoji on outer
    ctx.font = `${size * 0.08}px sans-serif`;
    const emjR = r * 0.88;
    const ex = cx + Math.cos(midAngle) * emjR;
    const ey = cy + Math.sin(midAngle) * emjR;
    ctx.fillStyle = '#fff';
    ctx.fillText(S.choices[i].emoji, ex, ey);

    // Label
    ctx.font = `bold ${size * 0.06}px 'Noto Sans JP',sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 4;
    const txt = S.choices[i].label.length > 5 ? S.choices[i].label.slice(0,5) + '…' : S.choices[i].label;
    ctx.fillText(txt, lx, ly);
  }
  ctx.restore();

  // Center circle
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#1a1a2e';
  ctx.fill();
  ctx.strokeStyle = '#e94560';
  ctx.lineWidth = 3;
  ctx.stroke();
}

/* ── Spin ── */

let beepCtx = null;
function playBeep() {
  try {
    if (!beepCtx) beepCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = beepCtx.createOscillator();
    const gain = beepCtx.createGain();
    osc.connect(gain);
    gain.connect(beepCtx.destination);
    osc.frequency.value = 800;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.3, beepCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, beepCtx.currentTime + 0.1);
    osc.start();
    osc.stop(beepCtx.currentTime + 0.1);
  } catch(e) {}
}

function playResultSound() {
  try {
    if (!beepCtx) beepCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = beepCtx.createOscillator();
    const gain = beepCtx.createGain();
    osc.connect(gain);
    gain.connect(beepCtx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523, beepCtx.currentTime);
    osc.frequency.setValueAtTime(659, beepCtx.currentTime + 0.1);
    osc.frequency.setValueAtTime(784, beepCtx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.3, beepCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, beepCtx.currentTime + 0.35);
    osc.start();
    osc.stop(beepCtx.currentTime + 0.35);
  } catch(e) {}
}

function spinWheel() {
  if (S.isSpinning || S.choices.length < 2) {
    if (S.choices.length < 2) toast('2つ以上の選択肢が必要です');
    return;
  }

  S.isSpinning = true;
  $('spinBtn').disabled = true;

  const spinDuration = 3000 + Math.random() * 2000;
  const totalRotation = Math.PI * 2 * (5 + Math.floor(Math.random() * 5));
  const startRotation = S.currentRotation;
  const startTime = performance.now();

  // Beep interval
  const beepInterval = setInterval(() => {
    if (S.isSpinning) playBeep();
  }, 80);

  function animate(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / spinDuration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    S.currentRotation = startRotation + totalRotation * eased;
    drawWheel();

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      clearInterval(beepInterval);
      finishSpin();
    }
  }

  requestAnimationFrame(animate);
}

function finishSpin() {
  S.isSpinning = false;
  $('spinBtn').disabled = false;

  // Determine which segment
  const n = S.choices.length;
  const arc = (Math.PI * 2) / n;
  // Pointer is at top (angle -PI/2)
  const pointerAngle = -Math.PI / 2;
  // Normalize current rotation
  const norm = ((S.currentRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  // Angle from wheel center to pointer
  const wheelAngle = (Math.PI * 2 - norm + pointerAngle + Math.PI * 2) % (Math.PI * 2);
  let idx = Math.floor(wheelAngle / arc) % n;

  // Snap so pointer is centered on the segment
  const snapOffset = arc / 2;
  const segCenter = idx * arc + snapOffset;
  S.currentRotation = (Math.PI * 2 - segCenter + pointerAngle + Math.PI * 2) % (Math.PI * 2);
  drawWheel();

  playResultSound();

  const chosen = S.choices[idx];
  S.history.unshift({choice:chosen, time:Date.now()});
  if (S.history.length > 50) S.history = S.history.slice(0, 50);
  saveData();
  renderHistory();

  showResult(chosen);
}

function showResult(choice) {
  const modal = $('resultModal');
  $('resultEmoji').textContent = choice.emoji;
  $('resultLabel').textContent = choice.label;
  $('resultDesc').textContent = '運命の選択！';
  modal.classList.add('open');
}

$('resultOk').addEventListener('click', () => {
  $('resultModal').classList.remove('open');
});

/* ── Choices UI ── */
function renderChoices() {
  const list = $('choicesList');
  const n = S.choices.length;
  $('choiceCount').textContent = `${n}/${MAX_CHOICES}`;

  if (n === 0) {
    list.innerHTML = '<div class="empty-state"><p>選択肢がありません</p><button class="primary-btn" onclick="openAddPanel()">追加する</button></div>';
    return;
  }

  list.innerHTML = S.choices.map((c, i) => `
    <div class="choice-item">
      <div class="choice-color" style="background:${PALLETTE[c.colorIndex % PALLETTE.length]}"></div>
      <span class="choice-emoji">${c.emoji}</span>
      <span class="choice-label">${c.label}</span>
      <button class="choice-del" onclick="editChoice(${i})" title="編集">✏️</button>
      <button class="choice-del" onclick="deleteChoice(${i})" title="削除">✕</button>
    </div>
  `).join('');

  drawWheel();
}

function addChoice(emoji, label, colorIndex) {
  if (S.choices.length >= MAX_CHOICES) { toast('最大20個までです'); return; }
  S.choices.push({emoji, label, colorIndex: colorIndex || (S.choices.length % PALLETTE.length)});
  saveData();
  renderChoices();
}

function deleteChoice(idx) {
  S.choices.splice(idx, 1);
  saveData();
  renderChoices();
}

function editChoice(idx) {
  S.editIndex = idx;
  const c = S.choices[idx];
  S.editEmoji = c.emoji;
  S.editLabel = c.label;
  S.editColorIndex = c.colorIndex;
  openPanel();
}

function openAddPanel() {
  S.editIndex = -1;
  S.editEmoji = CHOICE_EMOJIS[Math.floor(Math.random() * CHOICE_EMOJIS.length)];
  S.editLabel = '';
  S.editColorIndex = S.choices.length % PALLETTE.length;
  openPanel();
}

function openPanel() {
  const panel = $('editPanel');
  panel.classList.add('open');
  $('panelTitle').textContent = S.editIndex === -1 ? '選択肢を追加' : '選択肢を編集';

  // Emoji picker
  const eg = $('emojiGrid');
  eg.innerHTML = CHOICE_EMOJIS.map(e => `
    <div class="emoji-option ${e === S.editEmoji ? 'selected' : ''}" data-emoji="${e}">${e}</div>
  `).join('');
  eg.querySelectorAll('.emoji-option').forEach(el => {
    el.addEventListener('click', () => {
      eg.querySelectorAll('.emoji-option').forEach(x => x.classList.remove('selected'));
      el.classList.add('selected');
      S.editEmoji = el.dataset.emoji;
    });
  });

  // Color picker
  const cg = $('colorGrid');
  cg.innerHTML = PALLETTE.map((col, i) => `
    <div class="color-swatch ${i === S.editColorIndex ? 'selected' : ''}" data-index="${i}" style="background:${col}"></div>
  `).join('');
  cg.querySelectorAll('.color-swatch').forEach(el => {
    el.addEventListener('click', () => {
      cg.querySelectorAll('.color-swatch').forEach(x => x.classList.remove('selected'));
      el.classList.add('selected');
      S.editColorIndex = parseInt(el.dataset.index);
    });
  });

  $('editLabelInput').value = S.editLabel;
  $('editLabelInput').focus();
}

function closePanel() {
  $('editPanel').classList.remove('open');
}

function savePanel() {
  const label = $('editLabelInput').value.trim();
  if (!label) { toast('ラベルを入力してください'); return; }

  if (S.editIndex === -1) {
    addChoice(S.editEmoji, label, S.editColorIndex);
  } else {
    S.choices[S.editIndex] = {emoji: S.editEmoji, label, colorIndex: S.editColorIndex};
    saveData();
    renderChoices();
  }
  closePanel();
}

/* ── Templates ── */
function applyPreset(key) {
  const preset = PRESETS[key];
  if (!preset) return;
  S.choices = preset.choices.map((c,i) => ({
    emoji: c.e,
    label: c.l,
    colorIndex: i % PALLETTE.length
  }));
  saveData();
  renderChoices();
  toast(`「${preset.label}」を読み込みました`);
}

/* ── History ── */
function renderHistory() {
  const el = $('historyList');
  if (S.history.length === 0) {
    el.innerHTML = '<div class="empty-state"><p>履歴はまだありません</p></div>';
    return;
  }
  el.innerHTML = S.history.map(h => {
    const t = new Date(h.time);
    const timeStr = `${t.getHours().toString().padStart(2,'0')}:${t.getMinutes().toString().padStart(2,'0')}`;
    return `<div class="history-item"><span>${h.choice.emoji} ${h.choice.label}</span><span class="history-time">${timeStr}</span></div>`;
  }).join('');
}

/* ── Helpers ── */
function toast(msg) {
  const c = $('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 2500);
}

function showScreen(id) {
  $$('.screen').forEach(s => s.classList.remove('active'));
  $(id).classList.add('active');
}

/* ── Init ── */
function init() {
  loadData();
  initCanvas();
  renderChoices();
  renderHistory();

  // Apply stored rotation (if any, restore default)
  drawWheel();

  // Event listeners
  $('btnStart').addEventListener('click', () => showScreen('screenMain'));
  $('btnHowTo').addEventListener('click', () => showScreen('screenHowTo'));
  $('btnHowToBack').addEventListener('click', () => showScreen('screenHome'));
  $('btnBackMain').addEventListener('click', () => showScreen('screenHome'));

  $('spinBtn').addEventListener('click', spinWheel);
  $('addChoiceBtn').addEventListener('click', openAddPanel);
  $('editCancel').addEventListener('click', closePanel);
  $('editSave').addEventListener('click', savePanel);

  // Presets
  document.querySelectorAll('.template-btn').forEach(btn => {
    btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
  });

  // Clear history
  $('clearHistory').addEventListener('click', () => {
    if (confirm('履歴をクリアしますか？')) {
      S.history = [];
      saveData();
      renderHistory();
      toast('履歴をクリアしました');
    }
  });

  showScreen('screenHome');
}

/* ── Window ready ── */
document.addEventListener('DOMContentLoaded', init);