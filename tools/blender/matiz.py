"""
Daewoo / Chevrolet Matiz M150, the one with round lamps and round indicators below them, made in Asaka from 2001 to 2018.
blender --background --python-exit-code 1 --python tools/blender/matiz.py -- frontend/public/models/cars [folder for pictures] [views] [trim] [colour]
A dash in place of the first folder only takes the pictures. Trims: base (factory wheel caps), best (two colours, alloys, roof rails), old (dusty, bare steel wheels), taxi.
Sizes: 3.495 x 1.495 x 1.485, wheelbase 2.340, track 1.315 / 1.280, overhangs 0.638 / 0.517, tyres 145/70 R13.
"""
import copy
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car_kit import *  # noqa: E402,F403

FRONT, REAR, TYRE, RIM = 1.1095, -1.2305, 0.266, 0.178


class Shell(Body):
    """
    A body whose bumpers, wings and doors are given by height in metres and not by its share: a hatchback's upper edge climbs
    from the nose to the roof posts, and shares would drag every line along with it.

    profiles: {where: [(z, how far in from the plan)...]}. border: [(x, y, z)], where the wrap ends and bonnet, glass and roof begin.
    rail: [(x, y, z)] roof edge from the foot of the A pillar to the foot of the last one; brow: [(x, share)], how late the deck falls
    to its edge. pins: places (x, y, z) that the wrap is drawn to, dying away six centimetres round them. The rest is as in Body.
    """

    def __init__(self, plan, profiles, bottom, border, spine, rail, sweep, brow, folds=(), pins=(), corner=0.05, soft=0.015):
        p = np.array(plan, float)
        p = np.concatenate([p[1:3][::-1] * [1, -1], p, p[-3:-1][::-1] * [1, -1]])
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        c = curve(np.column_stack([d, p]), corner, 6000)(np.linspace(0, d[-1], 6000))
        first = np.argmin(np.abs(c[:3000, 1]))
        last = 3000 + np.argmin(np.abs(c[3000:, 1]))
        t = np.gradient(c, axis=0)[first:last + 1]
        c = c[first:last + 1]
        c[[0, -1], 1] = t[[0, -1], 0] = 0
        self.ds = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])
        self.length, self.path = self.ds[-1], c
        self.out = np.stack([-t[:, 1], t[:, 0]], -1)
        self.out /= np.linalg.norm(self.out, axis=1, keepdims=True)
        self.out *= np.sign(self.out[len(c) // 2] @ [0, 1])
        self.heights = np.linspace(0.1, 1.1, 401)
        stations = sorted((self.s(k), curve(v, 0.006)(self.heights)) for k, v in profiles.items())
        stations = [(-0.3, stations[0][1])] + stations + [(self.length + 0.3, stations[-1][1])]
        across = np.linspace(0, self.length, 800)
        self.inset = curve([(s, *v) for s, v in stations], 0.065)(across)
        self.floor = lambda s: curve(bottom, 0.04)(np.interp(s, self.ds, c[:, 0]))
        self.folds, self.lid = [], np.full_like(self.ds, 1.1)
        for f in folds:
            f = dict(f, path=np.array(sorted(self.places(f['line']))), **dict(zip(('fn', 'hard'), profile(f['out']))))
            if f['path'][0, 0] < 0.02:
                f['path'][0, 0] = -1
            if f['path'][-1, 0] > self.length - 0.02:
                f['path'][-1, 0] = self.length + 1
            self.folds.append(f)
        facing = np.stack([np.interp(across, self.ds, self.out[:, k]) for k in (0, 1)], -1)
        if len(pins):
            total, weight, reach = (np.zeros_like(self.inset) for _ in range(3))
            places = np.array(self.near(pins))
            miss = ((self.wrap(places) - pins)[:, :2] * np.stack([np.interp(places[:, 0], self.ds, self.out[:, k]) for k in (0, 1)], -1)).sum(1)
            for (s, z), m in zip(places, miss):
                near = np.exp(-((across[:, None] - s) ** 2 + (self.heights - z) ** 2) / (2 * 0.03**2))
                total, weight, reach = total + near * m, weight + near, np.maximum(reach, near)
            self.inset = self.inset + total / np.maximum(weight, 1e-12) * reach
        rim = np.array(self.near(border))
        rim[[0, -1], 0] = 0, self.length
        lid = curve(rim, 0.008, 8000)
        # The last ten centimetres are bent so that the wrap ends on the measured border to the millimetre.
        have, want = self.wrap(np.column_stack([across, lid(across)]))[:, :2], curve(np.column_stack([rim[:, 0], np.array(border)[:, :2]]), 0.02, 8000)(across)
        off = ((have - want) * facing).sum(1)
        near_top = np.clip((self.heights - lid(across)[:, None] + 0.10) / 0.10, 0, 1)
        self.inset = self.inset + off[:, None] * near_top**2 * (3 - 2 * near_top)
        self.lid = lid(self.ds)
        top = self.wrap(np.column_stack([self.ds, self.lid]))
        self.x0, self.x1 = rail[0][0], rail[-1][0]
        near = lambda x: int(np.argmin(np.abs(top[:, 0] - x) + (top[:, 1] < 0.45) * 9))
        ia, ic = near(self.x0), near(self.x1)
        self.sa, self.sc = self.ds[ia], self.ds[ic]
        post = curve([tuple(top[ia]), *rail[1:-1], tuple(top[ic])], 0.02)
        x = np.linspace(top[ic, 0], top[ia, 0], 600)
        edge = np.concatenate([top[ic:][::-1], np.column_stack([x, post(x)])[1:-1], top[:ia + 1][::-1]])
        self.rim = edge[np.argsort(edge[:, 0], kind='stable')]
        self.rail = self.edge_y = lambda x: np.interp(x, *self.rim[:, :2].T)
        # The middle line must meet the wrap at the nose and at the tail.
        mid = [q for q in spine if top[-1, 0] + 0.008 < q[0] < top[0, 0] - 0.008]
        self.spine, self.sweep, self.brow = curve([(top[-1, 0], top[-1, 2]), *mid, (top[0, 0], top[0, 2])], soft), curve(sweep, 0.04), curve(brow, 0.05)

    def wrap(self, q):
        s, z = q[:, 0], np.clip(q[:, 1], self.floor(q[:, 0]), self.top(q[:, 0]))
        t = np.clip(s, 0, self.length)
        f, g = t / self.length * 799, (z - 0.1) * 400
        i, j = np.clip(f.astype(int), 0, 798), np.clip(g.astype(int), 0, 399)
        a, b, k = f - i, g - j, self.inset
        d = (k[i, j] * (1 - a) + k[i + 1, j] * a) * (1 - b) + (k[i, j + 1] * (1 - a) + k[i + 1, j + 1] * a) * b
        at = lambda c: np.stack([np.interp(t, self.ds, c[:, n]) for n in (0, 1)], -1)
        xy = at(self.path) + at(self.out) * (self.fold(t, z) - d)[:, None]
        xy[:, 1] -= np.where(s < 0, -s, np.where(s > self.length, s - self.length, 0))
        return np.column_stack([xy, z])

    def deck(self, q):
        x, y = q[:, 0], np.abs(q[:, 1])
        side, low = (np.interp(x, self.rim[:, 0], self.rim[:, k]) for k in (1, 2))
        r = y / np.maximum(side, 0.02)
        k, back = self.brow(x), self.sweep(x)
        z = self.spine(x + back * r**2) - (self.spine(x + back) - low) * ((1 - k) * r**2 + k * r**8)
        return np.column_stack([q[:, 0], q[:, 1], z])


# The headlamp is a flat oval leaning back; its two axes and the way it looks.
LAMP, SHORT, LONG, LOOK = np.array([1.5434, 0.4947, 0.7301]), np.array([-0.1834, -0.9070, 0.3782]) * 0.1102, np.array([0.6559, -0.3993, -0.6395]) * 0.1405, np.array([0.7318, 0.1311, 0.6688])


def oval(size, lift=0.0, n=28):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None]
    return LAMP + size * (np.cos(a) * SHORT + np.sin(a) * LONG) + lift * LOOK


BORDER = [(1.690, 0, 0.640), (1.687, 0.10, 0.640), (1.682, 0.17, 0.640), (1.675, 0.225, 0.642), (1.666, 0.257, 0.649), (1.652, 0.287, 0.660), (1.635, 0.318, 0.675), (1.619, 0.345, 0.685), (1.601, 0.362, 0.699), (1.575, 0.3675, 0.722), (1.550, 0.371, 0.748), (1.522, 0.383, 0.776),
          (1.493, 0.407, 0.803), (1.468, 0.440, 0.823), (1.452, 0.478, 0.833), (1.4435, 0.518, 0.836), (1.438, 0.541, 0.834), (1.392, 0.553, 0.851), (1.315, 0.557, 0.884), (1.239, 0.566, 0.915), (1.155, 0.566, 0.945), (1.0505, 0.564, 0.977), (0.95, 0.598, 0.998), (0.88, 0.618, 1.010), (0.831, 0.630, 1.016),
          (0.790, 0.645, 0.985), (0.757, 0.665, 0.925), (0.72, 0.680, 0.892), (0.62, 0.684, 0.890), (0.19, 0.698, 0.914), (-0.30, 0.704, 0.934), (-0.43, 0.703, 0.944), (-0.83, 0.698, 0.960), (-1.275, 0.692, 0.974), (-1.42, 0.655, 0.982), (-1.553, 0.607, 0.991),
          (-1.590, 0.525, 0.991), (-1.612, 0.41, 0.991), (-1.628, 0.25, 0.990), (-1.637, 0.10, 0.990), (-1.639, 0, 0.990)]
NOSE = [(0.10, 0.12), (0.186, 0.082), (0.200, 0.060), (0.220, 0.0425), (0.245, 0.0345), (0.287, 0.0265), (0.329, 0.0185), (0.373, 0.0135), (0.392, 0.004), (0.42, 0), (0.508, 0), (0.535, 0.004), (0.549, 0.014), (0.556, 0.026)]
CHIN = [(0.10, 0.10), (0.180, 0.066), (0.195, 0.050), (0.22, 0.036), (0.287, 0.018), (0.373, 0.004), (0.45, 0), (0.508, 0), (0.535, 0.002)]
TAIL = [(0.10, 0.14), (0.233, 0.0935), (0.256, 0.0655), (0.285, 0.040), (0.301, 0.0275), (0.343, 0.0145), (0.365, 0.0115), (0.386, 0.0075), (0.40, 0.0155), (0.428, 0.0115), (0.501, 0.0065), (0.539, 0), (0.569, 0.0045)]
body = Shell(
    plan=[(1.7475, 0), (1.7395, 0.153), (1.729, 0.255), (1.714, 0.347), (1.696, 0.44), (1.670, 0.52), (1.635, 0.582), (1.580, 0.632), (1.51, 0.670), (1.44, 0.697), (1.36, 0.720), (1.28, 0.737), (1.19, 0.7465),
          (1.05, 0.7475), (0, 0.7475), (-1.34, 0.7475), (-1.46, 0.7455), (-1.56, 0.733), (-1.625, 0.703), (-1.665, 0.645), (-1.686, 0.54), (-1.702, 0.42), (-1.722, 0.28), (-1.738, 0.15), (-1.7475, 0)],
    profiles={
        ('front', 0): [*NOSE, (0.575, 0.0265), (0.591, 0.0305), (0.622, 0.0445), (0.647, 0.0595), (0.672, 0.0765), (0.701, 0.0985), (0.728, 0.1175), (0.753, 0.1385), (0.80, 0.20), (0.85, 0.28)],
        ('front', 0.30): [*NOSE[:-1], (0.556, 0.029), (0.575, 0.030), (0.591, 0.034), (0.622, 0.046), (0.647, 0.060), (0.672, 0.078), (0.701, 0.102), (0.728, 0.126), (0.753, 0.150), (0.80, 0.205), (0.85, 0.285)],
        ('front', 0.44): [*CHIN, (0.549, 0.014), (0.556, 0.025), (0.575, 0.027), (0.600, 0.036), (0.617, 0.045), (0.647, 0.066), (0.672, 0.089), (0.70, 0.114), (0.728, 0.139), (0.753, 0.162), (0.80, 0.204), (0.85, 0.26)],
        ('front', 0.52): [*CHIN, (0.549, 0.013), (0.556, 0.0225), (0.575, 0.024), (0.600, 0.029), (0.63, 0.038), (0.65, 0.053), (0.684, 0.089), (0.70, 0.104), (0.726, 0.128), (0.75, 0.150), (0.80, 0.194), (0.85, 0.24)],
        ('front', 0.582): [*CHIN, (0.549, 0.011), (0.556, 0.0175), (0.575, 0.019), (0.600, 0.022), (0.64, 0.028), (0.655, 0.038), (0.677, 0.063), (0.70, 0.087), (0.75, 0.139), (0.80, 0.190), (0.85, 0.24)],
        1.58: [*CHIN, (0.549, 0.008), (0.556, 0.0125), (0.60, 0.0145), (0.65, 0.0215), (0.677, 0.024), (0.688, 0.030), (0.70, 0.041), (0.75, 0.102), (0.80, 0.170), (0.85, 0.232)],
        1.51: [*CHIN, (0.549, 0.007), (0.556, 0.012), (0.60, 0.0155), (0.65, 0.023), (0.70, 0.030), (0.74, 0.037), (0.77, 0.055), (0.803, 0.092), (0.82, 0.123), (0.830, 0.149), (0.85, 0.19)],
        1.44: [*CHIN, (0.549, 0.007), (0.558, 0.0125), (0.60, 0.022), (0.65, 0.038), (0.70, 0.056), (0.74, 0.070), (0.77, 0.082), (0.80, 0.099), (0.824, 0.121), (0.851, 0.150), (0.88, 0.185)],
        1.28: [(0.10, 0.09), (0.18, 0.056), (0.22, 0.036), (0.30, 0.016), (0.40, 0.003), (0.50, 0.003), (0.545, 0.010), (0.565, 0.022), (0.60, 0.046), (0.64, 0.066), (0.69, 0.079), (0.712, 0.083), (0.73, 0.087), (0.77, 0.094), (0.81, 0.106), (0.85, 0.126), (0.884, 0.150), (0.915, 0.176), (0.95, 0.21)],
        1.11: [(0.10, 0.09), (0.30, 0.02), (0.50, 0.006), (0.575, 0.012), (0.595, 0.022), (0.62, 0.042), (0.66, 0.064), (0.722, 0.082), (0.76, 0.083), (0.80, 0.087), (0.85, 0.101), (0.90, 0.126), (0.93, 0.150), (0.96, 0.183), (0.976, 0.206), (1.0, 0.24)],
        0.87: [(0.10, 0.10), (0.17, 0.0775), (0.28, 0.050), (0.35, 0.025), (0.45, 0.008), (0.52, 0.009), (0.60, 0.026), (0.68, 0.046), (0.737, 0.058), (0.77, 0.049), (0.813, 0.039), (0.86, 0.045), (0.90, 0.059), (0.95, 0.083), (1.0, 0.108), (1.05, 0.138)],
        0.60: [(0.10, 0.10), (0.17, 0.0775), (0.28, 0.052), (0.295, 0.046), (0.35, 0.030), (0.45, 0.015), (0.55, 0.012), (0.65, 0.021), (0.746, 0.0375), (0.78, 0.030), (0.83, 0.025), (0.87, 0.037), (0.90, 0.055), (0.95, 0.083), (1.0, 0.11)],
        0.10: [(0.10, 0.10), (0.17, 0.0775), (0.28, 0.060), (0.295, 0.054), (0.35, 0.032), (0.45, 0.012), (0.55, 0.004), (0.65, 0.007), (0.764, 0.020), (0.80, 0.013), (0.84, 0.009), (0.88, 0.018), (0.92, 0.036), (0.95, 0.050), (1.0, 0.075)],
        -0.80: [(0.10, 0.10), (0.18, 0.0775), (0.28, 0.058), (0.297, 0.052), (0.35, 0.030), (0.45, 0.010), (0.55, 0.002), (0.65, 0.003), (0.795, 0.016), (0.83, 0.0095), (0.87, 0.0070), (0.91, 0.017), (0.95, 0.036), (0.98, 0.052), (1.02, 0.075)],
        -1.23: [(0.10, 0.09), (0.30, 0.01), (0.50, 0), (0.58, 0.002), (0.62, 0.008), (0.70, 0.012), (0.813, 0.0235), (0.85, 0.018), (0.89, 0.017), (0.93, 0.031), (0.96, 0.046), (0.985, 0.059), (1.02, 0.075)],
        -1.36: [(0.10, 0.10), (0.25, 0.03), (0.35, 0.010), (0.45, 0.002), (0.56, 0), (0.60, 0.006), (0.65, 0.011), (0.77, 0.013), (0.815, 0.024), (0.86, 0.025), (0.90, 0.034), (0.95, 0.054), (0.985, 0.070), (1.02, 0.09)],
        -1.46: [(0.10, 0.10), (0.25, 0.03), (0.35, 0.010), (0.45, 0.002), (0.56, 0), (0.60, 0.006), (0.64, 0.020), (0.657, 0.026), (0.72, 0.026), (0.80, 0.026), (0.84, 0.029), (0.871, 0.038), (0.90, 0.056), (0.953, 0.076), (0.991, 0.090), (1.02, 0.11)],
        -1.56: [(0.10, 0.11), (0.23, 0.05), (0.30, 0.022), (0.36, 0.010), (0.45, 0.003), (0.56, 0), (0.60, 0.010), (0.64, 0.036), (0.657, 0.052), (0.70, 0.050), (0.77, 0.036), (0.84, 0.033), (0.88, 0.044), (0.92, 0.066), (0.957, 0.089), (0.991, 0.098), (1.02, 0.11)],
        -1.625: [(0.10, 0.12), (0.23, 0.06), (0.28, 0.034), (0.36, 0.012), (0.40, 0.012), (0.50, 0.004), (0.56, 0), (0.60, 0.014), (0.64, 0.044), (0.657, 0.059), (0.70, 0.057), (0.77, 0.049), (0.84, 0.049), (0.88, 0.064), (0.92, 0.092), (0.957, 0.113), (0.991, 0.111), (1.02, 0.12)],
        ('rear', 0.645): [*TAIL, (0.60, 0.014), (0.64, 0.042), (0.657, 0.053), (0.70, 0.053), (0.77, 0.051), (0.84, 0.056), (0.88, 0.070), (0.92, 0.095), (0.957, 0.113), (0.991, 0.108), (1.02, 0.12)],
        ('rear', 0.54): [*TAIL, (0.60, 0.014), (0.64, 0.038), (0.657, 0.046), (0.70, 0.048), (0.77, 0.050), (0.84, 0.056), (0.88, 0.064), (0.92, 0.078), (0.957, 0.091), (0.991, 0.099), (1.02, 0.115)],
        ('rear', 0.42): [*TAIL, (0.60, 0.015), (0.625, 0.036), (0.645, 0.047), (0.70, 0.049), (0.77, 0.051), (0.84, 0.056), (0.88, 0.062), (0.92, 0.071), (0.957, 0.083), (0.991, 0.091), (1.02, 0.11)],
        ('rear', 0): [*TAIL, (0.596, 0.0165), (0.618, 0.0415), (0.637, 0.0605), (0.725, 0.0575), (0.818, 0.0615), (0.87, 0.065), (0.911, 0.070), (0.934, 0.0755), (0.962, 0.090), (0.987, 0.1085), (1.02, 0.13)],
    },
    bottom=[(-1.7475, 0.284), (-1.69, 0.275), (-1.62, 0.262), (-1.582, 0.268), (-1.55, 0.345), (-1.50, 0.414), (-1.46, 0.41), (-1.20, 0.26), (-0.97, 0.196), (-0.92, 0.194), (-0.28, 0.186), (0.34, 0.171), (0.72, 0.163), (1.30, 0.165), (1.46, 0.178), (1.60, 0.186), (1.68, 0.192), (1.7475, 0.196)],
    border=BORDER,
    spine=[(-1.608, 1.036), (-1.583, 1.076), (-1.530, 1.148), (-1.478, 1.216), (-1.426, 1.282), (-1.374, 1.343), (-1.315, 1.400), (-1.254, 1.434), (-1.206, 1.454), (-1.164, 1.464), (-1.122, 1.469), (-0.953, 1.477), (-0.743, 1.482), (-0.532, 1.4845), (-0.322, 1.483), (-0.112, 1.478), (-0.007, 1.472),
           (0.119, 1.461), (0.203, 1.447), (0.266, 1.429), (0.302, 1.412), (0.351, 1.389), (0.414, 1.356), (0.519, 1.294), (0.625, 1.236), (0.730, 1.180), (0.835, 1.123), (0.920, 1.078), (1.000, 1.037), (1.055, 1.013), (1.10, 1.003), (1.15, 0.990), (1.201, 0.973),
           (1.256, 0.951), (1.308, 0.930), (1.361, 0.906), (1.413, 0.879), (1.466, 0.850), (1.519, 0.817), (1.571, 0.782), (1.609, 0.750), (1.630, 0.728), (1.649, 0.703), (1.671, 0.672), (1.688, 0.646)],
    rail=[(0.831, 0.630, 1.016), (0.746, 0.612, 1.067), (0.671, 0.594, 1.120), (0.596, 0.574, 1.175), (0.517, 0.555, 1.232), (0.427, 0.534, 1.297), (0.327, 0.516, 1.354), (0.250, 0.511, 1.385), (0.10, 0.511, 1.411), (-0.10, 0.512, 1.426), (-0.42, 0.512, 1.435), (-0.80, 0.510, 1.434), (-1.00, 0.507, 1.429), (-1.175, 0.503, 1.416),
          (-1.262, 0.516, 1.381), (-1.340, 0.553, 1.301), (-1.392, 0.566, 1.230), (-1.445, 0.579, 1.153), (-1.496, 0.591, 1.075), (-1.553, 0.607, 0.991)],
    sweep=[(-1.70, -0.09), (-1.55, -0.088), (-1.45, -0.08), (-1.34, -0.058), (-1.20, -0.02), (-0.9, 0), (0, 0), (0.15, 0.03), (0.25, 0.06), (0.43, 0.09), (0.60, 0.145), (0.75, 0.19), (0.90, 0.20), (1.05, 0.13), (1.20, 0.02), (1.40, 0), (1.70, 0)],
    folds=[
        dict(line=[(1.45, 0.694), (1.35, 0.707), (1.147, 0.719), (0.943, 0.731), (0.761, 0.739), (0.536, 0.747), (0.232, 0.760), (-0.073, 0.771), (-0.308, 0.781), (-0.686, 0.795), (-1.095, 0.811), (-1.434, 0.817)], out=[(-0.05, 0), (-0.007, -0.0035), (0, 0.0025), (0.04, 0)], fade=0.12),
        dict(line=[(0.70, 0.459), (0.54, 0.467), (0.236, 0.475), (-0.274, 0.493), (-0.682, 0.513), (-0.86, 0.518)], out=[(-0.10, 0), (-0.006, 0.006), (0, 0), (0.02, 0)], fade=0.10, shade=-0.004, dark=0.2),
        dict(line=[(1.405, 0.525), (1.425, 0.500), (1.452, 0.480), (1.49, 0.466), (1.56, 0.455), (('front', 0.57), 0.454), (('front', 0.48), 0.449), (('front', 0.415), 0.443), (('front', 0.385), 0.425), (('front', 0.360), 0.392)], out=[(-0.055, 0), (-0.004, -0.0055), (0.002, 0.0010), (0.03, 0)], fade=0.05, ink=0.5),
        dict(line=[(-1.38, 0.618), (-1.418, 0.599), (-1.46, 0.575), (-1.50, 0.558), (-1.56, 0.550), (('rear', 0.65), 0.548), (('rear', 0.50), 0.545), (('rear', 0.35), 0.541), (('rear', 0), 0.540)], out=[(-0.08, 0), (-0.005, -0.006), (0.002, 0.002), (0.05, 0)], fade=0.04, ink=0.45),
    ],
    pins=oval(1.02, 0, 24),
    brow=[(-1.70, 0), (-1.3, 0.2), (-0.9, 0.35), (0, 0.35), (0.3, 0.2), (0.8, 0), (1.05, 0.2), (1.40, 0.1), (1.70, 0)],
)
S, N = body.places, body.near

# ---------- outlines ----------
# Carried over from photographs through cameras solved for each of them; places are (x, y, z, radius of the corner).

HEADLAMP = np.array(N(oval(1.0)))
TURN = np.array(N([(1.665, 0.370, 0.613)])[0])
BLINKER = circle(*TURN, 0.036, 14, 0.034)
SLOT = rounded(N([(1.7, 0, 0.6135, 0), (1.696, 0.196, 0.612, 0.008), (1.70, 0.206, 0.601, 0.008), (1.703, 0.194, 0.589, 0.008), (1.71, 0, 0.5885, 0)]), step=0.012)
GAP = rounded(N([(1.7, 0, 0.6115, 0), (1.697, 0.180, 0.610, 0.004), (1.70, 0.192, 0.600, 0.004), (1.70, 0, 0.6005, 0)]), step=0.012)
INTAKE = rounded(N([(1.72, 0, 0.386, 0), (1.707, 0.342, 0.387, 0.004), (1.702, 0.326, 0.345, 0.03), (1.698, 0.300, 0.293, 0.04), (1.70, 0.245, 0.272, 0.04), (1.71, 0, 0.269, 0)]), step=0.03)
POCKET = rounded(N([(1.707, 0.366, 0.389, 0.004), (1.690, 0.443, 0.394, 0.05), (1.655, 0.537, 0.396, 0.05), (1.620, 0.586, 0.389, 0.012), (1.611, 0.592, 0.345, 0.04), (1.636, 0.541, 0.285, 0.05), (1.676, 0.418, 0.268, 0.05), (1.690, 0.340, 0.262, 0.01)]), step=0.035)
FOG = np.array([1.636, 0.529, 0.330])
TAILLAMP = rounded(N([(-1.556, 0.602, 0.958, 0.05), (-1.476, 0.665, 0.952, 0.05), (-1.436, 0.690, 0.905, 0.05), (-1.452, 0.713, 0.838, 0.04), (-1.520, 0.706, 0.806, 0.05), (-1.604, 0.640, 0.771, 0.05), (-1.648, 0.448, 0.737, 0.006), (-1.640, 0.466, 0.840, 0.05), (-1.612, 0.500, 0.928, 0.05)]), step=0.03)


def lens(place, wide, tall, n):
    """A round lens on the bent corner of the body: its outline on the wrap, and where a place of the wrap lies in it (-1..1)."""
    q = np.array(N([place]))
    heart, out = body.wrap(q)[0], Car.normals(body.wrap, q)[0]
    right = np.array([-out[1], out[0], 0]) / np.hypot(*out[:2])
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)[:, None]
    ring = np.array(N(heart + wide * np.cos(a) * right + tall * np.sin(a) * np.array([0, 0, 1])))
    for _ in range(30):  # it stays seven millimetres inside the lamp
        out_of = ~inside(TAILLAMP, ring) | (distance(TAILLAMP, ring) < 0.007)
        ring[out_of] = q[0] + (ring[out_of] - q[0]) * 0.98
    return ring, lambda p: (body.wrap(p) - heart) @ np.column_stack([right / wide, [0, 0, 1 / tall]])


STOP, AMBER, REVERSE = lens((-1.590, 0.639, 0.866), 0.094, 0.081, 22), lens((-1.592, 0.637, 0.865), 0.037, 0.035, 14), lens((-1.639, 0.506, 0.789), 0.032, 0.032, 14)
# The later lamp of the dearer trim: red above, clear below.
CLEARS = rounded(N([(-1.638, 0.479, 0.834, 0.004), (-1.611, 0.613, 0.841, 0.05), (-1.522, 0.704, 0.842, 0.004), (-1.562, 0.688, 0.813, 0.05), (-1.616, 0.613, 0.783, 0.05), (-1.645, 0.468, 0.750, 0.004)]), step=0.03)
MIRRORS = [np.array(q) for q in N([(-1.594, 0.592, 0.897), (-1.546, 0.667, 0.899)])]
STRIP = rounded(N([(-1.67, 0, 0.950, 0), (-1.643, 0.262, 0.949, 0.02), (-1.641, 0.326, 0.934, 0.02), (-1.645, 0.334, 0.910, 0.004), (-1.67, 0, 0.912, 0)]), step=0.03)
RECESS = rounded(N([(-1.68, 0, 0.911, 0), (-1.646, 0.327, 0.909, 0.004), (-1.659, 0.314, 0.850, 0.03), (-1.669, 0.286, 0.743, 0.006), (-1.69, 0, 0.745, 0)]), step=0.05)
HANDLES = (-0.150, 0.850), (-1.095, 0.882)

# Everything that is a gap between panels.
SEAMS_WRAP = [rounded(q, 0.05, closed=False) for q in (
    S([(0.756, 0.905), (0.759, 0.822), (0.759, 0.739), (0.752, 0.627), (0.740, 0.497), (0.723, 0.362), (0.721, 0.281, 0.012), (0.236, 0.287), (-0.302, 0.291), (-0.787, 0.297), (-0.837, 0.308), (-0.871, 0.338), (-0.898, 0.397), (-0.938, 0.479), (-0.999, 0.545), (-1.072, 0.595), (-1.143, 0.639), (-1.185, 0.689), (-1.218, 0.739), (-1.243, 0.822), (-1.266, 0.902), (-1.276, 0.976)]),
    S([(-0.352, 0.940), (-0.333, 0.809), (-0.321, 0.689), (-0.310, 0.485), (-0.302, 0.292)]),
    N([(1.72, 0, 0.559), (1.712, 0.155, 0.559), (1.700, 0.250, 0.558), (1.686, 0.344, 0.557), (1.669, 0.437, 0.557), (1.648, 0.503, 0.557), (1.620, 0.563, 0.557), (1.581, 0.609, 0.557), (1.548, 0.634, 0.557), (1.492, 0.664, 0.558), (1.420, 0.688, 0.560), (1.340, 0.711, 0.558), (1.300, 0.727, 0.546), (1.265, 0.732, 0.533)]),
    N([(1.570, 0.590, 0.672), (1.569, 0.607, 0.645), (1.566, 0.618, 0.606), (1.562, 0.625, 0.560)]),
    N([(-1.553, 0.606, 0.991), (-1.556, 0.601, 0.956)]),
    N([(-1.648, 0.448, 0.737), (-1.650, 0.440, 0.700), (-1.653, 0.433, 0.665, 0.012), (-1.666, 0.317, 0.662), (-1.681, 0.149, 0.663), (-1.687, 0, 0.664)]),
    N([(-1.588, 0.663, 0.780), (-1.584, 0.659, 0.720), (-1.582, 0.655, 0.660)]),
    N([(-1.687, 0, 0.656), (-1.653, 0.434, 0.657), (-1.617, 0.608, 0.660), (-1.582, 0.654, 0.660), (-1.515, 0.697, 0.655), (-1.443, 0.722, 0.650), (-1.400, 0.734, 0.633), (-1.365, 0.741, 0.603), (-1.331, 0.747, 0.562)]),
)]
# The bonnet has a strip of real dark edge instead: from the middle into the lamp, and from the lamp to the tray.
BONNET = [rounded(np.concatenate([[(k, body.top(k)) for k in np.linspace(0, N([(1.655, 0.281, 0.657)])[0][0], 9)], N([(1.640, 0.310, 0.6715), (1.624, 0.342, 0.6845), (1.601, 0.393, 0.6885)])]), 0.03, 0.02, False),
          np.array(N([(1.455, 0.546, 0.820), (1.425, 0.5495, 0.8355), (1.392, 0.553, 0.851), (1.315, 0.557, 0.884), (1.239, 0.566, 0.915), (1.155, 0.566, 0.945), (1.095, 0.565, 0.9645), (1.046, 0.565, 0.978)]))]
SEAMS_CABIN = [rounded(q, 0.04, closed=False) for q in (
    [(0.752, 0.93), (0.746, 0.992), (0.732, 1.042), (0.695, 1.084), (0.624, 1.143), (0.550, 1.200), (0.468, 1.254), (0.396, 1.299), (0.323, 1.334), (0.240, 1.364), (0.157, 1.381), (0.055, 1.393), (-0.191, 1.412), (-0.417, 1.418), (-0.810, 1.418), (-0.973, 1.412), (-1.056, 1.400), (-1.116, 1.368), (-1.175, 1.311), (-1.223, 1.244), (-1.254, 1.166), (-1.270, 1.084), (-1.276, 0.960)],
    [(-0.417, 1.416), (-0.404, 1.338), (-0.382, 1.195), (-0.364, 1.033), (-0.352, 0.925)],
    [(0.831, 1.015), (0.805, 1.004), (0.778, 0.995), (0.746, 0.992)],
)]
SEAMS_DECK = [[(-1.188, 0), (-1.184, 0.25), (-1.174, 0.52)]]
WINDOWS = [
    ([(0.693, 0.901, 0.012), (0.693, 0.965, 0.04), (0.624, 1.082, 0.06), (0.521, 1.174, 0.06), (0.396, 1.259, 0.06), (0.262, 1.324, 0.06), (0.100, 1.358, 0.06), (-0.100, 1.377, 0.06), (-0.355, 1.396, 0.016), (-0.342, 1.275, 0.02), (-0.314, 1.114, 0.02), (-0.295, 0.950, 0.006)],
     [[(0.671, 0.924, 0.01), (0.671, 0.968, 0.03), (0.608, 1.070, 0.05), (0.508, 1.156, 0.05), (0.436, 1.205, 0.004), (0.470, 0.934, 0.004)],
      [(0.392, 1.234, 0.004), (0.255, 1.303, 0.05), (0.095, 1.337, 0.05), (-0.105, 1.356, 0.05), (-0.333, 1.373, 0.012), (-0.322, 1.275, 0.02), (-0.293, 1.110, 0.02), (-0.276, 0.972, 0.006), (0.436, 0.936, 0.004)]]),
    ([(-0.437, 0.970, 0.006), (-0.448, 1.094, 0.02), (-0.463, 1.265, 0.02), (-0.482, 1.399, 0.016), (-0.705, 1.401, 0.06), (-0.911, 1.395, 0.06), (-1.013, 1.383, 0.05), (-1.074, 1.359, 0.04), (-1.124, 1.317, 0.04), (-1.171, 1.256, 0.04), (-1.210, 1.177, 0.04), (-1.232, 1.095, 0.04), (-1.244, 1.020, 0.03), (-1.243, 0.980, 0.008)],
     [[(-0.460, 0.991, 0.006), (-0.470, 1.094, 0.02), (-0.485, 1.260, 0.02), (-0.502, 1.377, 0.012), (-0.705, 1.380, 0.05), (-0.905, 1.374, 0.05), (-1.005, 1.361, 0.04), (-1.062, 1.337, 0.04), (-1.107, 1.300, 0.03), (-1.136, 1.266, 0.004), (-1.112, 0.996, 0.004)]]),
]


def arch(x, r, n):
    a = np.linspace(-0.45, np.pi + 0.45, n)
    return np.column_stack([body.s(x) - r * np.cos(a), TYRE + r * np.sin(a)])


ARCHES = (1.100, 0.327), (-1.239, 0.309)


def pane(front, rear, gap, n=7):
    """Glass between two cross lines (x in the middle, how far back it bends), `gap` in from the pillars."""
    def across(x, sweep):
        r = np.linspace(0, 1, n)
        x = x - sweep * r**2
        return np.column_stack([x, r * (body.rail(x[-1]) - gap)])
    a, b = across(*front), across(*rear)
    x = np.linspace(a[-1, 0], b[-1, 0], n + 1)[1:-1]
    return np.concatenate([a, np.column_stack([x, body.rail(x) - gap]), b[::-1]])


def turned(poly, k, n):
    a = 2 * np.pi * k / n
    return np.array(poly, float) @ [[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]]


# One of the eight openings of the Daewoo cap, in shares of its radius.
TEAR = np.array([(-0.555, 0.695), (-0.427, 0.790), (-0.258, 0.872), (-0.110, 0.905), (0.030, 0.862), (0.092, 0.735), (-0.200, 0.664)])


SCREEN = ((1.062, 0.213), (0.297, 0.036), 0.006), ((1.044, 0.214), (0.342, 0.046), 0.036)
BACK = ((-1.278, -0.010), (-1.630, -0.081), 0.004), ((-1.300, -0.004), (-1.606, -0.084), 0.042)
# The black tray between the bonnet and the glass, with its grille of small holes.
TRAY = np.array([(1.216, 0), (1.212, 0.10), (1.206, 0.18), (1.196, 0.27), (1.182, 0.35), (1.160, 0.43), (1.138, 0.470), (1.112, 0.498), (1.080, 0.526), (1.046, 0.556), (0.990, 0.576), (0.930, 0.594), (0.870, 0.612), (0.838, 0.620), (0.800, 0.590), (0.900, 0.40), (0.980, 0.20), (1.000, 0)])

# ---------- pictures ----------


class Sheet(Picture):
    """Measures only the pixels round a shape: a seam on a tile two thousand wide would take seconds each."""

    def round(self, points, margin, draw):
        x, y, w, h, (x0, y0, x1, y1) = self.tiles[self.at]
        px, py = (x1 - x0) / (w - 4), (y1 - y0) / (h - 4)
        p = (np.array(points, float)[:, :2] - [x0, y0]) / [px, py]
        reach = margin / px + 4
        i0, j0 = np.clip(np.floor(p.min(0) - reach), 0, [w - 6, h - 6]).astype(int)
        i1, j1 = (int(np.clip(v, a + 6, b)) for v, a, b in zip(np.ceil(p.max(0) + reach + 2), (i0, j0), (w, h)))
        name, self.at = self.at, 'part'
        self.tiles['part'] = (x + i0, y + j0, i1 - i0, j1 - j0, (x0 + i0 * px, y0 + j0 * py, x0 + (i1 - 4) * px, y0 + (j1 - 4) * py))
        draw()
        del self.tiles['part']
        self.at = name
        return self

    def fill(self, poly, colour, soft=0.0, **more):
        return self.round(poly, soft, lambda: Picture.fill(self, poly, colour, soft, **more))

    def line(self, points, width, colour, closed=False, soft=0.0, **more):
        return self.round(points, width + soft, lambda: Picture.line(self, points, width, colour, closed, soft, **more))


SEAM = '#131517'
coat = Sheet('coat', 2048, 1024)
coat.tile('wrap', 2048, 430, (0, 0.15, body.length, 0.15 + 426 * body.length / 2044))
DPM = 2044 / body.length
coat.tile('deck', 1640, 316, (-1.65, 0, -1.65 + 1636 / DPM, 312 / DPM)).tile('cabin', 1170, 276, (-1.56, 0.875, -1.56 + 1166 / DPM, 0.875 + 272 / DPM))
coat.at = 'wrap'
coat.shade(lambda s, z: 0.30 * np.clip((0.36 - z) / 0.2, 0, 1) ** 1.5, '#5a5c60')


def under(path, drop, wide, dark):
    """The shade below a pressed line: a white car shows its folds by it. It dies away at the ends."""
    for cut in range(5):
        coat.line(path[cut * 2:len(path) - cut * 2] - [0, drop], wide, '#7f848a', soft=wide, alpha=dark / 5)


for f in body.folds:
    q = np.linspace(max(f['path'][0, 0], 0) + 0.03, min(f['path'][-1, 0], body.length) - 0.03, 40)
    q = np.column_stack([q, np.interp(q, *f['path'].T)])
    under(q, f.get('shade', 0.008), 0.011, f.get('dark', 0.34))
    if f.get('ink'):
        coat.line(q - [0, 0.002], 0.0030, SEAM, alpha=f['ink'])


def shaded(poly, low, high, dark):
    """The shade inside a hollow, deepest under its upper edge."""
    p, _ = coat.grid()
    coat.blend(inside(poly, p) * np.clip((p[:, 1] - low) / (high - low), 0, 1) ** 1.3 * dark * np.clip((p[:, 0] - poly[:, 0].min()) / 0.10, 0, 1), '#3c4046')


coat.round(POCKET, 0, lambda: shaded(POCKET, 0.30, 0.40, 0.72)).round(RECESS, 0, lambda: shaded(RECESS, 0.76, 0.93, 0.50))
for x, z in HANDLES:
    coat.fill(circle(body.s(x), z, 0.100, 20, 0.054), '#a5a9ad', soft=0.03, alpha=0.8)
coat.fill(circle(*TURN, 0.044, 20, 0.042), '#9fa4a8', soft=0.010, alpha=0.45)
# The ledge across the rear bumper, and the five ribs under it.
ledge = np.array(N([(-1.735, 0, 0.383), (-1.712, 0.255, 0.384), (-1.689, 0.411, 0.388), (-1.670, 0.544, 0.392), (-1.642, 0.649, 0.398)]))
coat.line(ledge - [0, 0.010], 0.024, '#6b7076', soft=0.022, alpha=0.42)
valance = np.array(N([(-1.73, 0, 0.338), (-1.70, 0.30, 0.335), (-1.68, 0.47, 0.322), (-1.66, 0.56, 0.285)]))
coat.line(valance, 0.004, '#565b60', alpha=0.7).line(valance - [0, 0.014], 0.024, '#6b7076', soft=0.02, alpha=0.4)
for y in (0, 0.16, 0.32):
    x = body.length - y
    coat.fill(circle(x - 0.010, 0.296, 0.016, 16, 0.030), '#4d5257', soft=0.012, alpha=0.55).fill(circle(x, 0.298, 0.011, 16, 0.027), '#ffffff', soft=0.008)
for line in SEAMS_WRAP:
    coat.line(line, 0.0052, SEAM)
coat.line(circle(*N([(1.701, 0.411, 0.463)])[0], 0.026, 20, 0.0135), 0.0022, '#9a9ea2', closed=True)
coat.at = 'deck'
for line in SEAMS_DECK:
    coat.line(line, 0.0042, SEAM)
x = np.linspace(0.27, -1.25, 60)
coat.line(np.column_stack([x, body.rail(x) - 0.004]), 0.011, '#1c1e20')
coat.at = 'cabin'
for line in SEAMS_CABIN:
    coat.line(line, 0.0066, SEAM)
top = body.cabin_edges(x)[1]
coat.line(np.column_stack([x, top]), 0.006, '#1c1e20')


def worn(picture):
    """Fifteen summers in the street: dust from the road, bumpers rubbed at the corners, chips on the nose."""
    old = copy.deepcopy(picture)
    dice = np.random.default_rng(5)
    old.at = 'wrap'
    p, _ = old.grid()
    waves = sum(np.sin(p[:, 0] * a + b) * np.sin(p[:, 1] * c + d) for a, b, c, d in dice.uniform((8, 0, 10, 0), (60, 6, 70, 6), (9, 4))) / 9
    streak = np.interp(p[:, 0], np.linspace(0, body.length, 700), dice.uniform(0.4, 1, 700))
    behind = sum(np.exp(-(((p[:, 0] - body.s(x) - 0.42) / 0.22) ** 2) - ((p[:, 1] - 0.30) / 0.24) ** 2) for x, _ in ARCHES)
    old.blend(np.clip(np.clip((0.62 - p[:, 1]) / 0.42, 0, 1) ** 1.4 * (0.55 + 0.6 * waves) * streak + behind * 0.5 + 0.07 + 0.05 * waves, 0, 0.72), '#a4937a')
    for x, y, z in ((1.60, 0.60, 0.48), (1.45, 0.69, 0.42), (-1.65, 0.62, 0.50), (-1.56, 0.71, 0.46)):
        s, z = N([(x, y, z)])[0]
        for _ in range(14):
            a, b = dice.normal((s, z), (0.045, 0.016)), dice.normal((0.035, 0.001), (0.022, 0.003))
            old.line([a, a + b], 0.0026, '#6b6e70' if dice.random() < 0.5 else '#d8d3c9', soft=0.002, alpha=0.55)
    for _ in range(40):
        old.fill(circle(dice.uniform(0, 1.0), dice.uniform(0.40, 0.70), dice.uniform(0.0015, 0.004), 6), '#4b4a48')
    for name in ('deck', 'cabin'):
        old.at = name
        p, _ = old.grid()
        waves = sum(np.sin(p[:, 0] * a + b) * np.sin(p[:, 1] * c + d) for a, b, c, d in dice.uniform((8, 0, 10, 0), (60, 6, 70, 6), (9, 4))) / 9
        old.blend(np.clip(0.13 + 0.10 * waves, 0, 0.3), '#a4937a')
    return old


def dusty(picture):
    """Tyres, steel wheels and flaps of the same car."""
    old = copy.deepcopy(picture)
    for name, much in (('wall', 0.34), ('tread', 0.40), ('steel', 0.30), ('mat', 0.22), ('dark', 0.06)):
        old.at = name
        x, y, w, h, _ = old.tiles[name]
        old.blend(np.full(w * h, much), '#8d8070')
    return old


def halved(picture):
    """Half the size, for the copy seen from afar."""
    small = copy.copy(picture)
    small.name, small.w, small.h = picture.name + '-far', picture.w // 2, picture.h // 2
    small.px, small.finish = (a.reshape(small.h, 2, small.w, 2, -1).mean((1, 3)) for a in (picture.px, picture.finish))
    return small


def two_tone(picture):
    """The Best of the factory brochure: everything below the lower fold is sandy."""
    best = copy.deepcopy(picture)
    best.at = 'wrap'
    p, _ = best.grid()
    s, z = p.T
    line = np.interp(s, [0, body.s(1.42), body.s(1.30), body.s(0.72), body.s(-0.87), body.s(-1.36), body.s(-1.44), body.s(-1.60), body.length], [0.556, 0.556, 0.52, 0.459, 0.515, 0.58, 0.646, 0.655, 0.655])
    cover = np.clip((line - z) * DPM + 0.5, 0, 1).reshape(-1, 1)
    x, y, w, h, _ = best.tiles['wrap']
    part = best.px[y:y + h, x:x + w].reshape(-1, 3)
    best.px[y:y + h, x:x + w] = (part * (1 - cover + cover * rgb('#d2c3a2'))).reshape(h, w, 3)
    return best


atlas = Sheet('trim', 512, 512).swatches({
    'wall': ('#222426', 0.85, 0), 'dark': ('#08090a', 0.8, 0), 'black': ('#121315', 0.30, 0), 'mat': ('#1f2123', 0.72, 0), 'rubber': ('#17181a', 0.55, 0), 'chrome': ('#dfe4e7', 0.07, 1), 'gold': ('#d9a441', 0.2, 0.75),
    'rim': ('#dcdfe1', 0.28, 0.35), 'rimside': ('#63676b', 0.4, 0.5), 'capside': ('#e4e7e9', 0.30, 0.35), 'brake': ('#4b4e51', 0.4, 0.7), 'steel': ('#35383c', 0.55, 0.3), 'rust': ('#57483d', 0.7, 0.3),
    'inside': ('#34373b', 0.85, 0), 'seat': ('#77737d', 0.9, 0), 'orange': ('#e0801a', 0.15, 0), 'red': ('#8e0f12', 0.10, 0.1), 'claret': ('#2a0a0d', 0.15, 0.1), 'pipe': ('#77797b', 0.35, 0.8),
    'visor': ('#c3c9cd', 0.22, 0.6), 'farlamp': ('#8f9ba3', 0.15, 0.4), 'bulb': ('#fbfdff', 0.1, 0), 'glassmirror': ('#a9bac6', 0.04, 1), 'yellow': ('#f5b800', 0.35, 0)})
atlas.tile('tread', 48, 12, colour='#17181a', finish=(0.95, 0))
for x in (0.22, 0.42, 0.62, 0.82):
    atlas.line([(x - 0.02, 0), (x - 0.02, 1)], 0.05, '#050506')
flat = lambda name: atlas.uv(name)[0]
box = lambda poly, m=0.004: (*(poly.min(0) - m), *(poly.max(0) + m))
on = lambda name: lambda p: atlas.uv(name, p)

# The mirror behind the headlamp glass: places are (y, z) from its middle. Facets, and a grey belt below the bulb.
atlas.tile('mirror', 128, 128, (-0.13, -0.13, 0.13, 0.13), '#cbd3d8', (0.16, 0.6))
dice = np.random.default_rng(3)
for k, x in enumerate(np.arange(-0.125, 0.13, 0.0125)):
    for z0, z1 in ((0.0, 0.12), (-0.036, 0.0), (-0.12, -0.066)):
        atlas.line([(x, z0), (x + dice.uniform(-0.004, 0.004), z1)], 0.0055, ('#39434b', '#eef4f8', '#6e7b85')[(k + dice.integers(3)) % 3], soft=0.003, alpha=0.85)
atlas.fill([(-0.13, -0.066), (0.13, -0.066), (0.13, -0.036), (-0.13, -0.036)], '#7d868c', soft=0.004, alpha=0.8)
for z in np.arange(-0.064, -0.036, 0.0045):
    atlas.line([(-0.13, z), (0.13, z)], 0.0016, '#4a535a')
atlas.fill(circle(0, 0.012, 0.030, 20), '#2c3338', soft=0.004).fill(circle(0, 0.012, 0.020, 16), '#eef3f6', soft=0.006)
atlas.tile('capface', 128, 128, (-1.01, -1.01, 1.01, 1.01), '#b4b8bb', (0.38, 0.35))
for k in range(8):
    tear = turned(TEAR, k, 8)
    atlas.line(tear, 0.085, '#8f9498', closed=True, soft=0.05, alpha=0.7).line(tear, 0.045, '#f2f4f5', closed=True, soft=0.02)
atlas.line(circle(0, 0, 0.415, 40), 0.030, '#83888c', closed=True, soft=0.02).line(circle(0, 0, 0.440, 40), 0.018, '#e9ecee', closed=True, soft=0.015)
# The wall between the mirror and the glass: prisms again, u round the oval, v from the glass inwards.
atlas.tile('ribs', 128, 32, (0, 0, 28, 1), '#bcc5cb', (0.18, 0.55))
for k in range(56):
    atlas.line([(k * 0.5 + 0.2, 0), (k * 0.5 + 0.2 + dice.uniform(-0.2, 0.2), 1)], 0.24, ('#eef3f6', '#5a646b', '#9aa5ac', '#ffffff', '#39424a')[dice.integers(5)], soft=0.12, alpha=0.9)
atlas.fill([(0, 0), (28, 0), (28, 0.10), (0, 0.10)], '#6b757c', soft=0.05, alpha=0.7)
atlas.tile('blinker', 40, 40, box(BLINKER, 0.001), '#e4811c', (0.12, 0.2))
for x in np.arange(-0.036, 0.037, 0.006):
    atlas.line([TURN + [x, -0.04], TURN + [x, 0.04]], 0.0022, '#8a3d05', soft=0.002, alpha=0.8)
atlas.fill(circle(*(TURN + [0.006, 0.004]), 0.012, 14), '#ffc46a', soft=0.014, alpha=0.8)


def rings(name, base, dark, light):
    """A round lens: prisms in circles round a bright heart."""
    atlas.tile(name, 56, 56, (-1, -1, 1, 1), base, (0.12, 0.35))
    for k in range(3, 10):
        atlas.line(circle(0, 0, k / 10, 28), 0.035, dark, closed=True, soft=0.03, alpha=0.75)
    atlas.fill(circle(0.12, 0.10, 0.24, 16), light, soft=0.3, alpha=0.8)


rings('stoplight', '#b01016', '#5a0509', '#ff5a4e'), rings('amber', '#e07a16', '#9a4605', '#ffc070'), rings('reverse', '#ccd2d6', '#8b9399', '#ffffff')
atlas.at = 'stoplight'
atlas.fill(circle(*STOP[1](AMBER[0].mean(0)[None])[0], 0.43, 24, 0.47), '#0b0405', soft=0.04)
atlas.tile('house2', 72, 64, box(TAILLAMP), '#0f0a0b', (0.12, 0.1))
atlas.fill(rounded(N([(-1.639, 0.474, 0.829), (-1.620, 0.496, 0.908), (-1.594, 0.545, 0.944), (-1.630, 0.560, 0.829)]), 0.02), '#b0151a', soft=0.004)
atlas.tile('lensred', 88, 64, box(TAILLAMP), '#a50d14', (0.12, 0.3))
s0, s1 = TAILLAMP[:, 0].min(), TAILLAMP[:, 0].max()
for z in np.arange(0.84, 0.96, 0.006):
    atlas.line([(s0, z), (s1, z)], 0.0022, '#4a0508', soft=0.002, alpha=0.7)
atlas.line(TAILLAMP, 0.018, '#2d070a', closed=True, soft=0.003)
for q in MIRRORS:
    atlas.fill(circle(*q, 0.044, 22, 0.042), '#7a2026', soft=0.003).line(circle(*q, 0.044, 22, 0.042), 0.003, '#ff5a50', closed=True).fill(circle(*(q + [-0.008, 0.012]), 0.018, 14), '#ff8b80', soft=0.022, alpha=0.8)
atlas.tile('lensclear', 88, 40, box(CLEARS, 0.002), '#aeb6bb', (0.12, 0.7))
for k, x in enumerate(np.arange(CLEARS[:, 0].min(), CLEARS[:, 0].max(), 0.009)):
    atlas.line([(x, 0.74), (x + 0.004, 0.85)], 0.0038, ('#5b646a', '#f6fafc', '#838c92')[k * 7 % 3], soft=0.003, alpha=0.8)
for z in np.arange(0.755, 0.84, 0.011):
    atlas.line([(CLEARS[:, 0].min(), z), (CLEARS[:, 0].max(), z)], 0.003, '#3b4247', soft=0.003, alpha=0.6)
atlas.fill(circle(CLEARS[:, 0].min() + 0.17, 0.818, 0.016, 12), '#d98a4a', soft=0.02, alpha=0.6)

atlas.tile('honeycomb', 48, 48, (-0.045, -0.045, 0.045, 0.045), '#2a2c2f', (0.55, 0))
for row in range(-5, 6):
    for col in range(-5, 6):
        atlas.fill(circle(col * 0.0105 + (row % 2) * 0.0052, row * 0.0088, 0.0033, 8), '#030304')
atlas.tile('foglens', 48, 48, (-0.045, -0.045, 0.045, 0.045), '#c6ced3', (0.08, 0.8)).fill(circle(0, 0, 0.034, 20), '#8e979d', soft=0.01).fill(circle(0, 0.004, 0.015, 14), '#f6f9fa', soft=0.008)
for x in np.arange(-0.04, 0.045, 0.008):
    atlas.line([(x, -0.045), (x, 0.045)], 0.002, '#7d868c', alpha=0.7)
atlas.tile('vents', 256, 20, (0, 0, 0.52, 0.038), '#26282b', (0.6, 0))
for row in range(2):
    for col in range(43):
        atlas.fill(circle(col * 0.0122 + (row % 2) * 0.006, 0.011 + row * 0.0145, 0.0062, 8, 0.0068), '#7b8085').fill(circle(col * 0.0122 + (row % 2) * 0.006, 0.011 + row * 0.0145, 0.0042, 8, 0.0048), '#050606')
atlas.tile('handle', 72, 36, (-0.09, -0.045, 0.09, 0.045), '#15171a', (0.45, 0)).fill(circle(-0.004, -0.010, 0.066, 24, 0.024), '#050607', soft=0.012).line([(0.02, 0.003), (0.085, 0.003)], 0.003, '#4c5055')
# Seats of the factory: black cloth with bright patches, painted anew.
atlas.tile('cloth', 64, 64, (0, 0, 8, 8), '#17171a', (0.95, 0))
for col in range(8):
    for row in range(8):
        a, b, c = dice.uniform(-0.12, 0.12, 3)
        atlas.fill([(col + 0.20 + a, row + 0.24 + c), (col + 0.80 + a, row + 0.24 + b), (col + 0.82 + c, row + 0.78 + b), (col + 0.18, row + 0.78 + a)], ('#74783a', '#74434a', '#40597c', '#7d6540', '#554860')[dice.integers(5)], soft=0.1)
atlas.tile('checker', 128, 16, (0, 0, 16, 2), '#15171a', (0.4, 0))
for x in range(16):
    atlas.fill([(x, x % 2), (x + 1, x % 2), (x + 1, x % 2 + 1), (x, x % 2 + 1)], '#f5b800')
atlas.tile('sign', 128, 32, (0, 0, 4, 1), '#f5b800', (0.35, 0)).text('TAXI', 0.62, 0.2, 0.62, '#101214', bold=1.2)

plates = number_plates()

# Three tints of glass side by side: windows, the clear cover of the headlamps, the red one of the rear lamps.
# The left half is for windows alone: engine/people/variety.ts darkens it on some cars.
panes = Picture('panes', 64, 16)
panes.px[:, :32], panes.px[:, 32:48], panes.px[:, 48:] = rgb('#16211f'), rgb('#c9d6dd'), rgb('#4a0c10')
VEIL = np.repeat([0.48, 0.48, 0.10, 0.14], 16)[None].repeat(16, 0)
WINDOW, CLEAR, RUBY = ('Glass', (0.25, 0.5)), ('Glass', (0.625, 0.5)), ('Glass', (0.875, 0.5))


# ---------- wheels ----------

def disc(car, x, y, z, radius, dome, holes, look, inner, segments=28):
    """The outer face of a wheel, seen from the left with u to the right: a dished plate with real openings in it."""
    face = lambda q: np.column_stack([x - q[:, 0], y + dome(np.hypot(*q.T) / radius), z + q[:, 1]])
    car.sheet(face, circle(0, 0, radius, segments), holes, np.concatenate([circle(0, 0, radius * k, 10) for k in inner] + [[(0, 0)]]), look)


def cap(car, x, y, r):
    """A steel wheel under the plastic cap of the factory."""
    ring, h = tyre(car, x, y, r, 0.145, RIM, atlas, 25)
    R = 0.184
    car.grid('Rest', [ring(R * 1.012, h - 0.006), ring(R, h + 0.001)], flat('capside'), True, closed=(False, True), out=(x, y - 0.5, r))
    dome = lambda k: h + 0.010 - 0.009 * k**2.5
    disc(car, x, y, r, R, dome, [dict(poly=turned(TEAR * R, k, 8), look=('Rest', flat('dark')), depth=0.013, wall=('Rest', flat('capside')), gap=0.004) for k in range(8)], ('Rest', lambda q: atlas.uv('capface', q / R)), (0.45,), 28)


def bare(car, x, y, r):
    """The same steel wheel with its cap long lost."""
    ring, h = tyre(car, x, y, r, 0.145, RIM, atlas, 24)
    car.grid('Rest', [ring(0.183, h - 0.004), ring(0.177, h + 0.003), ring(0.167, h - 0.008)], flat('steel'), True, closed=(False, True), out=(x, y - 0.5, r))
    car.grid('Rest', [ring(0.167, h - 0.008), ring(0.152, h - 0.065)], flat('steel'), True, closed=(False, True), out=(x, y - 0.05, r), inward=True)
    behind = ring(0.153, h - 0.064)
    car.flat('Rest', [[p, q, (x, y + h - 0.064, r)] for p, q in zip(behind, np.roll(behind, -1, 0))], flat('dark'), True, (0, 1, 0))
    window = np.array([(-0.0105, 0.108), (-0.0125, 0.130), (0.0125, 0.130), (0.0105, 0.108)])
    dome = lambda k: h + np.interp(k, [0, 0.44, 0.52, 0.70, 0.95, 1], [-0.040, -0.040, -0.030, -0.024, -0.034, -0.040])
    disc(car, x, y, r, 0.146, dome, [dict(poly=turned(window, k, 12), look=('Rest', flat('dark')), gap=0.004) for k in range(12)], ('Rest', flat('steel')), (0.47, 0.70), 20)
    car.grid('Rest', [ring(0.024, h - 0.045)[::3], ring(0.023, h - 0.024)[::3], ring(0.0005, h - 0.017)[::3]], flat('rust'), True, closed=(False, True), out=(x, y, r))
    for k in range(4):
        a = np.pi / 4 + k * np.pi / 2
        car.plaque('Rest', circle(0, 0, 0.0095, 5), (x + 0.050 * math.cos(a), y + h - 0.040, r + 0.050 * math.sin(a)), (-1, 0, 0), (0, 0, 1), 0.016, flat('rust'), mirror=True)


# ---------- the car ----------

def joined(car):
    """Both halves of the body meet on the middle line: the light must not break there."""
    for p, n, m in zip(car.p, car.n, car.m):
        if len(m) and m[0] == 'Body':
            n[..., 1][np.abs(p[..., 1]) < 1e-6] = 0
            n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-12)
    return car


def assemble(trim='base', fine=True):
    """The whole car, or a light copy of the same shape for the middle distance. trim: base, best, old or taxi."""
    best = trim == 'best'
    car = Car()
    skin = lambda name: ('Body', lambda p: coat.uv(name, p))
    hole = lambda poly, look, **k: dict(poly=poly, look=look, **k)
    rest = lambda name: ('Rest', flat(name))
    glass = WINDOW if fine else rest('black')
    at = lambda q, out=0.0: body.wrap(q)[0] + car.normals(body.wrap, q)[0] * out
    spot = lambda x, y, z, out=0.0: at(np.array(N([(x, y, z)])), out)
    corner, side, stern = body.s(1.30), body.s(1.0), body.s(-1.30)
    step = lambda s: (0.055 if s < corner else 0.09 if s < side or s > stern else 0.17) if fine else (0.13 if s < side or s > stern else 0.4)
    wrap_edge, deck_edge, cabin_edge = body.outlines(step, 26 if fine else 10)
    arches = [arch(x, r, 30 if fine else 15) for x, r in ARCHES]

    if fine:
        lamps = [hole(HEADLAMP, None, gap=0.02), hole(BLINKER, None, gap=0.012)]
        if best:
            lamps += [hole(TAILLAMP, ('Rest', on('lensred')), depth=0.006, wall=rest('claret'), cover=RUBY), hole(CLEARS, ('Rest', on('lensclear')), depth=0.020, wall=rest('visor'), cover=CLEAR)]
        else:
            lamps.append(hole(TAILLAMP, ('Rest', on('house2')), depth=0.005, wall=rest('claret'), cover=RUBY))
            for name, (ring, place), depth, wall in (('stoplight', STOP, 0.020, 'red'), ('amber', AMBER, 0.009, 'claret'), ('reverse', REVERSE, 0.012, 'visor')):
                lamps.append(hole(ring, ('Rest', lambda p, name=name, place=place: atlas.uv(name, place(p))), depth=depth, wall=rest(wall), cover=CLEAR if name == 'reverse' else RUBY, gap=0.015))
        details = [
            hole(SLOT, skin('wrap'), depth=0.007), hole(GAP, rest('dark'), depth=0.03), hole(INTAKE, rest('dark'), depth=0.055, wall=rest('mat')), hole(POCKET, None), hole(RECESS, None), hole(STRIP, rest('rubber'), depth=-0.012, wall=rest('mat')),
            *[hole(circle(body.s(x), z, 0.0875, 14, 0.0415), ('Rest', lambda p, c=(body.s(x), z): atlas.uv('handle', (p - c) * [-1, 1])), depth=0.010, wall=rest('mat')) for x, z in HANDLES],
        ]
        # Columns under the points of the edges: even strips keep the highlights straight.
        columns = wrap_edge[1:np.argmax(wrap_edge[:, 0]), 0]
        rows = np.concatenate([lattice(columns[ok], z) for ok, z in (
            (columns < corner, (0.212, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.595, 0.63, 0.68, 0.73, 0.78)), ((columns >= corner) & (columns <= stern), (0.23, 0.34, 0.45, 0.56, 0.65, 0.72, 0.81, 0.865, 0.91, 0.95)),
            (columns > stern, (0.25, 0.29, 0.335, 0.365, 0.44, 0.495, 0.575, 0.70, 0.77, 0.83, 0.88, 0.92, 0.955)))])

        def along(line, lift=0.0):
            """A line over the wrap with its places under the same columns; where it is steep it keeps its own."""
            line = line[np.argsort(line[:, 0])]
            a, b = max(line[0, 0], 0.0), min(line[-1, 0], body.length)
            steep = line[np.abs(np.gradient(line[:, 1], line[:, 0])) > 0.6, 0]
            s = np.array(sorted([*columns, *steep]))
            s = s[(s > a + 0.012) & (s < b - 0.012)]
            s = np.concatenate([[a], s[np.diff(s, prepend=-1) > 0.012], [b]])
            return np.column_stack([s, np.interp(s, *line.T) + lift])
        creases = [along(line) for line in body.creases(0.015)]
        back = SEAMS_WRAP[7][SEAMS_WRAP[7][:, 1] > 0.61]
        rows = np.concatenate([rows, *[along(line, lift)[1:-1] for line, lift in ((SEAMS_WRAP[2], 0.001), (SEAMS_WRAP[2], -0.010), (SEAMS_WRAP[2], -0.024), (back, 0), (back, -0.016), (back, -0.040))]])
        creases.append(BONNET[0][9:])
    else:
        lamps = [hole(HEADLAMP[::2], rest('rubber')), hole(np.array(N(oval(0.86)))[::2], rest('farlamp')), hole(BLINKER[::2], rest('orange')), hole(TAILLAMP[::3], rest('red'))]
        details = [hole(np.array(N([(1.7, 0, 0.386), (1.707, 0.34, 0.386), (1.698, 0.28, 0.28), (1.7, 0, 0.27)])), rest('dark')), hole(np.array(N([(-1.67, 0, 0.950), (-1.641, 0.33, 0.94), (-1.645, 0.334, 0.910), (-1.67, 0, 0.912)])), rest('mat')),
                   *[hole(circle(body.s(x), z, 0.0875, 6, 0.0415), rest('mat')) for x, z in HANDLES]]
        rows, creases = lattice(np.arange(0.12, body.length - 0.10, 0.30), [0.40, 0.58, 0.72, 0.86]), ()
    if trim == 'taxi':
        n = 9 if fine else 4
        q = np.linspace(0.70, -0.86, n)
        band = np.array(S([(x, 0.625) for x in q] + [(x, 0.705) for x in q[::-1]]))
        lamps.append(hole(band, ('Rest', lambda p: atlas.uv('checker', np.column_stack([(p[:, 0] - band[0, 0]) / (band[n - 1, 0] - band[0, 0]) * 16, (p[:, 1] - 0.625) / 0.04])))))
    car.sheet(body.wrap, wrap_edge, [*[hole(a, None, gap=0.03) for a in arches], *lamps, *details], rows, skin('wrap'), creases=creases)

    n = 7 if fine else 4
    vents = lambda p: atlas.uv('vents', np.column_stack([p[:, 1], np.interp(p[:, 1], *TRAY[:10].T[::-1]) - p[:, 0]]))
    grid = np.concatenate([TRAY[:9] - [0.004, 0], TRAY[8::-1] - [0.040, 0]])
    glazing = [hole(TRAY, rest('mat')), hole(grid, ('Rest', vents), gap=0.004)] if fine else [hole(TRAY[[0, 3, 5, 7, 9, 12, 13, 14, 15, 17]], rest('mat'))]
    for a, b in (SCREEN, BACK):
        glazing += [hole(pane(*a, n), rest('black')), hole(pane(*b, n), glass, depth=0.005 * fine, wall=rest('black'))]
    car.sheet(body.deck, deck_edge, glazing, body.deck_points(np.arange(-1.60, 1.68, 0.082), (0.22, 0.44, 0.64, 0.81, 0.94)) if fine else body.deck_points(np.arange(-1.5, 1.7, 0.22), (0.45, 0.85)), skin('deck'))
    mm = 0.045 if fine else 0.2
    openings = [h for a, panels in WINDOWS for h in (hole(rounded(a, step=mm), rest('black')), *[hole(rounded(b, step=mm), glass, depth=0.008 * fine, wall=rest('black')) for b in panels])]
    if fine:
        sill = np.array([(0.690, 0.902), (0.236, 0.924), (-0.296, 0.947)]), np.array([(-0.440, 0.969), (-0.833, 0.976), (-1.110, 0.978)])
        openings += [hole(np.concatenate([a, a[::-1] + [0, 0.013]]), rest('chrome' if best else 'mat')) for a in sill]
    car.sheet(body.cabin, cabin_edge, openings, lattice(np.arange(-1.50, 0.80, 0.13 if fine else 0.4), [1.0, 1.1, 1.2, 1.3, 1.4] if fine else [1.2]), skin('cabin'), sign=-1)

    for (x, _), hub, cut, track in zip(ARCHES, (FRONT, REAR), arches, (0.6575, 0.640)):
        if fine:
            {'best': lambda: wheel(car, hub, track, TYRE, 0.145, RIM, atlas, 7, 0.115, 24), 'old': lambda: bare(car, hub, track, TYRE)}.get(trim, lambda: cap(car, hub, track, TYRE))()
        else:
            far_wheel(car, hub, track, TYRE, 0.145, RIM, atlas)
            rim = circle(hub, TYRE, TYRE, 10)
            car.flat('Rest', [[(*rim[0], 0), (*p, 0), (*q, 0)] for p, q in zip(rim[1:], rim[2:])] @ np.array([[1, 0, 0], [0, 0, 1], [0, 0, 0]]) + [0, track - 0.0725, 0], flat('dark'), True, (0, -1, 0))
        above = cut[cut[:, 1] > body.floor(cut[:, 0])]
        foot = lambda q: np.array([[q[0], body.floor(q[0])]])
        wheel_arch(car, body.wrap(np.concatenate([foot(above[0]), above, foot(above[-1])])), (hub, 0, TYRE), 0.46, flat('dark'))

    # Under the floor: nobody should see the sky through the car.
    s = np.linspace(0, body.length, 26 if fine else 12)
    low = body.wrap(np.column_stack([s, body.floor(s)])) + [0, 0, 0.012]
    low[:, 1] = np.where((np.abs(low[:, 0] - FRONT) < 0.36) | (np.abs(low[:, 0] - REAR) < 0.34), np.minimum(low[:, 1], 0.46), low[:, 1] - 0.01)
    car.grid('Rest', [low, low * [1, -1, 1]], flat('dark'), out=(0, 0, 3))

    # The gap round the bonnet.
    for line in BONNET:
        line = line if fine else line[::2]
        p, n = body.wrap(line), car.normals(body.wrap, line)
        side = np.cross(n, np.gradient(p, axis=0))
        side *= 0.0026 / np.linalg.norm(side, axis=1, keepdims=True)
        strip = np.stack([p - side, p + side], 1) + n[:, None] * 0.0015
        for (a, b), (c, d), k, m in zip(strip, strip[1:], n, n[1:]):
            car.add('Rest', [[a, b, d], [a, d, c]], [[k, k, m], [k, m, m]], flat('dark'), True)

    # Mirrors: a black egg on a stalk.
    sides = (6, 10) if fine else (4, 6)
    car.blob('Rest', (0.405, 0.776, 1.004), (0.128, 0.184, 0.142), flat('black'), 0.82, *sides, lambda p: p * np.column_stack([1 + 0 * p[:, 0], 1 - 1.0 * p[:, 0], 1 - 1.4 * p[:, 0]]) + np.column_stack([0 * p[:, 0], 0 * p[:, 0], p[:, 1] * 0.10]), True)
    car.rod('Rest', [(0.412, 0.752, 0.955), (0.432, 0.733, 0.905), (0.470, 0.713, 0.872), (0.525, 0.703, 0.861)], [0.031, 0.027, 0.031, 0.016], flat('black'), 6 if fine else 3, True)

    plate = lambda q: plates.uv(PLATES[0], q)
    frame = [(0, 0), (0.52, 0), (0.52, 0.112), (0, 0.112)]
    for where, right, up in ((np.array([1.7485, -0.26, 0.403]), (0, 1, 0), (0.0, 0, 1)), (np.array([-1.6735 if fine else -1.693, 0.26, 0.758]), (0, -1, 0), (0.055, 0, 1))):
        car.plaque('Rest', [(-0.008, -0.008), (0.528, -0.008), (0.528, 0.120), (-0.008, 0.120)], where - np.cross(right, up) * 0.025, right, up, 0.035, flat('black'))
        car.plaque('Plate', frame, where + np.cross(right, up) * 0.0115, right, up, 0, plate)
    slope = lambda x: (lambda a, b: (b - a) / np.linalg.norm(b - a))(*body.deck(np.array([[x + 0.02, 0], [x - 0.02, 0]])))
    bowtie(car, atlas, body.deck(np.array([[1.662, 0]]))[0] - np.cross([0, 1, 0], slope(1.662)) * 0.006, (0, 1, 0), slope(1.662), 0.112)
    if trim == 'taxi':
        top = body.deck(np.array([[0.06, 0]]))[0]
        for turn in (1, -1):
            car.plaque('Rest', [(-0.17, 0), (0.17, 0), (0.150, 0.092), (-0.150, 0.092)], top + [turn * 0.045, 0, -0.004], (0, turn, 0), (-turn * 0.24, 0, 0.97), 0, lambda q: atlas.uv('sign', np.column_stack([(q[:, 0] + 0.17) / 0.085, q[:, 1] / 0.092])))
        a, b = [top + [k * 0.045, y * 0.17, -0.004] for y in (1, -1) for k in (1, -1)], [top + [k * 0.023, y * 0.150, 0.085] for y in (1, -1) for k in (1, -1)]
        for y, i in ((1, 0), (-1, 2)):
            car.flat('Rest', [[a[i], a[i + 1], b[i + 1]], [a[i], b[i + 1], b[i]]], flat('yellow'), towards=(0, y, 0.2))
        car.flat('Rest', [[b[0], b[1], b[3]], [b[0], b[3], b[2]]], flat('yellow'), towards=(0, 0, 1))
    if not fine:
        return joined(car)

    # Hollows in the bumper and round the rear plate: the same surface pushed in, with a step at its edge.
    def hollow(poly, dent, points, open_end=False):
        fn = lambda q: body.wrap(q) - car.normals(body.wrap, q) * dent(q)[:, None]
        car.sheet(fn, poly, [], points, skin('wrap'))
        a, b, heart = body.wrap(poly), fn(poly), body.wrap(poly.mean(0)[None])[0]
        for i in range(len(poly)):
            j = (i + 1) % len(poly)
            if open_end and abs(a[i][1]) < 1e-6 and abs(a[j][1]) < 1e-6:
                continue
            car.flat('Body', [[a[i], a[j], b[j]], [a[i], b[j], b[i]]], coat.uv('wrap', poly[[i]])[0], True, heart - (a[i] + a[j]) / 2)
    s0, s1 = POCKET[:, 0].min(), POCKET[:, 0].max()
    floor = lambda s: np.interp(s, [s0, s0 + 0.08, s0 + 0.17, s1 - 0.03, s1], [0.258, 0.263, 0.270, 0.284, 0.310])
    ramp = lambda s: np.interp(s, [s0, s0 + 0.08, s0 + 0.15, s1], [0.050, 0.045, 0.016, 0.012])

    def scoop(q):
        t = np.clip((q[:, 1] - floor(q[:, 0])) / ramp(q[:, 0]), 0, 1)
        return np.interp(q[:, 0], [s0, s0 + 0.05, s0 + 0.16, s1 - 0.03, s1], [0, 0.009, 0.034, 0.034, 0.016]) * t * t * (3 - 2 * t)
    hollow(POCKET, scoop, lattice(np.linspace(s0, s1, 12), [0.272, 0.286, 0.300, 0.33, 0.36, 0.38]))
    hollow(RECESS, lambda q: 0.007 + 0.016 * np.clip((q[:, 1] - 0.745) / 0.165, 0, 1), lattice(np.linspace(RECESS[:, 0].min(), body.length, 5), [0.79, 0.84, 0.88]), True)
    ahead = np.array([0.965, 0.262, 0])
    turn = np.array([-ahead[1], ahead[0], 0])
    car.plaque('Rest', circle(0, 0, 0.043, 18), FOG - ahead * 0.008 + [0, 0, 0.003], turn, (0, 0, 1), 0.012, lambda q: atlas.uv('foglens' if best else 'honeycomb', q), flat('mat'), True)
    # Blades of the lower grille.
    for z, wide in ((0.363, 0.322), (0.332, 0.308), (0.301, 0.285)):
        s = np.array([q[0] for q in N([(1.70, y, z) for y in np.linspace(0.001, wide, 5)])])
        edge = lambda dz, dn: body.wrap(np.column_stack([s, 0 * s + z + dz])) - car.normals(body.wrap, np.column_stack([s, 0 * s + z + dz])) * dn
        car.grid('Rest', [edge(0.006, 0.050), edge(0.005, 0.016), edge(-0.005, 0.013), edge(-0.007, 0.050)], flat('mat'), True, out=(0, 0, z))

    # Headlamp: rubber round it, a bright mirror deep inside with the bulb, a grey visor above, and a bulging clear glass.
    skinned = body.wrap(HEADLAMP)
    car.grid('Rest', [skinned, oval(0.990, 0.005), oval(0.960, 0.004)], flat('rubber'), True, out=LAMP - LOOK * 0.3, closed=(False, True))
    car.grid('Rest', [oval(0.960, 0.003), oval(0.925, 0.001)], flat('visor'), True, out=LAMP - LOOK * 0.3, closed=(False, True))
    heart = np.array([1.405, 0.497, 0.722])
    deep = lambda q: np.column_stack([heart[0] - 0.055 + ((q[:, 1] - heart[1]) ** 2 + (q[:, 2] - heart[2]) ** 2) / 0.115, q[:, 1], q[:, 2]])
    back = [deep(LAMP + (oval(0.90) - LAMP) * k) for k in (1, 0.62, 0.20)]
    for a, b in zip(back, back[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            t = np.array([[a[i], a[j], b[j]], [a[i], b[j], b[i]]])
            grow = lambda p: np.stack([0 * p[..., 0] + 1, -2 * (p[..., 1] - heart[1]) / 0.115, -2 * (p[..., 2] - heart[2]) / 0.115], -1)
            nn = grow(t)
            car.add('Rest', t, nn / np.linalg.norm(nn, axis=2, keepdims=True), atlas.uv('mirror', (t.reshape(-1, 3) - heart)[:, 1:]).reshape(-1, 3, 2), True)
    car.flat('Rest', [[back[-1][i], back[-1][(i + 1) % 28], back[-1].mean(0)] for i in range(28)], atlas.uv('mirror', [[0, 0.012]])[0], True, (1, 0, 0))
    mouth, out = oval(0.925, 0.001), lambda p: (LAMP - p) / np.linalg.norm(LAMP - p)
    for i in range(28):
        j = (i + 1) % 28
        t = np.array([[mouth[i], mouth[j], back[0][j]], [mouth[i], back[0][j], back[0][i]]])
        car.add('Rest', t, np.array([[out(p) for p in q] for q in t]), atlas.uv('ribs', [[i, 0], [i + 1, 0], [i + 1, 1], [i, 0], [i + 1, 1], [i, 1]]).reshape(2, 3, 2), True)
    car.blob('Rest', heart + [-0.012, 0, 0.006], (0.070, 0.034, 0.034), flat('bulb'), 0.8, 4, 7, None, True)
    t = np.linspace(-1, 1, 9)[:, None]
    brow = lambda low, lift: LAMP + np.array([-0.176, 0.984, 0]) * 0.092 * t + np.array([-0.658, -0.118, 0.743]) * (0.076 - 0.034 * t**2 - low) + lift * LOOK
    car.grid('Rest', [brow(0, -0.005), brow(0.016, -0.004)], flat('visor'), True, out=LAMP - LOOK * 0.2)
    dome = [oval(k, 0.003 + 0.020 * (1 - k * k)) for k in (0.945, 0.66, 0.24)]
    car.grid(CLEAR[0], dome, CLEAR[1], True, out=LAMP - LOOK * 0.4, closed=(False, True))
    car.flat(CLEAR[0], [[dome[-1][i], dome[-1][(i + 4) % 28], dome[-1].mean(0) + LOOK * 0.0003] for i in range(0, 28, 4)], CLEAR[1], True, LOOK)
    # Round orange indicator.
    n = car.normals(body.wrap, TURN[None])[0]
    puff = [body.wrap(TURN + (BLINKER - TURN) * k) + n * lift for k, lift in ((1.0, -0.002), (0.90, 0.007), (0.02, 0.011))]
    lens = np.array([atlas.uv('blinker', TURN + (BLINKER - TURN) * k) for k in (1.0, 0.90, 0.02)])
    for a, b, ua, ub in zip(puff, puff[1:], lens, lens[1:]):
        for i in range(14):
            j = (i + 1) % 14
            t = np.array([[a[i], a[j], b[j]], [a[i], b[j], b[i]]])
            car.add('Rest', t, (lambda v: v / np.linalg.norm(v, axis=2, keepdims=True))(t - (puff[-1].mean(0) - n * 0.06)), np.array([[ua[i], ua[j], ub[j]], [ua[i], ub[j], ub[i]]]), True)
    car.flat('Rest', [[puff[-1][i], puff[-1][(i + 2) % 14], puff[-1].mean(0)] for i in range(0, 14, 2)], lens[-1][0], True, n)

    # Inside of the pillars.
    car.sheet(lambda q: body.cabin(q) - [0, 0.024, 0.016], body.outlines(lambda s: 0.25, 14)[2], [hole(rounded(b, step=0.2), None) for _, panels in WINDOWS for b in panels], np.zeros((0, 2)), rest('inside'), towards=(0, -1, 0))

    # Cabin: seen through the glass, so blocks will do.
    s = np.linspace(body.s(0.76), body.s(-1.50), 9)
    top = body.wrap(np.column_stack([s, body.top(s) - 0.006])) - [0, 0.010, 0]
    foot = np.interp(top[:, 0], [-0.95, -0.70], [0.60, 0.36])  # over the rear wheels the floor of the boot is higher
    inner = np.array([top, np.column_stack([top[:, 0], top[:, 1] * 0.93, foot])])
    car.grid('Rest', inner, flat('inside'), True, out=(-0.3, 5, 0.8))
    car.grid('Rest', [inner[1], inner[1] * [1, -1, 1]], flat('inside'), out=(0, 0, -9))
    x = np.linspace(0.29, -1.24, 6)
    car.grid('Rest', [np.column_stack([x, 0 * x + y, body.deck(np.column_stack([x, 0 * x + y]))[:, 2] - 0.03]) for y in (-0.49, -0.25, 0.25, 0.49)], flat('seat'), out=(-0.4, 0, 9))

    def below(x, bend, y):
        x = x - bend * (y / 0.6) ** 2
        return x, y, body.deck(np.array([[x, y]]))[0, 2] - 0.022
    across = np.linspace(-0.61, 0.61, 7)
    car.grid('Rest', [[below(1.055, 0.20, y), (0.80 - 0.10 * (y / 0.6) ** 2, y, 0.965), (0.62, y, 0.955), (0.57, y, 0.70), (0.60, y, 0.36)] for y in across], flat('inside'), out=(1.0, 0, 0.4))
    car.grid('Rest', [[(-1.16, y, 0.36), (-1.19, y, 0.93), below(-1.622, -0.08, y * 0.95)] for y in across], flat('inside'), out=(-1.45, 0, 0.3))
    car.blob('Rest', (0.66, 0.33, 0.985), (0.19, 0.36, 0.10), flat('inside'), 0.7, 4, 8)  # the hood over the dials
    def cushion(x, y, z, deep, wide, tall, lean, shape, mirror):
        """A soft block with a round top, leaning back; `shape` is (share of the height, share of the width)."""
        a = np.linspace(0, 2 * np.pi, 8, endpoint=False) + np.pi / 8
        edge = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.6 * deep / 2, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.6 * wide / 2, 0 * a], -1)
        rows = np.array([edge * [k, k, 0] + [x - t * tall * lean, y, z + t * tall] for t, k in shape])
        car.grid('Rest', rows, flat('seat'), mirror, out=(x - tall * lean / 2, y, z + tall / 2), closed=(False, True))
        car.flat('Rest', [[rows[-1][i], rows[-1][(i + 1) % 8], rows[-1].mean(0)] for i in range(8)], flat('seat'), mirror, (0, 0, 1))
    back = (0, 1), (0.78, 1), (0.94, 0.86), (1, 0.55)
    head = (0, 0.70), (0.14, 1), (0.78, 1), (1, 0.62)
    cushion(-0.02, 0.31, 0.44, 0.15, 0.45, 0.66, 0.28, back, True), cushion(-0.235, 0.31, 1.115, 0.09, 0.25, 0.165, 0.12, head, True), cushion(-0.90, 0, 0.44, 0.15, 1.10, 0.52, 0.30, back, False)
    for x, y, wide, tall, flip in ((-0.02, 0.31, 0.34, 0.52, True), (-0.90, 0.29, 0.40, 0.42, True)):
        cloth = lambda y, t: (x + 0.079 - t * (0.28 if flip and x > -0.5 else 0.30), y, 0.44 + t)
        quad = [cloth(y - wide / 2, 0.06), cloth(y + wide / 2, 0.06), cloth(y + wide / 2, tall), cloth(y - wide / 2, tall)]
        car.flat('Rest', [quad[:3], [quad[0], quad[2], quad[3]]], atlas.uv('cloth', [[0, 0], [7, 0], [7, 8], [0, 0], [7, 8], [0, 8]]).reshape(2, 3, 2), True, (1, 0, 0.3))
    a = np.linspace(0, 2 * np.pi, 13)
    car.rod('Rest', np.column_stack([0.43 + 0.085 * np.sin(a), 0.33 + 0.178 * np.cos(a), 0.945 + 0.157 * np.sin(a)]), 0.013, flat('black'), 3)
    car.rod('Rest', [(0.43, 0.16, 0.945), (0.455, 0.33, 0.935), (0.43, 0.50, 0.945)], 0.020, flat('black'), 3)
    car.blob('Rest', body.deck(np.array([[0.37, 0]]))[0] - [0.05, 0, 0.085], (0.035, 0.20, 0.058), flat('black'), 0.6, 4, 8)
    car.blob('Rest', (-1.525, 0, 1.035), (0.06, 0.15, 0.055), flat('black'), 0.6, 4, 8), car.blob('Rest', (-1.552, 0, 1.040), (0.03, 0.10, 0.032), flat('red'), 0.6, 4, 8)

    car.plaque('Rest', circle(0, 0, 0.066, 14, 0.050), (0.343, 0.779, 1.005), (0, -1, 0), (0, 0, 1), 0.001, flat('glassmirror'), mirror=True)
    for x, z in HANDLES:
        car.blob('Rest', at(np.array([[body.s(x) + 0.022, z + 0.013]]), -0.007), (0.105, 0.012, 0.022), flat('black'), 0.6, 3, 8, None, True)
    car.blob('Rest', spot(0.853, 0.708, 0.806, 0.002), (0.060, 0.018, 0.034), flat('orange'), 0.95, 4, 9, None, True)
    lid = rounded(N([(-1.420, 0.719, 0.840), (-1.268, 0.725, 0.840), (-1.274, 0.735, 0.700), (-1.412, 0.728, 0.700)]), 0.034, 0.03)
    car.rod('Rest', (body.wrap(lid) + car.normals(body.wrap, lid) * 0.0006)[[*range(len(lid)), 0]] * [1, -1, 1], 0.0019, flat('mat'), 3)

    def letters(words, y0, y1, z, height, look):
        """Metal letters on the tailgate, seen from behind: from y0 towards y1."""
        place = lambda y, z, out=0.0: spot(-1.64, abs(y), z, out) * [1, np.sign(y), 1]
        p, q, middle = place(y0, z, 0.003), place(y1, z, 0.003), (y0 + y1) / 2
        right, up = (q - p) / np.linalg.norm(q - p), place(middle, z + 0.012) - place(middle, z)
        car.words('Rest', words, p, right, up / np.linalg.norm(up), height, flat(look))
    letters('CHEVROLET', -0.345, -0.50, 0.931, 0.0165, 'chrome'), letters('Matiz', 0.515, 0.36, 0.931, 0.024, 'chrome')
    for turn in (1, -1):
        p = body.wrap(np.array(S([(0.870, 0.640), (0.770, 0.640)]))) * [1, turn, 1] + [0, turn * 0.002, 0]
        a, b = p if turn > 0 else p[::-1]
        car.words('Rest', 'Best' if best else 'MX', a if turn > 0 else a, (b - a) / np.linalg.norm(b - a), (0, 0, 1), 0.026, flat('black'))
    q = np.array(N([(-1.69, 0.416, 0.296)]))
    out = car.normals(body.wrap, q)[0]
    right = np.array([out[1], -out[0], 0]) / np.hypot(*out[:2])
    car.plaque('Rest', circle(0, 0, 0.040, 12, 0.030), at(q, 0.0015) - [0, 0, 0.006], right, np.cross(out, right), 0, flat('dark'))
    car.rod('Rest', [(-1.60, 0.416, 0.288), (-1.704, 0.416, 0.288)], 0.021, flat('pipe'), 7)
    car.plaque('Rest', circle(0, 0, 0.018, 7), (-1.7035, 0.416, 0.288), (0, -1, 0), (0, 0, 1), 0, flat('dark'))
    car.plaque('Rest', circle(0, 0, 0.011, 8), spot(-1.67, 0, 0.932, 0.013), (0, -1, 0), (0.1, 0, 0.995), 0.002, flat('chrome'))
    roof = body.deck(np.array([[0.245, 0]]))[0]
    car.rod('Rest', [roof - [0, 0, 0.004], roof + [-0.012, 0, 0.026], roof + [-0.365, 0, 0.265]], [0.020, 0.008, 0.0022], flat('black'), 5)
    over = lambda pts, lift: body.deck(np.array(pts, float)) + [0, 0, lift]
    for pivot, elbow, tip, end in (((1.085, 0.140), (1.030, 0.02), (0.985, -0.18), (0.868, -0.545)), ((1.095, -0.250), (1.045, -0.10), (1.010, 0.02), (0.955, 0.40))):
        car.rod('Rest', np.concatenate([over([pivot], 0.010), over([elbow], 0.020), over([tip], 0.016)]), [0.011, 0.008, 0.006], flat('black'), 4)
        car.rod('Rest', over(np.linspace((np.array(elbow) * 0.6 + np.array(tip) * 0.4), end, 4), 0.010), 0.007, flat('black'), 3)
    car.blob('Rest', spot(-1.64, 0.112, 0.984, 0.012), (0.036, 0.046, 0.036), flat('black'), 0.7, 3, 7)
    car.rod('Rest', [spot(-1.64, 0.112, 0.984, 0.026), body.deck(np.array([[-1.583, -0.15]]))[0] + [-0.026, 0, 0.012], body.deck(np.array([[-1.552, -0.40]]))[0] + [-0.018, 0, 0.010]], [0.011, 0.010, 0.006], flat('black'), 4)
    for line, y0, y1 in (([(-1.494, 0.422), (-1.543, 0.345), (-1.574, 0.268), (-1.574, 0.232), (-1.553, 0.196)], 0.722, 0.530), ([(0.800, 0.360), (0.778, 0.290), (0.756, 0.210), (0.756, 0.140)], 0.700, 0.560)):
        car.grid('Rest', [[(x + 0.011, y0, z), (x - 0.011, y0, z), (x - 0.011, y1, z), (x + 0.011, y1, z)] for x, z in line], flat('mat'), True, closed=(False, True))
    if best:
        # Rails along the roof.
        y = 0.487
        rail = [body.deck(np.array([[0.150, y]]))[0], (0.060, y, 1.482), (-0.02, y, 1.502), (-0.42, y, 1.515), (-0.86, y, 1.507), (-0.95, y, 1.480), body.deck(np.array([[-1.105, y]]))[0]]
        car.rod('Rest', rail, [0.022, 0.018, 0.014, 0.013, 0.014, 0.020, 0.022], flat('rubber'), 5, True)
    return joined(car)


# ---------- out ----------

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clear()
    coats = {'base': coat, 'best': two_tone(coat), 'old': worn(coat)}
    paints = {k: v.image() for k, v in coats.items()}
    shared = {'Glass': dict(image=panes.image(alpha=VEIL), rough=0.04, alpha=0.5), 'Rest': dict(image=atlas.image(), finish=atlas.image(finish=True)), 'Plate': dict(image=plates.image(), rough=0.35)}
    light, dust = halved(coat).image(), dict(image=dusty(atlas).image(), finish=shared['Rest']['finish'])

    def make(trim, fine, name):
        """The materials keep their names, only the pictures of these two change."""
        for key in ('Body', 'Rest'):
            if key in bpy.data.materials:
                bpy.data.materials.remove(bpy.data.materials[key])
        materials = {'Body': dict(image=paints.get(trim, paints['base']) if fine else light, rough=0.36, metal=0.0, coat=0.7), **shared}
        if trim == 'old':
            materials['Rest'] = dust
        return assemble(trim, fine).build(materials, name)
    # For OWN in engine/models/models.ts: where the lamps shine, and the third brake light.
    turn = lambda p: [[round(float(v), 3) for v in (x, z, y)] for x, y, z in p]
    print('OWN front', [turn(oval(0.88, 0.024, 12))], 'tail', [lit(body, STOP[0][::2], 0.006)], 'tail of best', [lit(body, TAILLAMP[TAILLAMP[:, 1] > 0.842][::2], 0.006)], 'third', [-1.57, 1.04])
    if args[0] != '-':
        for trim, name in (('base', 'matiz'), ('best', 'matiz-best'), ('old', 'matiz-old'), ('taxi', 'matiz-taxi')):
            for fine in (False, True) if trim in ('base', 'taxi') else (True,):
                car = make(trim, fine, name)
                file = os.path.join(args[0], f'{name}.glb' if fine else f'{name}-far.glb')
                export(file)
                assert len(car.data.polygons) <= (14000 if fine else 3000) and os.path.getsize(file) <= (600 if fine else 150) * 1024, f'{name}: too heavy for the game'
                bpy.data.objects.remove(car)
    if len(args) > 1:
        make(args[3] if len(args) > 3 else 'base', True, 'shown')
        render(args[1], views={k: v for k, v in VIEWS.items() if len(args) < 3 or k in args[2].split(',')}, body=args[4] if len(args) > 4 else '#f4f4f2')
