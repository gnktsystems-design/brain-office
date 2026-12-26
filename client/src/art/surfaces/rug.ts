// Tapetes decorativos (puros): borda escura, filetes de latão, franjas nas pontas e treliça no campo.
import { mix, ramp } from '../core/color';
import { PixelBuf } from '../core/pixbuf';

export function renderRug(w: number, h: number, color: string, seed: number): PixelBuf {
  const b = new PixelBuf(w, h);
  const m = ramp(color, 0.06);
  const fringe = '#efe6d2';
  // Franjas nas laterais curtas (1px para fora do corpo).
  const x0 = 1;
  const x1 = w - 2;
  for (let y = 2; y < h - 2; y += 2) {
    b.set(0, y, fringe);
    b.set(w - 1, y, fringe);
  }
  b.rect(x0, 0, x1 - x0 + 1, h, m.dk);
  // Barra: filete de latão, faixa escura com contas e outro filete; tapete fino fica só com o primeiro.
  const ouro = mix('#d8ad57', color, 0.12);
  const moldura = (d: number, c: string) => {
    b.rect(x0 + d, d, x1 - x0 + 1 - 2 * d, 1, c);
    b.rect(x0 + d, h - 1 - d, x1 - x0 + 1 - 2 * d, 1, c);
    b.rect(x0 + d, d, 1, h - 2 * d, c);
    b.rect(x1 - d, d, 1, h - 2 * d, c);
  };
  moldura(1, ouro);
  const largo = h >= 36;
  if (largo) {
    for (let x = x0 + 5; x < x1 - 3; x += 4) for (const y of [3, h - 4]) b.set(x, y, m.hi);
    for (let y = 5; y < h - 4; y += 4) for (const x of [x0 + 3, x1 - 3]) b.set(x, y, m.hi);
    moldura(5, ouro);
  }
  const d = largo ? 6 : 2;
  const fw = x1 - x0 + 1 - 2 * d;
  const fh = h - 2 * d;
  const passo = largo ? 14 : 10;
  const kind = Math.abs(seed) % 3;
  // Campo: treliça de losangos com um motivo de latão no centro de cada um, espelhada a partir do meio.
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const dx = (Math.abs(x - (fw >> 1)) + passo / 2) % passo - passo / 2;
      const dy = (Math.abs(y - (fh >> 1)) + passo / 2) % passo - passo / 2;
      const r = Math.abs(dx) + Math.abs(dy);
      let c = m.base;
      if (r === passo / 2) c = m.lt;
      else if (r === 0 || (kind === 1 && r === 2 && dx * dy === 0)) c = ouro;
      else if (r === 1 && kind !== 1) c = m.hi;
      else if (kind === 2 && r === 3 && dx * dy === 0) c = m.dk;
      b.set(x0 + d + x, d + y, c);
    }
  }
  // Cantos arredondados.
  for (const [cx, cy] of [[x0, 0], [x1, 0], [x0, h - 1], [x1, h - 1]] as const) b.clear(cx, cy);
  return b;
}
