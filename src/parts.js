export const HEIGHT = { brick: 3, axle: 3, plate: 1, frame: 9, flower: 1, light: 3, eye: 1, grille: 3, round: 1, snot: 3, prop: 3 };
export const COLORS = {
  black: ['#25282b', 'nero'], green: ['#4bab3d', 'verde'], pink: ['#f0a3cb', 'rosa'], azure: ['#3fb4dc', 'azzurro'],
  yellow: ['#f7c71f', 'giallo'], lemon: ['#f8ec86', 'giallo chiaro'], apricot: ['#f9b233', 'giallo arancio'], white: ['#f5f4ef', 'bianco'],
  nougat: ['#cf9583', 'rosa antico'], lavender: ['#9a78c6', 'viola chiaro'], orange: ['#f47a25', 'arancione'], tan: ['#e3c893', 'crema'],
  brown: ['#6a3a26', 'marrone'], amber: ['#ff8a14', 'arancione trasparente'], darktan: ['#a18a5f', 'beige scuro'], lime: ['#a9c930', 'verde lime'], red: ['#cf2226', 'rosso'],
  blue: ['#1c57b8', 'blu'], indigo: ['#3b2a78', 'viola scuro'],
  grey: ['#a3a9ae', 'grigio chiaro'], darkgrey: ['#62686d', 'grigio scuro'], darkred: ['#7a1a20', 'rosso scuro'], clear: ['#d9eef5', 'trasparente'], leather: ['#b9703f', 'nocciola'],
};
const NAMES = { brick: 'Mattoncino', plate: 'Piastra', axle: 'Asse con ruote', frame: 'Telaio finestra', flower: 'Fiorellino', light: 'Lucina', eye: 'Occhio', grille: 'Mattoncino a righe', round: 'Tondino', snot: 'Cubetto con bottoncini ai lati', prop: 'Croce' };
export const size = p => [p.w, p.d].sort((a, b) => a - b).join('x');
export const key = p => `${p.kind} ${p.color} ${size(p)}`;
export const label = p => {
  const n = NAMES[p.kind], c = COLORS[p.color][1];
  if (p.kind === 'eye') return n;
  if (['snot', 'prop', 'round', 'flower'].includes(p.kind) || p.kind === 'light' || p.kind === 'axle') return `${n} ${c}`;
  return `${n} ${size(p).replace('x', '×')} ${c}`;
};
export function tally(parts) {
  const m = new Map();
  for (const p of parts) { const k = key(p); m.has(k) ? m.get(k).n++ : m.set(k, { k, p, n: 1 }); }
  return [...m.values()];
}
