/* Regras de negócio do protótipo (sem backend: dados no localStorage). */
(function (root) {
  const DEFAULT_PASS = 'Rondon@2026';
  const KEY = 'rondon_horarios_v1';
  const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
  const PERIODS = [['07:30', '08:20'], ['08:20', '09:10'], ['09:10', '10:00'], ['10:20', '11:10'],
    ['11:10', '12:00'], ['13:30', '14:20'], ['14:20', '15:10'], ['15:10', '16:00']];
  const LABS = [
    { id: 'lab1', name: 'Laboratório 1' },
    { id: 'lab2', name: 'Laboratório 2' },
    { id: 'lab3', name: 'Laboratório 3', reserve: true }
  ];
  const ROLE_NAME = { direcao: 'Direção', subadmin: 'Sub-administrador', professor: 'Professor(a)' };

  const mem = {};
  const storage = (typeof localStorage !== 'undefined') ? localStorage : {
    getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; }
  };

  function defaults() {
    return {
      users: [{ id: 'u0', name: 'Direção', email: 'direcao2026@gmail.com', role: 'direcao', password: '123456', mustChange: false, fixed: true }],
      base: {}, ov: {}, queue: {}, swaps: [], notes: [], msgs: [], week: 0, seq: 1,
      equip: {
        labs: { lab1: { computers: 30, broken: 0, note: 'Tudo funcionando' }, lab2: { computers: 30, broken: 0, note: 'Tudo funcionando' }, lab3: { computers: 20, broken: 0, note: 'Laboratório de reserva' } },
        tablets: { total: 40, broken: 0, note: 'Carrinho de tablets' },
        macs: { total: 10, broken: 0, note: 'MacBooks na sala da coordenação' }
      }
    };
  }
  let S = load();
  function load() {
    try { const d = JSON.parse(storage.getItem(KEY)); if (d && d.users) return d; } catch (e) { /* ignora */ }
    return defaults();
  }
  function save() { storage.setItem(KEY, JSON.stringify(S)); }
  function reload() { S = load(); }
  function reset() { storage.removeItem(KEY); S = defaults(); save(); }
  const uid = p => p + (S.seq++);
  const state = () => S;
  const user = id => S.users.find(u => u.id === id);
  const teachers = () => S.users.filter(u => u.role === 'professor');
  const slotKey = (lab, day, p) => `${lab}|${day}|${p}`;
  const wk = (w, slot) => `${w}|${slot}`;
  const labName = id => LABS.find(l => l.id === id).name;

  function monday(w) {
    const d = new Date(); d.setHours(12, 0, 0, 0);
    const dow = d.getDay();
    d.setDate(d.getDate() + (dow === 0 ? 1 : 1 - dow) + 7 * w);
    return d;
  }
  const fmt = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  function dayDate(w, day) { const d = monday(w); d.setDate(d.getDate() + day); return d; }
  function weekLabel(w) { return `${fmt(monday(w))} a ${fmt(dayDate(w, 4))}`; }

  /* ---------- notificações ---------- */
  function notify(to, text, kind) {
    S.notes.unshift({ id: uid('n'), to, text, kind: kind || 'info', time: Date.now(), read: false });
    S.notes = S.notes.slice(0, 200);
  }
  function notifyRole(roles, text, kind, exceptId) {
    S.users.filter(u => roles.includes(u.role) && u.id !== exceptId).forEach(u => notify(u.id, text, kind));
  }

  /* ---------- ocupação de um horário ---------- */
  function occupant(w, slot) {
    const o = S.ov[wk(w, slot)];
    if (o) {
      if (o.type === 'block') return { kind: 'blocked', ov: o };
      if (o.type === 'release') return { kind: 'free', released: true, ov: o };
      return { kind: 'teacher', teacherId: o.teacherId, source: o.type, confirmed: !!o.confirmed, ov: o };
    }
    const b = S.base[slot];
    if (b && user(b)) return { kind: 'teacher', teacherId: b, source: 'base', confirmed: false };
    return { kind: 'free' };
  }

  /* ---------- dispositivos ---------- */
  const labWorking = lab => Math.max(0, S.equip.labs[lab].computers - S.equip.labs[lab].broken);
  function lentAt(w, day, p, ignoreKey) {
    let t = 0, m = 0;
    Object.keys(S.ov).forEach(k => {
      const [kw, , kd, kp] = k.split('|');
      if (+kw === w && +kd === day && +kp === p && k !== ignoreKey && S.ov[k].devices) {
        t += S.ov[k].devices.tablets || 0; m += S.ov[k].devices.macs || 0;
      }
    });
    return { t, m };
  }
  /* Se faltar computador, completa com tablets e depois MacBooks. */
  function calcDevices(w, slot, n, ignoreKey) {
    const [lab, day, p] = slot.split('|');
    const comp = Math.min(n, labWorking(lab));
    let need = n - comp;
    const lent = lentAt(w, +day, +p, ignoreKey);
    const tAvail = Math.max(0, S.equip.tablets.total - S.equip.tablets.broken - lent.t);
    const mAvail = Math.max(0, S.equip.macs.total - S.equip.macs.broken - lent.m);
    const tablets = Math.min(need, tAvail); need -= tablets;
    const macs = Math.min(need, mAvail); need -= macs;
    return { comp, tablets, macs, short: need, n };
  }

  /* ---------- ações de professor ---------- */
  function promote(w, slot) {
    const qk = wk(w, slot);
    const q = S.queue[qk];
    if (!q || !q.length) return;
    if (occupant(w, slot).kind !== 'free') return;
    const e = q.shift();
    if (!q.length) delete S.queue[qk];
    const [lab, day, p] = slot.split('|');
    S.ov[qk] = { type: 'book', teacherId: e.id, students: e.students, devices: calcDevices(w, slot, e.students, qk) };
    notify(e.id, `Sua vez! Você saiu da fila e agendou ${labName(lab)} • ${DAYS[day]} ${PERIODS[p][0]} (${fmt(dayDate(w, +day))}).`, 'ok');
  }
  function describe(w, slot) {
    const [lab, day, p] = slot.split('|');
    return `${labName(lab)} • ${DAYS[day]} ${PERIODS[p][0]} (${fmt(dayDate(w, +day))})`;
  }
  function confirmUse(w, slot, me) {
    const o = occupant(w, slot);
    if (o.kind !== 'teacher' || o.teacherId !== me) return { ok: false, msg: 'Horário não é seu.' };
    const k = wk(w, slot);
    S.ov[k] = Object.assign({}, S.ov[k] || { type: 'base', teacherId: me }, { confirmed: true });
    save(); return { ok: true, msg: 'Uso confirmado ✔' };
  }
  function release(w, slot, me) {
    const o = occupant(w, slot);
    if (o.kind !== 'teacher' || o.teacherId !== me) return { ok: false, msg: 'Horário não é seu.' };
    S.ov[wk(w, slot)] = { type: 'release', by: me };
    notifyRole(['direcao', 'subadmin'], `${user(me).name} liberou ${describe(w, slot)}.`, 'info');
    promote(w, slot);
    save(); return { ok: true, msg: 'Horário liberado para a semana.' };
  }
  function book(w, slot, me, students) {
    students = Math.max(1, Math.min(60, +students || 1));
    const o = occupant(w, slot);
    if (o.kind !== 'free') return { ok: false, msg: 'Horário ocupado.' };
    const k = wk(w, slot);
    const devices = calcDevices(w, slot, students, k);
    S.ov[k] = { type: 'book', teacherId: me, students, devices };
    save();
    return { ok: true, msg: 'Horário agendado!' + (devices.short ? ` Atenção: faltam ${devices.short} dispositivos.` : '') };
  }
  function joinQueue(w, slot, me, students) {
    const k = wk(w, slot);
    const o = occupant(w, slot);
    if (o.kind !== 'teacher' || o.teacherId === me) return { ok: false, msg: 'Não é possível entrar na fila.' };
    S.queue[k] = S.queue[k] || [];
    if (S.queue[k].some(e => e.id === me)) return { ok: false, msg: 'Você já está na fila.' };
    S.queue[k].push({ id: me, students: Math.max(1, +students || 1) });
    save(); return { ok: true, msg: `Você é o ${S.queue[k].length}º na fila. Se não for atendido, vai para a próxima semana no mesmo horário.` };
  }
  function leaveQueue(w, slot, me) {
    const k = wk(w, slot);
    S.queue[k] = (S.queue[k] || []).filter(e => e.id !== me);
    if (!S.queue[k].length) delete S.queue[k];
    save(); return { ok: true, msg: 'Você saiu da fila.' };
  }

  /* ---------- trocas ---------- */
  function requestSwap(w, mySlot, theirSlot, me) {
    const a = occupant(w, mySlot), b = occupant(w, theirSlot);
    if (a.kind !== 'teacher' || a.teacherId !== me) return { ok: false, msg: 'Escolha um horário seu.' };
    if (b.kind !== 'teacher' || b.teacherId === me) return { ok: false, msg: 'Horário inválido para troca.' };
    S.swaps.push({ id: uid('s'), week: w, from: me, to: b.teacherId, fromSlot: mySlot, toSlot: theirSlot, status: 'pending', time: Date.now() });
    notify(b.teacherId, `${user(me).name} propõe trocar ${describe(w, mySlot)} pelo seu ${describe(w, theirSlot)}.`, 'swap');
    save(); return { ok: true, msg: 'Pedido de troca enviado.' };
  }
  function answerSwap(id, accept, me) {
    const s = S.swaps.find(x => x.id === id);
    if (!s || s.status !== 'pending' || s.to !== me) return { ok: false, msg: 'Pedido inválido.' };
    if (!accept) {
      s.status = 'declined'; notify(s.from, `${user(me).name} recusou a troca.`, 'info'); save();
      return { ok: true, msg: 'Troca recusada.' };
    }
    const a = occupant(s.week, s.fromSlot), b = occupant(s.week, s.toSlot);
    if (a.teacherId !== s.from || b.teacherId !== s.to) {
      s.status = 'expired'; save(); return { ok: false, msg: 'Os horários mudaram; pedido expirou.' };
    }
    S.ov[wk(s.week, s.fromSlot)] = { type: 'swap', teacherId: s.to };
    S.ov[wk(s.week, s.toSlot)] = { type: 'swap', teacherId: s.from };
    s.status = 'accepted';
    notify(s.from, `${user(me).name} aceitou a troca! Você agora usa ${describe(s.week, s.toSlot)}.`, 'ok');
    save(); return { ok: true, msg: 'Troca realizada!' };
  }
  function cancelSwap(id, me) {
    const s = S.swaps.find(x => x.id === id);
    if (s && s.from === me && s.status === 'pending') { s.status = 'cancelled'; save(); }
    return { ok: true, msg: 'Pedido cancelado.' };
  }

  /* ---------- direção ---------- */
  function setBase(slot, teacherId) {
    if (teacherId) S.base[slot] = teacherId; else delete S.base[slot];
    save(); return { ok: true, msg: 'Horário fixo atualizado.' };
  }
  function block(w, slot, weeks, reason, by) {
    weeks = Math.max(1, Math.min(12, +weeks || 1));
    for (let i = 0; i < weeks; i++) {
      const ww = w + i, o = occupant(ww, slot);
      if (o.kind === 'teacher') notify(o.teacherId, `⛔ Direção reservou ${describe(ww, slot)}: ${reason || 'uso institucional'}. Seu horário fixo não foi alterado.`, 'warn');
      (S.queue[wk(ww, slot)] || []).forEach(e => notify(e.id, `A fila de ${describe(ww, slot)} foi cancelada: horário reservado pela Direção.`, 'warn'));
      delete S.queue[wk(ww, slot)];
      S.ov[wk(ww, slot)] = { type: 'block', reason: reason || 'Uso institucional', by };
    }
    save(); return { ok: true, msg: `Horário bloqueado por ${weeks} semana(s).` };
  }
  function unblock(w, slot) {
    delete S.ov[wk(w, slot)]; save(); return { ok: true, msg: 'Bloqueio removido.' };
  }
  function addUser(name, email, role, discipline, by) {
    email = (email || '').trim().toLowerCase();
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, msg: 'Informe nome e e-mail válidos.' };
    if (S.users.some(u => u.email === email)) return { ok: false, msg: 'E-mail já cadastrado.' };
    S.users.push({ id: uid('u'), name: name.trim(), email, role, discipline: discipline || '', password: DEFAULT_PASS, mustChange: true });
    save(); return { ok: true, msg: `Cadastrado! Senha padrão: ${DEFAULT_PASS}` };
  }
  function removeUser(id) {
    const u = user(id); if (!u || u.fixed) return { ok: false, msg: 'Não pode remover.' };
    S.users = S.users.filter(x => x.id !== id);
    Object.keys(S.base).forEach(k => { if (S.base[k] === id) delete S.base[k]; });
    save(); return { ok: true, msg: 'Usuário removido.' };
  }
  function resetPass(id) { const u = user(id); u.password = DEFAULT_PASS; u.mustChange = true; save(); return { ok: true, msg: 'Senha redefinida para o padrão.' }; }
  function changePass(id, pass) {
    if (!pass || pass.length < 6) return { ok: false, msg: 'A senha precisa ter ao menos 6 caracteres.' };
    if (pass === DEFAULT_PASS) return { ok: false, msg: 'Escolha uma senha diferente da padrão.' };
    const u = user(id); u.password = pass; u.mustChange = false; save();
    return { ok: true, msg: 'Senha alterada!' };
  }
  function login(email, pass) {
    const u = S.users.find(x => x.email === (email || '').trim().toLowerCase() && x.password === pass);
    return u || null;
  }

  /* ---------- semana ---------- */
  /* Quem ficou na fila e não foi atendido vai para a próxima semana, mesmo horário. */
  function advanceWeek() {
    const w = S.week;
    Object.keys(S.queue).filter(k => k.startsWith(w + '|')).forEach(k => {
      const slot = k.slice(k.indexOf('|') + 1), nk = wk(w + 1, slot);
      const cur = occupant(w + 1, slot);
      const moving = S.queue[k].filter(e => !(cur.kind === 'teacher' && cur.teacherId === e.id));
      S.queue[nk] = (S.queue[nk] || []).concat(moving);
      if (!S.queue[nk].length) delete S.queue[nk];
      S.queue[k].forEach(e => notify(e.id, `Você não foi atendido(a) na fila — passou automaticamente para a próxima semana: ${describe(w + 1, slot)}.`, 'warn'));
      delete S.queue[k];
    });
    S.week = w + 1;
    Object.keys(S.queue).forEach(k => { const [kw, ...r] = k.split('|'); if (+kw === S.week) promote(S.week, r.join('|')); });
    notifyRole(['professor'], `Nova semana iniciada: ${weekLabel(S.week)}. Confira seus horários.`, 'info');
    save();
  }

  /* ---------- avisos ---------- */
  function postMsg(from, text) {
    text = (text || '').trim(); if (!text) return { ok: false, msg: 'Digite um aviso.' };
    S.msgs.push({ id: uid('m'), from, text, time: Date.now() });
    notifyRole(['professor', 'subadmin', 'direcao'], `📢 ${user(from).name}: ${text.slice(0, 80)}`, 'chat', from);
    save(); return { ok: true, msg: 'Aviso enviado.' };
  }

  function demo() {
    const list = [['Ana Paula Souza', 'ana.souza@escola.pr', 'Matemática'], ['Carlos Eduardo Lima', 'carlos.lima@escola.pr', 'História'],
      ['Marina Alves', 'marina.alves@escola.pr', 'Ciências'], ['Roberto Fernandes', 'roberto.f@escola.pr', 'Geografia']];
    list.forEach(([n, e, d]) => addUser(n, e, 'professor', d));
    addUser('Júlia Mendes', 'julia.sub@escola.pr', 'subadmin', 'Coordenação');
    const t = teachers();
    if (t.length >= 4) {
      [[0, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 1], [0, 2, 3, 2], [1, 0, 2, 3], [1, 1, 5, 0], [1, 3, 6, 1], [1, 4, 0, 3], [2, 2, 1, 1], [2, 4, 7, 2]]
        .forEach(([l, d, p, ti]) => { S.base[slotKey(LABS[l].id, d, p)] = t[ti].id; });
    }
    notifyRole(['professor'], 'Bem-vindos ao novo sistema de horários dos laboratórios! 🎉', 'chat');
    S.msgs.push({ id: uid('m'), from: 'u0', text: 'Bem-vindos ao sistema de horários dos laboratórios! Confirmem o uso dos seus horários semanalmente.', time: Date.now() });
    save();
  }

  const api = {
    DEFAULT_PASS, DAYS, PERIODS, LABS, ROLE_NAME, state, save, reload, reset, user, teachers, slotKey, wk, labName,
    monday, fmt, dayDate, weekLabel, notify, occupant, labWorking, calcDevices, confirmUse, release, book, joinQueue,
    leaveQueue, requestSwap, answerSwap, cancelSwap, setBase, block, unblock, addUser, removeUser, resetPass,
    changePass, login, advanceWeek, postMsg, demo, describe
  };
  root.Store = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
