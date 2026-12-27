/* ============================================================
   API 请求、缓存、轻提示、确认弹窗与离线同步队列
   ============================================================ */

const SYNC_QUEUE_KEY = 'fitrak_offline_sync_v1';

export const state = {
  uid: null,
  username: null,
  demo: false,
  onUnauthorized: null,
};

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

export function pulse(el) {
  if (!el) return;
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}

export async function parseErrorMessage(res, fallback) {
  const raw = await res.text().catch(() => '');
  if (!raw) return fallback;
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj.error === 'string' && obj.error) return obj.error;
  } catch { /* 非 JSON 文本直接回退 */ }
  return raw;
}

export async function api(path, opts = {}) {
  let res;
  try {
    res = await fetch(path, {
      headers: { 'content-type': 'application/json' },
      ...opts,
    });
  } catch {
    const err = new Error('网络连接失败，请稍后重试');
    err.isNetwork = true;
    throw err;
  }
  if (res.status === 401) {
    if (typeof state.onUnauthorized === 'function') state.onUnauthorized();
    const err = new Error('未登录');
    err.status = 401;
    throw err;
  }
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `请求失败(${res.status})`));
  }
  return res.json();
}

// 训练计划静态数据缓存
let planPromise = null;
export function getPlan() {
  if (!planPromise) {
    planPromise = api('/api/plan').catch(e => { planPromise = null; throw e; });
  }
  return planPromise;
}
export function clearPlanCache() {
  planPromise = null;
}

/* ---------- 离线提交队列（弱网/断网自动重传，按 uid 隔离） ---------- */
function readQueue() {
  try { return JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]'); }
  catch { return []; }
}

function writeQueue(q) {
  try { localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(q)); }
  catch { /* ignore quota */ }
}

export function enqueueOfflineSync(path, method, bodyObj) {
  const uid = state.uid;
  const q = readQueue();
  // 同一用户同一天同一训练日的 session 提交只保留最新一份，避免重复排队
  const filtered = path === '/api/sessions'
    ? q.filter(item => !(item.uid === uid && item.path === '/api/sessions' && item.body?.date === bodyObj?.date && item.body?.day_id === bodyObj?.day_id))
    : q;
  filtered.push({ uid, path, method, body: bodyObj, ts: Date.now() });
  writeQueue(filtered);
}

export async function flushOfflineSync() {
  if (state.demo || state.uid == null || !navigator.onLine) return 0;
  const q = readQueue();
  if (!q.length) return 0;
  const remaining = [];
  let synced = 0;
  for (const item of q) {
    if (item.uid != null && item.uid !== state.uid) {
      remaining.push(item);
      continue;
    }
    try {
      await api(item.path, { method: item.method, body: JSON.stringify(item.body) });
      synced++;
    } catch (e) {
      if (e.isNetwork) remaining.push(item);
      // 4xx 等业务错误丢弃以免死循环卡住队列
    }
  }
  writeQueue(remaining);
  if (synced > 0) toast(`网络已恢复，已自动同步 ${synced} 条离线记录`);
  return synced;
}

/* ---------- Toast / 轻确认弹窗 ---------- */
let toastTimer = null;
export function toast(message, kind = 'success', duration = 2600) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  const cls = kind === 'error' ? ' toast-error' : kind === 'info' ? ' toast-info' : '';
  const dot = kind === 'error' ? '!' : kind === 'info' ? 'i' : '✓';
  el.className = 'toast' + cls;
  el.innerHTML = `<span class="toast-dot">${dot}</span><span class="toast-msg">${escapeHtml(message)}</span>`;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

export function askConfirm(message, { confirmText = '删除', cancelText = '取消' } = {}) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay';
    overlay.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">
      <p class="dialog-msg">${escapeHtml(message)}</p>
      <div class="dialog-actions">
        <button type="button" class="btn-ghost" data-act="cancel">${escapeHtml(cancelText)}</button>
        <button type="button" class="btn-danger" data-act="ok">${escapeHtml(confirmText)}</button>
      </div>
    </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));

    const onKey = e => { if (e.key === 'Escape') close(false); };
    const close = val => {
      document.removeEventListener('keydown', onKey);
      overlay.classList.remove('show');
      setTimeout(() => overlay.remove(), 170);
      resolve(val);
    };
    overlay.querySelector('[data-act="cancel"]').onclick = () => close(false);
    overlay.querySelector('[data-act="ok"]').onclick = () => close(true);
    overlay.onclick = e => { if (e.target === overlay) close(false); };
    document.addEventListener('keydown', onKey);
  });
}
