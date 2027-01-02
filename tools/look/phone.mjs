// node tools/look/phone.mjs <build> [<build> ...] [--cpu 4] [--view "x,z,cx,cy,cz"] [--hour 20.5 [--date 2026-06-20]] [--net] [--desk]
// Without --hour it is the hour of this computer: restaurants are empty at night.
// What a phone has to carry: megabytes that come over the net, seconds until the city is seen and until all of it stands, memory of the
// scripts, of the video card by what it is for, and of the whole browser. A telephone has no swap: the page that asks for too much is closed.
import { parseArgs } from 'node:util';
import { studio } from '../studio.mjs';
import { launch, serve, sleep } from '../studio/browser.mjs';
import { release, turn } from '../queue.mjs';
import { moment } from './city.mjs';

const { values, positionals: builds } = parseArgs({ allowPositionals: true, options: { cpu: { type: 'string', default: '4' }, view: { type: 'string', default: '0,0,260,190,420' }, hour: { type: 'string' }, date: { type: 'string', default: '2026-06-20' }, net: { type: 'boolean' }, desk: { type: 'boolean' }, url: { type: 'string' }, shot: { type: 'string' }, more: { type: 'boolean' } } });
/** Counts what is handed to the video card and what is given back, by the kind of thing. */
const WATCH = `(() => {
  const all = window.__gpu = { texture: 0, target: 0, samples: 0, buffer: 0, top: 0, list: new Map() }, P = WebGL2RenderingContext.prototype, sizes = new WeakMap(), bound = new WeakMap();
  const BYTES = { 32856: 4, 35907: 4, 34842: 8, 34836: 16, 33321: 1, 33323: 2, 32849: 3, 35905: 3, 6408: 4, 6407: 3, 6403: 1, 33319: 2, 33189: 2, 33190: 4, 36012: 4, 35056: 4, 36013: 8, 33325: 2, 33326: 4, 33327: 4, 33328: 8, 35898: 4, 34843: 6, 32857: 4, 36208: 16, 36226: 16, 37808: 1, 37840: 1 };
  const state = gl => { if (!bound.has(gl)) bound.set(gl, { unit: 0, tex: {}, buf: {}, rb: null }); return bound.get(gl); };
  const count = (kind, thing, bytes, what) => { if (!thing) return; const was = sizes.get(thing); if (was) all[was.kind] -= was.bytes; sizes.set(thing, { kind, bytes, what }); all[kind] += bytes; all.list.set(thing, { kind, bytes, what }); all.top = Math.max(all.top, all.texture + all.target + all.samples + all.buffer); };
  const drop = thing => { const was = thing && sizes.get(thing); if (was) { all[was.kind] -= was.bytes; sizes.delete(thing); all.list.delete(thing); } };
  const wrap = (name, after) => { const old = P[name]; P[name] = function (...a) { const r = old.apply(this, a); try { after.call(this, state(this), a); } catch (e) {} return r; }; };
  wrap('activeTexture', (s, [u]) => { s.unit = u; });
  wrap('bindTexture', (s, [t, x]) => { s.tex[s.unit + ':' + t] = x; });
  wrap('bindBuffer', (s, [t, b]) => { s.buf[t] = b; });
  wrap('bindVertexArray', s => { s.buf[34963] = null; });
  wrap('bindRenderbuffer', (s, [, r]) => { s.rb = r; });
  const tex = (s, t) => s.tex[s.unit + ':' + (t >= 34069 && t <= 34074 ? 34067 : t)];
  const chain = (w, h, d, levels, bytes) => { let sum = 0; for (let i = 0; i < levels; i++) sum += Math.max(1, w >> i) * Math.max(1, h >> i) * d * bytes; return sum; };
  wrap('texStorage2D', (s, [t, levels, f, w, h]) => count('texture', tex(s, t), chain(w, h, t === 34067 ? 6 : 1, levels, BYTES[f] ?? 4), [w, h, f, levels, t === 34067 ? 'cube' : ''].join(' ')));
  wrap('texStorage3D', (s, [t, levels, f, w, h, d]) => count('texture', tex(s, t), chain(w, h, d, levels, BYTES[f] ?? 4), [w, h, d, f, levels].join(' ')));
  wrap('texImage2D', (s, a) => { const [t, level, f] = a, x = tex(s, t); if (!x || level) return; const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5].width, a[5].height]; count('texture', x, w * h * (BYTES[f] ?? 4) * (t === 34067 || t >= 34069 && t <= 34074 ? 6 : 1), [w, h, f, 'image'].join(' ')); });
  wrap('texImage3D', (s, [t, level, f, w, h, d]) => { if (!level) count('texture', tex(s, t), w * h * d * (BYTES[f] ?? 4), [w, h, d, f].join(' ')); });
  wrap('generateMipmap', (s, [t]) => { const x = tex(s, t), was = x && sizes.get(x); if (was && !/ \\d+ (cube)?$/.test(was.what + ' ')) count(was.kind, x, was.bytes * 4 / 3, was.what + ' mips'); });
  wrap('framebufferTexture2D', (s, [, , , x]) => { const was = x && sizes.get(x); if (was && was.kind === 'texture') count('target', x, was.bytes, was.what); });
  wrap('renderbufferStorage', (s, [, f, w, h]) => count('target', s.rb, w * h * (BYTES[f] ?? 4), [w, h, f, 'rb'].join(' ')));
  wrap('renderbufferStorageMultisample', (s, [, n, f, w, h]) => count('samples', s.rb, w * h * (BYTES[f] ?? 4) * Math.max(1, n), [w, h, f, 'x' + n].join(' ')));
  wrap('bufferData', (s, [t, d]) => count('buffer', s.buf[t], typeof d === 'number' ? d : d?.byteLength ?? 0, t === 34963 ? 'index' : 'vertex'));
  for (const [name] of [['deleteTexture'], ['deleteBuffer'], ['deleteRenderbuffer']]) { const old = P[name]; P[name] = function (x) { drop(x); return old.call(this, x); }; }
  const long = window.__long = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { const c = get.call(this, kind, ...a); if (c && /webgl/.test(kind)) (window.__canvases ??= []).push(this); return c; };
})()`;

const rows = [];
for (const build of builds) {
  const site = values.url ? { url: values.url, close() {} } : await serve(studio('builds', build));
  await turn();
  const page = await launch({ size: values.desk ? [1400, 900] : [390, 844] }), { send, run } = page, late = setTimeout(() => { console.error('дольше 6 минут'); process.exit(3); }, 360_000);
  try {
    if (!values.desk) {
      await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await send('Emulation.setCPUThrottlingRate', { rate: Number(values.cpu) });
    }
    if (values.net) { await send('Network.enable'); await send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 20e6 / 8, uploadThroughput: 5e6 / 8 }); }
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('tip', '1');${WATCH}` });
    const began = Date.now();
    await send('Page.navigate', { url: `${site.url}?look#${values.view}` });
    let seen = 0, stood = 0, rested = 0, heaviest = 0;
    for (let i = 0; i < 600; i++) {
      await sleep(250);
      const at = (Date.now() - began) / 1000, s = await run(`window.__s ? { first: __s.renderer?.info.render.frame > 2, standing: !!__s.standing, loading: !!__s.loading } : null`).catch(() => null);
      if (i % 4 === 0) heaviest = Math.max(heaviest, await page.weigh());
      if (!s) continue;
      if (!seen && s.first) seen = at;
      if (!stood && s.standing) stood = at;
      if (stood && !s.loading) { rested = at; break; }
    }
    if (values.hour) await moment(page, values.date, Number(values.hour));
    await sleep(5000);
    heaviest = Math.max(heaviest, await page.weigh());
    const heap = await send('Runtime.getHeapUsage'), gpu = await run(`(() => { const { list, ...g } = __gpu; const kinds = {}; for (const { kind, bytes, what } of list.values()) { const k = kind + ' ' + what; (kinds[k] ??= [0, 0])[0]++; kinds[k][1] += bytes; } return { ...g, canvas: (window.__canvases ?? []).map(c => c.width + 'x' + c.height).join(), big: Object.entries(kinds).sort((a, b) => b[1][1] - a[1][1]).slice(0, 26).map(([k, [n, b]]) => (b / 2 ** 20).toFixed(1) + ' МБ ' + n + ' × ' + k) }; })()`);
    const net = await run(`(() => { const list = performance.getEntriesByType('resource').map(e => [e.decodedBodySize || e.transferSize, e.name.split('/').slice(3).join('/')]); return { files: list.length, bytes: list.reduce((s, [b]) => s + b, 0), big: list.sort((a, b) => b[0] - a[0]).slice(0, 24).map(([b, n]) => (b / 1e6).toFixed(2) + ' ' + n) }; })()`);
    const long = await run(`__long`), draw = await run(`window.__s ? { calls: __s.renderer.info.render.calls, triangles: __s.renderer.info.render.triangles, geometries: __s.renderer.info.memory.geometries, textures: __s.renderer.info.memory.textures } : {}`);
    // A frame as it costs, drawn at once and waited for.
    const frame = await run(`(async () => { const s = window.__s; if (!s) return 0; const gl = s.renderer.getContext(), p = new Uint8Array(4), t = []; s.renderer.setAnimationLoop(null); for (let i = 0, now = performance.now(); i < 24; i++) { now += 16.7; s.dirty = true; s.touched = now; const a = performance.now(); s.frame(now); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); if (i > 3) t.push(performance.now() - a); } s.renderer.setAnimationLoop(n => s.frame(n)); return t.sort((a, b) => a - b)[t.length >> 1]; })()`);
    if (values.shot) { const { writeFileSync } = await import('node:fs'); writeFileSync(values.shot.replaceAll('%', build), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64')); }
    const mb = b => Math.round(b / 2 ** 20), stuck = long.reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
    rows.push({ сборка: build, 'скачано МБ': +(net.bytes / 1e6).toFixed(1), файлов: net.files, 'видно с': +seen.toFixed(1), 'стоит с': +stood.toFixed(1), 'всё с': +rested.toFixed(1), 'подвисания с': +(stuck / 1000).toFixed(1), 'скрипты МБ': mb(heap.usedSize), 'массивы МБ': mb(heap.backingStorageSize ?? 0), 'видео МБ': mb(gpu.texture + gpu.target + gpu.samples + gpu.buffer), 'пик видео': mb(gpu.top), картинки: mb(gpu.texture), цели: mb(gpu.target + gpu.samples), формы: mb(gpu.buffer), 'браузер МБ': Math.round(heaviest), 'кадр мс': +frame.toFixed(1), вызовов: draw.calls, 'тыс. тр.': Math.round((draw.triangles ?? 0) / 1000) });
    if (values.more) { console.log(`\n${build}: холст ${gpu.canvas}, форм ${draw.geometries}, картинок ${draw.textures}\n${gpu.big.join('\n')}\n\n${net.big.join('\n')}`); }
  } finally { clearTimeout(late); page.close(); release(); site.close(); }
}
for (const row of rows) console.log(Object.entries(row).map(([k, v]) => `${k}: ${v}`).join(', '));
process.exit(0);
