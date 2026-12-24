import { getPlan, escapeHtml } from '../api.js';

export async function renderPlan() {
  const app = document.getElementById('app');
  const { days } = await getPlan();
  app.innerHTML = `<main>
    <div class="page-head"><h1>训练计划</h1><p>${days.length} 个训练日 · 共 ${days.reduce((a, d) => a + d.exercises.length, 0)} 个动作</p></div>
    <div class="plan-grid">
      ${days.map(d => `
        <section class="card plan-card">
          <div class="card-head">
            <h3>${escapeHtml(d.name)}</h3>
            <span class="pill-badge muted">${d.exercises.length} 个动作</span>
          </div>
          <ol class="plan-list">
            ${d.exercises.map((e, idx) => `<li>
              <div class="pe-left">
                <span class="pe-idx">${idx + 1}</span>
                <span class="pe-name">${escapeHtml(e.name)}</span>
                <a class="pe-demo" href="${escapeHtml(e.tutorial_url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(e.name)} 动作示范">示范</a>
              </div>
              <span class="pe-meta">${e.target_sets}×${e.target_reps} · ${escapeHtml(e.equipment || '自重')}</span>
            </li>`).join('')}
          </ol>
        </section>`).join('')}
    </div>
  </main>`;
}
