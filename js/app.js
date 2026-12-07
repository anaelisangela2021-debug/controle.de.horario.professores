/* Interface do protótipo – CCM Marechal Rondon */
(function () {
  const St = Store;
  const S = () => St.state();
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = $('#root');
  const ui = { view: 'dashboard', lab: 'lab1', vw: 0, notif: false, nav: false };
  let me = null;

  /* ---------- helpers ---------- */
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 3800);
  }
  function res(r) { toast(r.msg); if (r.ok) { St.reload(); closeModal(); render(); } else { toast('⚠ ' + r.msg); } return r; }
  function closeModal() { $('#modal-host').innerHTML = ''; }
  function modal(html) {
    $('#modal-host').innerHTML = `<div class="overlay" data-act="overlay"><div class="modal" role="dialog">${html}</div></div>`;
  }
  const initials = n => n.split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'agora' : m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };
  const canManage = () => me.role === 'direcao' || me.role === 'subadmin';
  const myNotes = () => S().notes.filter(n => n.to === me.id);
  const unread = () => myNotes().filter(n => !n.read).length;

  /* ---------- splash ---------- */
  function runSplash() {
    const sp = $('#splash');
    if (sessionStorage.getItem('splash')) { sp.classList.add('gone'); return; }
    setTimeout(() => sp.classList.add('out'), 3000);
    setTimeout(() => { sp.classList.add('gone'); sessionStorage.setItem('splash', '1'); }, 4000);
  }

  /* ---------- login ---------- */
  const MASCOT = `<svg class="mascot" id="mascot" viewBox="0 0 200 200" aria-hidden="true">
    <g class="tail"><path d="M150 150 C190 150 195 110 175 100" fill="none" stroke="#115c31" stroke-width="12" stroke-linecap="round"/></g>
    <g>
      <g class="leg"><path d="M60 165 C48 185 70 195 76 182" fill="none" stroke="#115c31" stroke-width="11" stroke-linecap="round"/></g>
      <g class="leg"><path d="M85 170 C80 192 100 196 100 182" fill="none" stroke="#115c31" stroke-width="11" stroke-linecap="round"/></g>
      <g class="leg"><path d="M115 170 C120 192 100 196 100 182" fill="none" stroke="#115c31" stroke-width="11" stroke-linecap="round"/></g>
      <g class="leg"><path d="M140 165 C152 185 130 195 124 182" fill="none" stroke="#115c31" stroke-width="11" stroke-linecap="round"/></g>
    </g>
    <g class="bodyg">
      <path d="M45 80 L40 28 L82 55 Q100 50 118 55 L160 28 L155 80 Q165 100 158 130 Q150 172 100 172 Q50 172 42 130 Q35 100 45 80Z" fill="#1f9a54" stroke="#0b3d20" stroke-width="4" stroke-linejoin="round"/>
      <path d="M50 70 L48 42 L72 58Z M150 70 L152 42 L128 58Z" fill="#8fe0b0"/>
      <circle cx="76" cy="95" r="17" fill="#fff"/><circle cx="124" cy="95" r="17" fill="#fff"/>
      <circle id="pl" cx="76" cy="95" r="8" fill="#0b3d20"/><circle id="pr" cx="124" cy="95" r="8" fill="#0b3d20"/>
      <path class="mouth" d="M84 126 Q100 140 116 126" fill="none" stroke="#0b3d20" stroke-width="4" stroke-linecap="round"/>
      <path d="M97 112 L103 112 L100 117Z" fill="#e9c23a"/>
      <path d="M92 150 L100 142 L108 150 L100 162Z" fill="#e9c23a" opacity=".9"/>
      <g class="paw"><ellipse cx="72" cy="98" rx="24" ry="19" fill="#115c31" stroke="#0b3d20" stroke-width="3"/><ellipse cx="128" cy="98" rx="24" ry="19" fill="#115c31" stroke="#0b3d20" stroke-width="3"/></g>
    </g></svg>`;

  function renderLogin() {
    root.innerHTML = `<div class="login-wrap"><form class="login-card" id="loginForm" autocomplete="off">
      ${MASCOT}
      <h2>Horários dos Laboratórios</h2>
      <p class="sub">Colégio Cívico-Militar Marechal Rondon • Campo Mourão</p>
      <label for="em">E-mail</label><input id="em" type="email" placeholder="seu.email@escola.pr" required>
      <label for="pw">Senha</label><input id="pw" type="password" placeholder="••••••" required>
      <p class="err" id="err"></p>
      <button class="btn block" type="submit">Entrar</button>
      <p class="hint">🔒 Acesso apenas para usuários cadastrados pela Direção.<br>Professores: use a senha padrão informada pela Direção.</p>
    </form></div>`;
    const mascot = $('#mascot');
    const pupils = [[$('#pl'), 76, 95], [$('#pr'), 124, 95]];
    const look = e => {
      const r = mascot.getBoundingClientRect();
      pupils.forEach(([p, cx, cy]) => {
        const sx = r.left + cx * r.width / 200, sy = r.top + cy * r.height / 200;
        const a = Math.atan2(e.clientY - sy, e.clientX - sx), d = Math.min(7, Math.hypot(e.clientX - sx, e.clientY - sy) / 25);
        p.setAttribute('cx', cx + Math.cos(a) * d); p.setAttribute('cy', cy + Math.sin(a) * d);
      });
    };
    document.addEventListener('mousemove', look);
    root._cleanup = () => document.removeEventListener('mousemove', look);
    $('#pw').addEventListener('focus', () => mascot.classList.add('cover'));
    $('#pw').addEventListener('blur', () => mascot.classList.remove('cover'));
    $('#loginForm').addEventListener('submit', e => {
      e.preventDefault();
      const u = St.login($('#em').value, $('#pw').value);
      if (!u) {
        mascot.classList.add('sad'); $('#err').textContent = 'E-mail ou senha incorretos.';
        const c = $('.login-card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
        return;
      }
      mascot.classList.remove('cover'); mascot.classList.add('happy');
      me = u; sessionStorage.setItem('uid', u.id);
      setTimeout(() => { if (root._cleanup) root._cleanup(); ui.view = 'dashboard'; render(); if (u.mustChange) firstAccess(); else toast(`Bem-vindo(a), ${u.name.split(' ')[0]}! 👋`); }, 700);
    });
  }
  function firstAccess() {
    modal(`<h3>🔐 Primeiro acesso</h3><p class="muted" style="margin-top:6px">Por segurança, crie sua senha pessoal antes de continuar.</p>
      <label>Nova senha</label><input id="np1" type="password" placeholder="mínimo 6 caracteres">
      <label>Repita a nova senha</label><input id="np2" type="password">
      <p class="err" id="perr"></p>
      <div class="actions"><button class="btn block" data-act="savepass">Salvar nova senha</button></div>`);
  }

  /* ---------- shell ---------- */
  function navItems() {
    const n = [['dashboard', '🏠', 'Início'], ['schedule', '📅', 'Horários'], ['swaps', '🔄', 'Trocas']];
    n.push(['equip', '💻', 'Equipamentos'], ['chat', '📢', 'Avisos']);
    if (me.role === 'direcao') n.push(['users', '👥', 'Professores']);
    return n;
  }
  function render() {
    if (!me) { renderLogin(); return; }
    me = St.user(me.id) || me;
    const pend = S().swaps.filter(s => s.to === me.id && s.status === 'pending').length;
    root.innerHTML = `<div class="shell">
      <header class="topbar">
        <button class="menu-btn" data-act="nav">☰</button>
        <div class="brand"><span style="font-size:1.6rem">🛡️</span><div>CCM Marechal Rondon<small>Horários dos Laboratórios</small></div></div>
        <div class="sp"></div>
        <div class="user-chip">${esc(me.name)}<small>${St.ROLE_NAME[me.role]}</small></div>
        <button class="iconbtn" data-act="bell" title="Notificações">🔔${unread() ? `<span class="badge">${unread()}</span>` : ''}</button>
        <button class="btn sm ghost" style="color:#fff;box-shadow:inset 0 0 0 2px rgba(255,255,255,.4)" data-act="logout">Sair</button>
      </header>
      <nav class="side ${ui.nav ? 'open' : ''}">${navItems().map(([id, ic, t]) =>
        `<button class="${ui.view === id ? 'on' : ''}" data-act="go" data-v="${id}">${ic} ${t}${id === 'swaps' && pend ? `<span class="pill">${pend}</span>` : ''}</button>`).join('')}</nav>
      <main><div class="view" id="view">${views[ui.view]()}</div></main></div>
      ${ui.notif ? notifPanel() : ''}`;
  }
  function notifPanel() {
    const ns = myNotes().slice(0, 30);
    return `<div class="notif"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="color:var(--g800)">Notificações</h3>
      <button class="btn sm ghost" data-act="readall">Marcar lidas</button></div>
      <div class="list">${ns.length ? ns.map(n => `<div class="item ${n.read ? '' : 'unread'}"><div class="grow">${esc(n.text)}<div class="muted">${ago(n.time)}</div></div></div>`).join('') : '<div class="empty">Nenhuma notificação ainda.</div>'}</div></div>`;
  }

  /* ---------- views ---------- */
  const views = {};
  views.dashboard = () => {
    const w = S().week;
    let mine = 0, nextList = [];
    St.LABS.forEach(l => St.DAYS.forEach((d, di) => St.PERIODS.forEach((p, pi) => {
      const o = St.occupant(w, St.slotKey(l.id, di, pi));
      if (o.kind === 'teacher' && o.teacherId === me.id) { mine++; nextList.push({ l, di, pi, o }); }
    })));
    const pend = S().swaps.filter(s => s.to === me.id && s.status === 'pending').length;
    const e = S().equip;
    const notices = S().msgs.slice(-3).reverse();
    const ts = St.teachers().length;
    return `<div class="pagehead"><h2>Olá, ${esc(me.name.split(' ')[0])}! 👋</h2><div class="sp"></div><span class="tag">Semana ${St.weekLabel(w)}</span></div>
    <div class="cards">
      ${me.role === 'professor' ? `<div class="card stat hov"><div class="ic">📅</div><div class="n">${mine}</div><div class="l">aulas em laboratório nesta semana</div></div>
      <div class="card stat hov"><div class="ic">🔄</div><div class="n">${pend}</div><div class="l">pedidos de troca para você</div></div>` :
        `<div class="card stat hov"><div class="ic">👥</div><div class="n">${ts}</div><div class="l">professores cadastrados</div></div>
      <div class="card stat hov"><div class="ic">🔒</div><div class="n">${Object.values(S().ov).filter(o => o.type === 'block').length}</div><div class="l">bloqueios da Direção</div></div>`}
      <div class="card stat hov"><div class="ic">💻</div><div class="n">${St.LABS.reduce((a, l) => a + St.labWorking(l.id), 0)}</div><div class="l">computadores funcionando</div></div>
      <div class="card stat hov"><div class="ic">📱</div><div class="n">${e.tablets.total - e.tablets.broken}</div><div class="l">tablets • ${e.macs.total - e.macs.broken} MacBooks</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>📢 Últimos avisos</h3>${notices.length ? `<div class="list">${notices.map(m => `<div class="item"><div class="avatar">${initials(St.user(m.from).name)}</div><div class="grow"><b>${esc(St.user(m.from).name)}</b> <span class="muted">${ago(m.time)}</span><div>${esc(m.text)}</div></div></div>`).join('')}</div>` : '<div class="empty">Sem avisos.</div>'}</div>
      <div class="card"><h3>${me.role === 'professor' ? '🕒 Meus horários da semana' : '⚡ Ações rápidas'}</h3>
      ${me.role === 'professor' ? (nextList.length ? `<div class="list">${nextList.slice(0, 6).map(x => `<div class="item"><div class="grow"><b>${St.labName(x.l.id)}</b><div class="muted">${St.DAYS[x.di]} • ${St.PERIODS[x.pi][0]}–${St.PERIODS[x.pi][1]}</div></div>${x.o.confirmed ? '<span class="tag">✔ confirmado</span>' : '<span class="tag gold">pendente</span>'}</div>`).join('')}</div>` : '<div class="empty">Você ainda não tem horários. Agende um laboratório livre em “Horários”.</div>') :
        `<div class="actions" style="margin:0"><button class="btn" data-act="go" data-v="schedule">📅 Ver horários</button><button class="btn ghost" data-act="go" data-v="equip">💻 Equipamentos</button><button class="btn ghost" data-act="go" data-v="chat">📢 Enviar aviso</button>
        <button class="btn warn" data-act="adv">⏭ Simular próxima semana</button>
        ${me.role === 'direcao' ? '<button class="btn ghost" data-act="demo">🧪 Carregar dados de demonstração</button><button class="btn danger sm" data-act="resetall">Zerar protótipo</button>' : ''}</div>
        <p class="muted" style="margin-top:12px">“Simular próxima semana” testa a fila de espera: quem não foi atendido passa para a semana seguinte no mesmo horário.</p>`}</div>
    </div>`;
  };

  views.schedule = () => {
    const w = ui.vw < S().week ? S().week : ui.vw; ui.vw = w;
    const L = St.LABS;
    let h = `<div class="pagehead"><h2>📅 Horários</h2><div class="sp"></div>
      <div class="weeknav"><button class="btn sm ghost" data-act="wk" data-d="-1" ${w <= S().week ? 'disabled style="opacity:.4"' : ''}>◀</button><span>${St.weekLabel(w)}${w === S().week ? ' (atual)' : ''}</span><button class="btn sm ghost" data-act="wk" data-d="1">▶</button></div></div>
      <div class="tabs" style="margin-bottom:14px">${L.map(l => `<button class="tab ${ui.lab === l.id ? 'on' : ''}" data-act="lab" data-l="${l.id}">${l.name}${l.reserve ? ' (reserva)' : ''}</button>`).join('')}</div>
      <div class="tablewrap"><table class="grid"><tr><th></th>${St.DAYS.map((d, i) => `<th>${d}<small>${St.fmt(St.dayDate(w, i))}</small></th>`).join('')}</tr>`;
    St.PERIODS.forEach((p, pi) => {
      h += `<tr><td class="pl"><b>${pi + 1}ª aula</b>${p[0]}–${p[1]}</td>`;
      St.DAYS.forEach((d, di) => {
        const slot = St.slotKey(ui.lab, di, pi), o = St.occupant(w, slot), q = (S().queue[St.wk(w, slot)] || []).length;
        let cls = 'free', txt = o.released ? '🟢 Liberado' : '🟢 Livre';
        if (o.kind === 'blocked') { cls = 'blocked'; txt = '⛔ Direção<br>' + esc(o.ov.reason); }
        else if (o.kind === 'teacher') { const mineC = o.teacherId === me.id; cls = mineC ? 'mine' : 'other'; txt = esc(St.user(o.teacherId).name.split(' ').slice(0, 2).join(' ')) + (St.user(o.teacherId).discipline ? `<br><small>${esc(St.user(o.teacherId).discipline)}</small>` : ''); }
        h += `<td><button class="cell ${cls}" data-act="cell" data-d="${di}" data-p="${pi}">${o.confirmed ? '<span class="ok">✔</span>' : ''}${q ? `<span class="q">fila ${q}</span>` : ''}${txt}</button></td>`;
      });
      h += '</tr>';
    });
    h += `</table></div><div class="legend"><span><i style="background:var(--g500)"></i>Seu horário</span><span><i style="border-style:dashed;border-color:var(--g500)"></i>Livre (pode agendar)</span><span><i style="background:#eef3f0"></i>Outro professor</span><span><i style="background:#f5cfcf;border-color:var(--red)"></i>Bloqueado pela Direção</span><span>✔ uso confirmado</span><span>Laboratório 3 = reserva</span></div>
      <p class="muted">Clique em um horário para ver as opções.</p>`;
    return h;
  };

  views.swaps = () => {
    const sw = S().swaps.slice().reverse();
    const mineSw = sw.filter(s => s.from === me.id || s.to === me.id);
    const stTag = s => ({ pending: '<span class="tag gold">pendente</span>', accepted: '<span class="tag">aceita</span>', declined: '<span class="tag red">recusada</span>', cancelled: '<span class="tag gray">cancelada</span>', expired: '<span class="tag gray">expirada</span>' }[s.status]);
    return `<div class="pagehead"><h2>🔄 Trocas de horário</h2></div>
    ${me.role !== 'professor' ? '<p class="muted" style="margin-bottom:12px">Somente professores propõem trocas. Aqui você acompanha todas.</p>' : '<p class="muted" style="margin-bottom:12px">Para propor uma troca, vá em “Horários” e clique no horário do colega.</p>'}
    <div class="card"><div class="list">${(me.role === 'professor' ? mineSw : sw).length ? (me.role === 'professor' ? mineSw : sw).map(s => `<div class="item"><div class="grow"><b>${esc(St.user(s.from).name)}</b> ⇄ <b>${esc(St.user(s.to).name)}</b>
      <div class="muted">${St.describe(s.week, s.fromSlot)} ⇄ ${St.describe(s.week, s.toSlot)}</div></div>${stTag(s)}
      ${s.status === 'pending' && s.to === me.id ? `<button class="btn sm" data-act="swapyes" data-id="${s.id}">Aceitar</button><button class="btn sm danger" data-act="swapno" data-id="${s.id}">Recusar</button>` : ''}
      ${s.status === 'pending' && s.from === me.id ? `<button class="btn sm ghost" data-act="swapcancel" data-id="${s.id}">Cancelar</button>` : ''}</div>`).join('') : '<div class="empty">Nenhuma troca por enquanto.</div>'}</div></div>`;
  };

  views.equip = () => {
    const e = S().equip, edit = canManage();
    const bar = (tot, br) => `<div class="bar"><i style="width:${tot ? Math.round((tot - br) / tot * 100) : 0}%"></i></div>`;
    const block = (id, title, icon, tot, br, note, key) => `<div class="card hov"><h3>${icon} ${title}</h3>
      <div class="eq-num"><span class="n" style="font-size:1.8rem;font-weight:800;color:var(--g700)">${tot - br}</span><span class="muted">funcionando de ${tot}</span></div>${bar(tot, br)}
      ${br ? `<span class="tag red">${br} com defeito</span>` : '<span class="tag">tudo ok</span>'}
      <p class="muted" style="margin-top:8px">${esc(note)}</p>
      ${edit ? `<hr style="border:0;border-top:1px solid var(--line);margin:12px 0"><div class="row"><div style="flex:1"><label>Total</label><input type="number" min="0" id="t_${key}" value="${tot}"></div><div style="flex:1"><label>Com defeito</label><input type="number" min="0" id="b_${key}" value="${br}"></div></div><label>Observação / estado</label><input id="n_${key}" value="${esc(note)}">` : ''}</div>`;
    return `<div class="pagehead"><h2>💻 Equipamentos</h2><div class="sp"></div>${edit ? '<button class="btn" data-act="saveequip">💾 Salvar alterações</button>' : ''}</div>
    <p class="muted" style="margin-bottom:14px">Tablets e MacBooks complementam os computadores quando o laboratório não tem máquinas suficientes. ${edit ? 'Você controla as quantidades e o estado.' : 'Somente leitura (controle do Sub-administrador).'}</p>
    <div class="cards">${St.LABS.map(l => { const x = e.labs[l.id]; return block(l.id, l.name + (l.reserve ? ' (reserva)' : ''), '🖥️', x.computers, x.broken, x.note, l.id); }).join('')}
    ${block('tab', 'Tablets', '📱', e.tablets.total, e.tablets.broken, e.tablets.note, 'tab')}${block('mac', 'MacBooks', '💼', e.macs.total, e.macs.broken, e.macs.note, 'mac')}</div>`;
  };

  views.chat = () => {
    const m = S().msgs;
    return `<div class="pagehead"><h2>📢 Avisos</h2></div><div class="card"><div class="chat" id="chatbox">
      ${m.length ? m.map(x => { const u = St.user(x.from); return `<div class="bub ${x.from === me.id ? 'me' : ''}"><small>${esc(u ? u.name : '?')} • ${St.ROLE_NAME[u ? u.role : 'professor']} • ${ago(x.time)}</small>${esc(x.text)}</div>`; }).join('') : '<div class="empty">Nenhum aviso ainda.</div>'}</div>
      ${canManage() ? `<div class="composer"><input id="msg" placeholder="Escreva um aviso para os professores…"><button class="btn" data-act="send">Enviar</button></div>` : '<p class="muted" style="margin-top:12px">🔒 Apenas Direção e Sub-administrador enviam avisos. Você recebe uma notificação a cada novo aviso.</p>'}</div>`;
  };

  views.users = () => {
    const us = S().users;
    return `<div class="pagehead"><h2>👥 Professores e acessos</h2></div>
    <div class="grid2"><div class="card"><h3>➕ Cadastrar acesso</h3>
      <p class="muted">A senha inicial é <b>${esc(St.DEFAULT_PASS)}</b> (igual para todos). No primeiro acesso a pessoa será obrigada a trocá-la.</p>
      <label>Nome completo</label><input id="un"><label>E-mail</label><input id="ue" type="email"><label>Disciplina</label><input id="ud" placeholder="Ex.: Matemática">
      <label>Perfil</label><select id="ur"><option value="professor">Professor(a)</option><option value="subadmin">Sub-administrador</option></select>
      <div class="actions"><button class="btn" data-act="adduser">Cadastrar</button></div></div>
    <div class="card"><h3>Cadastrados (${us.length})</h3><div class="list">${us.map(u => `<div class="item"><div class="avatar">${initials(u.name)}</div><div class="grow"><b>${esc(u.name)}</b><div class="muted">${esc(u.email)} • ${St.ROLE_NAME[u.role]}${u.discipline ? ' • ' + esc(u.discipline) : ''}</div>${u.mustChange ? '<span class="tag gold">aguardando 1º acesso</span>' : ''}</div>
      ${u.fixed ? '<span class="tag">fixo</span>' : `<button class="btn sm ghost" data-act="resetpw" data-id="${u.id}" title="Redefinir senha">🔑</button><button class="btn sm danger" data-act="deluser" data-id="${u.id}">✕</button>`}</div>`).join('')}</div></div></div>`;
  };

  /* ---------- modal de horário ---------- */
  function devicesHtml(d) {
    return `<div class="dev" id="devbox">💻 Computadores: <b>${d.comp}</b>${d.tablets ? ` • 📱 Tablets: <b>${d.tablets}</b>` : ''}${d.macs ? ` • 💼 MacBooks: <b>${d.macs}</b>` : ''}${d.short ? ` <br>⚠ Faltam <b>${d.short}</b> dispositivos.` : ' ✅ Atende a turma.'}</div>`;
  }
  function cellModal(di, pi) {
    const w = ui.vw, slot = St.slotKey(ui.lab, di, pi), o = St.occupant(w, slot);
    const q = S().queue[St.wk(w, slot)] || [];
    ui.cur = slot;
    let h = `<button class="x" data-act="close">✕</button><h3>${St.labName(ui.lab)}</h3>
      <p class="muted">${St.DAYS[di]}, ${St.fmt(St.dayDate(w, di))} • ${St.PERIODS[pi][0]}–${St.PERIODS[pi][1]}</p><hr>`;
    const status = o.kind === 'blocked' ? `<span class="tag red">⛔ Reservado pela Direção</span><p style="margin-top:8px">${esc(o.ov.reason)}</p><p class="muted">O horário fixo do professor não foi alterado; apenas fica indisponível neste período.</p>` :
      o.kind === 'free' ? `<span class="tag">🟢 ${o.released ? 'Liberado pelo professor' : 'Livre'}</span>` :
        `<span class="tag ${o.teacherId === me.id ? '' : 'gray'}">${esc(St.user(o.teacherId).name)}</span> <span class="tag gold">${o.source === 'base' ? 'horário fixo' : o.source === 'book' ? 'agendamento' : 'troca'}</span> ${o.confirmed ? '<span class="tag">✔ uso confirmado</span>' : ''}${o.ov && o.ov.devices ? devicesHtml(o.ov.devices) : ''}`;
    h += status;
    if (q.length) h += `<p style="margin-top:10px"><b>Fila de espera:</b> ${q.map((e, i) => `${i + 1}º ${esc(St.user(e.id).name)}`).join(' • ')}</p>`;

    if (me.role === 'direcao') {
      h += `<hr><label>Professor fixo deste horário (toda semana)</label><select id="basesel"><option value="">— ninguém —</option>${St.teachers().map(t => `<option value="${t.id}" ${S().base[slot] === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
        <div class="actions"><button class="btn sm" data-act="setbase">Salvar professor fixo</button></div><hr>
        ${o.kind === 'blocked' ? '<button class="btn warn" data-act="unblock">Remover bloqueio</button>' : `<label>Reservar para a Direção (sem alterar o horário do professor)</label><input id="reason" placeholder="Motivo (ex.: Prova do SAEP)"><label>Por quantas semanas?</label><input id="bweeks" type="number" min="1" max="12" value="1"><div class="actions"><button class="btn danger" data-act="block">⛔ Sobrepor horário</button></div>`}`;
    } else if (me.role === 'subadmin') {
      h += '<p class="muted" style="margin-top:12px">Visualização (a alteração de horários é da Direção).</p>';
    } else {
      if (o.kind === 'teacher' && o.teacherId === me.id) {
        h += `<div class="actions"><button class="btn" data-act="confirm">✔ Vou usar</button><button class="btn warn" data-act="release">✖ Não vou usar (liberar)</button></div>`;
      } else if (o.kind === 'free') {
        h += `<label>Quantidade de alunos / dispositivos necessários</label><input id="stu" type="number" min="1" max="60" value="25" data-live="1"><div id="devwrap">${devicesHtml(St.calcDevices(w, slot, 25, St.wk(w, slot)))}</div>
          <div class="actions"><button class="btn" data-act="book">📌 Agendar este horário</button></div>`;
      } else if (o.kind === 'teacher') {
        const inQ = q.some(e => e.id === me.id);
        const mySlots = [];
        St.LABS.forEach(l => St.DAYS.forEach((d, dd) => St.PERIODS.forEach((p, pp) => { const s2 = St.slotKey(l.id, dd, pp), oo = St.occupant(w, s2); if (oo.kind === 'teacher' && oo.teacherId === me.id) mySlots.push([s2, `${l.name} • ${d} ${p[0]}`]); })));
        h += `<hr><p class="muted">Este horário é de outro professor. Você pode entrar na fila (se ele não usar, você assume; senão, vai para a próxima semana no mesmo horário) ou propor uma troca.</p>`;
        if (!inQ) h += `<label>Alunos</label><input id="stu" type="number" min="1" value="25">`;
        h += `<div class="actions">${inQ ? '<button class="btn warn" data-act="leaveq">Sair da fila</button>' : '<button class="btn" data-act="joinq">⏳ Entrar na fila de espera</button>'}</div>`;
        if (mySlots.length) h += `<hr><label>Propor troca: ofereço meu horário</label><select id="swapsel">${mySlots.map(([s2, t]) => `<option value="${s2}">${esc(t)}</option>`).join('')}</select><div class="actions"><button class="btn ghost" data-act="swapreq">🔄 Propor troca</button></div>`;
      } else {
        h += '<p class="muted" style="margin-top:12px">Este horário está indisponível.</p>';
      }
    }
    modal(h);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (b && b.classList.contains('btn')) {
      const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), sp = document.createElement('span');
      sp.className = 'ripple'; sp.style.cssText = `width:${s}px;height:${s}px;left:${ev.clientX - r.left - s / 2}px;top:${ev.clientY - r.top - s / 2}px`;
      b.appendChild(sp); setTimeout(() => sp.remove(), 600);
    }
    const t = ev.target.closest('[data-act]'); if (!t) { if (ui.notif && !ev.target.closest('.notif')) { ui.notif = false; render(); } return; }
    const a = t.dataset.act, w = ui.vw, slot = ui.cur, val = id => { const e = $('#' + id); return e ? e.value : ''; };
    switch (a) {
      case 'overlay': if (ev.target === t) closeModal(); break;
      case 'close': closeModal(); break;
      case 'nav': ui.nav = !ui.nav; render(); break;
      case 'go': ui.view = t.dataset.v; ui.nav = false; ui.notif = false; render(); break;
      case 'bell': ev.stopPropagation(); ui.notif = !ui.notif; render(); break;
      case 'readall': myNotes().forEach(n => n.read = true); St.save(); render(); break;
      case 'logout': me = null; sessionStorage.removeItem('uid'); ui.notif = false; renderLogin(); break;
      case 'savepass': {
        if (val('np1') !== val('np2')) { $('#perr').textContent = 'As senhas não coincidem.'; break; }
        const r = St.changePass(me.id, val('np1')); if (!r.ok) { $('#perr').textContent = r.msg; break; }
        res(r); break;
      }
      case 'wk': ui.vw = Math.max(S().week, ui.vw + (+t.dataset.d)); render(); break;
      case 'lab': ui.lab = t.dataset.l; render(); break;
      case 'cell': cellModal(+t.dataset.d, +t.dataset.p); break;
      case 'confirm': res(St.confirmUse(w, slot, me.id)); break;
      case 'release': res(St.release(w, slot, me.id)); break;
      case 'book': res(St.book(w, slot, me.id, val('stu'))); break;
      case 'joinq': res(St.joinQueue(w, slot, me.id, val('stu'))); break;
      case 'leaveq': res(St.leaveQueue(w, slot, me.id)); break;
      case 'swapreq': res(St.requestSwap(w, val('swapsel'), slot, me.id)); break;
      case 'swapyes': res(St.answerSwap(t.dataset.id, true, me.id)); break;
      case 'swapno': res(St.answerSwap(t.dataset.id, false, me.id)); break;
      case 'swapcancel': res(St.cancelSwap(t.dataset.id, me.id)); break;
      case 'setbase': res(St.setBase(slot, val('basesel'))); break;
      case 'block': res(St.block(w, slot, val('bweeks'), val('reason'), me.id)); break;
      case 'unblock': res(St.unblock(w, slot)); break;
      case 'adv': St.advanceWeek(); ui.vw = S().week; toast('⏭ Semana avançada! Fila processada.'); render(); break;
      case 'demo': St.demo(); toast('Dados de demonstração carregados. Senha dos professores: ' + St.DEFAULT_PASS); render(); break;
      case 'resetall': if (confirm('Apagar todos os dados do protótipo?')) { St.reset(); me = null; sessionStorage.removeItem('uid'); renderLogin(); } break;
      case 'send': { const r = St.postMsg(me.id, val('msg')); if (r.ok) { St.reload(); render(); const c = $('#chatbox'); if (c) c.scrollTop = c.scrollHeight; toast('Aviso enviado a todos 📢'); } else toast(r.msg); break; }
      case 'adduser': { const r = St.addUser(val('un'), val('ue'), val('ur'), val('ud'), me.id); toast(r.msg); if (r.ok) { St.reload(); render(); } break; }
      case 'resetpw': res(St.resetPass(t.dataset.id)); break;
      case 'deluser': if (confirm('Remover este acesso?')) res(St.removeUser(t.dataset.id)); break;
      case 'saveequip': {
        const e = S().equip, n = id => Math.max(0, parseInt(val(id), 10) || 0);
        const set = (o, k) => { o.total = n('t_' + k); o.broken = Math.min(o.total, n('b_' + k)); o.note = val('n_' + k); };
        St.LABS.forEach(l => { const x = e.labs[l.id]; x.computers = n('t_' + l.id); x.broken = Math.min(x.computers, n('b_' + l.id)); x.note = val('n_' + l.id); });
        set(e.tablets, 'tab'); set(e.macs, 'mac');
        St.notifyRole(['professor', 'direcao'], '💻 O estado dos equipamentos foi atualizado.', 'info'); St.save(); toast('Equipamentos salvos ✔'); render(); break;
      }
    }
  });
  document.addEventListener('input', ev => {
    if (ev.target.id === 'stu' && ev.target.dataset.live) {
      const n = Math.max(1, +ev.target.value || 1);
      $('#devwrap').innerHTML = devicesHtml(St.calcDevices(ui.vw, ui.cur, n, St.wk(ui.vw, ui.cur)));
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') closeModal();
    if (ev.key === 'Enter' && ev.target.id === 'msg') { const b = $('[data-act=send]'); if (b) b.click(); }
  });

  /* sincroniza entre abas e avisa novas notificações */
  let lastNotes = null;
  function watch() {
    if (!me) return;
    St.reload();
    const ids = myNotes().map(n => n.id);
    if (lastNotes) {
      const fresh = myNotes().filter(n => !lastNotes.includes(n.id));
      if (fresh.length) { fresh.slice(0, 3).forEach(n => toast('🔔 ' + n.text)); render(); const bell = $('.iconbtn'); if (bell) bell.classList.add('ring'); }
    }
    lastNotes = ids;
  }
  window.addEventListener('storage', e => { if (e.key === 'rondon_horarios_v1') watch(); });
  setInterval(watch, 4000);
  document.addEventListener('visibilitychange', watch);

  /* ---------- início ---------- */
  runSplash();
  const sid = sessionStorage.getItem('uid');
  if (sid && St.user(sid)) { me = St.user(sid); render(); } else renderLogin();
  if (me) lastNotes = myNotes().map(n => n.id);
  window.__app = { ui, render, get me() { return me; } };
})();
