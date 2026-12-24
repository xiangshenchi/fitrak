/* ============================================================
   Fitrak 前端入口（零构建原生 ES Modules）
   ============================================================ */
import { state, getPlan, escapeHtml, askConfirm, flushOfflineSync } from './js/api.js';
import { renderLogin } from './js/views/auth.js';
import { renderToday } from './js/views/today.js';
import { renderPlan } from './js/views/plan.js';
import { renderHistory } from './js/views/history.js';
import { renderCharts, destroyCharts } from './js/views/charts.js';
import { renderCheckin } from './js/views/checkin.js';
import { stopRestTimer } from './js/timer.js';

const app = document.getElementById('app');
const tabs = document.getElementById('tabs');

state.onUnauthorized = () => renderLogin(boot);

function checkDemo() {
  const cookie = document.cookie.split(';').find(c => c.trim().startsWith('fit_auth='));
  if (!cookie) return false;
  try {
    const token = cookie.trim().split('=')[1];
    const [payload] = token.split('.');
    if (!payload) return false;
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return !!json.demo;
  } catch { return false; }
}

function mountLogoutBtn() {
  let btn = document.getElementById('logoutBtn');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'logoutBtn';
    btn.className = 'logout-btn';
    btn.title = '退出登录';
    btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M10 17l-5-5 5-5M5 12h12M14 5h5v14h-5"/></svg>';
    btn.onclick = () => confirmLogout();
    document.body.appendChild(btn);
  }
  btn.hidden = state.demo;
}

async function confirmLogout() {
  const ok = await askConfirm('确定退出登录？', { confirmText: '退出', cancelText: '取消' });
  if (!ok) return;
  try { await fetch('/api/logout', { method: 'POST' }); } catch { }
  document.cookie = 'fit_auth=; path=/; max-age=0';
  state.demo = false;
  stopRestTimer();
  const btn = document.getElementById('logoutBtn');
  if (btn) btn.remove();
  tabs.hidden = true;
  renderLogin(boot);
}

function showTab(name) {
  if (name !== 'charts') destroyCharts();
  tabs.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  const fn = {
    today: renderToday,
    plan: renderPlan,
    history: renderHistory,
    charts: renderCharts,
    checkin: renderCheckin,
  }[name];
  if (fn) fn();
}

async function boot() {
  state.demo = checkDemo();
  try {
    await getPlan();
    await flushOfflineSync();
  } catch (e) {
    if (e.status === 401) return;
    app.innerHTML = `<main><section class="card load-fail">
      <h3>加载失败</h3><p>${escapeHtml(e.message || '未知错误')}</p>
      <button type="button" class="primary" id="retry">重试</button>
    </section></main>`;
    document.getElementById('retry').onclick = boot;
    return;
  }
  tabs.hidden = false;
  tabs.querySelectorAll('button').forEach(b => {
    b.onclick = () => showTab(b.dataset.tab);
  });
  mountLogoutBtn();
  showTab('today');
}

window.addEventListener('online', () => { flushOfflineSync(); });

boot();
