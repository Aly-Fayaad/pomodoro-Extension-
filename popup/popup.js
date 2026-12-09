const STORAGE_KEY = 'timerState';
const MINUTES_KEY = 'pomodoroMinutes';
const DEFAULT_POMODORO_MINUTES = 25;
const MIN_MINUTES = 1;
const MAX_MINUTES = 180;

const MODES = {
  pomodoro: { label: 'Pomodoro', fixedMinutes: null },
  short: { label: 'Short Break', fixedMinutes: 5 },
  long: { label: 'Long Break', fixedMinutes: 15 },
};

const minutesEl = document.getElementById('minutes');
const secondsEl = document.getElementById('seconds');
const startBtn = document.getElementById('start');
const resetBtn = document.getElementById('reset');
const statusEl = document.getElementById('status');
const pomodoroInput = document.getElementById('pomodoro-minutes');
const modeButtons = document.querySelectorAll('.mode');

let pomodoroMinutes = DEFAULT_POMODORO_MINUTES;
let timerState = createModeState('pomodoro');
let intervalId = null;
let pendingSave = Promise.resolve();

function clampMinutes(value) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) return DEFAULT_POMODORO_MINUTES;
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, parsed));
}

function getDurationSeconds(mode) {
  const fixed = MODES[mode].fixedMinutes;
  return (fixed === null ? pomodoroMinutes : fixed) * 60;
}

function createModeState(mode) {
  const duration = getDurationSeconds(mode);
  return {
    mode,
    duration,
    remaining: duration,
    running: false,
    endTime: null,
  };
}

function getRemainingSeconds() {
  if (!timerState.running) return timerState.remaining;
  return Math.max(0, Math.ceil((timerState.endTime - Date.now()) / 1000));
}

function formatTime(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getStatusText(remaining) {
  if (!timerState.running && remaining === 0) {
    return "Time's up! Press Start to go again.";
  }
  if (timerState.running) {
    return timerState.mode === 'pomodoro'
      ? 'Stay focused — you can do it!'
      : 'Enjoy your break.';
  }
  if (timerState.mode === 'pomodoro') {
    const unit = pomodoroMinutes === 1 ? 'minute' : 'minutes';
    return `Focus for ${pomodoroMinutes} ${unit}.`;
  }
  if (timerState.mode === 'short') {
    return 'Take a 5-minute short break.';
  }
  return 'Take a 15-minute long break.';
}

function render() {
  const remaining = getRemainingSeconds();
  const [minutes, seconds] = formatTime(remaining).split(':');

  minutesEl.textContent = minutes;
  secondsEl.textContent = seconds;

  startBtn.textContent = timerState.running ? 'Pause' : 'Start';
  startBtn.setAttribute('aria-pressed', String(timerState.running));

  modeButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === timerState.mode);
  });

  pomodoroInput.disabled = timerState.running;
  if (document.activeElement !== pomodoroInput) {
    pomodoroInput.value = pomodoroMinutes;
  }

  document.title = `${formatTime(remaining)} - ${MODES[timerState.mode].label}`;
  statusEl.textContent = getStatusText(remaining);
}

function persist() {
  const snapshot = { ...timerState, remaining: getRemainingSeconds() };
  const minutes = pomodoroMinutes;

  pendingSave = pendingSave
    .catch(() => {})
    .then(() => chrome.storage.local.set({
      [STORAGE_KEY]: snapshot,
      [MINUTES_KEY]: minutes,
    }))
    .catch((error) => {
      console.warn('Could not save the timer state', error);
    });

  return pendingSave;
}

function startTicking() {
  stopTicking();
  intervalId = setInterval(tick, 250);
}

function stopTicking() {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function tick() {
  if (!timerState.running) return;

  if (Date.now() >= timerState.endTime) {
    completeTimer();
  } else {
    render();
  }
}

function completeTimer() {
  timerState.remaining = 0;
  timerState.running = false;
  timerState.endTime = null;
  stopTicking();
  persist();
  render();
  playBeep();
}

function startTimer() {
  if (timerState.running) {
    pauseTimer();
    return;
  }

  const remaining = timerState.remaining > 0
    ? timerState.remaining
    : timerState.duration;

  timerState.remaining = remaining;
  timerState.running = true;
  timerState.endTime = Date.now() + remaining * 1000;

  startTicking();
  persist();
  render();
}

function pauseTimer() {
  timerState.remaining = getRemainingSeconds();
  timerState.running = false;
  timerState.endTime = null;
  stopTicking();
  persist();
  render();
}

function resetTimer() {
  stopTicking();
  timerState.duration = getDurationSeconds(timerState.mode);
  timerState.remaining = timerState.duration;
  timerState.running = false;
  timerState.endTime = null;
  persist();
  render();
}

function setMode(mode) {
  if (!MODES[mode]) return;
  stopTicking();
  timerState = createModeState(mode);
  persist();
  render();
}

function handleMinutesChange() {
  pomodoroMinutes = clampMinutes(pomodoroInput.value);
  pomodoroInput.value = pomodoroMinutes;

  if (timerState.mode === 'pomodoro' && !timerState.running) {
    timerState.duration = pomodoroMinutes * 60;
    timerState.remaining = timerState.duration;
    timerState.endTime = null;
  }

  persist();
  render();
}

function playBeep() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.5);
    oscillator.addEventListener('ended', () => context.close());
  } catch (error) {
    console.warn('Could not play the completion sound', error);
  }
}

async function restoreTimer() {
  let stored = {};

  try {
    stored = await chrome.storage.local.get([STORAGE_KEY, MINUTES_KEY]);
  } catch (error) {
    console.warn('Could not load the saved timer', error);
  }

  if (typeof stored[MINUTES_KEY] === 'number') {
    pomodoroMinutes = clampMinutes(stored[MINUTES_KEY]);
  }
  pomodoroInput.value = pomodoroMinutes;

  const saved = stored[STORAGE_KEY];
  if (!saved || !MODES[saved.mode]) {
    render();
    return;
  }

  const duration = getDurationSeconds(saved.mode);
  const savedRemaining = Number.isFinite(saved.remaining)
    ? Math.max(0, Math.floor(saved.remaining))
    : duration;

  timerState = {
    mode: saved.mode,
    duration,
    remaining: savedRemaining,
    running: Boolean(saved.running),
    endTime: Number.isFinite(saved.endTime) ? saved.endTime : null,
  };

  if (timerState.running) {
    if (!timerState.endTime || timerState.endTime <= Date.now()) {
      timerState.running = false;
      timerState.endTime = null;
      timerState.remaining = 0;
      persist();
    } else {
      timerState.remaining = Math.ceil((timerState.endTime - Date.now()) / 1000);
      startTicking();
    }
  }

  render();
}

modeButtons.forEach((button) => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
});

startBtn.addEventListener('click', startTimer);
resetBtn.addEventListener('click', resetTimer);
pomodoroInput.addEventListener('change', handleMinutesChange);

pomodoroInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleMinutesChange();
    pomodoroInput.blur();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.code !== 'Space') return;
  if (event.target instanceof Element && event.target.closest('input, button')) {
    return;
  }
  event.preventDefault();
  startTimer();
});

restoreTimer();
