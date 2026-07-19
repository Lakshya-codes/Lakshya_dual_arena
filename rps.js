/* ---------- State ---------- */
let userScore = 0;
let compScore = 0;
let drawScore = 0;
let currentStreak = 0; // positive = user streak, negative = cpu streak
let roundInProgress = false;
const historyLog = []; // last results, 'win' | 'lose' | 'draw'
const MAX_HISTORY = 8;

/* ---------- DOM refs ---------- */
const choiceButtons = document.querySelectorAll('.choice-btn');
const userNum = document.querySelector('.user');
const compNum = document.querySelector('.comp');
const drawNum = document.querySelector('.draw');
const centerMsg = document.getElementById('center-msg');
const streakEl = document.getElementById('streak');
const youSlot = document.getElementById('you-slot');
const cpuSlot = document.getElementById('cpu-slot');
const youGlyph = document.getElementById('you-glyph');
const cpuGlyph = document.getElementById('cpu-glyph');
const historyEl = document.getElementById('history');
const resetBtn = document.getElementById('reset-btn');

const GLYPHS = { rock: '✊', paper: '✋', scissors: '✌️' };

/* ---------- Audio (synthesized — no external files, so nothing to go missing) ---------- */
let audioCtx = null;
function getCtx(){
  if(!audioCtx){
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Browsers can suspend the context until a user gesture resumes it.
  if(audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// Plays one tone with its own gain envelope, and always cleans itself up
// (fixes the old "sound.src = sound.src" hack, which just restarted the file).
function tone(freq, startOffset, duration, type = 'sine', peakGain = 0.18){
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const start = ctx.currentTime + startOffset;
  const end = start + duration;

  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(peakGain, start + duration * 0.15);
  gain.gain.exponentialRampToValueAtTime(0.001, end);

  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02); // oscillator stops itself — no timers to manage or race with
}

function playBlip(){ tone(420, 0, 0.09, 'square', 0.12); }
function playWinSound(){
  tone(523.25, 0, 0.12, 'triangle');
  tone(659.25, 0.1, 0.12, 'triangle');
  tone(783.99, 0.2, 0.22, 'triangle');
}
function playLoseSound(){
  tone(311.13, 0, 0.16, 'sawtooth', 0.12);
  tone(233.08, 0.14, 0.28, 'sawtooth', 0.12);
}
function playDrawSound(){
  tone(392, 0, 0.14, 'sine', 0.14);
  tone(392, 0.16, 0.14, 'sine', 0.14);
}

/* ---------- Helpers ---------- */
function getCompChoice(){
  const opts = ['rock', 'paper', 'scissors'];
  return opts[Math.floor(Math.random() * 3)];
}

function decideWinner(user, comp){
  if(user === comp) return 'draw';
  const userWinsAgainst = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
  return userWinsAgainst[user] === comp ? 'win' : 'lose';
}

function setSlotState(slot, state){
  slot.classList.remove('win', 'lose', 'draw', 'shake', 'pop');
  void slot.offsetWidth; // restart animation reliably
  if(state) slot.classList.add(state);
}

function updateStreakLabel(){
  if(currentStreak >= 2) streakEl.textContent = `🔥 ${currentStreak} win streak`;
  else if(currentStreak <= -2) streakEl.textContent = `CPU on a ${Math.abs(currentStreak)} streak`;
  else streakEl.textContent = '';
}

function pushHistory(result){
  historyLog.push(result);
  if(historyLog.length > MAX_HISTORY) historyLog.shift();
  renderHistory();
}

function renderHistory(){
  historyEl.innerHTML = '';
  historyLog.forEach(result => {
    const pill = document.createElement('span');
    pill.className = `history-pill ${result}`;
    pill.textContent = result === 'win' ? '✓' : result === 'lose' ? '✕' : '–';
    historyEl.appendChild(pill);
  });
}

function setButtonsDisabled(disabled){
  choiceButtons.forEach(btn => { btn.disabled = disabled; });
}

/* ---------- Main round flow ---------- */
function playRound(userChoice){
  if(roundInProgress) return; // debounce: ignore clicks mid-round
  roundInProgress = true;
  setButtonsDisabled(true);

  const compChoice = getCompChoice();

  youGlyph.textContent = '?';
  cpuGlyph.textContent = '?';
  setSlotState(youSlot, null);
  setSlotState(cpuSlot, null);
  youSlot.classList.add('shake');
  cpuSlot.classList.add('shake');

  const beats = ['Rock...', 'Paper...', 'Scissors...', 'Shoot!'];
  beats.forEach((word, i) => {
    setTimeout(() => {
      centerMsg.textContent = word;
      playBlip();
    }, i * 260);
  });

  setTimeout(() => {
    youSlot.classList.remove('shake');
    cpuSlot.classList.remove('shake');
    youGlyph.textContent = GLYPHS[userChoice];
    cpuGlyph.textContent = GLYPHS[compChoice];
    youSlot.classList.add('pop');
    cpuSlot.classList.add('pop');

    const result = decideWinner(userChoice, compChoice);
    applyResult(result, userChoice, compChoice);

    roundInProgress = false;
    setButtonsDisabled(false);
  }, beats.length * 260 + 120);
}

function applyResult(result, userChoice, compChoice){
  if(result === 'win'){
    userScore++; currentStreak = Math.max(1, currentStreak + 1);
    userNum.textContent = userScore;
    centerMsg.textContent = `Your ${userChoice} beats ${compChoice}!`;
    setSlotState(youSlot, 'win');
    setSlotState(cpuSlot, 'lose');
    playWinSound();
  } else if(result === 'lose'){
    compScore++; currentStreak = Math.min(-1, currentStreak - 1);
    compNum.textContent = compScore;
    centerMsg.textContent = `CPU's ${compChoice} beats your ${userChoice}.`;
    setSlotState(youSlot, 'lose');
    setSlotState(cpuSlot, 'win');
    playLoseSound();
  } else {
    drawScore++; currentStreak = 0;
    drawNum.textContent = drawScore;
    centerMsg.textContent = `Both picked ${userChoice} — draw.`;
    setSlotState(youSlot, 'draw');
    setSlotState(cpuSlot, 'draw');
    playDrawSound();
  }
  updateStreakLabel();
  pushHistory(result);
}

/* ---------- Events ---------- */
choiceButtons.forEach(btn => {
  btn.addEventListener('click', () => playRound(btn.dataset.choice));
});

resetBtn.addEventListener('click', () => {
  userScore = 0; compScore = 0; drawScore = 0; currentStreak = 0;
  historyLog.length = 0;
  userNum.textContent = '0';
  compNum.textContent = '0';
  drawNum.textContent = '0';
  centerMsg.textContent = 'Make your move';
  streakEl.textContent = '';
  youGlyph.textContent = '?';
  cpuGlyph.textContent = '?';
  setSlotState(youSlot, null);
  setSlotState(cpuSlot, null);
  renderHistory();
});