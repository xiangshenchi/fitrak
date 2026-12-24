/* ============================================================
   组间休息倒计时条（底部紧凑浮动条：60s / 90s / 120s / +30s / 跳过）
   ============================================================ */
import { toast } from './api.js';

let timerId = null;
let endAt = 0;
let defaultSec = Number(localStorage.getItem('fitrak_rest_sec')) || 90;

function playBeep() {
  try {
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch { /* 静默降级 */ }
}

function fmtSec(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function ensureBar() {
  let bar = document.getElementById('restBar');
  if (bar) return bar;
  bar = document.createElement('div');
  bar.id = 'restBar';
  bar.className = 'rest-bar';
  bar.hidden = true;
  bar.innerHTML = `
    <div class="rest-left">
      <span class="rest-label">组间休息</span>
      <b class="rest-time" id="restTime">1:30</b>
    </div>
    <div class="rest-presets">
      <button type="button" class="rest-chip" data-sec="60">60s</button>
      <button type="button" class="rest-chip" data-sec="90">90s</button>
      <button type="button" class="rest-chip" data-sec="120">120s</button>
    </div>
    <div class="rest-actions">
      <button type="button" class="rest-btn" id="restAdd">+30s</button>
      <button type="button" class="rest-btn skip" id="restSkip">跳过</button>
    </div>
  `;
  document.body.appendChild(bar);

  bar.querySelectorAll('[data-sec]').forEach(btn => {
    btn.onclick = () => {
      defaultSec = Number(btn.dataset.sec);
      localStorage.setItem('fitrak_rest_sec', String(defaultSec));
      startRestTimer(defaultSec);
    };
  });
  bar.querySelector('#restAdd').onclick = () => {
    endAt += 30000;
    tick();
  };
  bar.querySelector('#restSkip').onclick = () => stopRestTimer();
  return bar;
}

function tick() {
  const bar = ensureBar();
  const rem = (endAt - Date.now()) / 1000;
  if (rem <= 0) {
    stopRestTimer();
    playBeep();
    toast('休息结束，开始下一组！');
    return;
  }
  const timeEl = document.getElementById('restTime');
  if (timeEl) timeEl.textContent = fmtSec(rem);
  bar.querySelectorAll('[data-sec]').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.sec) === defaultSec);
  });
}

export function startRestTimer(sec = defaultSec) {
  const bar = ensureBar();
  bar.hidden = false;
  endAt = Date.now() + sec * 1000;
  clearInterval(timerId);
  tick();
  timerId = setInterval(tick, 250);
}

export function stopRestTimer() {
  clearInterval(timerId);
  timerId = null;
  const bar = document.getElementById('restBar');
  if (bar) bar.hidden = true;
}
