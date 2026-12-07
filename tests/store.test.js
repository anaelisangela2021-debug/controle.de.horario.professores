// Teste das regras: node tests/store.test.js
const assert = require('assert');
const St = require('../js/store.js');
St.reset();
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✔', name); };

t('login fixo da direção', () => {
  assert(St.login('direcao2026@gmail.com', '123456'));
  assert(!St.login('direcao2026@gmail.com', 'x'));
});
St.demo();
const [ana, carlos, marina] = St.teachers();
t('professor tem senha padrão e precisa trocar', () => {
  const u = St.login('ana.souza@escola.pr', St.DEFAULT_PASS); assert(u && u.mustChange);
  assert(!St.changePass(u.id, '123').ok);
  assert(!St.changePass(u.id, St.DEFAULT_PASS).ok);
  assert(St.changePass(u.id, 'nova1234').ok && !St.user(u.id).mustChange);
});
const slot = St.slotKey('lab1', 0, 0); // base de Ana
t('liberar horário e agendar por outro', () => {
  assert(!St.release(0, slot, carlos.id).ok);
  assert(St.release(0, slot, ana.id).ok);
  assert.strictEqual(St.occupant(0, slot).kind, 'free');
  assert(St.book(0, slot, carlos.id, 20).ok);
  assert.strictEqual(St.occupant(0, slot).teacherId, carlos.id);
});
t('fila: libera → primeiro da fila assume', () => {
  assert(St.joinQueue(0, slot, marina.id, 20).ok);
  assert(!St.joinQueue(0, slot, marina.id, 20).ok);
  St.release(0, slot, carlos.id);
  assert.strictEqual(St.occupant(0, slot).teacherId, marina.id);
});
t('fila não atendida vai para a próxima semana', () => {
  assert(St.joinQueue(0, slot, ana.id, 20).ok);
  St.advanceWeek();
  assert.strictEqual(St.state().week, 1);
  // Marina era do ov da semana 0; na semana 1 volta ao horário fixo de Ana → fila promoveu? Ana é a base, então ela mesma.
  assert.strictEqual(St.occupant(1, slot).teacherId, ana.id);
});
t('bloqueio da direção não altera horário fixo', () => {
  const s = St.slotKey('lab2', 0, 0); // fixo de Ana? (lab2,dia0,p5 é Carlos) - usa lab1 dia0 p1 de Ana
  const s2 = St.slotKey('lab1', 0, 1);
  St.block(1, s2, 2, 'Prova', 'u0');
  assert.strictEqual(St.occupant(1, s2).kind, 'blocked');
  assert.strictEqual(St.occupant(2, s2).kind, 'blocked');
  assert.strictEqual(St.occupant(3, s2).teacherId, ana.id);
  assert.strictEqual(St.state().base[s2], ana.id);
});
t('troca entre professores', () => {
  const a = St.slotKey('lab1', 0, 1), b = St.slotKey('lab1', 1, 0);
  St.unblock(1, a);
  assert(St.requestSwap(1, a, b, ana.id).ok);
  const sw = St.state().swaps.at(-1);
  assert(St.answerSwap(sw.id, true, carlos.id).ok);
  assert.strictEqual(St.occupant(1, a).teacherId, carlos.id);
  assert.strictEqual(St.occupant(1, b).teacherId, ana.id);
});
t('tablets/MacBooks completam computadores', () => {
  St.state().equip.labs.lab3.broken = 5; // 15 funcionando
  const d = St.calcDevices(1, St.slotKey('lab3', 2, 2), 30, 'x');
  assert.deepStrictEqual([d.comp, d.tablets, d.macs, d.short], [15, 15, 0, 0]);
  const d2 = St.calcDevices(1, St.slotKey('lab3', 2, 2), 80, 'x');
  assert.deepStrictEqual([d2.tablets, d2.macs, d2.short], [40, 10, 15]);
});
t('avisos geram notificações', () => {
  St.postMsg('u0', 'Reunião amanhã');
  assert(St.state().notes.some(x => x.to === ana.id && x.text.includes('Reunião')));
});
console.log(`\n${n} testes OK`);
