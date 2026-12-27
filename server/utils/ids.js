const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
/** 4-letter room code that is not already taken. */
export function newRoomCode(isTaken, rng = Math.random) {
  for (let tries = 0; tries < 200; tries++) {
    const c = Array.from({ length: 4 }, () => LETTERS[Math.floor(rng() * LETTERS.length)]).join('');
    if (!isTaken(c)) return c;
  }
  throw new Error('no free room code');
}
