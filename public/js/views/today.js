import { api, getPlan, state, escapeHtml, setText, pulse, toast, enqueueOfflineSync } from '../api.js';
import { todayISO, sortSessions, greetText, fmtVolume, weekCountOf, computeStreak, checkOverloadHint } from '../stats.js';
import { startRestTimer } from '../timer.js';

function paintStreak(n) {
  const el = document.getElementById('heroStreak');
  if (!el) return;
  el.classList.toggle('muted-streak', n <= 0);
  el.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-flame" /></svg>${n > 0 ? `连续 ${n} 天` : '开始记录'}`;
}

export async function renderToday() {
  const app = document.getElementById('app');
  const { days } = await getPlan();
  if (!days.length) {
    app.innerHTML = `<main><div class="empty">还没有训练计划。</div></main>`;
    return;
  }

  let sessions = sortSessions((await api('/api/sessions')).sessions);
  const today = todayISO();
  let selectedDate = today;
  const latest = sessions[sessions.length - 1];
  let selectedDayId = (latest && days.some(d => d.id === latest.day_id)) ? latest.day_id : days[0].id;
  let currentLogs = [];
  let currentNote = '';
  let lastSessions = [];

  const uidPart = state.uid != null ? state.uid : 'anon';
  const dayById = id => days.find(d => d.id === id) || days[0];
  const draftKey = id => `draft_${uidPart}_${selectedDate}_${id}`;
  const doneSetKey = id => `done_sets_${uidPart}_${selectedDate}_${id}`;

  app.innerHTML = `<main>
    ${state.demo ? '<div class="demo-banner">Demo 模式 · 只读体验，无法保存训练</div>' : ''}
    <header class="hero">
      <div class="hero-left">
        <button type="button" class="hero-date" id="heroGreet" aria-label="选择日期">${escapeHtml(greetText(selectedDate))}</button>
        <div class="day-name" id="heroDay">${escapeHtml(dayById(selectedDayId).name)}</div>
        <input type="date" class="sr-only" id="dateIn" value="${today}" />
      </div>
      <div class="streak" id="heroStreak"></div>
    </header>

    <section class="bar-sec">
      <div class="bar-head">
        <div class="progress-label" id="progLabel">今日进度</div>
        <span class="bar-pct" id="progPct">0%</span>
      </div>
      <div class="bar"><i id="progBar"></i></div>
      <div class="bar-meta"><span id="progDone">已完成 0</span><span id="progLeft">剩余 0</span></div>
    </section>

    <div class="stats">
      <div class="stat"><b id="stSets">0</b><span>今日组数</span></div>
      <div class="stat"><b id="stVol">0</b><span>总容量</span></div>
      <div class="stat"><b id="stWeek">0</b><span>本周次数</span></div>
    </div>

    <div class="chips" id="dayChips">
      ${days.map(d => `<button type="button" class="chip${d.id === selectedDayId ? ' active' : ''}" data-day="${d.id}">${escapeHtml(d.name)}</button>`).join('')}
    </div>

    <div id="exWrap" class="ex-grid"></div>

    <div class="note-card card">
      <label class="note-label" for="sessionNote">训练备注（可选）</label>
      <input type="text" id="sessionNote" class="control note-input" maxlength="120" placeholder="记录今日状态、泵感或动作调整…" ${state.demo ? 'disabled' : ''} />
    </div>

    <button type="button" class="primary big" id="save"${state.demo ? ' disabled' : ''}>${state.demo ? 'Demo 只读' : '完成本次训练'}</button>
  </main>`;

  const collect = () => {
    const grouped = {};
    document.querySelectorAll('#exWrap input').forEach(inp => {
      const key = inp.dataset.ex + '_' + inp.dataset.set;
      grouped[key] = grouped[key] || { plan_exercise_id: Number(inp.dataset.ex), set_no: Number(inp.dataset.set) };
      grouped[key][inp.dataset.k] = inp.value === '' ? null : Number(inp.value);
    });
    return grouped;
  };

  function paintView() {
    const day = dayById(selectedDayId);
    setText('heroGreet', greetText(selectedDate));
    setText('heroDay', day.name);
    paintStreak(computeStreak(sessions, today));

    const totalEx = day.exercises.length;
    const valid = currentLogs.filter(l => l.weight != null || l.reps != null);
    const doneEx = new Set(valid.map(l => Number(l.plan_exercise_id))).size;
    const pct = totalEx ? Math.round((doneEx / totalEx) * 100) : 0;

    setText('progLabel', `今日进度 · ${doneEx}/${totalEx} 动作`);
    setText('progPct', pct + '%');
    const bar = document.getElementById('progBar');
    if (bar) bar.style.width = pct + '%';
    setText('progDone', `已完成 ${doneEx}`);
    setText('progLeft', `剩余 ${Math.max(totalEx - doneEx, 0)}`);

    setText('stSets', String(valid.length));
    setText('stVol', fmtVolume(valid.reduce((a, l) => a + (Number(l.weight) || 0) * (Number(l.reps) || 0), 0)));
    setText('stWeek', String(weekCountOf(sessions, selectedDate)));

    const noteEl = document.getElementById('sessionNote');
    if (noteEl && noteEl.value !== currentNote) noteEl.value = currentNote;
  }

  function draw() {
    const day = dayById(selectedDayId);
    const draft = JSON.parse(localStorage.getItem(draftKey(day.id)) || '{}');
    const doneSets = new Set(JSON.parse(localStorage.getItem(doneSetKey(day.id)) || '[]'));
    const doneIds = new Set(currentLogs.filter(l => l.weight != null || l.reps != null).map(l => Number(l.plan_exercise_id)));

    const savedRow = {};
    currentLogs.forEach(l => { savedRow[`${l.plan_exercise_id}_${l.set_no}`] = l; });

    // 上次训练明细索引：用于占位符参考与一键沿用
    const lastRow = {};
    if (lastSessions[0]?.logs) {
      lastSessions[0].logs.forEach(l => { lastRow[`${l.plan_exercise_id}_${l.set_no}`] = l; });
    }

    document.getElementById('exWrap').innerHTML = day.exercises.map(e => {
      const isDone = doneIds.has(e.id);
      const overload = checkOverloadHint(e, lastSessions);
      const sets = Array.from({ length: e.target_sets }, (_, i) => i + 1);
      const hasLast = sets.some(n => lastRow[`${e.id}_${n}`]);

      return `<div class="ex${isDone ? ' ex-done' : ''}" data-ex="${e.id}">
        <div class="ex-head">
          <div class="ex-titles">
            <div class="ex-title-row">
              <span class="ex-name">${escapeHtml(e.name)}</span>
              ${overload ? `<span class="overload-badge">${escapeHtml(overload)}</span>` : ''}
            </div>
            <div class="ex-sub">${escapeHtml(e.equipment || '自重')} · ${e.target_sets}×${e.target_reps}</div>
          </div>
          <div class="ex-actions">
            ${hasLast && !state.demo ? `<button type="button" class="btn-reuse" data-reuse="${e.id}" title="填入上次重量与次数">沿用上次</button>` : ''}
            <a class="ex-demo" href="${escapeHtml(e.tutorial_url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(e.name)} 动作示范">示范</a>
            ${isDone ? '<span class="ex-check">✓</span>' : ''}
          </div>
        </div>
        ${sets.map(n => {
          const d = draft[`${e.id}_${n}`] || draft[e.id]?.[n];
          const sv = savedRow[`${e.id}_${n}`] || {};
          const lr = lastRow[`${e.id}_${n}`] || {};
          const w = d ? (d.weight ?? '') : (sv.weight ?? '');
          const rp = d ? (d.reps ?? '') : (sv.reps ?? '');
          const wPh = lr.weight != null ? String(lr.weight) : '—';
          const rpPh = lr.reps != null ? String(lr.reps) : '—';
          const setKey = `${e.id}_${n}`;
          const setChecked = doneSets.has(setKey) || (sv.weight != null || sv.reps != null);

          return `<div class="set-row${setChecked ? ' set-done' : ''}" data-setrow="${setKey}">
            <span class="set-no">第${n}组</span>
            <label class="set-field">
              <input type="number" inputmode="decimal" step="0.5" placeholder="${escapeHtml(wPh)}" aria-label="${escapeHtml(e.name)} 第${n}组 重量" data-ex="${e.id}" data-set="${n}" data-k="weight" data-last="${lr.weight ?? ''}" value="${w}" />
              <span class="unit">kg</span>
            </label>
            <label class="set-field">
              <input type="number" inputmode="numeric" step="1" placeholder="${escapeHtml(rpPh)}" aria-label="${escapeHtml(e.name)} 第${n}组 次数" data-ex="${e.id}" data-set="${n}" data-k="reps" data-last="${lr.reps ?? ''}" value="${rp}" />
              <span class="unit">次</span>
            </label>
            <button type="button" class="set-tick${setChecked ? ' checked' : ''}" data-tick="${setKey}" aria-label="完成第${n}组并开始休息计时" title="完成该组并开始休息计时">✓</button>
          </div>`;
        }).join('')}
      </div>`;
    }).join('');

    const saveDraft = () => localStorage.setItem(draftKey(selectedDayId), JSON.stringify(collect()));

    // 回车跳转与草稿保存
    const inputs = [...document.querySelectorAll('#exWrap input')];
    inputs.forEach((inp, i) => {
      inp.oninput = saveDraft;
      inp.enterKeyHint = i === inputs.length - 1 ? 'done' : 'next';
      inp.onkeydown = ev => {
        if (ev.key !== 'Enter') return;
        ev.preventDefault();
        if (inputs[i + 1]) inputs[i + 1].focus();
        else inp.blur();
      };
    });

    // 一键沿用上次重量/次数
    document.querySelectorAll('[data-reuse]').forEach(btn => {
      btn.onclick = () => {
        const exId = btn.dataset.reuse;
        let filled = 0;
        document.querySelectorAll(`#exWrap input[data-ex="${exId}"]`).forEach(inp => {
          if (inp.value === '' && inp.dataset.last !== '') {
            inp.value = inp.dataset.last;
            filled++;
          }
        });
        if (filled > 0) {
          saveDraft();
          toast('已沿用上次记录');
        } else {
          toast('当前已有数值或暂无上次记录');
        }
      };
    });

    // 单组完成打勾 + 触发休息计时器
    document.querySelectorAll('[data-tick]').forEach(btn => {
      btn.onclick = () => {
        const key = btn.dataset.tick;
        const row = document.querySelector(`[data-setrow="${key}"]`);
        const curDone = new Set(JSON.parse(localStorage.getItem(doneSetKey(selectedDayId)) || '[]'));
        const nowChecked = !btn.classList.contains('checked');

        if (nowChecked) {
          // 若输入框为空但有上次参考值，打勾时自动填入
          row?.querySelectorAll('input').forEach(inp => {
            if (inp.value === '' && inp.dataset.last !== '') inp.value = inp.dataset.last;
          });
          saveDraft();
          curDone.add(key);
          startRestTimer();
        } else {
          curDone.delete(key);
        }
        btn.classList.toggle('checked', nowChecked);
        row?.classList.toggle('set-done', nowChecked);
        localStorage.setItem(doneSetKey(selectedDayId), JSON.stringify([...curDone]));
      };
    });
  }

  let sessionsLoaded = true;

  async function syncView(useCache = false) {
    if (!useCache || !sessionsLoaded) {
      sessions = sortSessions((await api('/api/sessions')).sessions);
      sessionsLoaded = true;
    }
    const matches = sessions.filter(s => s.date === selectedDate && s.day_id === selectedDayId);
    const session = matches[matches.length - 1] || null;
    currentNote = session?.note || '';

    const [logsRes, lastRes] = await Promise.all([
      session ? api('/api/set-logs?session_id=' + session.id).catch(() => ({ logs: [] })) : Promise.resolve({ logs: [] }),
      api(`/api/sessions-last?day_id=${selectedDayId}&before_date=${encodeURIComponent(selectedDate)}`).catch(() => ({ sessions: [] })),
    ]);

    currentLogs = logsRes.logs || [];
    lastSessions = lastRes.sessions || [];
    paintView();
    draw();
  }

  document.getElementById('dayChips').addEventListener('click', ev => {
    const btn = ev.target.closest('[data-day]');
    if (!btn) return;
    selectedDayId = Number(btn.dataset.day);
    document.querySelectorAll('#dayChips .chip').forEach(c =>
      c.classList.toggle('active', Number(c.dataset.day) === selectedDayId));
    syncView(true);
  });

  document.getElementById('dateIn').onchange = e => {
    selectedDate = e.target.value || today;
    setText('heroGreet', greetText(selectedDate));
    syncView(true);
  };

  document.getElementById('heroGreet').addEventListener('click', () => {
    const picker = document.getElementById('dateIn');
    if (!picker) return;
    if (picker.showPicker) picker.showPicker();
    else picker.focus();
  });

  document.getElementById('save').onclick = async () => {
    const grouped = collect();
    const rows = Object.values(grouped).filter(r => r.weight !== null || r.reps !== null);
    if (rows.length === 0) { toast('至少填一组再保存', 'error'); return; }

    const noteVal = document.getElementById('sessionNote')?.value.trim() || null;
    const payload = { date: selectedDate, day_id: selectedDayId, note: noteVal, logs: rows };

    const btn = document.getElementById('save');
    btn.disabled = true;
    try {
      await api('/api/sessions', { method: 'POST', body: JSON.stringify(payload) });
      localStorage.removeItem(draftKey(selectedDayId));
      localStorage.removeItem(doneSetKey(selectedDayId));
      toast('已保存 · 完成本次训练');
      pulse(btn);
      await syncView(false);
    } catch (e) {
      localStorage.setItem(draftKey(selectedDayId), JSON.stringify(grouped));
      if (e.isNetwork) {
        enqueueOfflineSync('/api/sessions', 'POST', payload);
        toast('网络断开，已暂存离线队列，联网后自动同步', 'info', 3000);
      } else {
        toast(e.message || '保存失败，已存本地草稿', 'error');
      }
    } finally {
      btn.disabled = state.demo;
    }
  };

  await syncView(true);
}
