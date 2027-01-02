"""
Chevrolet Spark, the M300 hatchback made in Asaka from 2010 to 2022, with the face it wore from 2013 on: a grille in two parts.
blender --background --python-exit-code 1 --python tools/blender/spark.py -- frontend/public/models/cars [folder for pictures] [views] [trim] [colour]
Sizes: 3.640 x 1.597 x 1.522, wheelbase 2.375, track 1.410 / 1.417, tyres 165/65 R14.
spark.glb is the plain LS: black mirrors and grille frames, steel wheels under caps. spark-ltz.glb has chrome frames, alloys and roof rails. spark-far.glb is light, for a distance.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car_kit import *  # noqa: E402,F403


class Hatch:
    """
    What Body is in car_kit, for a car without a boot: the side goes round the rear corner and up to the roof in one sheet,
    so that the rear pillar, the tailgate and the lamps have no seam. The lines are given in space, as measured: (x, y, z).

    plan, spine, folds: as in Body, but the lines of the folds are places on the wrap. floor: lower edge of the wrap. belt: from the crease of the bonnet, under the windows, to the
    foot of the rear window. rim: where the sides meet the roof, from the foot of the windscreen to the spoiler; a fourth number says
    above which place of the plan the point lies, if not the nearest. In front of ends[0] and behind ends[1] (x) the edge takes its height
    from the deck. sections: {place: [(z, how far in from the plan)...]} from floor to belt. upper: {place: [(share of the way from belt
    to rim, how far out of the straight line)...]}. sweep: [(x, metres, k)], how much further back the same feature lies at the edge of
    the deck; with a small k it bends already near the middle.
    """

    def __init__(self, plan, sections, floor, belt, rim, upper, spine, sweep, ends, folds):
        p = np.array(plan, float)
        p = np.concatenate([p[1:3][::-1] * [1, -1], p, p[-3:-1][::-1] * [1, -1]])
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        c = curve(np.column_stack([d, p]), 0.05, 6000)(np.linspace(0, d[-1], 6000))
        first, last = np.argmin(np.abs(c[:3000, 1])), 3000 + np.argmin(np.abs(c[3000:, 1]))
        t, c = np.gradient(c, axis=0)[first:last + 1], c[first:last + 1]
        c[[0, -1], 1] = t[[0, -1], 0] = 0
        self.path, self.ds = c, np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
        self.length = self.ds[-1]
        out = np.stack([-t[:, 1], t[:, 0]], -1)
        self.out = out / np.linalg.norm(out, axis=1, keepdims=True) * np.sign(out[len(c) // 2, 1])
        self.spine, self.sweep = curve(spine, 0.02), curve(sweep, 0.08)

        feet = lambda line: np.array([(*self.foot(q), q[2]) for q in line])
        low, mid = feet(floor), feet(belt)
        self.floor = curve(low[:, [0, 2]], 0.03)
        rim = np.array([(q[3] if len(q) > 3 else self.foot(q)[0], *q[:3]) for q in rim])
        self.sa = rim[0, 0]
        grid = np.linspace(0, self.length, 1600)
        inner = curve(mid[:, :2], 0.02)(grid)
        # The upper edge: first that of the bonnet, then the rim.
        ahead = mid[mid[:, 0] < self.sa - 0.01]
        q = np.column_stack([self.at(self.path, ahead[:, 0]) - self.at(self.out, ahead[:, 0]) * ahead[:, 1:2], ahead[:, 2]])
        edge = curve(np.concatenate([np.column_stack([ahead[:, 0], q]), rim]), 0.02)(grid)
        side = (edge[:, 0] < ends[0]) & (edge[:, 0] > ends[1])
        q = edge[side][::-6]
        hold = lambda f: lambda x: f(np.clip(x, q[0, 0], q[-1, 0]))
        self.edge_y, height = hold(curve(q[:, :2], 0.02)), hold(curve(q[:, [0, 2]], 0.02))
        self.crown = hold(lambda x: self.spine(x + self.sweep(x)[..., 0]) - height(x))
        edge[:, 2] = np.where(side, edge[:, 2], self.deck(edge[:, :2])[:, 2])
        self.rim = lambda s: self.at(edge, s, grid)
        belt = np.where(grid < self.sa, edge[:, 2], np.minimum(curve(mid[:, [0, 2]], 0.02)(grid), edge[:, 2]))
        self.top, self.belt = lambda s: np.interp(s, grid, edge[:, 2]), lambda s: np.interp(s, grid, belt)

        # Tables of 201 heights: how far in from the plan below the belt, how far out of the straight line above it.
        share = np.linspace(0, 1, 201)
        def stations(rows):
            rows = sorted(rows, key=lambda r: r[0])
            return curve([(k, *v) for k, v in [(-0.3, rows[0][1]), *rows, (self.length + 0.3, rows[-1][1])]], 0.05)(grid)
        rows = []
        for place, v in sections.items():
            k, v = self.s(place), np.array(v, float)
            v[:, 0] = (v[:, 0] - self.floor(k)) / (self.belt(k) - self.floor(k))
            rows.append((k, curve(v, 0.012)(share)))
        self.inset = stations(rows)
        ease = np.clip((share - 0.6) / 0.4, 0, 1)
        self.inset += (inner - self.inset[:, -1])[:, None] * ease**2 * (3 - 2 * ease)
        self.bulge = stations([(self.s(k), curve(v, 0.02)(share)) for k, v in upper.items()]) * np.clip((edge[:, 2] - belt) / 0.3, 0, 1)[:, None]
        self.folds = []
        for f in folds:
            f = dict(f, out=np.array(f['out'], float))
            if 'ring' in f:
                f['at'] = (self.s(f['ring'][0]), f['ring'][1])
            else:
                f['path'] = path = np.array(sorted(f['line']), float)
                if path[0, 0] < 0.02:
                    path[0, 0] = -1
                if path[-1, 0] > self.length - 0.02:
                    path[-1, 0] = self.length + 1
            self.folds.append(f)

    def at(self, table, s, grid=None):
        return np.stack([np.interp(s, self.ds if grid is None else grid, c) for c in table.T], -1)

    def foot(self, p):
        """(way along the plan, how far in) of a point in space."""
        i = np.argmin(np.hypot(self.path[:, 0] - p[0], self.path[:, 1] - p[1]))
        return self.ds[i], (self.path[i] - np.array(p[:2])) @ self.out[i]

    def s(self, where):
        """Way along the plan of a place: x on the side, ('front', y) or ('rear', y)."""
        x, y = self.path.T
        if isinstance(where, tuple):
            half = np.arange(len(x)) < len(x) / 2
            return self.ds[np.argmin(np.abs(y - where[1]) + (half if where[0] == 'rear' else ~half) * 9 + (np.abs(x) < 1.35) * 9)]
        return self.ds[np.argmin(np.abs(x - where) + (y < 0.55) * 9)]

    def wrap(self, q):
        s = np.clip(q[:, 0], 0, self.length)
        lo, mid, hi = self.floor(s), self.belt(s), self.top(s)
        z = np.clip(q[:, 1], lo, hi)
        def look(table, share):
            f, g = s / self.length * (len(table) - 1), np.clip(share, 0, 1) * 200
            i, j = np.minimum(f.astype(int), len(table) - 2), np.minimum(g.astype(int), 199)
            a, b = f - i, g - j
            return (table[i, j] * (1 - a) + table[i + 1, j] * a) * (1 - b) + (table[i, j + 1] * (1 - a) + table[i + 1, j + 1] * a) * b
        up = np.clip((z - mid) / np.maximum(hi - mid, 1e-4), 0, 1)
        push = look(self.bulge, up) - look(self.inset, (z - lo) / (mid - lo)) + np.clip((hi - z) / 0.03, 0, 1) * self.fold(s, z)
        foot, out = self.at(self.path, s), self.at(self.out, s)
        xy = foot + out * push[:, None]
        xy += (self.rim(s)[:, :2] - foot + out * look(self.inset, np.ones_like(s))[:, None]) * up[:, None]
        # Past the middle line the other half goes on: it keeps the normals straight there.
        xy[:, 1] -= np.where(q[:, 0] < 0, -q[:, 0], np.where(q[:, 0] > self.length, q[:, 0] - self.length, 0))
        return np.column_stack([xy, z])

    def deck(self, q):
        x, y = q[:, 0], np.abs(q[:, 1])
        r = y / self.edge_y(x)
        back, k = self.sweep(x).T
        z = self.spine(x + back * (1 + k) * r**2 / (r**2 + k)) - self.crown(x) * (0.8 * r**2.2 + 0.2 * r**9)
        return np.column_stack([q[:, 0], q[:, 1], z])

    def fold(self, s, z):
        """How far the pressings push the wrap out; each dies away towards its ends."""
        total = np.zeros_like(s)
        for f in self.folds:
            if 'ring' in f:
                total += np.interp(np.hypot(s - f['at'][0], z - f['at'][1]), *f['out'].T)
            else:
                p = f['path']
                total += np.clip(np.minimum(s - p[0, 0], p[-1, 0] - s) / f['fade'], 0, 1) * np.interp(z - np.interp(s, *p.T), *f['out'].T)
        return total

    def creases(self, step=0.12):
        """The corners of the pressings, but for the soft ones: lines for the triangles to follow."""
        out = []
        for f in self.folds:
            turn = np.diff(np.diff(f['out'][:, 1]) / np.diff(f['out'][:, 0]))
            for w in [] if f.get('soft') else f['out'][1:-1][np.abs(turn) > 0.12][:, 0]:
                if 'ring' in f:
                    a = np.linspace(0, np.pi, 19)
                    out.append(np.column_stack([f['at'][0] - w * np.cos(a), f['at'][1] + w * np.sin(a)]))
                else:
                    p = f['path']
                    a, b = max(0.0, p[0, 0] + 0.002), min(self.length, p[-1, 0] - 0.002)
                    s = np.linspace(a, b, max(2, int((b - a) / step) + 1))
                    out.append(np.column_stack([s, np.interp(s, *p.T) + w]))
        return out

    def heights(self, s, rows):
        """Rows of the net at a place: shares of the way from floor to belt, and over 1 from belt to rim."""
        lo, mid, hi = self.floor(s), self.belt(s), self.top(s)
        return [lo + (mid - lo) * r if r < 1 else mid + (hi - mid) * (r - 1) for r in rows if r < 1 or hi - mid > 0.05]

    def outlines(self, step, rows, creases):
        """Edges of the two sheets with common points: `step(s)` is the spacing."""
        s = [0.0]
        while s[-1] < self.length:
            s.append(s[-1] + step(s[-1]))
        s = np.array(s) * self.length / s[-1]
        up, low = np.column_stack([s, self.top(s)]), np.column_stack([s, self.floor(s)])[::-1]
        edge = self.wrap(up)[:, :2]
        edge[[0, -1], 1] = 0
        middle = np.linspace(edge[-1, 0], edge[0, 0], 4 * len(rows))[1:-1]
        # The cut along the middle of the car must follow its profile too.
        folds = [q for line in creases for q in (line[0], line[-1])]
        def seam(s, lo, hi):
            sharp = [z for a, z in folds if a == s and lo < z < hi]
            return [(s, z) for z in sorted(sharp + [z for z in self.heights(s, rows) if all(abs(z - w) > 0.012 for w in sharp)])]
        tail, nose = seam(self.length, low[0, 1], up[-1, 1]), seam(0.0, low[-1, 1], up[0, 1])
        return np.concatenate([up, tail[::-1], low, nose]), np.concatenate([edge, np.column_stack([middle, 0 * middle])])


FRONT, REAR, TYRE, RIM = 1.052, -1.323, 0.284, 0.192


def swelling(high, below, above):
    """A soft fold: metres out over its line, how far it reaches under and over it. net: where lines of triangles run along it."""
    return dict(soft=True, out=[(w, high * math.exp(-(w / (below if w < 0 else above)) ** 2)) for w in np.linspace(-2.4 * below, 2.4 * above, 21)], net=(-1.5 * below, -0.7 * below, 0, 0.45 * above, above, 1.8 * above))


body = Hatch(
    plan=[(1.81, 0), (1.803, 0.12), (1.788, 0.24), (1.765, 0.35), (1.728, 0.45), (1.67, 0.545), (1.59, 0.63), (1.50, 0.698), (1.40, 0.745), (1.30, 0.775), (1.20, 0.791), (1.05, 0.797), (0.8, 0.789), (0.55, 0.777), (0.3, 0.771), (-0.3, 0.771),
          (-0.8, 0.780), (-1.1, 0.792), (-1.32, 0.7985), (-1.48, 0.7985), (-1.59, 0.785), (-1.675, 0.745), (-1.738, 0.675), (-1.785, 0.57), (-1.812, 0.45), (-1.825, 0.3), (-1.83, 0.15), (-1.83, 0)],
    floor=[(1.78, 0, 0.225), (1.74, 0.40, 0.230), (1.52, 0.65, 0.214), (1.39, 0.72, 0.200), (1.10, 0.76, 0.195), (0.60, 0.73, 0.205), (0, 0.73, 0.216), (-0.97, 0.74, 0.216), (-1.30, 0.75, 0.24), (-1.60, 0.73, 0.285), (-1.70, 0.62, 0.305),
           (-1.74, 0.50, 0.342), (-1.75, 0.35, 0.357), (-1.75, 0, 0.360)],
    belt=[(1.667, 0, 0.815), (1.655, 0.15, 0.82), (1.632, 0.27, 0.829), (1.614, 0.37, 0.835), (1.590, 0.455, 0.846), (1.549, 0.495, 0.877), (1.507, 0.515, 0.903), (1.426, 0.545, 0.938), (1.345, 0.573, 0.969), (1.264, 0.598, 0.995),
          (1.185, 0.619, 1.015), (1.111, 0.632, 1.027), (1.03, 0.645, 1.037), (0.966, 0.655, 1.044), (0.88, 0.685, 1.01), (0.78, 0.715, 0.968), (0.68, 0.740, 0.928), (0.58, 0.748, 0.913), (0.45, 0.746, 0.923), (0.3, 0.742, 0.943), (0, 0.732, 0.985),
          (-0.357, 0.717, 1.030), (-0.8, 0.706, 1.063), (-1.098, 0.693, 1.083), (-1.3, 0.680, 1.095), (-1.42, 0.668, 1.106), (-1.50, 0.649, 1.105), (-1.60, 0.590, 1.055), (-1.662, 0.488, 1.006), (-1.682, 0.33, 1.003), (-1.692, 0.15, 1.002), (-1.695, 0, 1.002)],
    rim=[(0.966, 0.655, 1.044), (0.90, 0.664, 1.062), (0.825, 0.658, 1.090), (0.727, 0.638, 1.143), (0.653, 0.621, 1.181), (0.577, 0.605, 1.224), (0.502, 0.590, 1.261), (0.426, 0.576, 1.301), (0.349, 0.565, 1.340), (0.272, 0.556, 1.382), (0.211, 0.549, 1.411),
         (0.10, 0.530, 1.438), (0, 0.516, 1.453), (-0.2, 0.502, 1.468), (-0.5, 0.492, 1.474), (-0.8, 0.485, 1.468), (-1.1, 0.477, 1.452), (-1.386, 0.466, 1.427, 3.70), (-1.45, 0.461, 1.422, 3.78), (-1.495, 0.452, 1.420, 3.86), (-1.518, 0.430, 1.420, 3.93),
         (-1.529, 0.40, 1.422, 4.00), (-1.541, 0.31, 1.427, 4.17), (-1.550, 0.18, 1.432, 4.42), (-1.555, 0, 1.434, 4.78)],
    sections={
        ('front', 0): [(0.225, 0.045), (0.242, 0.015), (0.27, 0.002), (0.31, 0.0), (0.37, 0.004), (0.44, 0.010), (0.55, 0.028), (0.61, 0.045), (0.675, 0.065), (0.743, 0.085), (0.783, 0.112), (0.815, 0.141)],
        ('front', 0.38): [(0.230, 0.035), (0.245, 0.010), (0.27, 0.001), (0.31, 0.0), (0.37, 0.004), (0.45, 0.012), (0.55, 0.026), (0.613, 0.038), (0.645, 0.046), (0.743, 0.096), (0.783, 0.118), (0.835, 0.15)],
        ('front', 0.52): [(0.228, 0.035), (0.245, 0.010), (0.28, 0.0), (0.33, 0.0), (0.45, 0.006), (0.55, 0.020), (0.61, 0.036), (0.70, 0.064), (0.756, 0.084), (0.82, 0.12), (0.88, 0.16)],
        ('front', 0.66): [(0.212, 0.035), (0.24, 0.010), (0.28, 0.0), (0.40, 0.0), (0.50, 0.003), (0.60, 0.018), (0.70, 0.045), (0.80, 0.078), (0.85, 0.104), (0.90, 0.142), (0.938, 0.18)],
        1.38: [(0.20, 0.03), (0.24, 0.010), (0.30, 0.0), (0.50, 0.0), (0.60, 0.010), (0.70, 0.035), (0.748, 0.052), (0.83, 0.066), (0.88, 0.088), (0.93, 0.128), (0.96, 0.175)],
        1.22: [(0.196, 0.02), (0.30, 0.0), (0.58, 0.0), (0.68, 0.020), (0.76, 0.048), (0.84, 0.074), (0.90, 0.092), (0.945, 0.115), (1.00, 0.165)],
        0.95: [(0.196, 0.02), (0.30, 0.0), (0.58, 0.0), (0.68, 0.012), (0.80, 0.042), (0.90, 0.070), (0.98, 0.105), (1.045, 0.14)],
        0.64: [(0.204, 0.06), (0.24, 0.045), (0.309, 0.029), (0.40, 0.012), (0.50, 0.004), (0.62, 0.0), (0.75, 0.008), (0.84, 0.020), (0.92, 0.036)],
        0.1: [(0.215, 0.055), (0.25, 0.042), (0.31, 0.030), (0.40, 0.012), (0.50, 0.004), (0.62, 0.0), (0.76, 0.003), (0.86, 0.012), (0.95, 0.028), (0.975, 0.036)],
        -0.4: [(0.215, 0.055), (0.25, 0.043), (0.31, 0.034), (0.40, 0.015), (0.50, 0.005), (0.62, 0.0), (0.76, 0.003), (0.86, 0.012), (0.95, 0.029), (1.035, 0.057)],
        -0.83: [(0.215, 0.06), (0.25, 0.050), (0.31, 0.043), (0.40, 0.020), (0.50, 0.006), (0.62, 0.0), (0.76, 0.004), (0.86, 0.015), (0.95, 0.034), (1.06, 0.075)],
        -1.3: [(0.24, 0.03), (0.35, 0.010), (0.50, 0.0), (0.65, 0.0), (0.76, 0.012), (0.87, 0.035), (0.970, 0.064), (1.09, 0.115)],
        -1.5: [(0.27, 0.03), (0.35, 0.010), (0.45, 0.0), (0.58, 0.0), (0.70, 0.018), (0.80, 0.044), (0.90, 0.072), (1.0, 0.108), (1.10, 0.146)],
        -1.66: [(0.29, 0.07), (0.32, 0.04), (0.40, 0.010), (0.50, 0.0), (0.60, 0.010), (0.70, 0.038), (0.80, 0.072), (0.90, 0.088), (0.989, 0.10), (1.04, 0.125)],
        ('rear', 0.62): [(0.305, 0.07), (0.33, 0.045), (0.40, 0.012), (0.50, 0.0), (0.56, 0.002), (0.63, 0.025), (0.70, 0.055), (0.784, 0.080), (0.830, 0.090), (0.95, 0.112), (1.01, 0.135)],
        ('rear', 0.46): [(0.345, 0.065), (0.37, 0.055), (0.45, 0.034), (0.475, 0.014), (0.54, 0.0), (0.58, 0.002), (0.65, 0.032), (0.70, 0.058), (0.76, 0.075), (0.86, 0.092), (1.006, 0.137)],
        ('rear', 0.2): [(0.358, 0.075), (0.38, 0.062), (0.45, 0.048), (0.475, 0.012), (0.54, 0.0), (0.58, 0.002), (0.63, 0.022), (0.67, 0.045), (0.74, 0.070), (0.83, 0.082), (0.93, 0.090), (1.002, 0.135)],
    },
    upper={
        0.7: [(0, 0), (0.5, 0.012), (0.8, 0.02), (1, 0)], 0.5: [(0, 0), (0.25, 0.02), (0.5, 0.035), (0.75, 0.05), (0.89, 0.055), (0.95, 0.035), (1, 0)], 0.2: [(0, 0), (0.25, 0.022), (0.5, 0.040), (0.75, 0.055), (0.91, 0.058), (0.96, 0.036), (1, 0)],
        -0.42: [(0, 0), (0.25, 0.022), (0.5, 0.042), (0.75, 0.058), (0.87, 0.061), (0.93, 0.049), (0.97, 0.027), (1, 0)], -1.1: [(0, 0), (0.25, 0.020), (0.5, 0.036), (0.75, 0.048), (0.85, 0.051), (0.93, 0.041), (0.97, 0.022), (1, 0)],
        -1.4: [(0, 0), (0.25, 0.018), (0.5, 0.030), (0.75, 0.036), (0.87, 0.034), (0.95, 0.020), (1, 0)], -1.6: [(0, 0), (0.2, 0.0), (0.475, 0.012), (0.75, 0.016), (0.94, 0.008), (1, 0)],
        ('rear', 0.62): [(0, 0), (0.227, -0.012), (0.458, -0.012), (0.588, -0.008), (0.81, 0.0), (0.968, 0.0), (1, 0)],
        ('rear', 0.3): [(0, 0), (0.227, -0.021), (0.458, -0.043), (0.588, -0.054), (0.81, -0.029), (0.968, -0.004), (1, 0)],
    },
    spine=[(1.75, 0.60), (1.709, 0.718), (1.699, 0.753), (1.685, 0.788), (1.667, 0.815), (1.64, 0.840), (1.605, 0.863), (1.541, 0.899), (1.477, 0.928), (1.413, 0.952), (1.349, 0.973), (1.269, 0.995), (1.189, 1.014), (1.11, 1.029), (1.03, 1.042), (0.96, 1.062),
           (0.868, 1.102), (0.804, 1.141), (0.708, 1.204), (0.627, 1.248), (0.547, 1.290), (0.466, 1.330), (0.386, 1.366), (0.321, 1.394), (0.265, 1.417), (0.20, 1.441), (0.13, 1.463), (0.04, 1.485), (-0.096, 1.502), (-0.255, 1.511), (-0.415, 1.514),
           (-0.575, 1.514), (-0.734, 1.508), (-0.893, 1.498), (-1.05, 1.484), (-1.2, 1.470), (-1.35, 1.456), (-1.50, 1.440), (-1.555, 1.434), (-1.7, 1.41)],
    sweep=[(1.75, 0.028, 0.1), (1.5, 0.026, 0.1), (1.35, 0.016, 0.3), (1.15, 0.03, 2), (0.95, 0.08, 5), (0.5, 0.08, 5), (0.25, 0.05, 5), (0, 0.02, 5), (-0.6, 0, 5), (-1.6, 0, 5)],
    ends=(1.50, -1.50),
    # Places below are on the wrap: (metres along the plan from the middle of the nose, height), taken off photographs.
    folds=[
        dict(line=[(1.76, 0.345), (1.85, 0.385), (2.10, 0.412), (2.46, 0.441), (2.72, 0.465), (2.96, 0.487), (3.17, 0.500)], out=[(-0.15, 0), (-0.12, -0.0040), (-0.095, -0.0087), (-0.07, -0.0125), (-0.05, -0.0142), (-0.035, -0.0130), (-0.02, -0.0090), (-0.008, -0.0040), (0, 0), (0.05, 0)], net=(-0.15, -0.095, -0.05, -0.02), fade=0.2),
        dict(line=[(0.98, 0.64), (1.074, 0.695), (1.155, 0.747), (1.242, 0.784), (1.332, 0.805), (1.413, 0.808), (1.492, 0.790), (1.57, 0.741), (1.66, 0.66)], **swelling(0.018, 0.10, 0.045), fade=0.15),
        dict(line=[(3.05, 0.885), (3.18, 0.918), (3.35, 0.947), (3.50, 0.962), (3.62, 0.968), (3.72, 0.962), (3.81, 0.938), (3.89, 0.902), (3.97, 0.852), (4.06, 0.785)], **swelling(0.018, 0.10, 0.045), fade=0.2),
        dict(line=[(3.36, 0.68), (3.433, 0.724), (3.531, 0.767), (3.618, 0.786), (3.716, 0.784), (3.798, 0.762), (3.87, 0.718), (3.95, 0.63)], **swelling(0.009, 0.05, 0.030), fade=0.12),
        *[dict(ring=(x, 0.287), out=[(0.347, 0.005), (0.360, 0.005), (0.368, 0), (0.5, 0)]) for x in (FRONT, REAR)],
        dict(line=[(0, 0.290), (0.15, 0.285), (0.30, 0.273), (0.42, 0.262), (0.54, 0.271), (0.70, 0.296), (0.84, 0.318)], out=[(-0.07, 0), (-0.02, 0.010), (0, 0.011), (0.010, 0), (0.05, 0)], fade=0.30),
        dict(line=[(0.55, 0.435), (0.66, 0.485), (0.76, 0.518), (0.86, 0.545), (0.98, 0.552)], **swelling(0.005, 0.03, 0.04), fade=0.1),
    ],
)
L = body.length


# ---------- outlines ----------

LAMP = np.array([(0.448, 0.616), (0.486, 0.662), (0.514, 0.705), (0.551, 0.752), (0.587, 0.787), (0.628, 0.820), (0.676, 0.848), (0.740, 0.874), (0.811, 0.896), (0.880, 0.913), (0.951, 0.928), (1.022, 0.939), (1.108, 0.950),
                 (1.205, 0.962), (1.278, 0.971), (1.317, 0.975), (1.293, 0.956), (1.238, 0.922), (1.164, 0.877), (1.065, 0.831), (0.990, 0.790), (0.923, 0.751), (0.869, 0.722), (0.820, 0.701), (0.740, 0.674), (0.678, 0.658), (0.609, 0.643), (0.532, 0.628)])
LENS = np.array([(0.482, 0.632), (0.503, 0.664), (0.530, 0.704), (0.565, 0.746), (0.599, 0.777), (0.638, 0.808), (0.684, 0.835), (0.745, 0.861), (0.815, 0.883), (0.883, 0.901), (0.953, 0.915), (1.023, 0.926), (1.094, 0.936),
                 (1.092, 0.915), (1.078, 0.880), (1.052, 0.840), (0.980, 0.802), (0.914, 0.764), (0.861, 0.735), (0.814, 0.714), (0.736, 0.687), (0.674, 0.671), (0.606, 0.656), (0.535, 0.641)])
GRILLE_TOP = [(0, 0.789), (0.185, 0.789), (0.36, 0.786), (0.402, 0.780), (0.424, 0.768), (0.438, 0.749), (0.426, 0.731), (0.402, 0.716), (0.380, 0.712), (0.237, 0.711), (0, 0.708)]
MESH_TOP = [(0, 0.778), (0.183, 0.778), (0.355, 0.775), (0.392, 0.769), (0.409, 0.761), (0.418, 0.749), (0.409, 0.738), (0.390, 0.727), (0.372, 0.724), (0.235, 0.723), (0, 0.720)]
GRILLE_LOW = [(0, 0.647), (0.30, 0.647), (0.358, 0.646), (0.374, 0.638), (0.380, 0.619), (0.370, 0.590), (0.341, 0.530), (0.314, 0.487), (0.290, 0.459), (0.257, 0.440), (0.158, 0.422), (0, 0.411)]
MESH_LOW = [(0, 0.636), (0.30, 0.637), (0.348, 0.635), (0.361, 0.627), (0.366, 0.612), (0.356, 0.585), (0.328, 0.529), (0.302, 0.489), (0.280, 0.466), (0.251, 0.451), (0.152, 0.434), (0, 0.423)]
INTAKE = [(0, 0.389), (0.302, 0.381), (0.334, 0.369), (0.368, 0.340), (0.398, 0.309), (0.372, 0.302), (0.25, 0.308), (0, 0.314)]
RIBS = [[(0, 0.362), (0.200, 0.358), (0.372, 0.339), (0.376, 0.331), (0.200, 0.346), (0, 0.350)], [(0, 0.392), (0.006, 0.392), (0.006, 0.311), (0, 0.311)], [(0.250, 0.390), (0.262, 0.390), (0.250, 0.304), (0.238, 0.304)]]
FOG = [(0.525, 0.347), (0.555, 0.376), (0.594, 0.412), (0.646, 0.446), (0.704, 0.468), (0.777, 0.486), (0.850, 0.499), (0.844, 0.473), (0.826, 0.419), (0.805, 0.371), (0.786, 0.338), (0.768, 0.326), (0.684, 0.318), (0.598, 0.308), (0.556, 0.318)]
POCKET = [(0.537, 0.347), (0.563, 0.368), (0.600, 0.402), (0.650, 0.436), (0.706, 0.458), (0.777, 0.477), (0.846, 0.492), (0.844, 0.473), (0.826, 0.419), (0.805, 0.371), (0.786, 0.338), (0.768, 0.330), (0.684, 0.325), (0.601, 0.316), (0.566, 0.324)]  # inside its bright edge
FOG_LAMP = np.array([0.712, 0.394])
TRIANGLE_AND_DOOR = [(1.534, 0.987), (1.581, 1.042), (1.719, 1.126), (1.808, 1.189), (1.960, 1.265), (2.136, 1.340), (2.327, 1.392), (2.517, 1.415), (2.690, 1.421), (2.730, 1.420), (2.744, 1.403), (2.719, 1.267), (2.680, 1.052), (2.752, 1.060), (2.752, 1.032),
                     (2.464, 0.990), (2.088, 0.941), (1.901, 0.915), (1.786, 0.894), (1.721, 0.897), (1.660, 0.915), (1.553, 0.961)]
VENT = [(1.794, 1.155), (1.836, 1.175), (1.940, 1.233), (1.905, 0.985), (1.755, 0.985)]
FRONT_GLASS = [(1.974, 1.253), (2.044, 1.291), (2.136, 1.328), (2.231, 1.357), (2.327, 1.377), (2.422, 1.394), (2.565, 1.403), (2.696, 1.406), (2.716, 1.395), (2.699, 1.288), (2.680, 1.158), (2.660, 1.053), (2.276, 0.999), (1.930, 0.950)]
REAR_DOOR = [(2.759, 1.061), (2.831, 1.068), (2.848, 1.241), (2.859, 1.406), (2.873, 1.418), (3.055, 1.403), (3.232, 1.383), (3.403, 1.363), (3.464, 1.351), (3.529, 1.337), (3.573, 1.322), (3.593, 1.305), (3.590, 1.288), (3.562, 1.227), (3.523, 1.158),
             (3.489, 1.114), (3.459, 1.094), (3.414, 1.082), (3.226, 1.074), (3.052, 1.062), (2.759, 1.033)]
REAR_GLASS = [(2.870, 1.398), (3.055, 1.383), (3.232, 1.366), (3.397, 1.348), (3.389, 1.111), (3.139, 1.094), (2.851, 1.074)]
QUARTER = [(3.414, 1.361), (3.487, 1.348), (3.551, 1.332), (3.578, 1.318), (3.590, 1.303), (3.587, 1.288), (3.555, 1.218), (3.517, 1.156), (3.487, 1.119), (3.456, 1.099), (3.407, 1.086)]
GRIP = [(3.448, 1.137), (3.452, 1.126), (3.470, 1.126), (3.483, 1.133), (3.511, 1.169), (3.539, 1.217), (3.566, 1.270), (3.463, 1.281), (3.456, 1.274), (3.455, 1.200)]
BAR = [(3.449, 1.132), (3.454, 1.127), (3.470, 1.127), (3.479, 1.132), (3.487, 1.145), (3.489, 1.186), (3.498, 1.271), (3.492, 1.278), (3.464, 1.280), (3.457, 1.272), (3.455, 1.200)]
STRIP = [(1.935, 0.921), (2.088, 0.944), (2.464, 0.993), (2.752, 1.035), (2.752, 1.047), (2.464, 1.005), (2.088, 0.956), (1.935, 0.933)], [(2.759, 1.036), (3.052, 1.065), (3.226, 1.077), (3.405, 1.085), (3.405, 1.097), (3.226, 1.089), (3.052, 1.077), (2.759, 1.048)]
HANDLE = [(2.450, 0.850), (2.455, 0.863), (2.472, 0.873), (2.569, 0.885), (2.602, 0.887), (2.612, 0.878), (2.610, 0.832), (2.598, 0.814), (2.494, 0.801), (2.474, 0.808)]
CAVITY = [(2.468, 0.838), (2.585, 0.852), (2.580, 0.825), (2.570, 0.819), (2.497, 0.810)]
TAIL = np.array([(3.850, 1.106), (3.833, 1.085), (3.827, 1.055), (3.836, 1.022), (3.866, 0.979), (3.910, 0.942), (3.980, 0.912), (4.036, 0.899), (4.078, 0.873), (4.115, 0.835), (4.148, 0.797), (4.190, 0.768), (4.245, 0.754), (4.320, 0.747),
                 (4.298, 0.879), (4.262, 1.005), (4.240, 1.043), (4.205, 1.069), (4.155, 1.088), (4.090, 1.099), (3.967, 1.107)])
MOON = [(3.975, 0.990), (4.076, 0.991), (4.232, 0.989), (4.226, 0.957), (4.194, 0.924), (4.140, 0.909), (4.074, 0.919), (4.010, 0.944), (3.985, 0.969)]
ROUND = np.array([4.217, 0.830])
GATE_WINDOW = [(L, 1.004), (4.60, 1.004), (4.42, 1.004), (4.262, 1.004), (4.254, 1.000), (4.234, 1.037), (4.200, 1.062), (4.150, 1.081), (4.088, 1.092), (3.967, 1.100), (3.905, 1.102), (3.912, 1.150), (3.917, 1.200), (3.922, 1.250), (3.930, 1.300), (3.945, 1.340), (3.985, 1.372), (4.05, 1.390), (4.16, 1.397), (4.42, 1.400), (L, 1.402)]
OVER_DOORS = [(1.724, 1.126), (1.749, 1.172), (1.822, 1.224), (1.974, 1.305), (2.125, 1.372), (2.276, 1.412), (2.427, 1.435), (2.579, 1.447), (2.73, 1.450), (2.803, 1.447), (2.99, 1.432), (3.18, 1.412), (3.34, 1.392), (3.50, 1.370)]
RECESS = [(L, 0.873), (4.483, 0.873), (4.470, 0.865), (4.432, 0.780), (4.411, 0.725), (4.420, 0.712), (L, 0.708)]
BLACK = [(4.144, 0.308), (4.222, 0.387), (4.262, 0.435), (4.285, 0.452), (4.325, 0.461), (4.523, 0.462), (L, 0.462), (L, 0.360), (4.40, 0.354)]
REFLECTOR = [(4.274, 0.417), (4.295, 0.435), (4.330, 0.446), (4.426, 0.446), (4.413, 0.425), (4.389, 0.411)]


def arch(x, n):
    a = np.linspace(-0.45, np.pi + 0.45, n)
    return np.column_stack([body.s(x) - 0.347 * np.cos(a), 0.287 + 0.347 * np.sin(a)])


def screen(front, rear, gap, n=9):
    """The windscreen, or its clear part: lines across the bonnet and the roof (x, y), and `gap` in from the pillars between them."""
    x = np.linspace(front[-1][0], rear[0][0], n + 2)[1:-1]
    return np.concatenate([front, np.column_stack([x, body.edge_y(x) - gap]), rear])


SCREEN = screen([(1.088, 0), (1.080, 0.20), (1.062, 0.36), (1.040, 0.50), (1.008, 0.60), (0.965, 0.640)], [(0.224, 0.532), (0.240, 0.30), (0.247, 0)], 0.010)
CLEAR_SCREEN = screen([(0.945, 0), (0.935, 0.25), (0.910, 0.42), (0.862, 0.545)], [(0.300, 0.480), (0.293, 0.25), (0.290, 0)], 0.055)


def tailgate_glass(q):
    """The rear window (y, z): it leans more than the tailgate, so the spoiler and its sides stand out over it."""
    y, z = q[:, 0], q[:, 1]
    return np.column_stack([-1.695 + 0.55 * (z - 1.002) + 0.14 * y**2 + 0.9 * y**6, y, z])


# ---------- pictures ----------

SEAM = '#17191b'
coat = Picture('coat', 2048, 884)
coat.tile('wrap', 2048, 572, (0, 0.17, L, 0.17 + 568 * L / 2044)).tile('deck', 1320, 312, (-1.58, 0, 1.70, 0.768)).tile('white', 12, 12)
coat.at = 'wrap'
coat.shade(lambda s, z: 0.35 * np.clip((0.40 - z) / 0.2, 0, 1) ** 1.5, '#5a5c60')
def under(path, drop, wide, dark):
    """The shade under a pressing: a white car shows its folds by it. Dies away at its ends."""
    for cut in range(5):
        coat.line(path[cut * 2:len(path) - cut * 2] - [0, drop], wide, '#7f848a', soft=wide, alpha=dark / 5)
for f, dark in zip(body.folds, (0.20, 0.12, 0.12, 0.12, 0.10, 0.10, 0.2, 0.12)):
    if 'ring' in f:
        a = np.linspace(-0.2, np.pi + 0.2, 40)
        coat.line(np.column_stack([f['at'][0] + 0.366 * np.cos(a), f['at'][1] + 0.366 * np.sin(a)]), 0.010, '#7f848a', soft=0.010, alpha=dark)
    else:
        q = np.linspace(max(f['path'][0, 0], 0) + 0.03, min(f['path'][-1, 0], L) - 0.03, 40)
        under(np.column_stack([q, np.interp(q, *f['path'].T)]), 0.014, 0.018, dark)
for path in [
    OVER_DOORS + [(3.565, 1.360),
     (3.628, 1.339), (3.668, 1.305), (3.671, 1.25), (3.65, 1.12), (3.628, 1.0), (3.618, 0.93), (3.604, 0.86), (3.575, 0.78), (3.53, 0.728), (3.455, 0.672), (3.375, 0.602), (3.31, 0.50), (3.255, 0.41), (3.205, 0.345), (3.165, 0.315), (3.11, 0.306),
     (2.70, 0.306), (1.70, 0.305), (1.685, 0.313), (1.671, 0.339), (1.66, 0.391), (1.649, 0.486), (1.637, 0.599), (1.637, 0.695), (1.646, 0.805), (1.663, 0.917)],
    [(2.803, 1.447), (2.756, 1.056), (2.753, 1.030), (2.727, 0.941), (2.708, 0.822), (2.699, 0.709), (2.696, 0.60), (2.697, 0.50), (2.700, 0.379), (2.705, 0.306)],
    [(1.497, 1.091), (1.581, 1.040)],
    [(0.923, 0.751), (0.956, 0.722), (1.003, 0.683), (1.052, 0.637), (1.10, 0.580)],
    [(0.436, 0.749), (0.50, 0.751), (0.551, 0.753)],
    [(1.317, 0.975), (1.333, 0.986), (1.347, 1.011), (1.351, 1.060)],
    [(3.70, 1.44), (3.722, 1.41), (3.737, 1.383), (3.757, 1.31), (3.769, 1.24), (3.781, 1.17), (3.788, 1.13), (3.802, 1.115), (3.845, 1.106)],
    [(4.318, 0.748), (4.333, 0.722), (4.352, 0.697), (4.385, 0.676), (4.42, 0.667), (4.50, 0.663), (L, 0.659)],
    [(4.116, 0.822), (4.05, 0.797), (3.985, 0.765), (3.90, 0.70), (3.80, 0.560)],
]:
    coat.line(path, 0.0038, SEAM)
coat.line([(1.70, 0.24), (1.70, 0.305)], 0.003, SEAM, alpha=0.7)
for y in (-0.010, 0.0):  # the panel between the lamps is pressed in along two slanting lines
    coat.line(np.array([(4.541, 1.0), (4.504, 0.945), (4.478, 0.876)]) + [y, 0], 0.006, '#7f848a' if y else '#ffffff', soft=0.008, alpha=0.4)
coat.line([(L, 0.862), (4.482, 0.862)], 0.022, '#6d7278', soft=0.022, alpha=0.5).line([(4.476, 0.852), (4.420, 0.730)], 0.018, '#8b9096', soft=0.018, alpha=0.4)
coat.fill(CAVITY, '#6b7076', soft=0.012, alpha=0.8).line(HANDLE, 0.0035, '#3a3d41', closed=True)
coat.at = 'deck'
coat.line([(1.03, 0.60), (1.012, 0.648), (1.0, 0.70)], 0.0038, SEAM)
coat.line([(-1.395, 0), (-1.40, 0.30), (-1.405, 0.50)], 0.0038, SEAM)
q = np.linspace(0.20, -1.38, 40)
coat.line(np.column_stack([q, body.edge_y(q) - 0.020]), 0.008, '#4a4e52', soft=0.004)

atlas = Picture('trim', 1024, 512).swatches({
    'wall': ('#222426', 0.85, 0), 'dark': ('#08090a', 0.8, 0), 'black': ('#111214', 0.32, 0), 'mat': ('#1c1e20', 0.75, 0), 'plastic': ('#2c2f32', 0.6, 0), 'grey': ('#55585b', 0.5, 0.2), 'chrome': ('#dfe4e7', 0.07, 1), 'gold': ('#c4a05a', 0.22, 0.7),
    'rim': ('#cfd3d6', 0.30, 0.4), 'rimside': ('#4e5256', 0.45, 0.4), 'cap': ('#b4b8bb', 0.42, 0.15), 'capside': ('#8f9396', 0.5, 0.1), 'brake': ('#4b4e51', 0.4, 0.7), 'inside': ('#3a3e42', 0.85, 0), 'seat': ('#4c5156', 0.9, 0), 'orange': ('#e08a1e', 0.2, 0),
    'red': ('#d0151c', 0.12, 0), 'deep': ('#3a0709', 0.2, 0), 'white': ('#e9ebea', 0.15, 0), 'pipe': ('#3c3e40', 0.5, 0.5), 'bulb': ('#eef2f4', 0.1, 0.2), 'bezel': ('#747e85', 0.20, 0.5), 'glassmirror': ('#a9bac6', 0.04, 1), 'letters': ('#858c92', 0.25, 0.6), 'rail': ('#d4d8da', 0.25, 0.35)})
atlas.tile('tread', 48, 12, colour='#17181a', finish=(0.95, 0))
for x in (0.22, 0.42, 0.62, 0.82):
    atlas.line([(x - 0.02, 0), (x - 0.02, 1)], 0.05, '#050506')
flat = lambda name: atlas.uv(name)[0]
box = lambda poly, m=0.004: (*(np.min(poly, 0) - m), *(np.max(poly, 0) + m))
on = lambda name: lambda p: atlas.uv(name, p)

# The bottom of the headlamp: bright metal, black along its lower edge, ribs at the tip and a shade round everything.
MIRROR = (0.12, 0.35)
atlas.tile('lamp', 330, 176, box(LENS), '#eaeef0', MIRROR)
for x in np.arange(0.46, 0.66, 0.009):
    atlas.line([(x, 0.62), (x + 0.03, 0.80)], 0.0035, '#7d868c', soft=0.0035, alpha=0.7)
atlas.fill([(0.52, 0.62), (0.565, 0.715), (0.60, 0.70), (0.585, 0.63)], '#31373c', soft=0.012, alpha=0.8)
atlas.fill([(0.785, 0.690), (0.814, 0.722), (0.840, 0.760), (0.872, 0.806), (0.931, 0.829), (1.033, 0.866), (1.070, 0.885), (1.11, 0.90), (1.06, 0.82), (0.95, 0.76), (0.86, 0.71)], '#07090a', soft=0.006, finish=(0.35, 0.1))
atlas.line([(0.62, 0.795), (0.70, 0.848), (0.80, 0.880), (0.93, 0.908)], 0.010, '#3a4147', soft=0.008, alpha=0.8).line([(0.755, 0.815), (0.80, 0.818), (0.85, 0.812)], 0.012, '#565f66', soft=0.012, alpha=0.7)
atlas.line(LENS, 0.010, '#0c0e10', closed=True, soft=0.006, alpha=0.95)

# What a reflector shows: bands of the street, black and bright, and the holder of its bulb.
disc = (-1.1, -1.1, 1.1, 1.1)
atlas.tile('reflector', 128, 128, disc, '#c9d1d6', MIRROR)
atlas.fill([(-1.1, 0.20), (-0.45, 0.42), (0.30, 0.46), (1.1, 0.28), (1.1, 1.1), (-1.1, 1.1)], '#22272b', soft=0.10).fill([(-1.1, -0.15), (-0.72, -0.02), (-0.75, 0.62), (-1.1, 0.7)], '#5c666d', soft=0.10)
for k in range(5):
    x = -0.62 + 0.30 * k
    atlas.line([(x, 0.40), (x * 1.25, 1.0)], 0.10, '#d9e0e4', soft=0.05, alpha=0.75)
for k in range(6):
    x = -0.75 + 0.30 * k
    atlas.line([(x, -0.98), (x * 0.9, 0.10)], 0.045, '#8c969c', soft=0.04, alpha=0.6)
atlas.line([(-0.9, -0.42), (0.9, -0.30)], 0.12, '#ffffff', soft=0.12, alpha=0.8).fill(circle(0, 0, 0.30, 24), '#1a1e21', soft=0.04).line(circle(0, 0, 0.24, 24), 0.05, '#aeb7bc', closed=True, soft=0.03).fill(circle(0, 0, 0.10, 16), '#dfe6ea', soft=0.05)
atlas.line(circle(0, 0, 1.0, 40), 0.08, '#3c4449', closed=True, soft=0.05, alpha=0.8)
atlas.tile('turnlight', 128, 64, disc, '#9fa9af', MIRROR)
for k in range(12):
    atlas.line([(-1.0 + k * 0.18, -1), (-0.95 + k * 0.18, 1)], 0.05, '#c8d0d5', soft=0.04, alpha=0.7)
atlas.fill([(0.15, -0.7), (1.0, -0.5), (1.0, 0.75), (0.30, 0.8)], '#4d565c', soft=0.25, alpha=0.85).fill([(-1, 0.2), (0.2, 0.35), (0.2, 1), (-1, 1)], '#dde3e6', soft=0.2, alpha=0.7).line(circle(0, 0, 1.0, 40), 0.10, '#3c4449', closed=True, soft=0.06, alpha=0.8)

atlas.tile('mesh', 330, 172, (0, 0, 0.43, 0.224), '#1b1d1f', (0.55, 0))
for row in range(16):
    for col in range(12):
        x, z = col * 0.0385 + (row % 2) * 0.01925, 0.006 + row * 0.0142
        atlas.fill([(x - 0.0165, z - 0.002), (x - 0.0105, z + 0.0048), (x + 0.0085, z + 0.0048), (x + 0.0165, z + 0.002), (x + 0.0105, z - 0.0048), (x - 0.0085, z - 0.0048)], '#010202')
atlas.tile('fog', 48, 48, (-0.05, -0.05, 0.05, 0.05), '#22252a', (0.2, 0.5)).fill(circle(0, 0, 0.045, 24), '#b4bcc1').fill(circle(0, 0, 0.036, 20), '#59626a', soft=0.01).fill([(-0.02, -0.03), (0.03, -0.02), (0.03, 0.0), (-0.02, 0.005)], '#dfe5e8', soft=0.01).fill(circle(0, 0.010, 0.010, 14), '#f4f7f8')

# Tail lamp: a red drop with a large round light above, its lower half clear, and a small one below.
atlas.tile('tail', 230, 300, box(TAIL), '#d3131b', (0.10, 0.05))
upper = np.array([4.096, 0.997])
atlas.fill([(3.82, 1.04), (3.90, 0.93), (4.02, 0.895), (4.10, 0.90), (3.99, 0.95), (3.94, 1.02), (3.95, 1.10), (3.82, 1.12)], '#8d0a10', soft=0.03, alpha=0.6).line([(3.87, 1.09), (3.88, 1.03), (3.93, 0.975)], 0.022, '#ff5a5c', soft=0.03, alpha=0.7)
atlas.fill(circle(*upper, 0.146, 44, 0.094), '#e81c24', soft=0.004).fill(circle(*upper, 0.130, 44, 0.082), '#930f16', soft=0.005)
for k in range(11):
    a = np.pi * (k + 0.5) / 11
    atlas.line([upper + [0.025 * np.cos(a), 0.012 * np.sin(a)], upper + [0.124 * np.cos(a), 0.078 * np.sin(a)]], 0.007, '#d21e26', soft=0.007, alpha=0.7)
atlas.fill(circle(*(upper + [0.005, 0.026]), 0.030, 16, 0.017), '#ff3b34', soft=0.02).line([(3.955, 1.0), (4.236, 0.998)], 0.013, '#e81c24')
atlas.fill(MOON, '#aab2b7', finish=(0.10, 0.6)).fill([(4.04, 0.991), (4.19, 0.991), (4.15, 0.965), (4.07, 0.968)], '#f3f6f7', soft=0.012)
low = np.array(MOON[2:] + MOON[:1])[::-1]
for x in np.arange(4.0, 4.22, 0.014):
    atlas.line([(x, np.interp(x, *low.T) + 0.006), (x + 0.012, 0.965)], 0.005, '#dce2e5', soft=0.004, alpha=0.6)
atlas.fill(circle(4.063, 0.954, 0.030, 18, 0.017), '#c98b56', soft=0.02, alpha=0.8).fill(circle(4.063, 0.956, 0.009, 10, 0.006), '#fff2df', soft=0.006).line(MOON, 0.008, '#f3f6f7', closed=True)
atlas.fill(circle(*ROUND, 0.084, 36, 0.063), '#a50d13', soft=0.01, alpha=0.7).line(TAIL, 0.012, '#4a080c', closed=True, soft=0.006)
for name, ground, glow, shade in (('stop', '#b01018', '#ff4a48', '#5c0a0e'), ('reverse', '#aeb6bb', '#ffffff', '#5f686e')):
    atlas.tile(name, 72, 72, disc, '#eef2f4', (0.08, 0.6)).line(circle(0, 0, 0.93, 36), 0.05, '#6d757a', closed=True, soft=0.03).fill(circle(0, 0, 0.86, 32), ground)
    atlas.fill([(-0.1, -0.8), (0.75, -0.35), (0.8, 0.35), (0.25, 0.75), (0.05, 0.2)], shade, soft=0.2, alpha=0.8).fill([(-0.65, -0.35), (0.0, -0.6), (0.1, -0.1), (-0.55, 0.1)], glow, soft=0.2, alpha=0.8)
    for r in (0.35, 0.55, 0.72):
        atlas.line(circle(0, 0, r, 28), 0.04, shade, closed=True, soft=0.04, alpha=0.6)
    atlas.fill(circle(0, 0, 0.13, 12), glow, soft=0.08)

# Sixteen different ones: the game picks a tile by the number of the car (two columns, eight rows from the bottom).
PLATES = ['01 C 214 LB', '01 X 837 NA', '01 G 560 TB', '10 B 128 KA', '01 E 493 PA', '01 N 071 HC', '01 U 652 AB', '01 J 309 VA', '01 W 748 DB', '10 H 365 SA', '01 Q 927 GA', '01 V 186 EB', '01 Y 540 JA', '25 A 613 CA', '01 O 275 ZA', '01 T 809 FA']
INK = '#101214'
plates = Picture('plates', 512, 456, '#f1f2f0')
plates.finish[:] = (0.35, 0)
inks = {}


def stamp(words, x, y, height, pitch):
    """Characters in even cells `pitch` wide from x on, narrowed as on the real plates."""
    left, bottom, w, h, (_, _, wide, tall) = plates.tiles[plates.at]
    k = (w - 4) / wide
    cover = np.zeros((h, w))
    for n, sign in enumerate(words):
        if sign not in inks:
            ink = lettering(sign, 72, 72, 46, 12, 12, 1.6)
            inks[sign] = ink[ink.max(1) > 0.3][:, ink.max(0) > 0.3]
        ink = inks[sign]
        a, b = round(height * k), max(4, round(min(height * ink.shape[1] / ink.shape[0] * 0.80, pitch * 0.84) * k))
        row, col = round(y * k) + 2, round((x + pitch * (n + 0.5)) * k - b / 2) + 2
        at = lambda size, n: (np.arange(n) + 0.5) * size / n - 0.5
        ink = np.stack([np.interp(at(ink.shape[1], b), np.arange(ink.shape[1]), line) for line in ink])
        cover[row:row + a, col:col + b] = np.stack([np.interp(at(len(ink), a), np.arange(len(ink)), line) for line in ink.T], 1)
    plates.blend(cover, INK)


for number in PLATES:
    region, letter, digits, series = number.split()
    plates.tile(number, 256, 57, (0, 0, 0.52, 0.112))
    plates.line([(0.004, 0.004), (0.516, 0.004), (0.516, 0.108), (0.004, 0.108)], 0.0055, INK, closed=True).line([(0.102, 0.006), (0.102, 0.106)], 0.0032, INK)
    stamp(region, 0.016, 0.026, 0.060, 0.039), stamp(letter, 0.110, 0.018, 0.076, 0.056), stamp(digits, 0.176, 0.018, 0.076, 0.052), stamp(series, 0.345, 0.018, 0.076, 0.058)
    for x in (0.0105, 0.0935):
        plates.fill(circle(x, 0.055, 0.003, 10), INK)
    plates.fill([(0.474, 0.088), (0.509, 0.088), (0.509, 0.096), (0.474, 0.096)], '#1ea0cf').fill([(0.474, 0.070), (0.509, 0.070), (0.509, 0.078), (0.474, 0.078)], '#2e9a48')
    plates.text('UZ', 0.475, 0.020, 0.019, '#1c86bd', 0.6)

# Two tints of glass side by side: windows, and the clear cover of the lamps.
panes = Picture('panes', 32, 16)
panes.px[:, :16], panes.px[:, 16:] = rgb('#16211f'), rgb('#8fa0a8')
VEIL = np.where(np.arange(32) < 16, 0.42, 0.07)[None].repeat(16, 0)
WINDOW, CLEAR = ('Glass', (0.25, 0.5)), ('Glass', (0.75, 0.5))


# ---------- parts ----------

def patch(car, p, n, uv, turn=1, mirror=False):
    """A net of rings with a place in the picture for every point; `turn` -1 draws it at the other side only."""
    A, B = p.shape[:2]
    i, j = (k.ravel() for k in np.meshgrid(range(A - 1), range(B), indexing='ij'))
    q = [(i, j), (i + 1, j), (i + 1, (j + 1) % B), (i, (j + 1) % B)]
    pick = lambda a: np.concatenate([np.stack([a[q[k]] for k in t], 1) for t in ((0, 1, 2), (0, 2, 3))])
    side = np.array([1, turn, 1])
    car.add('Rest', pick(p * side), pick(n * side), pick(uv), mirror)


def dish(car, centre, u, v, depth, picture, n=20):
    """A mirror hollow with a rim: u and v are its half axes, it goes in by `depth` against u x v."""
    centre, u, v = (np.array(k, float) for k in (centre, u, v))
    out = np.cross(u, v) / np.linalg.norm(np.cross(u, v))
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ring = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v
    k = np.array([1, 0.78, 0.45, 0])
    p = np.array([centre + r * ring - out * depth * (1 - r * r) for r in k])
    slope = np.array([out - ring / np.sum(ring * ring, 1)[:, None] * 2 * depth * r for r in k])
    patch(car, p, slope / np.linalg.norm(slope, axis=2, keepdims=True), np.array([atlas.uv(picture, np.column_stack([np.cos(a), np.sin(a)]) * r) for r in k]), mirror=True)
    car.grid('Rest', [centre + 1.06 * ring - out * 0.003, p[0]], flat('chrome'), True, out=centre - out * 0.1, closed=(False, True))


def wheel(car, x, y, alloy, fine=30):
    """Tyre and wheel facing +y, drawn at both sides of the car: seven grooved spokes, or the steel wheel under its cap with five openings."""
    ring, h = tyre(car, x, y, TYRE, 0.165, RIM, atlas, fine)
    metal, n = ('rim', 7) if alloy else ('cap', 5)
    car.grid('Rest', [ring(r, h + d) for r, d in ((RIM, -0.003), (0.187, 0.003), (0.177, -0.007))], flat('rim'), True, closed=(False, True), out=(x, y - 0.5, TYRE))
    profile = curve([(0, 0.002), (0.03, 0.002), (0.06, 0.005), (0.085, 0.002), (0.10, 0.004), (0.15, 0.001), (0.18, -0.006)] if alloy else [(0, 0.014), (0.080, 0.014), (0.086, 0.010), (0.11, 0.009), (0.15, 0.003), (0.18, -0.007)], 0.002)
    turn = -np.pi / 2 + (np.pi / n if alloy else 0)  # a spoke of the alloy points down, an opening of the cap does
    def front(q):
        r, a = np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0])
        petal = 0 if alloy else 0.0045 * (1 - np.cos((a - turn) * n)) * np.clip((r - 0.088) / 0.03, 0, 1) * np.clip((0.176 - r) / 0.03, 0, 1)
        return np.column_stack([x + q[:, 0], y + h + profile(r) + petal, TYRE + q[:, 1]])
    polar = lambda points, a: np.array([(r * math.cos(a + t), r * math.sin(a + t)) for r, t in points])
    opening = [(0.167, -0.29), (0.171, 0.0), (0.167, 0.29), (0.138, 0.31), (0.096, 0.22), (0.080, 0.0), (0.096, -0.22), (0.138, -0.31)] if alloy else [(0.155, -0.36), (0.163, 0.0), (0.155, 0.36), (0.141, 0.34), (0.116, 0.19), (0.111, 0.0), (0.116, -0.19), (0.141, -0.34)]
    holes = [dict(poly=polar(opening, turn + 2 * np.pi * k / n), look=None, depth=0.035, wall=('Rest', flat('rimside' if alloy else 'mat')), gap=0.006) for k in range(n)]
    if alloy:
        groove = [(0.092, 0.028), (0.160, 0.016), (0.160, -0.016), (0.092, -0.028)]
        holes += [dict(poly=polar(groove, turn + 2 * np.pi * (k + 0.5) / n), look=('Rest', flat('capside')), gap=0.004) for k in range(n)]
        holes += [dict(poly=circle(0.050 * math.cos(a), 0.050 * math.sin(a), 0.0100, 6), look=('Rest', flat('dark')), gap=0.004) for a in np.pi / 4 + np.arange(4) * np.pi / 2]
    else:  # the round lid in the middle stands in a groove
        holes.append(dict(poly=circle(0, 0, 0.090, 20), look=('Rest', flat('capside')), depth=0.002, gap=0.003))
        holes.append(dict(poly=circle(0, 0, 0.084, 20), look=('Rest', flat(metal)), depth=-0.001, wall=('Rest', flat('capside')), gap=0.003))
    holes.append(dict(poly=circle(0, 0, 0.027, 12), look=('Rest', flat('chrome' if alloy else 'capside')), depth=0.002, gap=0.004))
    car.sheet(front, circle(0, 0, 0.1775, fine), holes, circle(0, 0, 0.103, 14) if alloy else polar([(r, t) for r in (0.112, 0.140) for t in np.arange(20) * np.pi / 10], turn), ('Rest', flat(metal)), sign=-1)
    for name, r, d, m in (('dark', 0.180, -0.045, 1), ('brake', 0.120, -0.040, 2)):
        c = ring(r, h + d)[::m]
        car.flat('Rest', [[p, q, (x, y + h + d, TYRE)] for p, q in zip(c, np.roll(c, -1, 0))], flat(name), True, (0, 1, 0))
    car.plaque('Rest', np.array(BOWTIE) * 0.036, (x, y + h + profile(0.0) - 0.001, TYRE), (-1, 0, 0), (0, 0, 1), 0, flat('gold' if alloy else 'grey'), mirror=True)


def door_mirror(car, cap, fine):
    """Rings from the black rim forward: a painted cap over a black tray, deepest where the two meet. Swept back, on a black arm."""
    n, low = (8, 6) if fine else (4, 2)
    t = np.concatenate([np.linspace(0, np.pi, n), np.pi + np.linspace(0, np.pi, low + 2)[1:-1]])
    y, z = np.cos(t), np.sin(t)
    k = np.where((y > 0) & (z > 1e-9), 0.82, 0.58)  # its upper outer corner is the roundest
    y, z = np.sign(y) * np.abs(y) ** k, np.sign(z) * np.abs(z) ** k
    y, z = 0.093 * y, np.where(z > 0, 0.097 - 0.014 * y, 0.056) * z
    rings = []
    for d in (0, 0.13, 0.42, 0.66, 0.86, 0.96, 1) if fine else (0, 0.5, 0.85, 1):
        s = math.sqrt(1 - max(0, (d - 0.3) / 0.7) ** 2)
        rings.append(np.column_stack([0.345 + 0.126 * d - 0.22 * y * s**0.7, 0.848 + y * s**0.7, 1.004 + z * np.where(z > 0, s, s**0.45) + 0.04 * y * s**0.7]))
    p, middle = np.array(rings), (0.40, 0.848, 1.004)
    black = ('Rest', flat('black'))
    for part, (name, uv), closed in ((p[:2], black, True), (p[1:, :n], cap, False), (np.concatenate([p[1:, n - 1:], p[1:, :1]], 1), black, False)):
        car.grid(name, part, uv, True, out=middle, closed=(False, closed))
    car.blob('Rest', (0.468, 0.757, 0.972), (0.160, 0.130, 0.060), flat('black'), 0.6, 4, 8 if fine else 4, None, True)
    glass = p[0].mean(0) + (p[0] - p[0].mean(0)) * 0.77 + [0.005, 0, 0]
    car.grid('Rest', [p[0], glass], flat('black'), True, out=(5, 0.848, 1.0), closed=(False, True))
    car.flat('Rest', [[glass[0], q, r] for q, r in zip(glass[1:], glass[2:])], flat('glassmirror'), True, (-1, 0, 0))


# Strokes of the letters on the tailgate between the nine points of a square, counted from its lower left corner by rows.
STROKES = {'C': '86 60 02', 'H': '06 28 35', 'E': '06 68 35 02', 'V': '61 18', 'R': '06 68 85 53 42', 'O': '06 68 82 20', 'L': '60 02', 'T': '68 71', 'S': '86 63 35 52 20', 'P': '06 68 85 53', 'A': '06 68 82 35', 'K': '06 38 42'}


def emblem(car, word, start, end, lean, height, uv):
    """Wide metal letters in even steps from `start` to `end`."""
    right = (end - start) / np.linalg.norm(end - start)
    up = np.cross(np.cross(right, lean), right)
    up /= np.linalg.norm(up)
    step = np.linalg.norm(end - start) / (len(word) - 0.28)
    point = lambda n, k: np.array([(n + 0.72 * (int(k) % 3) / 2) * step, int(k) // 3 / 2 * height])
    for n, letter in enumerate(word):
        for a, b in STROKES[letter].split():
            a, b = point(n, a), point(n, b)
            along = (b - a) / np.linalg.norm(b - a) * height * 0.10
            aside = np.array([-along[1], along[0]])
            corners = [start + right * q[0] + up * q[1] for q in (a - along - aside, b + along - aside, b + along + aside, a - along + aside)]
            car.flat('Rest', [corners[:3], [corners[0], *corners[2:]]], uv)


def light_wheel(car, x, y):
    """A wheel with twelve corners. Its face is cut out of one piece: layers would flicker far away."""
    ring = lambda r, d: (circle(0, 0, r, 12)[:, [0, 0, 1]] * [1, 0, 1]) + [x, y + d, TYRE]
    car.grid('Rest', [ring(RIM, 0.0825), ring(TYRE, 0.0625), ring(TYRE, -0.0825)], flat('wall'), True, closed=(False, True), out=(x, y, TYRE))
    back = ring(TYRE, -0.0825)
    car.flat('Rest', [[back[0], back[i], back[i + 1]] for i in range(1, 11)], flat('dark'), True, (0, -1, 0))
    opening = lambda turn: [(r * math.cos(turn + t), r * math.sin(turn + t)) for r, t in ((0.160, -0.34), (0.160, 0.34), (0.111, 0.15), (0.111, -0.15))]
    holes = [dict(poly=opening(2 * np.pi * k / 5 - np.pi / 2), look=('Rest', flat('mat')), gap=0.002) for k in range(5)]
    car.sheet(lambda q: (q[:, [0, 0, 1]] * [1, 0, 1]) + [x, y + 0.0825, TYRE], circle(0, 0, RIM, 12), holes, [(0, 0)], ('Rest', flat('cap')), sign=-1)


def close(car, line):
    """Corners next to a place on `line` move onto it, and next to the middle plane onto that: no cracks between the sheets and the halves."""
    for k, p in enumerate(car.p):
        q = p.reshape(-1, 3).copy()
        q[np.abs(q[:, 1]) < 0.001, 1] = 0
        half = np.where(q[:, 1:2] < 0, -1, 1) * [0, 1, 0] + [1, 0, 1]
        gap = np.linalg.norm((q * half)[:, None] - line, axis=2)
        near = gap.min(1) < 0.001
        q[near] = (line[gap.argmin(1)] * half)[near]
        car.p[k] = q.reshape(-1, 3, 3)


def line_cabin(car, start, uv, thick=0.022):
    """The inside of the pillars, seen through the glass: copies of the skin drawn since `start`, facing in."""
    skins = [flat('black'), flat('plastic')]
    for p, n, u, m in list(zip(car.p, car.n, car.uv, car.m))[start:]:
        if len(p) > 2 and (m[0] == 'Body' or any(np.allclose(u, k) for k in skins)):  # the steps round the panes come in pairs
            mid = p.mean(1)
            wide = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1) > 2.5e-4
            keep = wide & (mid[:, 2] > 1.0) & (mid[:, 0] < 0.85) & (mid[:, 0] > -1.40) & (mid[:, 2] > body.belt(np.interp(-mid[:, 0], -body.path[:, 0], body.ds)) + 0.01)
            car.add('Rest', (p - n * thick)[keep], -n[keep], uv)


# ---------- the car ----------

def assemble(trim='base', fine=True):
    """The whole car, or a light copy of the same shape for the middle distance. trim: base or rich."""
    rich = trim == 'rich'
    car = Car()
    white = coat.uv('white')[0]
    skin = lambda name: ('Body', lambda p: coat.uv(name, p))
    plain = ('Body', lambda p: np.repeat(coat.uv('white'), len(p), 0))
    hole = lambda poly, look, **k: dict(poly=poly, look=look, **k)
    swatch = lambda name: ('Rest', flat(name))
    dark, seal, mat, chrome = (swatch(k) for k in ('dark', 'black', 'mat', 'chrome'))
    frame = chrome if rich else seal
    glass = WINDOW if fine else seal
    thin = lambda poly, k: poly if fine else np.concatenate([poly[:-1:k], poly[-1:]])
    corner_front, corner_rear = body.s(1.0), body.s(-1.2)
    dense, sparse = (0.075, 0.15) if fine else (0.15, 0.36)
    rows = (0.1, 0.21, 0.33, 0.45, 0.57, 0.69, 0.80, 0.90, 1.3, 1.6, 1.8, 1.92) if fine else (0.24, 0.50, 0.72, 0.90, 1.5, 1.88)
    creases = body.creases() if fine else []
    wrap_edge, deck_edge = body.outlines(lambda s: dense if s < corner_front or s > corner_rear else sparse, rows, creases)
    net = np.array([(k, z) for k in wrap_edge[1:np.argmax(wrap_edge[:, 0]), 0] for z in body.heights(k, rows)])
    if fine:
        # Along a soft swelling and along the shelf of the rear bumper the triangles run with the shape, else its light breaks into spots.
        soft = [(f['path'], f['net'], 0.15 if len(f['net']) == 4 else 0.08) for f in body.folds if 'net' in f]
        # The seam over the doors too: the picture would step along the foot of the windscreen.
        soft += [(np.array(OVER_DOORS[6:]), (0,), 0.09), (np.array([(4.16, 0), (L, 0)]), (0.54, 0.585, 0.63, 0.675), 0.10), (np.array([(0.05, 0.243), (0.42, 0.243), (0.70, 0.236), (0.95, 0.225)]), (0,), 0.10)]
        clear_of = lambda points, lines, gap: points[np.min([distance(g, points, False) for g in lines], 0) > gap]
        guides = []
        for path, across, step in soft:
            q = np.linspace(path[0, 0], path[-1, 0], round(np.ptp(path[:, 0]) / step) + 1)
            family = [np.column_stack([q, np.interp(q, *path.T) + w]) for w in across]
            for x in (FRONT, REAR):
                family = [g[np.hypot(g[:, 0] - body.s(x), g[:, 1] - 0.287) > 0.40] for g in family]
            guides += [g for g in (clear_of(g, guides, 0.03) if guides else g for g in family) if len(g) > 1]
        net = np.concatenate([clear_of(net, guides, 0.045), *guides])
    arches = [arch(x, 24 if fine else 13) for x in (FRONT, REAR)]
    window = np.array(GATE_WINDOW)

    disc = circle(0, 0, 1, 8)
    lamps = [hole(LAMP, seal), hole(LENS, ('Rest', on('lamp')), depth=0.095, wall=swatch('bezel'), cover=CLEAR), hole(TAIL, ('Rest', on('tail')), depth=0.014, wall=swatch('deep'), cover=CLEAR)] if fine else [
        hole(LAMP[::2], seal), hole(LENS[::2], swatch('capside')), hole(TAIL, ('Rest', on('tail'))),
        # The two reflectors where one sees them from ahead.
        *[hole(middle + disc @ axes, ('Rest', lambda p, m=middle, k=np.linalg.inv(axes), n=name: atlas.uv(n, (p - m) @ k)), gap=0.004) for name, middle, axes in (
            ('reflector', np.array([0.662, 0.743]), np.array([(0.076, 0), (0, 0.070)])), ('turnlight', np.array([0.925, 0.872]), np.array([(0.086, 0.030), (-0.012, 0.030)])))],
    ]
    details = [
        hole(GRILLE_TOP, frame, depth=-0.009, wall=swatch('grey') if rich else seal), hole(MESH_TOP, ('Rest', lambda p: atlas.uv('mesh', p - [0, 0.718])), depth=0.028, wall=dark),
        hole(GRILLE_LOW, frame, depth=-0.009, wall=swatch('grey') if rich else seal), hole(MESH_LOW, ('Rest', lambda p: atlas.uv('mesh', p - [0, 0.421])), depth=0.028, wall=dark),
        hole(INTAKE, dark, depth=0.045, wall=plain), *[hole(r, plain, depth=0.010) for r in RIBS],
        hole(FOG, swatch('rail')), hole(POCKET, mat, depth=0.028, wall=mat),
        hole(circle(*FOG_LAMP, 0.060, 12, 0.050), seal, depth=0.012, gap=0.005), hole(circle(*FOG_LAMP, 0.045, 12, 0.037), ('Rest', lambda p: atlas.uv('fog', (p - FOG_LAMP) * [1.05, 1.3])), depth=0.030, wall=seal, gap=0.005),
        hole(QUARTER, swatch('plastic')), hole(GRIP, dark, depth=0.024, wall=swatch('mat')), hole(BAR, swatch('plastic')),
        hole(HANDLE, skin('wrap')), hole(CAVITY, skin('wrap'), depth=0.018),
        *([hole(q, chrome) for q in STRIP] if rich else []),
        hole(RECESS, skin('wrap'), depth=0.026, wall=plain), hole(REFLECTOR, swatch('red')),
    ] if fine else [hole(thin(GRILLE_TOP, 2), frame), hole(thin(MESH_TOP, 2), dark), hole(thin(GRILLE_LOW, 2), frame), hole(thin(MESH_LOW, 2), dark), hole(INTAKE, dark), hole(FOG[::2], mat), hole(circle(*FOG_LAMP, 0.045, 6, 0.037), swatch('capside'), gap=0.004), hole(REFLECTOR, swatch('red'))]
    start = len(car.p)
    car.sheet(body.wrap, wrap_edge, [
        *[hole(a, None, gap=0.03) for a in arches], hole(BLACK, mat), hole(window, None),
        hole(TRIANGLE_AND_DOOR, seal), hole(REAR_DOOR, seal),
        *[hole(g, glass, depth=0.008 * fine, wall=seal) for g in (VENT, FRONT_GLASS, REAR_GLASS)], *lamps, *details,
    ], net, skin('wrap'), creases=[*creases, OVER_DOORS[:7]] if fine else ())
    if fine:
        line_cabin(car, start, flat('inside'))
        x, y = np.linspace(0.22, -1.46, 7), np.linspace(-0.44, 0.44, 5)
        car.grid('Rest', [body.deck(np.column_stack([0 * y + k, y])) - [0, 0, 0.025] for k in x], flat('inside'), out=(-0.6, 0, 9), inward=True)
    car.sheet(body.deck, deck_edge, [hole(thin(SCREEN, 2), seal, depth=0.004 * fine), hole(thin(CLEAR_SCREEN, 2), glass, depth=0.007 * fine, wall=seal)],
              lattice(np.arange(-1.48, 1.66, 0.125), [0.16, 0.31, 0.43, 0.52, 0.59]) if fine else lattice(np.arange(-1.4, 1.6, 0.35), [0.33]), skin('deck'))

    # The rear window lies deep under the spoiler: its frame goes in from the edge of the hole to the glass.
    outer = body.wrap(window)
    outer[[0, -1], 1] = 0
    inner = tailgate_glass((outer[:, 1:] - [0, 1.2]) * [0.985, 0.97] + [0, 1.2])
    under_lamp = inside(TAIL, (window[1:] + window[:-1]) / 2)
    for a, b, c, d in np.stack([outer[:-1], outer[1:], inner[1:], inner[:-1]], 1)[~under_lamp]:
        car.flat('Body', [[a, b, c], [a, c, d]], white, True, np.array([-1.75, 0, 1.2]) - (a + c) / 2)
    # The tail lamp stands out over the glass: its flank.
    edge = body.wrap(np.concatenate([TAIL[15:], [(3.9056, 1.1065)]]))
    sunk = tailgate_glass(edge[:, 1:])
    for a, b, c, d in np.stack([edge[:-1], edge[1:], sunk[1:], sunk[:-1]], 1):
        car.flat('Rest', [[a, b, c], [a, c, d]], flat('deep'), True, (a + b) / 2 - edge.mean(0) + [0, -0.03, 0.03])
    pane = inner[:, 1:]
    clear_pane = rounded([(0, 1.040), (0.36, 1.040), (0.475, 1.075), (0.485, 1.12), (0.44, 1.23), (0.36, 1.315), (0, 1.340)], 0.07, 0.05, False)
    down = np.linspace(pane[-1, 1], pane[0, 1], 7)[1:-1]
    car.sheet(tailgate_glass, np.concatenate([pane, np.column_stack([0 * down, down])]), [hole(clear_pane, glass, depth=0.002 * fine)], lattice([0.12, 0.26, 0.40, 0.50], [1.06, 1.12, 1.18, 1.25, 1.32]) if fine else lattice([0.3], [1.2]), seal, sign=-1)
    close(car, body.wrap(wrap_edge[:np.argmax(wrap_edge[:, 0]) + 1]))

    for x, y, cut in ((FRONT, 0.705, arches[0]), (REAR, 0.7085, arches[1])):
        if fine:
            wheel(car, x, y, rich)
        else:
            light_wheel(car, x, y)
        above = cut[cut[:, 1] > body.floor(cut[:, 0])]
        foot = lambda q: np.array([[q[0], body.floor(q[0])]])
        wheel_arch(car, body.wrap(np.concatenate([foot(above[0]), above, foot(above[-1])])), (x, 0, TYRE), 0.50, flat('dark'))

    # Under the floor: nobody should see the sky through the car.
    s = np.linspace(0, L, 34 if fine else 14)
    low = body.wrap(np.column_stack([s, body.floor(s)])) + [0, 0, 0.012]
    low[:, 1] = np.where((np.abs(low[:, 0] - FRONT) < 0.335) | (np.abs(low[:, 0] - REAR) < 0.335), np.minimum(low[:, 1], 0.50), low[:, 1] - 0.01)
    car.grid('Rest', [low, low * [1, -1, 1]], flat('dark'), out=(0, 0, 3))

    door_mirror(car, ('Body', white) if rich else seal, fine)
    at = lambda q, out=0.0: body.wrap(np.array([q]))[0] + car.normals(body.wrap, np.array([q]))[0] * out
    plate = lambda q: plates.uv(PLATES[0], q)
    for where, right, tall in (((1.812, -0.26, 0.440), (0, 1, 0), (-0.05, 0, 1)), ((-1.756, 0.26, 0.728), (0, -1, 0), (0.24, 0, 0.97))):
        base = where - np.cross(right, tall) * 0.028
        car.plaque('Rest', [(-0.008, -0.010), (0.528, -0.010), (0.528, 0.120), (-0.008, 0.120)], base, right, tall, 0.035, flat('black'))
        car.plaque('Rest', [(0.008, -0.010), (0.008, 0.120), (-0.528, 0.120), (-0.528, -0.010)], base, np.negative(right), tall, 0, flat('black'))
        car.plaque('Plate', [(0, 0), (0.52, 0), (0.52, 0.112), (0, 0.112)], where + np.cross(right, tall) * 0.0085, right, tall, 0, plate)
    bowtie(car, atlas, at((0.0, 0.678)) + [0.006, 0, 0], (0, 1, 0), (-0.26, 0, 0.966), 0.188)
    bowtie(car, atlas, at((L, 0.933)) - [0.002, 0, 0], (0, -1, 0), (0.20, 0, 0.98), 0.165)
    if fine:  # the tailgate bends away from its flat back: the frame goes on down to the paint
        car.plaque('Rest', np.array(BOWTIE) * 0.165 * [1.12, 1.24], at((L, 0.933)) + [0.0155, 0, -0.0036], (0, -1, 0), (0.20, 0, 0.98), 0.018, flat('chrome'))
    # Mud flaps; the rear ones hang under the corners of the bumper.
    for x, z, flap in ((FRONT - 0.348, 0.160, [(-0.065, 0), (0.055, 0), (0.065, 0.02), (0.065, 0.15), (-0.075, 0.15)]), (REAR - 0.352, 0.225, [(-0.06, 0), (0.05, 0), (0.078, 0.03), (0.084, 0.19), (0.05, 0.19), (-0.09, 0.07)])):
        car.plaque('Rest', flap, (x, 0.702, z), (0, 1, 0), (0.10, 0, 0.995), 0.022 * fine, flat('mat'), mirror=True)
        car.plaque('Rest', [(-a, b) for a, b in flap], (x, 0.702, z), (0, -1, 0), (0.10, 0, 0.995), 0, flat('mat'), mirror=True)
    if not fine:
        return car

    # Cabin: seen only through dark glass, so blocks will do.
    s = np.linspace(body.sa, L, 14)
    top = body.wrap(np.column_stack([s, body.belt(s) - 0.012])) * [0.975, 0.97, 1]
    tub = np.array([top, top * [0.98, 0.92, 0] + [0, 0, 0.66]])
    car.grid('Rest', tub, flat('inside'), True, out=(-3, 5, 0.8))
    car.grid('Rest', [tub[1], tub[1] * [1, -1, 1]], flat('inside'), out=(0, 0, -9))
    across = np.linspace(-0.60, 0.60, 7)
    def under(x, y):
        x = x - 0.13 * (y / 0.6) ** 2
        return x, y, body.deck(np.array([[x, y]]))[0, 2] - 0.02
    car.grid('Rest', [[under(1.0, y), (0.66, y * 1.05, 1.03), (0.52, y * 1.08, 0.98), (0.47, y * 1.08, 0.66)] for y in across], flat('inside'), out=(1.0, 0, 0.4))
    # Reflectors stand in the housing of the headlamp, behind the clear cover.
    ahead = np.array([0.925, 0.374, 0.06])
    ahead /= np.linalg.norm(ahead)
    side = np.cross([0, 0, 1], ahead)
    side /= np.linalg.norm(side)
    tall = np.cross(ahead, side)
    main = np.array([1.514, 0.552, 0.742])
    dish(car, main, side * 0.076, tall * 0.076, 0.040, 'reflector', 24)
    car.blob('Rest', main - ahead * 0.024, (0.026, 0.024, 0.024), flat('grey'), 0.8, 4, 8, None, True)
    turn = np.array([1.338, 0.644, 0.866])
    n = car.normals(body.wrap, np.array([(0.90, 0.862)]))[0]
    along = np.cross(np.cross(n, [-0.80, 0.28, 0.42]), n)
    along /= np.linalg.norm(along)
    dish(car, turn, along * 0.092, np.cross(n, along) * 0.036, 0.034, 'turnlight', 16)
    car.blob('Rest', turn - n * 0.010 + along * 0.022, (0.026, 0.018, 0.018), flat('bulb'), 1, 4, 7, None, True)
    car.blob('Rest', turn - n * 0.014 + along * 0.046, (0.020, 0.014, 0.018), flat('orange'), 0.9, 4, 6, None, True)
    dish(car, (1.652, 0.436, 0.668), side * 0.020, tall * 0.020, 0.012, 'reflector', 10)
    # The small lights at the back: a red one for fog on the left, a clear one for reversing on the right.
    a = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    disc = np.column_stack([np.cos(a), np.sin(a)])
    for name, turn in (('stop', 1), ('reverse', -1)):
        rings = [body.wrap(ROUND + disc * [0.068, 0.051] * k) + car.normals(body.wrap, ROUND + disc * [0.068, 0.051] * k) * d for k, d in ((1, -0.002), (0.95, 0.007), (0.6, 0.011), (0, 0.013))]
        n = car.normals(body.wrap, ROUND[None])[0]
        bow = np.array([n + (p - p.mean(0)) * w for p, w in zip(rings, (12, 5, 3, 0))])
        patch(car, np.array(rings), bow / np.linalg.norm(bow, axis=2, keepdims=True), np.array([atlas.uv(name, disc * k) for k in (1, 0.95, 0.6, 0)]), turn)
    car.blob('Rest', body.deck(np.array([[0.34, 0]]))[0] - [0.05, 0, 0.10], (0.04, 0.22, 0.065), flat('black'), 0.6, 4, 8)
    lean = lambda k: lambda p: p - np.column_stack([p[:, 2] * k, 0 * p[:, 0], 0 * p[:, 0]])
    for x, wide in ((-0.10, 0.46), (-0.95, 0.54)):
        car.blob('Rest', (x - 0.03, 0.33, 0.90), (0.16, wide, 0.54), flat('seat'), 0.5, 4, 8, lean(0.26), True)
        car.blob('Rest', (x - 0.14, 0.33, 1.215), (0.10, 0.25, 0.16), flat('seat'), 0.5, 4, 6, lean(0.2), True)
    a = np.linspace(0, 2 * np.pi, 17)
    car.rod('Rest', np.column_stack([0.32 + 0.08 * np.sin(a), 0.34 + 0.18 * np.cos(a), 1.01 + 0.165 * np.sin(a)]), 0.013, flat('black'), 3)
    car.blob('Rest', (0.33, 0.34, 1.0), (0.05, 0.13, 0.11), flat('black'), 0.7, 4, 6)

    car.blob('Body', at((2.531, 0.864), 0.001), (0.146, 0.022, 0.030), white, 0.55, 5, 10, lambda p: p + np.column_stack([0 * p[:, 0], 0 * p[:, 0], -p[:, 0] * 0.12]), True)
    car.plaque('Rest', circle(0, 0, 0.007, 8), at((2.597, 0.833), 0.0), (-1, 0, 0), (0, 0, 1), 0.001, flat('dark'), mirror=False)
    car.blob('Rest', at((1.565, 0.634), 0.002), (0.060, 0.012, 0.032), flat('white'), 0.8, 4, 8, None, True)
    car.plaque('Rest', circle(0, 0, 0.010, 8), at((4.65, 0.925), 0.001) * [1, -1, 1], (0, -1, 0), (0.1, 0, 0.995), 0.002, flat('black'))
    flap = circle(3.93, 0.842, 0.068, 15)
    car.rod('Rest', body.wrap(np.concatenate([flap, flap[:1]])) * [1, -1, 1], 0.0028, flat('grey'), 3)
    for word, a, b, turn in (('CHEVROLET', 4.292, 4.503, 1), ('SPARK', 4.497, 4.358, -1)):
        emblem(car, word, *(at((k, 0.952), 0.004) * [1, turn, 1] for k in (a, b)), (0.25, 0, 0.97), 0.0165, flat('letters'))
    # High brake light behind the top of the rear window.
    car.plaque('Rest', [(-0.075, -0.010), (0.075, -0.010), (0.075, 0.010), (-0.075, 0.010)], tailgate_glass(np.array([[0, 1.366]]))[0] - [0.003, 0, 0], (0, -1, 0), (0.48, 0, 0.88), 0, flat('red'))
    car.rod('Rest', [(-1.45, 0.36, 0.330), (-1.63, 0.36, 0.328), (-1.67, 0.36, 0.308)], 0.017, flat('pipe'), 7)
    car.plaque('Rest', circle(0, 0, 0.0165, 7), (-1.669, 0.36, 0.3085), (0, 1, 0), (0.447, 0, -0.894), 0, flat('dark'))
    roof = body.deck(np.array([[0.215, 0]]))[0]
    car.rod('Rest', [roof, roof + [-0.03, 0, 0.032], roof + [-0.32, 0, 0.35]], [0.020, 0.007, 0.0025], flat('black'), 4)
    for side_ in (1, -1):
        car.blob('Rest', body.deck(np.array([[1.219, 0.246 * side_]]))[0] + [0, 0, 0.004], (0.026, 0.016, 0.012), flat('black'), 0.8, 4, 6)
    for y0, y1 in ((0.56, 0.03), (0.02, -0.50)):
        y = np.linspace(y0, y1, 5)
        car.rod('Rest', body.deck(np.column_stack([0.985 - 0.10 * (y / 0.6) ** 2, y])) + [0, 0, 0.014], 0.008, flat('black'), 3)
        car.rod('Rest', body.deck(np.array([(1.05, y1 + 0.03), (1.0, y1 + 0.14), (0.985, (y0 + y1) / 2)])) + [0, 0, 0.018], 0.009, flat('black'), 3)
    # Rear wiper: from its foot under the glass up and over to the right.
    car.blob('Rest', (-1.752, 0.157, 0.965), (0.034, 0.040, 0.060), flat('black'), 0.7, 4, 8)
    car.rod('Rest', [(-1.758, 0.155, 0.970), (-1.742, 0.128, 1.030), (-1.718, 0.090, 1.066), (-1.700, 0.030, 1.078), (-1.672, -0.323, 1.070)], [0.013, 0.013, 0.012, 0.010, 0.006], flat('black'), 5)
    if rich:
        x = np.array([0.150, 0.095, 0.03, -0.05, -0.16, -0.34, -0.57, -0.80, -1.03, -1.12, -1.17, -1.295])
        y = np.interp(x, [-1.295, -0.5, 0.15], [0.424, 0.447, 0.452])
        roof = body.deck(np.column_stack([x, y]))[:, 2] - 0.004
        over = np.array([1.450, 1.480, 1.510, 1.530, 1.545, 1.556, 1.555, 1.543, 1.522, 1.512, 1.505, 1.488])
        below = np.where((x > 0.05) | (x < -1.14), roof, over - np.interp(x, [-1.12, -0.95, -0.1, 0.03], [0.045, 0.012, 0.012, 0.040]))
        ring = [np.column_stack([x, y + a, k]) for a, k in ((0.018, below), (0.016, over), (-0.016, over), (-0.018, below))]
        for a, b, name, out in ((0, 1, 'rail', (0, 1, 0)), (1, 2, 'rail', (0, 0, 1)), (2, 3, 'rail', (0, -1, 0)), (3, 0, 'mat', (0, 0, -1))):
            car.flat('Rest', np.concatenate([[[p, q, r], [p, r, t]] for p, q, r, t in zip(ring[a], ring[a][1:], ring[b][1:], ring[b])]), flat(name), True, out)
        for end in (0, -1):
            car.flat('Rest', [[ring[0][end], ring[1][end], ring[2][end]], [ring[0][end], ring[2][end], ring[3][end]]], flat('rail'), True, (end + 0.5, 0, 0))
    return car


# ---------- out ----------

def paints():
    return {
        'Body': dict(image=coat.image(), rough=0.36, metal=0.0, coat=0.7), 'Glass': dict(image=panes.image(alpha=VEIL), rough=0.04, alpha=0.5),
        'Rest': dict(image=atlas.image(), finish=atlas.image(finish=True)), 'Plate': dict(image=plates.image(), rough=0.35),
    }


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clear()
    materials = paints()
    for trim, name, fine in (('base', 'spark', True), ('rich', 'spark-ltz', True), ('base', 'spark-far', False)):
        if not fine:  # last: it takes the pictures at half their size
            materials.pop('Glass')
            for img in bpy.data.images:
                img.scale(img.size[0] // 2, img.size[1] // 2)
                img.pack()
        car = assemble(trim, fine).build(materials, name)
        path = os.path.join(args[0], f'{name}.glb')
        export(path)
        triangles, kilobytes = (14000, 600) if fine else (3000, 150)
        assert len(car.data.polygons) <= triangles and os.path.getsize(path) <= kilobytes * 1024, 'too heavy'
        assert abs(min(v.co.z for v in car.data.vertices)) < 0.001, 'the wheels must stand on the ground'
        bpy.data.objects.remove(car)
    if len(args) > 1:
        clear()
        assemble(args[3] if len(args) > 3 else 'base').build(paints(), 'shown')
        render(args[1], views={k: v for k, v in VIEWS.items() if len(args) < 3 or k in args[2].split(',')}, body=args[4] if len(args) > 4 else '#f4f4f2')
