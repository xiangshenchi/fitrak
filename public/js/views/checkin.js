import { api, setText } from '../api.js';
import { toISODate, todayISO, computeStreak, weekCountOf, fmtVolume } from '../stats.js';

export async function renderCheckin() {
  const app = document.getElementById('app');
  const d = new Date();
  const today = todayISO();
  const monthStart = toISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  const stats = await api('/api/stats?monthStart=' + monthStart);
  const sess = stats.dates.map(date => ({ date }));

  const monday = new Date(d); monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const isoOf = dt => toISODate(dt);
  const done = new Set(stats.dates);
  const labels = ['一', '二', '三', '四', '五', '六', '日'];

  const weekCells = labels.map((label, i) => {
    const dt = new Date(monday); dt.setDate(monday.getDate() + i);
    const iso = isoOf(dt);
    const ok = done.has(iso);
    return `<div class="day-cell${ok ? ' done' : ''}${iso === today ? ' today' : ''}">
      <span class="dc-w">周${label}</span>
      <span class="dc-mark">${ok ? '✓' : ''}</span>
      <span class="dc-date">${dt.getMonth() + 1}/${dt.getDate()}</span>
    </div>`;
  }).join('');

  let heat = '';
  for (let w = 4; w >= 0; w--) {
    for (let i = 0; i < 7; i++) {
      const dt = new Date(monday); dt.setDate(monday.getDate() - w * 7 + i);
      const iso = isoOf(dt);
      const isOn = done.has(iso);
      const isToday = iso === today;
      heat += `<button type="button" class="heat-cell${isOn ? ' on' : ''}${isToday ? ' today' : ''}" data-iso="${iso}" data-on="${isOn ? '1' : '0'}" aria-label="${iso} ${isOn ? '已训练' : '未训练'}"></button>`;
    }
  }

  const offsets = [3, 2, 1, 0];
  const counts = offsets.map(o => {
    const ws = new Date(monday); ws.setDate(monday.getDate() - o * 7);
    return weekCountOf(sess, isoOf(ws));
  });
  const maxCount = Math.max(1, ...counts);
  const trend = offsets.map((o, idx) => {
    const ws = new Date(monday); ws.setDate(monday.getDate() - o * 7);
    const h = Math.round((counts[idx] / maxCount) * 100);
    const emptyCls = counts[idx] === 0 ? ' empty-bar' : '';
    return `<div class="trend-col"><div class="trend-bar${emptyCls}" data-h="${h}">${counts[idx] > 0 ? `<span>${counts[idx]}</span>` : ''}</div><div class="trend-lb">${ws.getMonth() + 1}/${ws.getDate()}</div></div>`;
  }).join('');

  app.innerHTML = `<main>
    <div class="page-head"><h1>本周打卡</h1><p>本周已练 ${weekCountOf(sess, today)} 次</p></div>
    <div class="checkin-grid">${weekCells}</div>

    <section class="card">
      <h3>近 5 周</h3>
      <div class="heat-wrap">
        <div class="heat-head">${labels.map(l => `<span>${l}</span>`).join('')}</div>
        <div class="heat-grid" id="heatGrid">${heat}</div>
      </div>
      <div class="heat-foot">
        <span class="heat-legend"><span><i></i>未练</span><span><i class="lg-on"></i>已练</span><span><i class="lg-today"></i>今天</span></span>
        <span class="heat-selected" id="heatSelected">点击方块查看日期</span>
      </div>
    </section>

    <div class="stats stats-4">
      <div class="stat"><b>${stats.monthSessions}</b><span>本月次数</span></div>
      <div class="stat"><b>${computeStreak(sess, today)}</b><span>连续天数</span></div>
      <div class="stat"><b>${stats.totalSessions}</b><span>累计次数</span></div>
      <div class="stat"><b>${fmtVolume(stats.monthVolume)}</b><span>本月容量</span></div>
    </div>

    <section class="card"><h3>近 4 周趋势</h3><div class="trend">${trend}</div></section>
  </main>`;

  document.querySelectorAll('.trend-bar[data-h]').forEach(bar => {
    bar.style.height = bar.dataset.h + '%';
  });

  const heatGrid = document.getElementById('heatGrid');
  if (heatGrid) {
    heatGrid.addEventListener('click', ev => {
      const cell = ev.target.closest('.heat-cell');
      if (!cell) return;
      setText('heatSelected', `${cell.dataset.iso} · ${cell.dataset.on === '1' ? '已训练' : '未训练'}`);
    });
  }
}
