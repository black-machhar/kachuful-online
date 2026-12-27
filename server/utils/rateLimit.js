/** Token bucket: `burst` messages at once, refilled at `perSec`. */
export function createLimiter({ burst, perSec }) {
  let tokens = burst, last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(burst, tokens + (now - last) / 1000 * perSec); last = now;
    if (tokens < 1) return false;
    tokens -= 1; return true;
  };
}
