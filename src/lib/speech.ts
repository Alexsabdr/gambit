const PIECE: Record<string, string> = { K: 'король', Q: 'ферзь', R: 'ладья', B: 'слон', N: 'конь' };
const PROMOTED: Record<string, string> = { Q: 'ферзя', R: 'ладью', B: 'слона', N: 'коня' };

/**
 * A move as a screen reader should say it: "Nxe5+" becomes "конь берёт e5, шах".
 * Read from SAN, so it needs no position.
 */
export function speakMove(san: string): string {
  const suffix = san.endsWith('#') ? ', мат' : san.endsWith('+') ? ', шах' : '';
  const core = san.replace(/[+#]$/, '');
  if (core === 'O-O') return `короткая рокировка${suffix}`;
  if (core === 'O-O-O') return `длинная рокировка${suffix}`;

  const promotion = core.match(/=([QRBN])$/);
  const body = promotion ? core.slice(0, -2) : core;
  const piece = PIECE[body[0]] ?? 'пешка';
  const target = body.slice(-2);
  const capture = body.includes('x');
  const words = [piece];
  // "Nbd7": the file or rank that tells two knights apart, said before the move
  const from = (PIECE[body[0]] ? body.slice(1) : body).replace('x', '').slice(0, -2);
  if (from) words.push(`с ${from}`);
  words.push(capture ? `берёт ${target}` : target);
  if (promotion) words.push(`с превращением в ${PROMOTED[promotion[1]]}`);
  return words.join(' ') + suffix;
}
