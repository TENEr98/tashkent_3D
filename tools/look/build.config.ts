import base from '../../vite.config.ts';
import { mergeConfig, type Plugin } from 'vite';

// The city as it is, plus a handle for the tools: window.__s is the scene. LOOK_ONLY=onix,tracker fills the streets with those cars,
// so that a rare one is met at once. None of this gets into the real site.
const handle: Plugin = {
  name: 'look-handle',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('/engine/scene.ts')) {
      const place = 'this.renderer.setAnimationLoop(now => this.frame(now));';
      if (!code.includes(place)) throw new Error('tools/look/build.config.ts: в engine/scene.ts нет места для ручки, поправь');
      return code.replace(place, `${place}\n    (window as any).__s = this;`);
    }
    const only = process.env.LOOK_ONLY?.split(',').filter(Boolean);
    if (only?.length && id.endsWith('/engine/traffic/cars.ts')) {
      let found = 0;
      const next = code.replace(/(model: '([^']+)', often: )\d+/g, (all, start: string, model: string) => (only.some(o => model === o || model.startsWith(`${o}-`)) ? (found++, `${start}60`) : all));
      if (!found) throw new Error(`Нет таких машин: ${only}`);
      return next;
    }
  },
};
export default mergeConfig(base, { plugins: [handle], logLevel: 'warn' });
