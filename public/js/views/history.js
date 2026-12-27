import { api, getPlan, state, escapeHtml, toast, askConfirm } from '../api.js';
import { fmtVolume } from '../stats.js';

let histState = { items: [], hasMore: false, next: null };

export function resetHistoryState() {
  histState = { items: [], hasMore: false, next: null };
}

export async function renderHistory(reset = true) {
  const app = document.getElementById('app');
  const { days } = await getPlan();
  const dayName = id => (days.find(d => d.id === id) || {}).name || `Day${id}`;
  const exName = id => {
    for (const d of days) {
      const e = d.exercises.find(x => x.id === id);
      if (e) return e.name;
    }
    return `动作${id}`;
  };

  if (reset) {
    const first = await api('/api/history');
    histState = { items: first.items, hasMore: first.hasMore, next: null };
  } else {
    if (!histState.next) return;
    const more = await api('/api/history?before=' + encodeURIComponent(histState.next));
    histState.items = histState.items.concat(more.items);
    histState.hasMore = more.hasMore;
  }
  const last = histState.items[histState.items.length - 1];
  histState.next = last ? `${last.date},${last.id}` : null;

  const detailHtml = s => {
    const valid = s.logs.filter(l => l.weight != null || l.reps != null);
    if (!valid.length) return '<span class="loading-txt">无明细</span>';
    const groups = {};
    valid.forEach(l => { (groups[l.plan_exercise_id] = groups[l.plan_exercise_id] || []).push(l); });
    const vol = valid.reduce((a, l) => a + (Number(l.weight) || 0) * (Number(l.reps) || 0), 0);
    return `<div class="hist-vol">总容量 ${fmtVolume(vol)} · ${valid.length} 组</div>` +
      (s.note ? `<div class="hist-note">备注：${escapeHtml(s.note)}</div>` : '') +
      Object.keys(groups).map(pid => {
        const g = groups[pid].sort((a, b) => a.set_no - b.set_no);
        return `<div class="hist-ex">
          <span class="hist-ex-name">${escapeHtml(exName(Number(pid)))}</span>
          <span class="hist-ex-sets">${g.map(l => `${l.weight ?? '-'}kg×${l.reps ?? '-'}`).join(' · ')}</span>
        </div>`;
      }).join('');
  };

  app.innerHTML = `<main>
    ${state.demo ? '<div class="demo-banner">Demo 模式 · 只读，无法删除记录</div>' : ''}
    <div class="page-head"><h1>训练记录</h1><p>已加载 ${histState.items.length} 次训练</p></div>
    ${histState.items.length ? histState.items.map(s => `
      <section class="card hist-card">
        <div class="hist-head">
          <div>
            <div class="hist-date">${escapeHtml(s.date)}</div>
            <div class="hist-day">${escapeHtml(dayName(s.day_id))}</div>
          </div>
          ${state.demo ? '' : `<button type="button" class="btn-del" data-del="${s.id}">删除</button>`}
        </div>
        <div class="hist-detail">${detailHtml(s)}</div>
      </section>`).join('') : '<div class="empty">还没有训练记录，去「今天」记录一次吧。</div>'}
    ${histState.hasMore ? '<button type="button" class="primary big" id="histMore">加载更多</button>' : ''}
  </main>`;

  const moreBtn = document.getElementById('histMore');
  if (moreBtn) moreBtn.onclick = async () => {
    moreBtn.disabled = true;
    try { await renderHistory(false); }
    catch { toast('加载失败，请重试', 'error'); moreBtn.disabled = false; }
  };

  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const ok = await askConfirm('删除这次训练？此操作不可恢复。', { confirmText: '删除' });
    if (!ok) return;
    try {
      await api('/api/sessions?id=' + b.dataset.del, { method: 'DELETE' });
      toast('已删除该次训练');
      renderHistory(true);
    } catch {
      toast('删除失败，请重试', 'error');
    }
  });
}
