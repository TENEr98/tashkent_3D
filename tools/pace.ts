/**
 * How many times slower than usual this core is now, never less than 1. The queue runs heavy work on the economical cores while the owner of the
 * computer sits at it: whoever checks that something is quick enough multiplies his limit by this.
 */
export function pace() {
  const USUAL = 0.026, start = process.cpuUsage(), list = new Float64Array(4096);
  for (let i = 0, x = 1; i < 2.4e7; i++) { x = Math.imul(x, 48271) ^ i; list[i & 4095] += x * 1e-9; }
  const { user } = process.cpuUsage(start);
  return list[7] === Infinity ? 1 : Math.max(1, user / 1e6 / USUAL);
}
