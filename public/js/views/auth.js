import { toast, parseErrorMessage } from '../api.js';

export function renderLogin(onSuccess) {
  const app = document.getElementById('app');
  const tabs = document.getElementById('tabs');
  tabs.hidden = true;

  app.innerHTML = `<main class="login-main"><section class="card login-card">
    <div class="login-logo"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-dumbbell" /></svg></div>
    <h1 class="login-title">健身记录</h1>
    <p class="login-sub">登录或注册</p>
    <input type="text" id="username" class="control" placeholder="用户名（owner 可留空）" autocomplete="username" />
    <input type="password" id="pw" class="control" placeholder="密码" autocomplete="current-password" />
    <button type="button" class="primary big" id="go">登录</button>
    <button type="button" class="btn-ghost" id="btnDemo">先试试 Demo（只读体验）</button>
    <p class="auth-switch" id="toRegister">还没账号？注册一个 →</p>
  </section></main>`;

  const submit = async () => {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('pw').value;
    if (!password) { toast('请填写密码', 'error'); return; }
    const btn = document.getElementById('go');
    btn.disabled = true;
    try {
      const body = username ? { username, password } : { password };
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        onSuccess();
      } else {
        const msg = await parseErrorMessage(res, '登录失败，请重试');
        toast(res.status === 401 ? '用户名或密码错误' : msg, 'error');
      }
    } catch { toast('网络连接失败，请稍后重试', 'error'); }
    finally { btn.disabled = false; }
  };

  document.getElementById('go').onclick = submit;
  document.getElementById('btnDemo').onclick = async () => {
    const btn = document.getElementById('btnDemo');
    btn.disabled = true;
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ demo: true }),
      });
      if (!res.ok) {
        toast(await parseErrorMessage(res, 'Demo 模式暂时不可用'), 'error');
        return;
      }
      await onSuccess();
      toast('Demo 模式：只读视图', 'info', 3000);
    } catch {
      toast('网络连接失败，请稍后重试', 'error');
    } finally {
      btn.disabled = false;
    }
  };
  document.getElementById('toRegister').onclick = () => renderRegister(onSuccess);
  document.getElementById('pw').onkeydown = e => { if (e.key === 'Enter') submit(); };
  document.getElementById('username').onkeydown = e => { if (e.key === 'Enter') submit(); };
  document.getElementById('username').focus();
}

export function renderRegister(onSuccess) {
  const app = document.getElementById('app');
  const tabs = document.getElementById('tabs');
  tabs.hidden = true;

  app.innerHTML = `<main class="login-main"><section class="card login-card">
    <div class="login-logo"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-dumbbell" /></svg></div>
    <h1 class="login-title">注册账号</h1>
    <p class="login-sub">3-20 字符用户名 + ≥6 位密码</p>
    <input type="text" id="regUser" class="control" placeholder="用户名" autocomplete="username" />
    <input type="password" id="regPw" class="control" placeholder="密码" autocomplete="new-password" />
    <input type="password" id="regPw2" class="control" placeholder="确认密码" autocomplete="new-password" />
    <button type="button" class="primary big" id="btnReg">注册并登录</button>
    <p class="auth-switch" id="toLogin">已有账号？去登录</p>
  </section></main>`;

  const submitReg = async () => {
    const username = document.getElementById('regUser').value.trim();
    const password = document.getElementById('regPw').value;
    const confirm = document.getElementById('regPw2').value;
    if (!username || username.length < 3 || username.length > 20) return toast('用户名需 3-20 字符', 'error');
    if (password.length < 6) return toast('密码至少 6 位', 'error');
    if (password !== confirm) return toast('两次密码不一致', 'error');
    const btn = document.getElementById('btnReg');
    btn.disabled = true;
    try {
      const res = await fetch('/api/register', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password, confirm }),
      });
      if (res.ok) {
        await onSuccess();
        toast(`欢迎，${username}！`, 'info', 2800);
      } else {
        const msg = await parseErrorMessage(res, '注册失败');
        toast(res.status === 409 ? '用户名已存在' : msg, 'error');
      }
    } catch {
      toast('网络连接失败，请稍后重试', 'error');
    } finally {
      btn.disabled = false;
    }
  };

  document.getElementById('btnReg').onclick = submitReg;
  ['regUser', 'regPw', 'regPw2'].forEach(id => {
    document.getElementById(id).onkeydown = e => { if (e.key === 'Enter') submitReg(); };
  });
  document.getElementById('toLogin').onclick = () => renderLogin(onSuccess);
  document.getElementById('regUser').focus();
}
