import { api, getPlan, state, escapeHtml, toast, askConfirm, enqueueOfflineSync } from '../api.js';
import { todayISO, weekStartISO } from '../stats.js';

export function destroyCharts() {
  window.wChart?.destroy(); window.wChart = null;
  window.cChart?.destroy(); window.cChart = null;
  window.eChart?.destroy(); window.eChart = null;
}

async function ensureChart() {
  if (window.Chart) return true;
  try {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/vendor/chart.umd.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('图表库加载失败'));
      document.head.appendChild(s);
    });
    return !!window.Chart;
  } catch {
    return false;
  }
}

export async function renderCharts() {
  const app = document.getElementById('app');
  const [{ weights }, { sessions }, { days }] = await Promise.all([
    api('/api/body-weights'),
    api('/api/sessions'),
    getPlan(),
  ]);
  const chartLoaded = await ensureChart();
  const latestWeight = weights.length ? weights[weights.length - 1].weight : null;
  const recentWeights = [...weights].reverse().slice(0, 12);

  // 汇总全部可追踪动作（按 id 去重）
  const exOptions = [];
  const seenEx = new Set();
  for (const d of days) {
    for (const e of d.exercises) {
      if (!seenEx.has(e.id)) {
        seenEx.add(e.id);
        exOptions.push({ id: e.id, name: e.name, dayName: d.name });
      }
    }
  }

  app.innerHTML = `<main>
    <div class="page-head"><h1>数据图表</h1><p>体重变化、训练频率与单动作力量进步</p></div>
    ${state.demo ? '<div class="demo-banner">Demo 模式 · 只读，无法增删体重记录</div>' : ''}
    <section class="card">
      <div class="row bw-row">
        <input type="date" class="control" id="bwDate" value="${todayISO()}" ${state.demo ? 'disabled' : ''} />
        <input type="number" class="control" step="0.1" min="0.1" max="500" inputmode="decimal" id="bwVal" placeholder="体重 kg" ${state.demo ? 'disabled' : ''} />
        <button type="button" class="primary" id="bwAdd"${state.demo ? ' disabled' : ''}>${state.demo ? 'Demo 只读' : '记录'}</button>
      </div>
    </section>

    <div class="charts-grid">
      <section class="card">
        <div class="card-head">
          <h3>体重曲线</h3>
          ${latestWeight != null ? `<span class="pill-badge">最新 ${escapeHtml(String(latestWeight))} kg</span>` : ''}
        </div>
        ${chartLoaded ? '<div class="chart-wrap"><canvas id="wChart"></canvas></div>' : '<p class="loading-txt">图表库加载失败，请刷新重试。</p>'}
      </section>

      <section class="card">
        <div class="card-head"><h3>每周训练次数</h3></div>
        ${chartLoaded ? '<div class="chart-wrap"><canvas id="cChart"></canvas></div>' : ''}
      </section>
    </div>

    ${exOptions.length ? `
      <section class="card chart-full">
        <div class="card-head chart-ex-head">
          <div>
            <h3>单动作力量进步</h3>
            <span class="ex-sub" id="exBestLabel">最高重量与估算 1RM</span>
          </div>
          <select id="exSelect" class="control ex-select" aria-label="选择追踪动作">
            ${exOptions.map(e => `<option value="${e.id}">${escapeHtml(e.name)}</option>`).join('')}
          </select>
        </div>
        ${chartLoaded ? '<div class="chart-wrap"><canvas id="eChart"></canvas></div><p class="loading-txt" id="exEmptyMsg" hidden>该动作暂无有效重量记录</p>' : ''}
      </section>
    ` : ''}

    ${recentWeights.length ? `
      <section class="card">
        <div class="card-head"><h3>最近体重记录</h3></div>
        <div class="bw-list">
          ${recentWeights.map(w => `<div class="bw-item">
            <span class="bw-item-date">${escapeHtml(w.date)}</span>
            <span class="bw-item-val">${escapeHtml(String(w.weight))} kg</span>
            ${state.demo ? '' : `<button type="button" class="btn-del" data-bw-del="${w.id}">删除</button>`}
          </div>`).join('')}
        </div>
      </section>
    ` : ''}
  </main>`;

  if (chartLoaded) {
    const accent = '#1FBF5F', accentDeep = '#0F7A3A', grid = '#E6E9E0', tick = '#6B7367';
    destroyCharts();

    window.wChart = new Chart(document.getElementById('wChart'), {
      type: 'line',
      data: {
        labels: weights.map(w => w.date),
        datasets: [{
          label: '体重(kg)',
          data: weights.map(w => w.weight),
          borderColor: accent,
          backgroundColor: 'rgba(31,191,95,.12)',
          fill: true,
          tension: .3,
          pointRadius: 3,
          pointBackgroundColor: accent,
        }],
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: grid }, ticks: { color: tick } },
          y: { grid: { color: grid }, ticks: { color: tick } },
        },
      },
    });

    const byWeek = {};
    sessions.forEach(s => {
      const key = weekStartISO(s.date);
      byWeek[key] = (byWeek[key] || 0) + 1;
    });
    const keys = Object.keys(byWeek).sort();
    window.cChart = new Chart(document.getElementById('cChart'), {
      type: 'bar',
      data: {
        labels: keys,
        datasets: [{ label: '次数', data: keys.map(k => byWeek[k]), backgroundColor: accent, borderRadius: 6, maxBarThickness: 34 }],
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: tick } },
          y: { beginAtZero: true, grid: { color: grid }, ticks: { color: tick, precision: 0 } },
        },
      },
    });

    async function loadExerciseChart(exId) {
      try {
        const { points } = await api('/api/exercise-progress?plan_exercise_id=' + exId);
        const canvas = document.getElementById('eChart');
        const emptyMsg = document.getElementById('exEmptyMsg');
        const bestLabel = document.getElementById('exBestLabel');
        if (!canvas) return;

        if (!points.length) {
          canvas.hidden = true;
          if (emptyMsg) emptyMsg.hidden = false;
          if (bestLabel) bestLabel.textContent = '最高重量与估算 1RM';
          return;
        }
        canvas.hidden = false;
        if (emptyMsg) emptyMsg.hidden = true;

        const maxW = Math.max(...points.map(p => p.maxWeight));
        const max1RM = Math.max(...points.map(p => p.est1RM));
        if (bestLabel) bestLabel.textContent = `历史最高 ${maxW}kg · 估算 1RM ${max1RM}kg`;

        if (window.eChart) window.eChart.destroy();
        window.eChart = new Chart(canvas, {
          type: 'line',
          data: {
            labels: points.map(p => p.date),
            datasets: [
              {
                label: '最高重量(kg)',
                data: points.map(p => p.maxWeight),
                borderColor: accent,
                backgroundColor: 'rgba(31,191,95,.1)',
                fill: true,
                tension: .25,
                pointRadius: 3,
              },
              {
                label: '估算1RM(kg)',
                data: points.map(p => p.est1RM),
                borderColor: accentDeep,
                borderDash: [4, 4],
                fill: false,
                tension: .25,
                pointRadius: 3,
              },
            ],
          },
          options: {
            plugins: { legend: { display: true, position: 'bottom' } },
            scales: {
              x: { grid: { color: grid }, ticks: { color: tick } },
              y: { grid: { color: grid }, ticks: { color: tick } },
            },
          },
        });
      } catch {
        toast('动作曲线加载失败', 'error');
      }
    }

    const sel = document.getElementById('exSelect');
    if (sel) {
      sel.onchange = () => loadExerciseChart(Number(sel.value));
      loadExerciseChart(Number(sel.value));
    }
  }

  document.getElementById('bwAdd').onclick = async () => {
    const date = document.getElementById('bwDate').value;
    const raw = document.getElementById('bwVal').value.trim();
    const weight = Number(raw);
    if (!date) { toast('请选择日期', 'error'); return; }
    if (!raw || !Number.isFinite(weight) || weight <= 0 || weight > 500) {
      toast('请输入 0~500 之间的有效体重', 'error'); return;
    }
    const payload = { date, weight };
    try {
      await api('/api/body-weights', { method: 'POST', body: JSON.stringify(payload) });
      toast('已记录体重');
      renderCharts();
    } catch (e) {
      if (e.isNetwork) {
        enqueueOfflineSync('/api/body-weights', 'POST', payload);
        toast('网络断开，体重已暂存离线队列', 'info', 3000);
      } else {
        toast(e.message || '记录失败，请重试', 'error');
      }
    }
  };

  document.querySelectorAll('[data-bw-del]').forEach(btn => {
    btn.onclick = async () => {
      const ok = await askConfirm('删除这条体重记录？', { confirmText: '删除' });
      if (!ok) return;
      try {
        await api('/api/body-weights?id=' + btn.dataset.bwDel, { method: 'DELETE' });
        toast('已删除体重记录');
        renderCharts();
      } catch (e) {
        toast(e.message || '删除失败，请重试', 'error');
      }
    };
  });
}
