"""Builds a car body in Blender from measured lines. See cobalt.py for a whole car.

Metres; +x forward, +y left, z up, the middle of the car at the origin and the wheels on z = 0.

The body is three sheets, each a smooth function of two numbers, cut along exact outlines:
  wrap   (s, z): bumpers, wings and doors; s is the way along the plan of the car from the middle of the nose to the middle of the tail
  deck   (x, y): bonnet, windscreen, roof, rear window, boot lid
  cabin  (x, z): side windows and pillars
Normals come from the functions, not from the triangles: that is what keeps the reflections clean.
"""
import math
import os

import bpy
import numpy as np
from mathutils.geometry import delaunay_2d_cdt, tessellate_polygon


# ---------- lines ----------

def curve(points, soft=0.0, n=3000):
    """A smooth function through (x, value...) points: monotone, so it never overshoots; `soft` rounds the kinks."""
    p = np.array(sorted(points, key=lambda q: q[0]), float)
    x, y = p[:, 0], p[:, 1:]
    h = np.diff(x)
    d = np.diff(y, axis=0) / h[:, None]
    m = np.zeros_like(y)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
        ok = d[i - 1] * d[i] > 0
        with np.errstate(divide='ignore', invalid='ignore'):
            m[i] = np.where(ok, (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]), 0)
    t = np.linspace(x[0], x[-1], n)
    i = np.clip(np.searchsorted(x, t, 'right') - 1, 0, len(h) - 1)
    u = ((t - x[i]) / h[i])[:, None]
    hi = h[i][:, None]
    v = (2 * u**3 - 3 * u**2 + 1) * y[i] + (u**3 - 2 * u**2 + u) * hi * m[i] + (3 * u**2 - 2 * u**3) * y[i + 1] + (u**3 - u**2) * hi * m[i + 1]
    if soft:
        v = smooth(v, soft / (t[1] - t[0]))
    return lambda q: np.stack([np.interp(q, t, c) for c in v.T], -1) if v.shape[1] > 1 else np.interp(q, t, v[:, 0])


def profile(out):
    """
    The shape of a pressing across its line, from (distance, height) points: its straight parts flow into one another,
    only corners sharper than about 27 degrees stay. Returns the function and the places of those corners.
    """
    out = np.array(out, float)
    slope = np.diff(out[:, 1]) / np.diff(out[:, 0])
    hard = [i + 1 for i in np.flatnonzero(np.abs(np.diff(slope)) > 0.5)]
    # Beyond its ends it is flat.
    padded = np.concatenate([[out[0] - [0.03, 0]], out, [out[-1] + [0.03, 0]]])
    ends = [0, *[i + 1 for i in hard], len(padded) - 1]
    table = []
    for a, b in zip(ends, ends[1:]):
        x = np.linspace(padded[a, 0], padded[b, 0], 200)
        table.append(np.column_stack([x, curve(padded[a:b + 1])(x)]))
    table = np.concatenate(table)
    return lambda d: np.interp(d, *table.T), out[hard, 0]


def smooth(v, sigma):
    """Gaussian along the first axis; the ends stay where they are."""
    r = int(sigma * 4) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    r = min(r, len(v) - 1)
    k = k[len(k) // 2 - r:len(k) // 2 + r + 1]
    k /= k.sum()
    pad = np.concatenate([2 * v[0] - v[r:0:-1], v, 2 * v[-1] - v[-2:-r - 2:-1]])
    return np.stack([np.convolve(c, k, 'valid') for c in pad.T], -1)


def rounded(points, radius=0.03, step=0.02, closed=True):
    """The outline with its corners rounded; a point may carry its own radius as a third number."""
    out, n = [], len(points)
    for i, p in enumerate(points):
        r = p[2] if len(p) > 2 else radius
        p = np.array(p[:2], float)
        if not closed and i in (0, n - 1) or r <= 0:
            out.append(p)
            continue
        a, b = np.array(points[i - 1][:2], float), np.array(points[(i + 1) % n][:2], float)
        la, lb = np.linalg.norm(a - p), np.linalg.norm(b - p)
        cut = min(r, la * 0.48, lb * 0.48)
        a, b = p + (a - p) / la * cut, p + (b - p) / lb * cut
        k = max(2, round(cut * 1.6 / step))
        out += [(1 - t) ** 2 * a + 2 * t * (1 - t) * p + t * t * b for t in np.linspace(0, 1, k + 1)]
    return np.array(out)


def circle(cx, cy, r, n=16, ry=None):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    return np.stack([cx + r * np.cos(a), cy + (ry or r) * np.sin(a)], -1)


def inside(poly, p):
    x, y = p[:, 0][:, None], p[:, 1][:, None]
    a, b = poly, np.roll(poly, -1, 0)
    cross = (a[:, 1] > y) != (b[:, 1] > y)
    with np.errstate(divide='ignore', invalid='ignore'):
        at = (b[:, 0] - a[:, 0]) * (y - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0]
    return (cross & (x < at)).sum(1) % 2 == 1


def distance(line, p, closed=True):
    a = line if closed else line[:-1]
    b = np.roll(line, -1, 0) if closed else line[1:]
    best = np.full(len(p), np.inf)
    for q, r in zip(a, b):
        d = r - q
        t = np.clip(((p - q) @ d) / max(d @ d, 1e-12), 0, 1)
        best = np.minimum(best, np.linalg.norm(p - q - t[:, None] * d, axis=1))
    return best


# ---------- pictures ----------

def rgb(css):
    return np.array([int(css[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def lettering(words, width, height, size, x, y, bold=0.0):
    """How much of each pixel the words cover: Blender's own font, drawn four times larger and shrunk."""
    import blf
    import imbuf
    import tempfile
    k = 4
    sheet = imbuf.new((width * k, height * k))
    blf.size(0, size * k / 0.727)  # the height of its capitals
    with blf.bind_imbuf(0, sheet, display_name='sRGB'):
        blf.color(0, 1, 1, 1, 1)
        blf.position(0, x * k, y * k, 0)
        blf.draw_buffer(0, words)
    with tempfile.TemporaryDirectory() as folder:
        file = os.path.join(folder, 'words.png')
        imbuf.write(sheet, filepath=file)
        img = bpy.data.images.load(file)
        px = np.empty(width * height * k * k * 4, np.float32)
        img.pixels.foreach_get(px)
        bpy.data.images.remove(img)
    px = px.reshape(height * k, width * k, 4)[..., 0]
    n = round(bold * k)
    px = np.max([np.roll(px, (i, j), (0, 1)) for i in range(-n, n + 1) for j in range(-n, n + 1) if i * i + j * j <= n * n], 0)
    return px.reshape(height, k, width, k).mean((1, 3))


class Picture:
    """
    A small texture of tiles; everything in a tile is drawn in the coordinates of the part it covers.
    `finish` is (roughness, metalness): it goes to a second picture of the same layout.
    """

    def __init__(self, name, width, height, ground='#ffffff'):
        self.name, self.w, self.h = name, width, height
        self.px = np.ones((height, width, 3)) * rgb(ground)
        self.finish = np.ones((height, width, 2)) * (0.7, 0.0)
        self.tiles, self.x, self.y, self.row = {}, 0, 0, 0

    def tile(self, name, w, h, box=(0, 0, 1, 1), colour=None, finish=None):
        if self.x + w > self.w:
            self.x, self.y, self.row = 0, self.y + self.row, 0
        assert self.x + w <= self.w and self.y + h <= self.h, f'{self.name}: no room for {name}'
        self.tiles[name] = (self.x, self.y, w, h, box)
        self.x, self.row = self.x + w, max(self.row, h)
        self.at = name
        if colour:
            x, y, w, h, _ = self.tiles[name]
            self.px[y:y + h, x:x + w] = rgb(colour)
        if finish:
            x, y, w, h, _ = self.tiles[name]
            self.finish[y:y + h, x:x + w] = finish
        return self

    def swatches(self, colours):
        """name -> (colour, roughness, metalness)"""
        for name, (css, *finish) in colours.items():
            self.tile(name, 12, 12, colour=css, finish=finish)
        return self

    def grid(self):
        x, y, w, h, (x0, y0, x1, y1) = self.tiles[self.at]
        # Two spare pixels at each side, so that neighbours do not bleed in.
        gx = x0 + (np.arange(w) + 0.5 - 2) / (w - 4) * (x1 - x0)
        gy = y0 + (np.arange(h) + 0.5 - 2) / (h - 4) * (y1 - y0)
        X, Y = np.meshgrid(gx, gy)
        return np.stack([X.ravel(), Y.ravel()], -1), (x1 - x0) / (w - 4)

    def blend(self, cover, colour, finish=None):
        x, y, w, h, _ = self.tiles[self.at]
        c = cover.reshape(h, w, 1)
        self.px[y:y + h, x:x + w] = self.px[y:y + h, x:x + w] * (1 - c) + (rgb(colour) if isinstance(colour, str) else colour) * c
        if finish:
            self.finish[y:y + h, x:x + w] = self.finish[y:y + h, x:x + w] * (1 - c) + np.array(finish) * c
        return self

    def fill(self, poly, colour, soft=0.0, alpha=1.0, finish=None):
        p, px = self.grid()
        poly = np.array(poly, float)[:, :2]
        d = distance(poly, p) * np.where(inside(poly, p), 1, -1)
        return self.blend(np.clip(0.5 + d / max(px, soft), 0, 1) * alpha, colour, finish)

    def line(self, points, width, colour, closed=False, soft=0.0, alpha=1.0):
        p, px = self.grid()
        d = width / 2 - distance(np.array(points, float)[:, :2], p, closed)
        return self.blend(np.clip(0.5 + d / max(px, soft), 0, 1) * min(1, width / px) * alpha, colour)

    def shade(self, fn, colour):
        p, _ = self.grid()
        return self.blend(np.clip(fn(p[:, 0], p[:, 1]), 0, 1), colour)

    def text(self, words, x, y, height, colour, bold=0.0):
        """Left bottom corner at (x, y), height of the capitals; all in the coordinates of the tile, `bold` in pixels."""
        _, _, w, h, (x0, y0, x1, y1) = self.tiles[self.at]
        k = (w - 4) / (x1 - x0)
        return self.blend(lettering(words, w, h, height * k, (x - x0) * k + 2, (y - y0) * k + 2, bold), colour)

    def uv(self, name, p=None):
        x, y, w, h, (x0, y0, x1, y1) = self.tiles[name]
        if p is None:
            return np.array([[(x + w / 2) / self.w, (y + h / 2) / self.h]])
        p = np.asarray(p, float)
        u = np.clip((p[:, 0] - x0) / (x1 - x0), 0, 1) * (w - 4) + x + 2
        v = np.clip((p[:, 1] - y0) / (y1 - y0), 0, 1) * (h - 4) + y + 2
        return np.stack([u / self.w, v / self.h], -1)

    def image(self, finish=False, alpha=None):
        img = bpy.data.images.new(self.name + ('-finish' if finish else ''), self.w, self.h, alpha=alpha is not None)
        rgba = np.ones((self.h, self.w, 4), np.float32)
        rgba[..., :3] = np.clip(self.px, 0, 1)
        if finish:
            rgba[..., 1:3] = self.finish
            img.colorspace_settings.name = 'Non-Color'
        if alpha is not None:
            rgba[..., 3] = alpha
        img.pixels.foreach_set(rgba.ravel())
        img.pack()
        return img


# Made up, never copied off a photograph: that would be somebody's car. 000 is not given to anybody.
PLATES = ['01 A 000 AA', '01 A 318 KB', '01 B 000 BB', '10 C 447 EA', '01 S 926 MC', '01 Z 135 TA', '01 K 780 OA', '01 B 264 NB', '01 F 591 LA', '10 A 083 HB', '01 P 672 DA', '01 M 409 SB', '01 R 857 UA', '30 E 216 BA', '01 T 534 GC', '01 L 971 VA']


def number_plates(numbers=PLATES):
    """
    Sixteen number plates, two in a row, eight rows from the bottom: engine/people/variety.ts picks one by the number of the car,
    so a car takes the first, plates.uv(PLATES[0], points on 0.52 x 0.112 m), and its material must be called Plate.
    """
    import blf
    ink = '#101214'
    pic = Picture('plates', 512, 456, '#f1f2f0')
    pic.finish[:] = (0.35, 0)
    for number in numbers:
        region, letter, digits, series = number.split()
        pic.tile(number, 256, 57, (0, 0, 0.52, 0.112))
        pic.line([(0.004, 0.004), (0.516, 0.004), (0.516, 0.108), (0.004, 0.108)], 0.0055, ink, closed=True).line([(0.093, 0.006), (0.093, 0.106)], 0.0032, ink)
        pic.text(region, 0.018, 0.031, 0.048, ink, 1.0)
        # Every sign gets the same gap after it, a wider one between the groups.
        tall, signs = 0.060, [(c, i == len(group) - 1) for group in (letter, digits, series) for i, c in enumerate(group)]
        blf.size(0, 200)
        wide = [blf.dimensions(0, c)[0] / 200 / 0.727 * tall for c, _ in signs]
        gap = (0.474 - 0.103 - sum(wide)) / (len(signs) + 3)
        x = 0.103 + gap
        for (c, last), w in zip(signs, wide):
            pic.text(c, x, 0.026, tall, ink, 1.1)
            x += w + gap * (2 if last else 1)
        for x in (0.0105, 0.0875):
            pic.fill(circle(x, 0.055, 0.003, 10), ink)
        band = lambda lo, hi, css: pic.fill([(0.482, lo), (0.508, lo), (0.508, hi), (0.482, hi)], css)
        band(0.074, 0.096, '#ffffff'), band(0.089, 0.096, '#1ea0cf'), band(0.074, 0.081, '#2e9a48')
        pic.text('UZ', 0.483, 0.036, 0.017, '#1c86bd', 0.6)
    return pic


# ---------- triangles ----------

class Car:
    """Collects triangles: corners with a place, a normal, a uv, and one material each."""

    def __init__(self):
        self.p, self.n, self.uv, self.m, self.of = [], [], [], [], []
        self.sheets = 0

    def add(self, material, p, n, uv, mirror=False):
        """p and n: (triangles, 3 corners, 3); uv: the same with 2, or one place for all. Winding is set right by the normals."""
        p, n = np.array(p, float).reshape(-1, 3, 3), np.array(n, float).reshape(-1, 3, 3)
        uv = np.broadcast_to(np.asarray(uv, float).reshape(-1, 3, 2) if np.size(uv) > 2 else np.asarray(uv).reshape(1, 1, 2), (len(p), 3, 2)).copy()
        face = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        keep = np.linalg.norm(face, axis=1) > 1e-9
        p, n, uv, face = p[keep], n[keep], uv[keep], face[keep]
        back = (face * n.sum(1)).sum(1) < 0
        for a in (p, n, uv):
            a[back] = a[back][:, ::-1]
        self.p.append(p), self.n.append(n), self.uv.append(uv), self.m.append([material] * len(p)), self.of.append([self.sheets] * len(p))
        if mirror:
            k = np.array([1, -1, 1])
            self.p.append((p * k)[:, ::-1]), self.n.append((n * k)[:, ::-1]), self.uv.append(uv[:, ::-1]), self.m.append([material] * len(p)), self.of.append([-self.sheets] * len(p))

    def flat(self, material, tris, uv, mirror=False, towards=None):
        """Flat triangles; `towards` is a rough outward direction, or None to trust the winding."""
        t = np.array(tris, float).reshape(-1, 3, 3)
        n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
        if towards is not None:
            n *= np.where(n @ np.array(towards, float) < 0, -1, 1)[:, None]
        self.add(material, t, np.repeat(n[:, None], 3, 1), uv, mirror)

    def grid(self, material, points, uv, mirror=False, out=None, closed=(False, False), inward=False):
        """A smooth sheet through an (a, b, 3) net of points; `out` is a point inside it that the normals look away from."""
        g = np.array(points, float)
        def slope(axis, wrap):
            if wrap:
                return np.roll(g, -1, axis) - np.roll(g, 1, axis)
            return np.gradient(g, axis=axis)
        n = np.cross(slope(0, closed[0]), slope(1, closed[1]))
        size = np.linalg.norm(n, axis=2, keepdims=True)
        n = n / np.maximum(size, 1e-12)
        if out is not None:
            away = g - np.array(out, float)
            n = np.where((n * away).sum(2, keepdims=True) < 0, -n, n)
            n = np.where(size < 1e-10, away / np.maximum(np.linalg.norm(away, axis=2, keepdims=True), 1e-9), n)
        if inward:
            n = -n
        A, B = g.shape[:2]
        i, j = np.meshgrid(range(A if closed[0] else A - 1), range(B if closed[1] else B - 1), indexing='ij')
        i, j = i.ravel(), j.ravel()
        q = [(i, j), ((i + 1) % A, j), ((i + 1) % A, (j + 1) % B), (i, (j + 1) % B)]
        pick = lambda a: np.concatenate([np.stack([a[q[k]] for k in t], 1) for t in ((0, 1, 2), (0, 2, 3))])
        if np.ndim(uv) == 2:  # one place for each row
            uv = pick(np.repeat(np.array(uv)[:, None], B, 1))
        self.add(material, pick(g), pick(n), uv, mirror)

    def bowl(self, material, centre, axis, radius, depth, uv, n=16, mirror=True):
        """A reflector: a round mirror hollow opening along `axis`, with a rim. uv: one place, or four from the rim to the bottom."""
        uv = np.array(uv) if np.ndim(uv) == 2 else np.array([uv] * 4)
        axis = np.array(axis, float) / np.linalg.norm(axis)
        right = np.cross([0, 0, 1], axis)
        right /= np.linalg.norm(right)
        up = np.cross(axis, right)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None]
        ring = lambda k, d: np.array(centre) + radius * k * (np.cos(a) * right + np.sin(a) * up) - axis * d
        self.grid(material, [ring(k, depth * (1 - k * k)) for k in (1, 0.8, 0.45, 0.05)], uv, mirror, out=np.array(centre) + axis * radius * 1.5, closed=(False, True), inward=True)
        self.grid(material, [ring(1.07, 0.006), ring(1.0, 0)], uv[0], mirror, out=np.array(centre) - axis * radius, closed=(False, True))

    def words(self, material, text, at, right, up, height, uv):
        """Flat metal letters."""
        data = bpy.data.curves.new('words', 'FONT')
        data.body, data.size, data.resolution_u = text, height / 0.727, 2
        obj = bpy.data.objects.new('words', data)
        bpy.context.scene.collection.objects.link(obj)
        mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        mesh.calc_loop_triangles()
        v = np.array([q.co[:2] for q in mesh.vertices])
        t = np.array([q.vertices[:] for q in mesh.loop_triangles])
        bpy.data.objects.remove(obj)
        right, up = np.array(right, float), np.array(up, float)
        self.flat(material, (np.array(at) + v[:, :1] * right + v[:, 1:] * up)[t], uv, False, np.cross(right, up))

    def blob(self, material, centre, size, uv, sharp=0.6, rows=6, cols=10, shape=None, mirror=False):
        """A rounded box; `sharp` 1 is an egg, 0.3 nearly a brick. `shape` may bend its points."""
        a = np.linspace(-np.pi / 2, np.pi / 2, rows)[:, None]
        b = np.linspace(0, 2 * np.pi, cols, endpoint=False)[None]
        s = lambda v: np.sign(v) * np.abs(v) ** sharp
        unit = np.stack([s(np.cos(a)) * s(np.cos(b)), s(np.cos(a)) * s(np.sin(b)), s(np.sin(a)) * np.ones_like(b)], -1)
        p = unit * np.array(size) / 2
        if shape:
            p = shape(p.reshape(-1, 3)).reshape(p.shape)
        self.grid(material, p + np.array(centre), uv, mirror, out=centre, closed=(False, True))

    def plaque(self, material, poly, origin, right, up, thick, uv, side_uv=None, mirror=False):
        """A flat shape with an edge, standing on a plane. uv: one place, or a function of the 2D points."""
        poly = np.array(poly, float)[:, :2]
        right, up, o = (np.array(v, float) for v in (right, up, origin))
        out = np.cross(right, up)
        at = lambda q, h: o + q[:, :1] * right + q[:, 1:] * up + out * h
        tri = np.array(tessellate_polygon([[(*q, 0) for q in poly]]))
        self.flat(material, at(poly, thick)[tri], uv(poly)[tri] if callable(uv) else uv, mirror, out)
        if thick:
            a, b = poly, np.roll(poly, -1, 0)
            quad = np.concatenate([np.stack([at(a, 0), at(b, 0), at(b, thick)], 1), np.stack([at(a, 0), at(b, thick), at(a, thick)], 1)])
            area = (a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]).sum()
            self.flat(material, quad if area > 0 else quad[:, ::-1], side_uv if side_uv is not None else uv, mirror)

    def rod(self, material, points, radius, uv, sides=5, mirror=False):
        pts = np.array(points, float)
        rings = []
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
            d /= np.linalg.norm(d)
            a = np.cross(d, [0, 0, 1] if abs(d[2]) < 0.9 else [1, 0, 0])
            a /= np.linalg.norm(a)
            b = np.cross(d, a)
            r = radius[i] if np.ndim(radius) else radius
            rings.append([p + r * (math.cos(t) * a + math.sin(t) * b) for t in np.linspace(0, 2 * np.pi, sides, endpoint=False)])
        g = np.array(rings)
        n = g - pts[:, None]
        n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
        for i in range(len(pts) - 1):
            for j in range(sides):
                k = (j + 1) % sides
                idx = [(i, j), (i + 1, j), (i + 1, k)], [(i, j), (i + 1, k), (i, k)]
                self.add(material, [[g[c] for c in t] for t in idx], [[n[c] for c in t] for t in idx], uv, mirror)

    def sheet(self, fn, outline, holes, points, look, mirror=True, sign=1, creases=(), lining=None, towards=None):
        """
        Cuts a surface along outlines and dresses each piece.

        fn: (n, 2) places on the sheet -> (n, 3). outline: edge of the sheet, kept as it is so that neighbours fit.
        holes: list of dicts, later ones on top: poly, look = (material, uv) or None for a real hole,
          depth: sunk by this much (negative: raised), wall = (material, uv) of the step,
          cover = (material, uv) of a clear pane over it at the height of the sheet.
        points: places inside that the triangles should follow. look: (material, uv) of the rest; uv may be a function of places.
        towards: which way it faces, if not outwards (then `sign` is found by itself).
        lining: (uv, thickness) also draws the inside of everything that is not glass.
        creases: open lines that triangles must follow; where the surface breaks there, the light breaks too.
        """
        self.sheets += 1
        outline = np.array(outline, float)
        polys = [outline] + [np.array(h['poly'], float) for h in holes]
        points = np.array(points, float).reshape(-1, 2)
        ok = inside(outline, points)
        for poly, gap in zip(polys, [0.012] + [h.get('gap', 0.012) for h in holes]):
            ok &= distance(poly, points) > gap
        folds = []
        for line in creases:
            line = np.array(line, float)
            rim = distance(outline, line) < 1e-6
            keep = inside(outline, line) | rim
            for poly, h in zip(polys, [{}] + holes):
                keep &= (distance(poly, line) > 0.004) | rim
                if h.get('look', 0) is None:
                    keep &= ~inside(poly, line)
            folds.append((line, keep))
            ok &= distance(line, points, False) > 0.018
        points = points[ok]
        verts, edges = [], []
        for poly in polys:
            k = len(verts)
            verts += list(map(tuple, poly))
            edges += [(k + i, k + (i + 1) % len(poly)) for i in range(len(poly))]
        for line, keep in folds:
            k = len(verts)
            verts += list(map(tuple, line[keep]))
            place = np.cumsum(keep) - 1 + k
            edges += [(int(place[i]), int(place[i + 1])) for i in range(len(line) - 1) if keep[i] and keep[i + 1]]
        verts += list(map(tuple, points))
        v2, _, tris, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-6)
        v2, tris = np.array([tuple(v) for v in v2]), np.array([tuple(t) for t in tris])
        mid = v2[tris].mean(1)
        tris, mid = tris[inside(outline, mid)], mid[inside(outline, mid)]
        kind = np.zeros(len(tris), int)
        for i, poly in enumerate(polys[1:], 1):
            kind[inside(poly, mid)] = i
        p3, n3 = fn(v2), self.normals(fn, v2)
        if towards is not None:
            sign = 1 if (n3 @ np.array(towards, float)).mean() > 0 else -1
        n3 = n3 * sign
        assert towards is not None or (n3 * (p3 - [0, 0, 0.6])).sum(1).mean() > 0, 'the sheet is inside out: change its sign'
        # Where a sheet runs out into a point its function gives no sensible answer: there the triangles decide.
        face = np.cross(p3[tris[:, 1]] - p3[tris[:, 0]], p3[tris[:, 2]] - p3[tris[:, 0]])
        face *= np.sign((face * n3[tris].sum(1)).sum(1))[:, None]
        plain = np.zeros_like(p3)
        for c in range(3):
            np.add.at(plain, tris[:, c], face)
        plain /= np.maximum(np.linalg.norm(plain, axis=1, keepdims=True), 1e-12)
        n3 = np.where((plain * n3).sum(1, keepdims=True) < 0.5, plain, n3)
        # Along a fold each side is asked three millimetres away from it: there the two answers differ, and the light breaks.
        along = np.zeros_like(v2)
        for line, keep in folds:
            for a, b, both in zip(line, line[1:], keep[:-1] & keep[1:]):
                if both:
                    along[distance(np.array([a, b]), v2, False) < 1e-5] = (b - a) / np.linalg.norm(b - a)
        off = np.column_stack([-along[:, 1], along[:, 0]])[tris]
        c = v2[tris]
        side = np.sign(((c.mean(1)[:, None] - c) * off).sum(2, keepdims=True))
        light = n3[tris]
        sharp = np.abs(off).sum(2) > 0
        if sharp.any():
            light[sharp] = self.normals(fn, (c + off * side * 0.003)[sharp], 5e-4) * sign
        depth = [0.0] + [h.get('depth', 0.0) for h in holes]
        looks = [look] + [h['look'] for h in holes]
        uv_of = lambda uv, idx: uv(v2)[idx] if callable(uv) else uv
        for i, dress in enumerate(looks):
            t, bright = tris[kind == i], light[kind == i]
            if dress is None or not len(t):
                continue
            self.add(dress[0], p3[t] - n3[t] * depth[i], bright, uv_of(dress[1], t), mirror)
            if i and holes[i - 1].get('cover'):
                pane, tint = holes[i - 1]['cover']
                self.add(pane, p3[t] + n3[t] * 0.001, n3[t], tint, mirror)
            if lining and dress[0] != 'Glass':
                self.add('Rest', p3[t] - n3[t] * lining[1], -n3[t], lining[0], mirror)
        owner = {}
        for t, k in zip(tris, kind):
            for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
                owner.setdefault((min(a, b), max(a, b)), []).append((k, t))
        for (a, b), sides in owner.items():
            if len(sides) != 2 or sides[0][0] == sides[1][0] or depth[sides[0][0]] == depth[sides[1][0]]:
                continue
            (shallow, _), (deep, t) = sorted(sides, key=lambda s: depth[s[0]])
            i = max(shallow, deep)
            wall = holes[i - 1].get('wall') or looks[i] or looks[0]
            at = lambda k, d: p3[k] - n3[k] * d
            q = [at(a, depth[shallow]), at(b, depth[shallow]), at(b, depth[deep]), at(a, depth[deep])]
            uv = wall[1](v2[[a, b, b, a, b, a]][[0, 1, 2, 0, 2, 5]]) if callable(wall[1]) else wall[1]
            self.flat(wall[0], [[q[0], q[1], q[2]], [q[0], q[2], q[3]]], uv, mirror, p3[t].mean(0) - (p3[a] + p3[b]) / 2)

    @staticmethod
    def normals(fn, q, h=2e-3):
        du, dv = np.array([h, 0]), np.array([0, h])
        n = np.cross(fn(q + du) - fn(q - du), fn(q + dv) - fn(q - dv))
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

    def weld(self, degrees=30):
        """Where sheets meet at up to this angle the light passes without a seam; by twice the angle there is an edge."""
        p, n = np.concatenate(self.p), np.concatenate(self.n)
        m, of = np.concatenate(self.m), np.concatenate(self.of)
        flat = n.reshape(-1, 3)
        groups = {}
        for i, key in enumerate(map(tuple, np.round(p.reshape(-1, 3), 4))):
            if m[i // 3] == 'Body':
                groups.setdefault(key, []).append(i)
        fresh, whole, none = flat.copy(), math.cos(math.radians(degrees)), math.cos(math.radians(2 * degrees))
        for idx in groups.values():
            idx = np.array(idx)
            who = of[idx // 3]
            if (who == who[0]).all():
                continue  # folds within one sheet are meant
            g = flat[idx]
            for i, n_, w in zip(idx, g, who):
                for other in np.unique(who[who != w]):
                    # Only the face that goes on with this one: at a fold the neighbour has two.
                    there = g[who == other]
                    fit = there @ n_
                    share = np.clip((fit.max() - none) / (whole - none), 0, 1)
                    fresh[i] = fresh[i] + share * there[fit > fit.max() - 0.004].mean(0)
        fresh /= np.maximum(np.linalg.norm(fresh, axis=1, keepdims=True), 1e-12)
        self.p, self.n, self.uv, self.m, self.of = [p], [fresh.reshape(-1, 3, 3)], [np.concatenate(self.uv)], [m], [of]

    def build(self, materials, name='car'):
        """materials: name -> dict(colour, rough, metal, image, alpha). Returns the object."""
        self.weld()
        p, n, uv, m = self.p[0], self.n[0], self.uv[0], self.m[0]
        spots, index = np.unique(np.round(p.reshape(-1, 3), 5), axis=0, return_inverse=True)
        tri = index.reshape(-1, 3)
        ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
        tri, n, uv, m = tri[ok], n[ok], uv[ok], m[ok]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(spots.tolist(), [], tri.tolist())
        layer = mesh.uv_layers.new(name='UVMap')
        layer.data.foreach_set('uv', uv.ravel().astype(np.float32))
        names = [key for key in materials if (m == key).any()]
        for key in names:
            mesh.materials.append(bpy.data.materials.get(key) or paint(key, **materials[key]))
        mesh.polygons.foreach_set('material_index', [names.index(k) for k in m])
        mesh.polygons.foreach_set('use_smooth', [True] * len(tri))
        mesh.normals_split_custom_set(n.reshape(-1, 3).tolist())
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        print('triangles', len(tri), {k: int((m == k).sum()) for k in names}, 'size', np.ptp(spots, axis=0).round(3), 'lowest', spots[:, 2].min().round(4))
        return obj


def paint(name, colour='#ffffff', rough=0.5, metal=0.0, image=None, finish=None, alpha=1.0, coat=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = True
    b = mat.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*(rgb(colour) ** 2.2), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Alpha'].default_value = alpha
    b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = coat, 0.05
    if alpha < 1:
        mat.surface_render_method = 'BLENDED'
    if image:
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        mat.node_tree.links.new(tex.outputs['Color'], b.inputs['Base Color'])
        if alpha < 1:
            mat.node_tree.links.new(tex.outputs['Alpha'], b.inputs['Alpha'])
    if finish:
        tex, split = mat.node_tree.nodes.new('ShaderNodeTexImage'), mat.node_tree.nodes.new('ShaderNodeSeparateColor')
        tex.image = finish
        mat.node_tree.links.new(tex.outputs['Color'], split.inputs[0])
        mat.node_tree.links.new(split.outputs['Green'], b.inputs['Roughness'])
        mat.node_tree.links.new(split.outputs['Blue'], b.inputs['Metallic'])
    return mat


# ---------- body ----------

class Body:
    """
    The three sheets of a saloon or hatchback.

    plan: half of the outline seen from above at its widest, (x, y) from the nose to the tail.
    sections: {x or ('front'|'rear', y): [(height share, how far in from the plan)...]}, share 0 is the sill, 1 the top edge.
    bottom: [(x, z)], lower edge along the side; its ends also serve the bumpers.
    spine: [(x, z)], the car's middle line from bonnet to boot. crown: [(x, fall of z at the edge)].
    sweep: [(x, metres)], how much further back the same feature lies at the edge. rail: [(x, y)] roof edge from A to C pillar,
    its first and last x are where the pillars meet the body. belt: [(x, z)] lower edge of the side windows between them.
    folds: pressed lines, each a dict: line [(where, z)...] or ring (x, z), out [(distance across, metres out)...], fade: metres
    over which it dies away at its ends. Only steep corners of `out` stay sharp, see profile(). ridges: the same on the deck, line [(x, y)...], out in z.
    """

    def __init__(self, plan, sections, bottom, spine, crown, sweep, rail, belt, folds=(), ridges=(), corner=0.06, soft=0.02):
        p = np.array(plan, float)
        p = np.concatenate([p[1:3][::-1] * [1, -1], p, p[-3:-1][::-1] * [1, -1]])
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        c = curve(np.column_stack([d, p]), corner, 6000)(np.linspace(0, d[-1], 6000))
        first = np.argmin(np.abs(c[:3000, 1]))
        last = 3000 + np.argmin(np.abs(c[3000:, 1]))
        t = np.gradient(c, axis=0)[first:last + 1]
        c = c[first:last + 1]
        # The middle line belongs to both halves: no gap and no kink there.
        c[[0, -1], 1] = t[[0, -1], 0] = 0
        self.ds = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
        self.length = self.ds[-1]
        self.path = c
        self.out = np.stack([-t[:, 1], t[:, 0]], -1)
        self.out /= np.linalg.norm(self.out, axis=1, keepdims=True)
        self.out *= np.sign((self.out[len(c) // 2] @ [0, 1]))
        shares = np.linspace(0, 1, 201)
        stations = sorted((self.s(k), curve(v, 0.02)(shares)) for k, v in sections.items())
        stations = [(-0.3, stations[0][1])] + stations + [(self.length + 0.3, stations[-1][1])]
        self.inset = curve([(s, *v) for s, v in stations], 0.09)(np.linspace(0, self.length, 800))
        self.shares = shares
        self.ridges = [dict(f, path=np.array(sorted(f['line'])), **dict(zip(('fn', 'hard'), profile(f['out'])))) for f in ridges]
        self.spine, self.crown, self.sweep = curve(spine, soft), curve(crown, 0.05), curve(sweep, 0.05)
        side = self.path[:, 0]
        self.floor = lambda s: curve(bottom, 0.05)(np.interp(s, self.ds, side))
        self.half = max(q[1] for q in plan)
        self.x0, self.x1 = rail[0][0], rail[-1][0]
        top = self.wrap_xy(self.ds, np.ones_like(self.ds))
        mid = len(top) // 2
        # Where the pillars land.
        near = lambda x: int(np.argmin(np.abs(top[:, 0] - x) + (top[:, 1] < 0.4) * 9))
        ia, ic = near(self.x0), near(self.x1)
        self.sa, self.sc = self.ds[ia], self.ds[ic]
        self.rail = curve([tuple(top[ia]), *rail[1:-1], tuple(top[ic])], 0.03)
        self.edge_y = curve([(x, y) for x, y in top[::60] if y > 0.5], 0.03)
        z = self.deck(top)[:, 2]
        belt = curve([(top[ia, 0], z[ia]), *belt, (top[ic, 0], z[ic])], 0.03)
        between = (self.ds > self.sa) & (self.ds < self.sc)
        self.lid = np.where(between, belt(top[:, 0]), z)
        self.folds = []
        for f in folds:
            f = dict(f)
            f['fn'], f['hard'] = profile(f['out'])
            if 'ring' in f:
                f['at'] = (self.s(f['ring'][0]), f['ring'][1])
            else:
                f['path'] = path = np.array(sorted(self.places(f['line'])))
                # A line that reaches the middle of the car goes on into the other half.
                if path[0, 0] < 0.02:
                    path[0, 0] = -1
                if path[-1, 0] > self.length - 0.02:
                    path[-1, 0] = self.length + 1
            self.folds.append(f)

    def fold(self, s, z):
        total = np.zeros_like(s)
        for f in self.folds:
            if 'ring' in f:
                total += f['fn'](np.hypot(s - f['at'][0], z - f['at'][1]))
            else:
                total += self.across(f, s, z)
        return total

    def creases(self, step=0.12, of=None, at=None):
        """The sharp lines of the folds, for the triangles to follow. `at`: places of the columns of the net beside them."""
        out = []
        for f in self.folds if of is None else of:
            for w in f['hard']:
                if 'ring' in f:
                    a = np.linspace(0, np.pi, 19)
                    out.append(np.column_stack([f['at'][0] - w * np.cos(a), f['at'][1] + w * np.sin(a)]))
                else:
                    p = f['path']
                    a = 0.0 if p[0, 0] < 0 else p[0, 0] + 0.002
                    b = self.length if p[-1, 0] > self.length else p[-1, 0] - 0.002
                    s = np.linspace(a, b, max(2, int((b - a) / step) + 1)) if at is None else np.array([a, *[v for v in at if a + 0.01 < v < b - 0.01], b])
                    out.append(np.column_stack([s, np.interp(s, *p.T) + w]))
        return out

    def s(self, where):
        """Way along the plan of a place: x on the side, or ('front', y), ('rear', y)."""
        c = self.path
        if isinstance(where, tuple):
            half = slice(0, len(c) // 2) if where[0] == 'front' else slice(len(c) // 2, None)
            if not where[1]:
                return 0.0 if where[0] == 'front' else self.length
            k = np.where(c[half, 0] * (1 if where[0] == 'front' else -1) > 1.4, 0, 9)
            return self.ds[half][np.argmin(np.abs(c[half, 1] - where[1]) + k)]
        return self.ds[np.argmin(np.abs(c[:, 0] - where) + (c[:, 1] < 0.62) * 9)]

    def places(self, points):
        """[(where, z, radius?)] -> places on the wrap."""
        return [(self.s(p[0]), *p[1:]) for p in points]

    def near(self, points):
        """[(x, y, z, radius?)] measured in space -> places on the wrap."""
        s = np.linspace(0, self.length, 1500)
        out = []
        for x, y, z, *r in points:
            at = self.wrap(np.column_stack([s, np.full_like(s, z)]))
            middle = 0.0 if x > 0 else self.length
            out.append((s[np.argmin(np.hypot(at[:, 0] - x, at[:, 1] - y))] if y else middle, z, *r))
        return out

    def wrap_xy(self, s, share):
        f = np.clip(s / self.length, 0, 1) * (len(self.inset) - 1)
        i = np.clip(f.astype(int), 0, len(self.inset) - 2)
        g = np.clip(share, 0, 1) * 200
        j = np.clip(g.astype(int), 0, 199)
        a, b = f - i, g - j
        t = self.inset
        d = (t[i, j] * (1 - a) + t[i + 1, j] * a) * (1 - b) + (t[i, j + 1] * (1 - a) + t[i + 1, j + 1] * a) * b
        at = lambda c: np.stack([np.interp(s, self.ds, c[:, k]) for k in (0, 1)], -1)
        return at(self.path) - at(self.out) * d[:, None]

    def top(self, s):
        return np.interp(s, self.ds, self.lid)

    def wrap(self, q):
        s, z = q[:, 0], q[:, 1]
        lo, hi = self.floor(s), self.top(s)
        z = np.clip(z, lo, hi)
        t = np.clip(s, 0, self.length)
        push = np.where((hi - z) < 0.03, np.clip((hi - z) / 0.03, 0, 1), 1) * self.fold(t, z)
        xy = self.wrap_xy(t, (z - lo) / (hi - lo)) + push[:, None] * np.stack([np.interp(t, self.ds, self.out[:, k]) for k in (0, 1)], -1)
        # Past the middle line the other half goes on: it keeps the normals straight there.
        over = np.where(s < 0, -s, np.where(s > self.length, s - self.length, 0))
        xy[:, 1] -= over
        return np.column_stack([xy, z])

    def deck(self, q):
        x, y = q[:, 0], np.abs(q[:, 1])
        r = y / np.where((x < self.x0) & (x > self.x1), self.rail(x), self.edge_y(x))
        z = self.spine(x + self.sweep(x) * r**2) - self.crown(x) * (0.8 * r**2.2 + 0.2 * r**9)
        for f in self.ridges:
            z = z + self.across(f, x, y)
        return np.column_stack([q[:, 0], q[:, 1], z])

    @staticmethod
    def across(f, s, z):
        p, fade = f['path'], f.get('fade', 0.1)
        live = np.clip(np.minimum(s - p[0, 0], p[-1, 0] - s) / fade, 0, 1)
        return live * live * (3 - 2 * live) * f['fn'](z - np.interp(s, *p.T))

    def cabin(self, q, bulge=0.018):
        x = np.clip(q[:, 0], self.x1, self.x0)
        lo, hi, ylo, yhi = self.cabin_edges(x)
        t = np.clip((q[:, 1] - lo) / np.maximum(hi - lo, 1e-4), 0, 1)
        # The posts at both ends go straight on from the wings below them.
        room = np.clip((hi - lo) / 0.3, 0, 1) * np.clip(np.minimum(self.x0 - x, x - self.x1) / 0.45 - 0.8, 0, 1)
        return np.column_stack([x, ylo + (yhi - ylo) * t + bulge * room * 4 * t * (1 - t), lo + (hi - lo) * t])

    def deck_points(self, x, shares):
        """Places on the deck in rows that keep to its edge; `shares` of the way from the middle line."""
        x = np.asarray(x, float)
        half = np.where((x < self.x0) & (x > self.x1), self.rail(x), self.edge_y(x))
        return np.concatenate([np.column_stack([x, half * k]) for k in shares])

    def cabin_edges(self, x):
        s = np.linspace(self.sa, self.sc, 1200)
        e = self.wrap(np.column_stack([s, self.top(s)]))
        lo, ylo = np.interp(x, e[::-1, 0], e[::-1, 2]), np.interp(x, e[::-1, 0], e[::-1, 1])
        yhi = self.rail(x)
        return lo, self.deck(np.column_stack([x, yhi]))[:, 2], ylo, yhi

    def column(self, s, rows, hard=True):
        """
        Heights of the points of the wrap at one place: every pressing gets a row at each of its corners, and the even
        `rows` (shares of the height) fill what is left. hard=False leaves out the corners that creases() draws.
        """
        lo, hi = float(self.floor(s)), float(self.top(s))
        even, sharp, soft = [lo + (hi - lo) * k for k in rows], [], []
        for f in self.folds:
            if 'ring' in f or not f['path'][0, 0] < s < f['path'][-1, 0]:
                continue
            at, out = np.interp(s, *f['path'].T), np.array(f['out'])[:, 0]
            sharp += [at + w for w in f['hard']]
            soft += [at + w for w in out if w not in f['hard']]
            even = [z for z in even if not at + out[0] - 0.02 < z < at + out[-1] + 0.02]
        taken = list(sharp)
        for more, gap in ((soft, 0.016), (even, 0.025)):
            for z in more:
                if all(abs(z - w) > gap for w in taken):
                    taken.append(z)
        return sorted(z for z in taken if lo + 0.012 < z < hi - 0.012 and (hard or z not in sharp))

    def nets(self, edges, rows, deck, cabin):
        """
        Points inside the three sheets for Car.sheet, in rows that run along the edges and the pressings and in columns that
        stand on the points of the edges: only then do reflections run straight. edges: what outlines() gave, with the same `rows`;
        deck: shares of the way from the middle line to the edge; cabin: shares of the height of the side windows.
        """
        wrap, top, side = edges
        s = wrap[1:np.argmax(wrap[:, 0]), 0]
        net = np.array([(k, z) for k in s for z in self.column(k, rows, hard=False)])
        for f in self.folds:
            if 'ring' in f:
                last = f['out'][-1][0]
                away = np.hypot(net[:, 0] - f['at'][0], net[:, 1] - f['at'][1])
                a = np.linspace(0, np.pi, 19)
                arcs = [np.column_stack([f['at'][0] - w * np.cos(a), f['at'][1] + w * np.sin(a)]) for w in (last - 0.035, last)]
                net = np.concatenate([net[away > last + 0.03], *arcs])
        x = [top[:, 0].max()]
        for at in sorted(top[top[:, 1] > 0.5][:, 0], reverse=True):
            if x[-1] - at > 0.045:
                x.append(at)
        x = np.array(x[1:])
        roof = x[(x < self.x0 - 0.05) & (x > self.x1 + 0.05)]
        lo, hi = self.cabin_edges(roof)[:2]
        return net, self.deck_points(x, deck), np.concatenate([np.column_stack([roof, lo + (hi - lo) * k]) for k in cabin])

    def outlines(self, step, roof=26, rows=None):
        """Edges of the sheets with common points: `step(s)` is the spacing; `rows` as in nets()."""
        def walk(a, b):
            s = [a]
            while s[-1] < b:
                s.append(s[-1] + step(s[-1]))
            return np.array(s) * 1.0 if len(s) < 2 else a + (np.array(s) - a) * (b - a) / (s[-1] - a)
        parts = [walk(0, self.sa), walk(self.sa, self.sc), walk(self.sc, self.length)]
        s = np.concatenate([parts[0], parts[1][1:], parts[2][1:]])
        up = np.column_stack([s, self.top(s)])
        low = np.column_stack([s, self.floor(s)])[::-1]
        edge = lambda k: self.wrap(np.column_stack([k, self.top(k)]))
        x = self.x0 + (self.x1 - self.x0) * (0.5 - 0.5 * np.cos(np.pi * np.linspace(0, 1, roof)[1:-1]))
        side = np.column_stack([x, self.rail(x)])
        front, rear, belt = edge(parts[0]), edge(parts[2]), edge(parts[1])
        middle = np.linspace(rear[-1, 0], front[0, 0], 40)[1:-1]
        deck = np.concatenate([front[:, :2], side, rear[:, :2], np.column_stack([middle, 0 * middle])])
        deck[len(front) + len(side) + len(rear) - 1, 1] = deck[0, 1] = 0
        cabin = np.concatenate([belt[:, [0, 2]], self.deck(side)[::-1][:, [0, 2]]])
        # The cut along the middle of the car has the same rows as the net beside it.
        rows = np.linspace(0, 1, 14 if roof > 12 else 4)[1:-1] if rows is None else rows
        seam = lambda s, lo, hi: [(s, z) for z in self.column(s, rows)]
        tail, nose = seam(self.length, low[0, 1], up[-1, 1]), seam(0.0, low[-1, 1], up[0, 1])
        return np.concatenate([up, tail[::-1], low, nose]), deck, cabin


def lattice(a, b):
    X, Y = np.meshgrid(a, b)
    return np.stack([X.ravel(), Y.ravel()], -1)


def lit(body, places, out=0.008):
    """A patch of light for OWN in engine/models/models.ts: places on the wrap lifted above the glass, as the game counts them: x, height, side."""
    q = np.array(places, float)
    return [[round(float(v), 3) for v in (x, z, y)] for x, y, z in body.wrap(q) + Car.normals(body.wrap, q) * out]


def shine(body, centre, ahead, radius, n=10):
    """Where the light of a bowl() leaves the glass: its rim carried along its axis to the wrap. Places for lit()."""
    ahead = np.array(ahead, float) / np.linalg.norm(ahead)
    right = np.cross([0, 0, 1], ahead)
    right /= np.linalg.norm(right)
    up = np.cross(ahead, right)
    s = body.near([centre])[0][0]
    q = lattice(np.linspace(s - 0.3, s + 0.3, 400), np.linspace(centre[2] - 1.3 * radius, centre[2] + 1.3 * radius, 160))
    away = body.wrap(q) - centre
    out = []
    for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
        d = away - radius * (np.cos(a) * right + np.sin(a) * up)
        t = d @ ahead
        out.append(q[np.argmin(np.linalg.norm(d - t[:, None] * ahead, axis=1) + (t < 0))])
    return np.array(out)


# ---------- parts ----------

def tyre(car, x, y, r, width, rim, atlas, segments):
    """Sidewall, shoulder and a tread with grooves; needs the swatch 'wall' and the tile 'tread'."""
    # The polygon stands on a corner, so that the tyre touches the ground.
    a = np.linspace(0, 2 * np.pi, segments, endpoint=False) - np.pi / 2
    ring = lambda rad, out: np.column_stack([x + rad * np.cos(a), np.full(segments, y + out), r + rad * np.sin(a)])
    h = width / 2
    wall = atlas.uv('wall')[0]
    car.grid('Rest', [ring(rim * 0.99, h - 0.003), ring((rim + r) / 2 + 0.01, h + 0.004), ring(r - 0.022, h - 0.006), ring(r - 0.007, h - 0.018)], wall, True, closed=(False, True), out=(x, y, r))
    across = lambda k: atlas.uv('tread', [[k, 0.5]])[0]
    car.grid('Rest', [ring(r - 0.007, h - 0.018), ring(r, h - 0.034), ring(r, 0.034 - h), ring(rim, -h)], [across(0), across(0.1), across(0.9), across(1)], True, closed=(False, True), out=(x, y, r))
    back = ring(rim, -h)
    car.flat('Rest', [[p, q, (x, y - h + 0.03, r)] for p, q in zip(back, np.roll(back, -1, 0))], atlas.uv('dark')[0], True, (0, -1, 0))
    return ring, h


def wheel(car, x, y, r, width, rim, atlas, spokes=6, twin=0.15, segments=32):
    """A tyre and an alloy wheel with twin spokes, facing +y; drawn at both sides of the car."""
    uv = lambda n: atlas.uv(n)[0]
    ring, h = tyre(car, x, y, r, width, rim, atlas, segments)
    car.grid('Rest', [ring(rim * 1.02, h + 0.002), ring(rim * 0.955, h - 0.004)], uv('rim'), True, closed=(False, True), out=(x, y - 0.6, r))
    car.grid('Rest', [ring(rim * 0.955, h - 0.004), ring(rim * 0.90, h - 0.075)], uv('rimside'), True, closed=(False, True), out=(x, y, r), inward=True)
    def fan(name, rad, out, step=1):
        c = ring(rad, out)[::step]
        car.flat('Rest', [[p, q, (x, y + out, r)] for p, q in zip(c, np.roll(c, -1, 0))], uv(name), True, (0, 1, 0))
    fan('dark', rim * 0.90, h - 0.075), fan('brake', rim * 0.70, h - 0.062, 2)
    at = lambda ang, rad, wide, out: (x + rad * math.cos(ang) - wide * math.sin(ang), y + out, r + rad * math.sin(ang) + wide * math.cos(ang))
    quad = lambda a, b, c, d, name, look: car.flat('Rest', [[a, b, c], [a, c, d]], uv(name), True, look)
    for k in range(spokes):
        mid = 2 * np.pi * (k + 0.5) / spokes + np.pi / 2
        for side in (-1, 1):
            rows = [(mid + side * twin * 1.35, rim * 0.20, 0.0155, h - 0.020), (mid + side * twin * 1.20, rim * 0.58, 0.0135, h - 0.012), (mid + side * twin * 1.28, rim * 0.96, 0.0190, h - 0.008)]
            for (g, d, w, o), (g1, d1, w1, o1) in zip(rows, rows[1:]):
                # Bright face; the flanks go down into the dark, so a pair reads as two bars with a groove between.
                quad(at(g, d, -w, o), at(g1, d1, -w1, o1), at(g1, d1, w1, o1), at(g, d, w, o), 'rim', (0, 1, 0))
                for s in (-1, 1):
                    out = np.array(at(g, 0, s, 0)) - (x, y, r)
                    quad(at(g, d, s * w, o), at(g1, d1, s * w1, o1), at(g1, d1, s * (w1 + 0.003), o1 - 0.03), at(g, d, s * (w + 0.003), o - 0.03), 'rimside', out)
        web = [at(mid - twin * 1.3, rim * 0.18, 0, h - 0.030), at(mid - twin * 1.2, rim * 0.62, 0, h - 0.030), at(mid + twin * 1.2, rim * 0.62, 0, h - 0.030), at(mid + twin * 1.3, rim * 0.18, 0, h - 0.030)]
        quad(*web, 'rimside', (0, 1, 0))
    car.grid('Rest', [ring(rim * 0.34, h - 0.032)[::2], ring(rim * 0.32, h - 0.017)[::2], ring(rim * 0.15, h - 0.013)[::2]], uv('rim'), True, closed=(False, True), out=(x, y - 0.3, r))
    fan('chrome', rim * 0.15, h - 0.010, 2)
    for k in range(4):
        b = np.pi / 4 + k * np.pi / 2
        car.plaque('Rest', circle(0, 0, 0.0100, 5), (x + rim * 0.235 * math.cos(b), y + h - 0.0135, r + rim * 0.235 * math.sin(b)), (-1, 0, 0), (0, 0, 1), 0, uv('dark'), mirror=True)


def capped_wheel(car, x, y, r, width, rim, atlas, slots=8, segments=32):
    """A steel wheel under a plastic cap with openings along its edge."""
    uv = lambda n: atlas.uv(n)[0]
    ring, h = tyre(car, x, y, r, width, rim, atlas, segments)
    rows = [(1.03, -0.004), (0.99, 0.004), (0.88, 0.002), (0.55, 0.010), (0.22, 0.012)]
    car.grid('Rest', [ring(rim * k, h + d) for k, d in rows], uv('cap'), True, closed=(False, True), out=(x, y - 0.5, r))
    c = ring(rim * 0.22, h + 0.012)[::2]
    car.flat('Rest', [[p, q, (x, y + h + 0.014, r)] for p, q in zip(c, np.roll(c, -1, 0))], uv('rim'), True, (0, 1, 0))
    for k in range(slots):
        mid = 2 * np.pi * k / slots + np.pi / 2
        at = lambda g, d, o: (x + rim * d * math.cos(mid + g), y + h + o, r + rim * d * math.sin(mid + g))
        car.flat('Rest', [[at(-0.15, 0.62, 0.0115), at(-0.21, 0.88, 0.0055), at(0.21, 0.88, 0.0055)], [at(-0.15, 0.62, 0.0115), at(0.21, 0.88, 0.0055), at(0.15, 0.62, 0.0115)]], uv('dark'), True, (0, 1, 0))


def far_wheel(car, x, y, r, width, rim, atlas):
    a = np.linspace(0, 2 * np.pi, 12, endpoint=False) - np.pi / 2
    ring = lambda rad, out: np.column_stack([x + rad * np.cos(a), np.full(12, y + out), r + rad * np.sin(a)])
    h = width / 2
    car.grid('Rest', [ring(rim, h), ring(r, h - 0.02), ring(r, -h)], atlas.uv('wall')[0], True, closed=(False, True), out=(x, y, r))
    c = ring(rim, h)
    for i in range(12):
        car.flat('Rest', [[c[i], c[(i + 1) % 12], (x, y + h - 0.02, r)]], atlas.uv('rimside' if i % 2 else 'rim')[0], True, (0, 1, 0))


def roof_rack(car, body, y, fronts, uv, material='Rack'):
    """Two rails and cross bars; only some cars wear it, see engine/people/variety.ts."""
    on = lambda x, y, up: body.deck(np.array([[x, y]]))[0] + [0, 0, up]
    a, b = max(fronts) + 0.12, min(fronts) - 0.12
    x = np.linspace(a, b, 5)
    car.rod(material, [on(a, y, 0.0), *[on(k, y, 0.055) for k in np.linspace(a - 0.06, b + 0.06, 4)], on(b, y, 0.0)], 0.011, uv, 4, True)
    for f in fronts:
        z = on(f, y, 0.062)[2]
        car.rod(material, [(f, -y, z), (f, y, z)], 0.013, uv, 4)


def visors(car, body, edge, uv, material='Visors', drop=0.045, out=0.020):
    """Dark plastic lips over the side windows: `edge` is the upper line of a window, (x, z) from front to back."""
    edge = np.array(edge, float)
    top = body.cabin(edge) + [0, 0.003, 0]
    low = body.cabin(edge - [0, drop]) + [0, out, 0]
    low[[0, -1]] = body.cabin(edge[[0, -1]] - [0, drop * 0.4]) + [0, 0.004, 0]
    car.grid(material, [top, low], uv, True, out=(edge[:, 0].mean(), 0, 0.9))


def wheel_arch(car, edge, middle, depth, uv):
    """The dark niche behind a wheel: `edge` is the cut in the body, in space; it goes in to y = depth."""
    inner = edge * [1, 0, 1] + [0, depth, 0]
    for p, q, pi, qi in zip(edge, edge[1:], inner, inner[1:]):
        car.flat('Rest', [[p, q, qi], [p, qi, pi]], uv, True, np.array(middle) - p)
    car.flat('Rest', [[p, q, (middle[0], depth, middle[2])] for p, q in zip(inner, inner[1:])], uv, True, (0, 1, 0))


BOWTIE = [(-0.5, -0.10), (-0.42, 0.11), (-0.17, 0.11), (-0.14, 0.215), (0.215, 0.215), (0.185, 0.11), (0.5, 0.11), (0.42, -0.10), (0.17, -0.10), (0.14, -0.205), (-0.215, -0.205), (-0.185, -0.10)]


def bowtie(car, atlas, at, right, up, width):
    """The Chevrolet cross: a raised gold face with bevelled edges in a bright frame."""
    k = np.array(BOWTIE) * width
    c = k.mean(0)
    size = lambda x, y: c + (k - c) * [x, y]
    right, up = np.array(right, float), np.array(up, float)
    out = np.cross(right, up)
    car.plaque('Rest', size(1.12, 1.24), at, right, up, 0.009, atlas.uv('chrome')[0])
    place = lambda q, h: np.array(at) + q[:, :1] * right + q[:, 1:] * up + out * h
    low, high = place(size(1.02, 1.03), 0.0092), place(size(0.90, 0.80), 0.0165)
    for i in range(len(k)):
        j = (i + 1) % len(k)
        edge = low[i] + low[j] - 2 * place(np.array([c]), 0)[0]
        car.flat('Rest', [[low[i], low[j], high[j]], [low[i], high[j], high[i]]], atlas.uv('gold')[0], False, edge + out * 0.02)
    car.plaque('Rest', size(0.90, 0.80), np.array(at) + out * 0.0165, right, up, 0, atlas.uv('gold')[0])


# ---------- out ----------

def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_image_format='WEBP', export_image_quality=80, export_animations=False, export_skins=False, export_morph=False)
    squeeze(path)
    print('file', os.path.getsize(path) // 1024, 'KB')


def squeeze(path):
    """Normals and uv in 16 bits: a quarter off the file, and nothing to be seen."""
    import json
    raw = open(path, 'rb').read()
    size = int.from_bytes(raw[12:16], 'little')
    doc, data = json.loads(raw[20:20 + size]), raw[28 + size:]
    short = {}
    for mesh in doc['meshes']:
        for part in mesh['primitives']:
            for key, kind in (('NORMAL', np.int16), ('TEXCOORD_0', np.uint16)):
                if key in part['attributes']:
                    short[doc['accessors'][part['attributes'][key]]['bufferView']] = (part['attributes'][key], kind)
    out = b''
    for i, view in enumerate(doc['bufferViews']):
        at = view.get('byteOffset', 0)
        piece = data[at:at + view['byteLength']]
        if i in short:
            accessor, kind = doc['accessors'][short[i][0]], short[i][1]
            v = np.frombuffer(piece, np.float32).reshape(accessor['count'], -1)
            if kind is np.int16:
                v = np.pad(v, ((0, 0), (0, 1)))  # a vertex attribute starts at a multiple of four bytes
                view['byteStride'] = 8
            top = np.iinfo(kind).max
            piece = np.round(np.clip(v, -1 if kind is np.int16 else 0, 1) * top).astype(kind).tobytes()
            accessor.update(componentType=5122 if kind is np.int16 else 5123, normalized=True)
            accessor.pop('min', None), accessor.pop('max', None)
        out += b'\0' * (-len(out) % 4)
        view.update(byteOffset=len(out), byteLength=len(piece))
        out += piece
    out += b'\0' * (-len(out) % 4)
    doc['buffers'] = [{'byteLength': len(out)}]
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = doc.get(key, []) + ['KHR_mesh_quantization']
    head = json.dumps(doc, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    word = lambda n: n.to_bytes(4, 'little')
    with open(path, 'wb') as f:
        f.write(b'glTF' + word(2) + word(28 + len(head) + len(out)) + word(len(head)) + b'JSON' + head + word(len(out)) + b'BIN\0' + out)


VIEWS = {
    'front': ((9, 0, 1.1), (0, 0, 0.72), 85), 'rear': ((-9, 0, 1.3), (0, 0, 0.74), 85), 'side': ((0, 11, 1.0), (0, 0, 0.72), 75),
    'front34': ((5.6, 4.1, 1.5), (0.15, 0, 0.62), 50), 'rear34': ((-5.4, 4.3, 1.75), (-0.15, 0, 0.62), 50), 'top': ((3.4, 3.8, 5.2), (0, 0, 0.6), 50),
}


def render(folder, body='#f4f4f2', views=VIEWS, size=(900, 600), samples=12, prefix='', ground=True):
    """Looks at the car from the usual places. The sky is half bright, half dark: dents show at their border."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = samples, True
    scene.render.threads_mode, scene.render.threads = 'FIXED', 4
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    place, split, ramp = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeSeparateXYZ'), nodes.new('ShaderNodeValToRGB')
    links.new(place.outputs['Generated'], split.inputs[0]), links.new(split.outputs[2], ramp.inputs[0]), links.new(ramp.outputs[0], nodes['Background'].inputs[0])
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.02, (0.10, 0.10, 0.11, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.6, (0.42, 0.55, 0.8, 1)
    haze = ramp.color_ramp.elements.new(0.06)
    haze.color = (0.62, 0.66, 0.72, 1)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 2.6, 0.05
    sun.rotation_euler = (0.7, 0.35, 0.6)
    scene.collection.objects.link(sun)
    floor = bpy.data.meshes.new('ground')
    floor.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [(0, 1, 2, 3)])
    floor.materials.append(paint('ground', '#7c7d7e', 0.9))
    if ground:
        scene.collection.objects.link(bpy.data.objects.new('ground', floor))
    coat = bpy.data.materials['Body'].node_tree
    shader = coat.nodes['Principled BSDF']
    if shader.inputs['Base Color'].links:
        # The game multiplies the picture by the colour of the car: do the same here.
        mix = coat.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        coat.links.new(shader.inputs['Base Color'].links[0].from_socket, mix.inputs[6])
        mix.inputs[7].default_value = (*(rgb(body) ** 2.2), 1)
        coat.links.new(mix.outputs[2], shader.inputs['Base Color'])
    # Cycles draws the backs of faces, the game does not: a sheet turned inside out must show here too.
    for mat in bpy.data.materials:
        tree = mat.node_tree
        output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
        mix, clear_, side = (tree.nodes.new(f'ShaderNode{n}') for n in ('MixShader', 'BsdfTransparent', 'NewGeometry'))
        tree.links.new(side.outputs['Backfacing'], mix.inputs[0]), tree.links.new(output.inputs[0].links[0].from_socket, mix.inputs[1])
        tree.links.new(clear_.outputs[0], mix.inputs[2]), tree.links.new(mix.outputs[0], output.inputs[0])
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    from mathutils import Vector
    for name, view in views.items():
        if isinstance(view, Camera):
            scene.camera = view.place()
            scene.collection.objects.link(scene.camera)
            scene.render.resolution_x, scene.render.resolution_y = view.size
            scene.render.filepath = os.path.join(folder, f'{prefix}{name}.png')
            bpy.ops.render.render(write_still=True)
            continue
        eye, target, lens = view
        cam.location, cam.data.lens = eye, lens
        cam.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(folder, f'{prefix}{name}.png')
        bpy.ops.render.render(write_still=True)


# ---------- against a photograph ----------

class Camera:
    """Finds where a photograph was taken from: `pairs` are ((x, y, z), (pixel x, pixel y)). Six or more, not all in one plane."""

    def __init__(self, pairs, size, eye=(6, 4, 1.4)):
        P, q = np.array([p[0] for p in pairs], float), np.array([p[1] for p in pairs], float)
        self.size = size
        look = np.array([0, 0, 0.7]) - eye
        yaw, pitch = math.atan2(look[1], look[0]), math.atan2(look[2], math.hypot(look[0], look[1]))
        v = np.array([*eye, yaw, pitch, 0, math.log(1.6 * size[0])], float)
        damp = 1.0
        error = lambda w: (self.project(P, w) - q).ravel()
        e = error(v)
        for _ in range(400):
            J = np.stack([(error(v + d) - error(v - d)) / 2e-5 for d in np.eye(7) * 1e-5], 1)
            A = J.T @ J
            step = np.linalg.solve(A + damp * np.diag(np.diag(A) + 1e-9), -J.T @ e)
            f = error(v + step)
            if f @ f < e @ e:
                v, e, damp = v + step, f, damp / 3
            else:
                damp = min(damp * 4, 1e9)
        self.v = v
        self.miss = np.hypot(*e.reshape(-1, 2).T)

    def axes(self, v):
        cy, sy, cp, sp, cr, sr = math.cos(v[3]), math.sin(v[3]), math.cos(v[4]), math.sin(v[4]), math.cos(v[5]), math.sin(v[5])
        ahead = np.array([cy * cp, sy * cp, sp])
        right = np.array([sy, -cy, 0.0])
        up = np.cross(right, ahead)
        return ahead, cr * right + sr * up, cr * up - sr * right

    def project(self, P, v=None):
        v = self.v if v is None else v
        ahead, right, up = self.axes(v)
        d = np.asarray(P, float) - v[:3]
        f = math.exp(v[6]) / np.maximum(d @ ahead, 1e-3)
        return np.stack([self.size[0] / 2 + d @ right * f, self.size[1] / 2 - d @ up * f], -1)

    def on(self, fn, box, pixels, n=(900, 260)):
        """Which places of a sheet are seen at these pixels: measures outlines right off the photograph."""
        q = lattice(np.linspace(box[0], box[2], n[0]), np.linspace(box[1], box[3], n[1]))
        P = fn(q)
        face = (Car.normals(fn, q) * (self.v[:3] - P)).sum(1) > 0
        q, at = q[face], self.project(P[face])
        return np.array([q[np.argmin(((at - p) ** 2).sum(1))] for p in np.array(pixels, float)])

    def place(self):
        """The same camera for rendering."""
        from mathutils import Matrix
        ahead, right, up = self.axes(self.v)
        cam = bpy.data.objects.new('photo', bpy.data.cameras.new('photo'))
        cam.data.lens = 36 * math.exp(self.v[6]) / self.size[0]
        cam.matrix_world = Matrix([[right[i], up[i], -ahead[i], self.v[i]] for i in range(3)] + [[0, 0, 0, 1]])
        return cam
