"""
Chevrolet Cobalt, the car made in Asaka since 2012 with its own first face: the Brazilian one of 2016 was never built there.
blender --background --python-exit-code 1 --python tools/blender/cobalt.py -- frontend/public/models/cars [folder for pictures] [views] [trim] [colour]
Sizes: 4.479 x 1.735 x 1.514, wheelbase 2.620, track 1.504 / 1.509, overhangs 0.906 / 0.954, tyres 195/65 R15.
Trims: base (wheel caps, black strip under the windows), rich (alloys, chrome strip, black posts between the doors) and a taxi.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car_kit import *  # noqa: E402,F403

FRONT, REAR, TYRE, RIM = 1.3335, -1.2865, 0.317, 0.206

body = Body(
    plan=[(2.24, 0), (2.232, 0.25), (2.196, 0.48), (2.105, 0.66), (1.955, 0.785), (1.73, 0.847), (1.40, 0.865), (1.0, 0.8675), (0, 0.8675), (-1.0, 0.8675),
          (-1.45, 0.862), (-1.80, 0.838), (-2.03, 0.775), (-2.16, 0.64), (-2.215, 0.42), (-2.236, 0.2), (-2.24, 0)],
    sections={
        ('front', 0): [(0, 0.075), (0.12, 0.022), (0.3, 0.0), (0.46, 0.006), (0.6, 0.026), (0.75, 0.044), (0.88, 0.067), (0.95, 0.092), (1, 0.14)],
        ('front', 0.5): [(0, 0.075), (0.12, 0.022), (0.3, 0.0), (0.46, 0.006), (0.6, 0.025), (0.75, 0.046), (0.88, 0.076), (0.95, 0.105), (1, 0.152)],
        1.85: [(0, 0.07), (0.12, 0.022), (0.3, 0.0), (0.46, 0.004), (0.6, 0.015), (0.75, 0.036), (0.88, 0.075), (0.95, 0.11), (1, 0.16)],
        1.35: [(0, 0.03), (0.2, 0.012), (0.4, 0.0), (0.6, 0.0), (0.75, 0.012), (0.88, 0.045), (0.95, 0.075), (1, 0.122)],
        0.85: [(0, 0.075), (0.1, 0.05), (0.2, 0.03), (0.35, 0.014), (0.5, 0.005), (0.65, 0.0), (0.8, 0.012), (0.9, 0.038), (0.95, 0.056), (1, 0.084)],
        0.45: [(0, 0.075), (0.1, 0.05), (0.2, 0.03), (0.35, 0.014), (0.5, 0.005), (0.65, 0.0), (0.8, 0.009), (0.9, 0.024), (0.95, 0.035), (1, 0.048)],
        -0.8: [(0, 0.075), (0.1, 0.05), (0.2, 0.03), (0.35, 0.014), (0.5, 0.004), (0.65, 0.0), (0.8, 0.009), (0.9, 0.024), (0.95, 0.036), (1, 0.050)],
        -1.3: [(0, 0.03), (0.2, 0.012), (0.4, 0.0), (0.65, 0.0), (0.8, 0.012), (0.9, 0.034), (0.95, 0.050), (1, 0.069)],
        -1.75: [(0, 0.035), (0.15, 0.01), (0.3, 0.0), (0.45, 0.002), (0.65, 0.01), (0.8, 0.032), (0.9, 0.065), (0.95, 0.09), (1, 0.125)],
        ('rear', 0.72): [(0, 0.115), (0.12, 0.048), (0.28, 0.0), (0.4, 0.008), (0.5, 0.03), (0.65, 0.045), (0.8, 0.062), (0.9, 0.085), (0.95, 0.105), (1, 0.14)],
        ('rear', 0.4): [(0, 0.06), (0.12, 0.022), (0.28, 0.0), (0.38, 0.006), (0.46, 0.035), (0.6, 0.048), (0.8, 0.06), (0.9, 0.072), (0.96, 0.082), (1, 0.105)],
        ('rear', 0): [(0, 0.06), (0.12, 0.022), (0.28, 0.0), (0.38, 0.006), (0.46, 0.035), (0.6, 0.048), (0.8, 0.06), (0.9, 0.07), (0.96, 0.078), (1, 0.098)],
    },
    bottom=[(-2.24, 0.345), (-2.1, 0.34), (-1.9, 0.305), (-1.62, 0.28), (-0.9, 0.222), (0.9, 0.215), (1.7, 0.21), (2.05, 0.215), (2.17, 0.245), (2.24, 0.265)],
    spine=[(-2.3, 1.12), (-2.14, 1.135), (-1.95, 1.15), (-1.80, 1.163), (-1.71, 1.185), (-1.60, 1.232), (-1.40, 1.332), (-1.20, 1.415), (-1.0, 1.466), (-0.7, 1.501), (-0.35, 1.514), (0, 1.504),
           (0.25, 1.477), (0.42, 1.44), (0.60, 1.365), (0.85, 1.225), (1.08, 1.085), (1.18, 1.045), (1.26, 1.032), (1.45, 1.014), (1.7, 0.982), (1.9, 0.944), (2.03, 0.905), (2.10, 0.874), (2.2, 0.81)],
    crown=[(-2.2, 0.02), (-1.9, 0.045), (-1.6, 0.055), (-1.2, 0.06), (-0.3, 0.062), (0.3, 0.06), (0.8, 0.05), (1.1, 0.055), (1.5, 0.076), (1.8, 0.068), (2.0, 0.04), (2.1, 0.02)],
    sweep=[(-2.2, 0), (-1.8, -0.1), (-1.2, -0.08), (-0.6, 0), (0, 0.02), (0.4, 0.07), (1.0, 0.25), (1.35, 0.13), (1.7, 0.0), (2.1, 0)],
    rail=[(0.98, 0), (0.70, 0.704), (0.40, 0.668), (0, 0.650), (-0.5, 0.642), (-0.95, 0.646), (-1.35, 0.668), (-1.66, 0.692), (-1.86, 0)],
    belt=[(0.78, 1.0), (0.55, 1.005), (0, 1.025), (-0.6, 1.053), (-1.1, 1.085), (-1.45, 1.105)],
    folds=[
        dict(line=[(0.92, 0.520), (-0.17, 0.553), (-1.03, 0.600)], out=[(-0.085, 0), (-0.035, -0.009), (-0.016, -0.011), (0, 0.006), (0.03, 0.004), (0.08, 0)], fade=0.07),
        dict(line=[(0.92, 0.354), (-0.17, 0.386), (-0.88, 0.405)], out=[(-0.09, -0.008), (0, 0.012), (0.04, -0.0005)], fade=0.05),
        dict(line=[(1.45, 0.86), (0.6, 0.915), (-1.1, 0.965), (-1.80, 0.985)], out=[(-0.16, 0), (0, 0.012), (0.045, 0)], fade=0.3),
        *[dict(ring=(x, 0.321), out=[(0.384, 0.015), (0.396, 0.003), (0.47, 0)]) for x in (FRONT, REAR)],
        dict(line=[(('front', 0), 0.560), (('front', 0.5), 0.568), (('front', 0.72), 0.574), (1.90, 0.582)], out=[(-0.16, 0), (-0.014, 0.017), (0, -0.003), (0.06, 0)], fade=0.12),
        dict(line=[(1.90, 0.470), (1.735, 0.486)], out=[(-0.03, 0), (-0.007, -0.010), (0, 0.006), (0.03, 0)], fade=0.06),
        dict(line=[(1.88, 0.322), (1.73, 0.328)], out=[(-0.03, 0), (0, 0.007), (0.010, -0.009), (0.04, 0)], fade=0.06),
        dict(line=[(('front', 0), 0.305), (('front', 0.45), 0.300), (('front', 0.72), 0.262)], out=[(-0.07, -0.030), (0, 0.003), (0.05, 0)], fade=0.2),
        dict(line=[(-1.64, 0.652), (('rear', 0.70), 0.655), (('rear', 0.49), 0.650)], out=[(-0.13, 0), (-0.012, 0.011), (0, -0.003), (0.05, 0)], fade=0.05),
        dict(line=[(-1.66, 0.500), (('rear', 0.70), 0.500), (('rear', 0.47), 0.490)], out=[(-0.10, 0), (0, 0.008), (0.06, 0)], fade=0.08),
        dict(line=[(('rear', 0.56), 0.385), (('rear', 0), 0.390)], out=[(-0.05, -0.014), (0, 0.004), (0.02, 0)], fade=0.04),
        dict(line=[(('rear', 0.50), 0.772), (('rear', 0), 0.760)], out=[(-0.05, -0.012), (0, 0.004), (0.06, 0)], fade=0.04),
    ],
    ridges=[dict(line=[(2.06, 0.40), (1.75, 0.535), (1.15, 0.60)], out=[(-0.20, 0), (0, 0.013), (0.05, 0)], fade=0.3)],
)
S, N = body.places, body.near

# ---------- outlines ----------
# Measured off photographs with car_kit.Camera; places are (x, y, z, radius of the corner).

LAMP = [(2.130, 0.582, 0.652, 0.004), (2.115, 0.621, 0.638, 0.004), (2.128, 0.612, 0.594, 0.006), (2.030, 0.730, 0.600, 0.05), (1.93, 0.79, 0.612, 0.05), (1.83, 0.815, 0.642, 0.05), (1.735, 0.82, 0.715, 0.05),
        (1.600, 0.80, 0.825, 0.05), (1.515, 0.735, 0.908, 0.012), (1.77, 0.70, 0.878, 0.05), (1.954, 0.664, 0.832, 0.05), (2.055, 0.636, 0.765, 0.05)]
HEADLAMP = rounded(N(LAMP), step=0.03)
TAILLAMP = rounded(N([(-1.875, 0.70, 1.062, 0.04), (-1.85, 0.755, 1.020, 0.04), (-1.89, 0.77, 0.92, 0.05), (-1.97, 0.753, 0.815, 0.05), (-2.03, 0.72, 0.778, 0.04), (-2.14, 0.545, 0.766, 0.012), (-2.05, 0.615, 1.065, 0.012)]), step=0.03)
SLOT_FRAME = rounded(N([(2.1, 0, 0.848, 0), (2.07, 0.430, 0.842, 0.02), (2.11, 0.468, 0.792, 0.008), (2.13, 0, 0.782, 0)]), step=0.02)
SLOT = rounded(N([(2.1, 0, 0.834, 0), (2.09, 0.385, 0.829, 0.012), (2.115, 0.418, 0.808, 0.006), (2.12, 0, 0.798, 0)]), step=0.02)
GRILLE_FRAME = rounded(N([(2.16, 0, 0.744, 0), (2.135, 0.477, 0.750, 0.01), (2.185, 0.392, 0.608, 0.05), (2.2, 0, 0.572, 0)]), step=0.02)
GRILLE = rounded(N([(2.16, 0, 0.734, 0), (2.155, 0.422, 0.733, 0.01), (2.19, 0.350, 0.624, 0.04), (2.2, 0, 0.594, 0)]), step=0.02)
CELLS = [N([(2.2, a, hi), (2.2, b, hi), (2.2, c, lo), (2.2, a, lo)]) for a, b, c, lo, hi in (
    (0.007, 0.226, 0.226, 0.409, 0.457), (0.007, 0.226, 0.226, 0.338, 0.395), (0.242, 0.412, 0.395, 0.409, 0.457), (0.242, 0.388, 0.368, 0.338, 0.395))]
FOG = np.array(N([(2.02, 0.762, 0.398)])[0])
POCKET = rounded(N([(2.09, 0.695, 0.458, 0.04), (2.142, 0.625, 0.330, 0.03), (1.93, 0.80, 0.330, 0.03), (1.90, 0.812, 0.395, 0.03), (1.95, 0.795, 0.463, 0.03)]), step=0.03)
RIB = N([(1.955, 0.79, 0.404), (1.84, 0.825, 0.402), (1.84, 0.825, 0.388), (1.955, 0.79, 0.384)])
STRIP = N([(-2.2, 0, 0.648), (-2.18, 0.475, 0.648), (-2.19, 0.463, 0.619), (-2.2, 0, 0.617)])
NICHE = rounded(N([(-2.2, 0, 0.614, 0), (-2.19, 0.462, 0.614, 0.005), (-2.2, 0.375, 0.440, 0.07), (-2.2, 0, 0.412, 0)]), step=0.03)

FANG = rounded(N([(2.126, 0.590, 0.646, 0.004), (2.115, 0.621, 0.634, 0.004), (2.126, 0.616, 0.598, 0.004), (2.030, 0.728, 0.605, 0.03), (1.93, 0.787, 0.617, 0.03), (1.84, 0.812, 0.644, 0.02), (1.98, 0.752, 0.636, 0.05)]), step=0.03)
BLINKER = rounded(N([(1.70, 0.765, 0.852, 0.01), (1.615, 0.785, 0.852, 0.02), (1.545, 0.752, 0.893, 0.01), (1.67, 0.735, 0.883, 0.01)]), step=0.03)
bar = lambda lo, hi: rounded(N([(-2.035 - (1.0 - hi) * 0.25, 0.625 - (1.0 - hi) * 0.22, hi), (-1.908 - (1.0 - hi) * 0.52, 0.728, hi), (-1.908 - (1.0 - lo) * 0.52, 0.728, lo), (-2.035 - (1.0 - lo) * 0.25, 0.625 - (1.0 - lo) * 0.22, lo)]), 0.007, 0.02)
CLUSTER = [('stop', 0.987, 1.048), ('white', 0.936, 0.985), ('white', 0.868, 0.919), ('turn', 0.795, 0.866)]
VALANCE = rounded(N([(-2.2, 0, 0.392, 0), (-2.16, 0.50, 0.388, 0.03), (-2.15, 0.545, 0.33, 0.01), (-2.2, 0, 0.33, 0)]), step=0.05)

# The reflectors of the headlamp: the middle of the rim, sunk below the glass, and the radius; they look along AHEAD.
AHEAD = np.array([0.90, 0.42, 0.06])
BOWLS = [((body.wrap(q) - Car.normals(body.wrap, q) * sunk)[0], radius) for q, radius, sunk in ((np.array(N([(1.885, 0.77, 0.750)])), 0.099, 0.062), (np.array(N([(2.050, 0.68, 0.712)])), 0.041, 0.030))]


def arch(x, n):
    a = np.linspace(-0.45, np.pi + 0.45, n)
    return np.column_stack([body.s(x) - 0.364 * np.cos(a), TYRE + 0.004 + 0.364 * np.sin(a)])


def pane(front, rear, gap, n=7):
    """Glass between two cross lines (x in the middle, how far back it bends), `gap` in from the pillars."""
    def across(x, sweep):
        r = np.linspace(0, 1, n)
        x = x - sweep * r**2
        side = body.rail(np.clip(x, body.x1, body.x0)) - gap
        return np.column_stack([x, r * side[-1]])
    a, b = across(*front), across(*rear)
    x = np.linspace(a[-1, 0], b[-1, 0], n + 1)[1:-1]
    return np.concatenate([a, np.column_stack([x, body.rail(x) - gap]), b[::-1]])


SCREEN = ((1.245, 0.29), (0.395, 0.07), 0.020), ((1.135, 0.24), (0.425, 0.07), 0.052)
BACK = ((-1.145, -0.03), (-1.710, -0.09), 0.058), ((-1.180, -0.03), (-1.675, -0.09), 0.082)
WINDOWS = [
    ([(0.81, 1.006, 0.01), (0.60, 1.165, 0.06), (0.36, 1.318, 0.12), (0.12, 1.383, 0.1), (-0.130, 1.395, 0.02), (-0.170, 1.034, 0.004)],
     [(0.665, 1.026, 0.02), (0.56, 1.155, 0.06), (0.35, 1.295, 0.12), (0.12, 1.360, 0.1), (-0.112, 1.372, 0.02), (-0.148, 1.054, 0.01)]),
    ([(-0.250, 1.037, 0.004), (-0.255, 1.400, 0.02), (-0.60, 1.398, 0.12), (-0.88, 1.342, 0.12), (-1.09, 1.235, 0.08), (-1.262, 1.096, 0.004)],
     [(-0.276, 1.060, 0.01), (-0.278, 1.378, 0.02), (-0.60, 1.376, 0.12), (-0.865, 1.322, 0.12), (-1.035, 1.232, 0.05), (-1.095, 1.105, 0.01)]),
]

# ---------- pictures ----------

SEAM = '#17191b'
FLAP = np.array(S([(-1.485, 0.955), (-1.645, 0.955), (-1.645, 0.785), (-1.485, 0.785)]))
coat = Picture('coat', 2048, 936)
coat.tile('wrap', 2048, 370, (0, 0.17, body.length, 0.17 + 366 * body.length / 2044)).tile('deck', 1660, 314, (-2.2, 0, 2.2, 0.82)).tile('white', 12, 12).tile('flap', 70, 74, (FLAP[:, 0].min(), FLAP[:, 1].min(), FLAP[:, 0].max(), FLAP[:, 1].max())).tile('cabin', 1160, 210, (-1.95, 0.98, 1.05, 1.51))
coat.at = 'wrap'
coat.shade(lambda s, z: 0.35 * np.clip((0.40 - z) / 0.2, 0, 1) ** 1.5, '#5a5c60')
# The shade under every pressing: a white car shows its folds by it.
def under(path, drop, wide, dark):
    for cut in range(5):  # dies away at its ends
        coat.line(path[cut * 2:len(path) - cut * 2] - [0, drop], wide, '#7f848a', soft=wide, alpha=dark / 5)
for f in body.folds:
    if 'ring' in f:
        a = np.linspace(-0.2, np.pi + 0.2, 40)
        coat.line(np.column_stack([f['at'][0] + 0.400 * np.cos(a), f['at'][1] + 0.400 * np.sin(a)]), 0.014, '#7f848a', soft=0.014, alpha=0.26)
    else:
        q = np.linspace(max(f['path'][0, 0], 0) + 0.03, min(f['path'][-1, 0], body.length) - 0.03, 40)
        under(np.column_stack([q, np.interp(q, *f['path'].T)]), 0.011, 0.014, 0.34)
for path, radius in [
    (S([(0.90, 1.04), (0.905, 0.80), (0.905, 0.45), (0.89, 0.33), (0.85, 0.288)]), 0.1),
    (S([(-0.21, 1.06), (-0.185, 0.95), (-0.170, 0.55), (-0.18, 0.305)]), 0.1),
    (S([(-1.275, 1.13), (-1.315, 1.03), (-1.29, 0.94), (-1.155, 0.79), (-0.969, 0.565), (-0.851, 0.408), (-0.78, 0.335), (-0.70, 0.314)]), 0.1),
    (S([(0.86, 0.288), (-0.71, 0.314)]), 0),
    (N([(1.86, 0.81, 0.628), (1.74, 0.84, 0.600), (1.64, 0.85, 0.585)]), 0.05),
    (N([(-2.03, 0.72, 0.79), (-1.90, 0.79, 0.765), (-1.77, 0.83, 0.735), (-1.68, 0.85, 0.66), (-1.62, 0.855, 0.60)]), 0.05),
    (N([(-2.2, 0, 0.708), (-2.17, 0.42, 0.712), (-2.14, 0.53, 0.76), (-2.06, 0.60, 1.05), (-2.04, 0.60, 1.10)]), 0.06),
]:
    coat.line(rounded(path, radius, closed=False), 0.0036, SEAM)
HANDLES = (-0.055, 0.905), (-1.125, 0.955)
for x, z in HANDLES:
    coat.fill(circle(body.s(x), z - 0.012, 0.085, 20, 0.034), '#8b8e91', soft=0.025)
coat.line(rounded(N([(2.19, 0.45, 0.525), (2.18, 0.515, 0.525), (2.18, 0.515, 0.475), (2.19, 0.45, 0.475)]), 0.012), 0.004, '#a4a7aa', closed=True)
coat.at = 'flap'
coat.line(rounded(S([(-1.50, 0.94), (-1.63, 0.94), (-1.63, 0.80), (-1.50, 0.80)]), 0.05), 0.0036, SEAM, closed=True)
coat.at = 'deck'
for f in body.ridges:
    q = np.linspace(f['path'][0, 0] + 0.1, f['path'][-1, 0] - 0.1, 40)
    under(np.column_stack([q, np.interp(q, *f['path'].T)]), -0.018, 0.018, 0.28)
nose = body.s(1.22)
edge = body.wrap(np.column_stack([k := np.linspace(0, nose, 30), body.top(k)]))[:, :2]
coat.line(np.concatenate([edge[:-1] + [-0.016, -0.016], [[1.115, 0.690]]]), 0.0036, SEAM)
coat.line(rounded([(-1.735, 0), (-1.70, 0.35), (-1.65, 0.585), (-1.80, 0.625), (-2.2, 0.60)], 0.06, closed=False), 0.0036, SEAM)
# The thin dark seal around the glass of the headlamp.
coat.line(np.vstack([HEADLAMP, HEADLAMP[:1]]), 0.016, '#15171a')
coat.at = 'cabin'
coat.line(rounded([(0.90, 1.0), (0.89, 1.06), (0.62, 1.26), (0.36, 1.378), (0.10, 1.425), (-0.3, 1.44), (-0.72, 1.43), (-0.98, 1.355), (-1.17, 1.24), (-1.265, 1.14), (-1.275, 1.0)], 0.12, closed=False), 0.0036, SEAM)
coat.line([(-0.212, 1.0), (-0.212, 1.44)], 0.0036, SEAM)

atlas = Picture('trim', 512, 512).swatches({
    'wall': ('#222426', 0.85, 0), 'dark': ('#08090a', 0.8, 0), 'black': ('#111214', 0.32, 0), 'mat': ('#1c1e20', 0.75, 0), 'grey': ('#55585b', 0.5, 0.2), 'chrome': ('#dfe4e7', 0.07, 1), 'gold': ('#d9a441', 0.2, 0.75),
    'rim': ('#dcdfe1', 0.28, 0.35), 'rimside': ('#63676b', 0.4, 0.5), 'cap': ('#c3c7ca', 0.4, 0.15), 'brake': ('#4b4e51', 0.4, 0.7), 'inside': ('#3a3e42', 0.85, 0), 'seat': ('#565b60', 0.9, 0), 'orange': ('#e08a1e', 0.2, 0), 'red': ('#d01d14', 0.12, 0),
    'pipe': ('#77797b', 0.35, 0.8), 'bulb': ('#fbfdff', 0.1, 0), 'house': ('#aab3b9', 0.24, 0.6), 'bezel': ('#c0c8cd', 0.24, 0.5), 'glassmirror': ('#a9bac6', 0.04, 1), 'yellow': ('#f5b800', 0.35, 0)})
atlas.tile('bowl', 12, 64, colour='#6d777e', finish=(0.24, 0.45))
for z, css in ((0.40, '#98a2a8'), (0.60, '#c2cbd0'), (0.80, '#e3e9ec'), (0.95, '#f6f9fa')):
    atlas.shade(lambda x, y: (y - z + 0.17) / 0.17, css)
BOWL = [atlas.uv('bowl', [[0.5, z]])[0] for z in (1, 0.72, 0.34, 0)]
atlas.tile('sticker', 32, 32, colour='#f3f5f4', finish=(0.4, 0)).fill([(0, 0.70), (1, 0.70), (1, 1), (0, 1)], '#1f8f4e').fill([(0, 0), (1, 0), (1, 0.12), (0, 0.12)], '#1c86bd').text('26', 0.20, 0.24, 0.36, '#15171a', 0.8)
atlas.tile('net', 64, 64, colour='#15171a', finish=(0.9, 0))
for k in np.linspace(0, 1, 13):
    atlas.line([(k, 0), (k, 1)], 0.022, '#2f3337').line([(0, k), (1, k)], 0.022, '#2f3337')
atlas.tile('tread', 48, 12, colour='#17181a', finish=(0.95, 0))
for x in (0.22, 0.42, 0.62, 0.82):
    atlas.line([(x - 0.02, 0), (x - 0.02, 1)], 0.05, '#050506')
flat = lambda name: atlas.uv(name)[0]
box = lambda poly, m=0.004: (*(poly.min(0) - m), *(poly.max(0) + m))
on = lambda name: lambda p: atlas.uv(name, p)

SILVER = (0.15, 0.45)
for name, lo, hi in CLUSTER:
    if name in atlas.tiles:
        continue
    cell = bar(lo, hi)
    (s0, z0), (s1, z1) = cell.min(0), cell.max(0)
    atlas.tile(name, 96, 48, box(cell, 0.002), {'stop': '#d8201c', 'white': '#dfe3e5', 'turn': '#e2561a'}[name], {'stop': (0.15, 0), 'white': SILVER, 'turn': (0.15, 0)}[name])
    glow = {'stop': '#ff4a42', 'white': '#ffffff', 'turn': '#ff9a3c'}[name]
    # Prisms: bright and dark ribs around a round reflector.
    for x in np.arange(s0, s1, 0.0085):
        atlas.line([(x, z0), (x, z1)], 0.0035, {'stop': '#8c0c0e', 'white': '#9aa1a6', 'turn': '#a8380d'}[name], soft=0.003, alpha=0.8)
    c = (s0 + s1) / 2, (z0 + z1) / 2
    atlas.fill(circle(*c, 0.030, 20, 0.021), glow, soft=0.012, alpha=0.75).fill(circle(*c, 0.009, 12), '#fff6ea', soft=0.004)
# By day its bulb does not show through the clear glass.
atlas.tile('blinker', 48, 32, box(BLINKER), '#cdd2d4', (0.2, 0.5))
for x in np.arange(BLINKER[:, 0].min(), BLINKER[:, 0].max(), 0.014):
    atlas.line([(x, 0.8), (x, 1)], 0.005, '#9aa2a6', soft=0.004)

atlas.tile('grille', 220, 76, box(GRILLE), '#16181a', (0.4, 0))
for row in range(10):
    for col in range(10):
        x, z = col * 0.056 + (row % 2) * 0.028, 0.592 + row * 0.0165
        atlas.fill([(x - 0.025, z), (x - 0.014, z + 0.0068), (x + 0.014, z + 0.0068), (x + 0.025, z), (x + 0.014, z - 0.0068), (x - 0.014, z - 0.0068)], '#020303')
atlas.tile('fog', 48, 48, (-0.05, -0.05, 0.05, 0.05), '#22252a').fill(circle(0, 0, 0.045, 24), '#c9d0d4').fill(circle(0, 0, 0.034, 20), '#8e979d', soft=0.01).fill(circle(0, 0.004, 0.015, 14), '#f4f7f8')
atlas.tile('checker', 128, 16, (0, 0, 16, 2), '#15171a', (0.4, 0))
for x in range(16):
    atlas.fill([(x, x % 2), (x + 1, x % 2), (x + 1, x % 2 + 1), (x, x % 2 + 1)], '#f5b800')
atlas.tile('sign', 128, 32, (0, 0, 4, 1), '#f5b800', (0.35, 0)).text('TAXI', 0.62, 0.2, 0.62, '#101214', bold=1.2)

plates = number_plates()

# Two tints of glass side by side: windows, and the clear cover of the lamps.
panes = Picture('panes', 32, 16)
panes.px[:, :16], panes.px[:, 16:] = rgb('#16211f'), rgb('#b9c6cd')
VEIL = np.where(np.arange(32) < 16, 0.55, 0.05)[None].repeat(16, 0)
WINDOW, CLEAR = ('Glass', (0.25, 0.5)), ('Glass', (0.75, 0.5))


# ---------- the car ----------

def assemble(trim='base', fine=True):
    """The whole car, or a light copy of the same shape for the middle distance. trim: base, rich or taxi."""
    rich = trim == 'rich'
    car = Car()
    white = coat.uv('white')[0]
    skin = lambda name: ('Body', lambda p: coat.uv(name, p))
    plain = ('Body', lambda p: np.repeat(coat.uv('white'), len(p), 0))
    hole = lambda poly, look, **k: dict(poly=poly, look=look, **k)
    dark, seal, edge = ('Rest', flat('dark')), ('Rest', flat('black')), ('Rest', flat('grey'))
    chrome = ('Rest', flat('chrome'))
    glass = WINDOW if fine else ('Rest', flat('black'))
    round_nose, round_tail = body.s(1.0), body.s(-1.0)
    dense, sparse = (0.08, 0.15) if fine else (0.2, 0.4)
    rows = (0.1, 0.21, 0.33, 0.45, 0.57, 0.69, 0.79, 0.87, 0.93, 0.97) if fine else (0.3, 0.62, 0.88)
    edges = wrap_edge, deck_edge, cabin_edge = body.outlines(lambda s: dense if s < round_nose or s > round_tail else sparse, 26 if fine else 10, rows)
    up = wrap_edge[1:np.argmax(wrap_edge[:, 0])]
    lo, hi = body.floor(up[:, 0]), body.top(up[:, 0])
    if fine:
        wrap_net, deck_net, cabin_net = body.nets(edges, rows, (0.26, 0.5, 0.7, 0.85, 0.955), (0.25, 0.6, 0.84, 0.94))
        # A window is flat enough to do with a few points.
        behind = np.any([inside(rounded(a, step=0.1), cabin_net) for a, _ in WINDOWS], 0)
        # The narrow frames over them have only their two edges, else a stray row shows in the reflections.
        frame = ~behind & np.any([distance(rounded(a, step=0.1), cabin_net) < 0.05 for a, _ in WINDOWS], 0)
        cabin_net = cabin_net[~frame & (~behind | (np.arange(len(cabin_net)) % 4 == 0))]
    else:
        wrap_net, deck_net, cabin_net = np.concatenate([np.column_stack([up[:, 0], lo + (hi - lo) * v]) for v in rows]), lattice(np.arange(-2.0, 2.0, 0.35), [0.35, 0.58]), lattice(np.arange(-1.7, 0.9, 0.4), [1.2])
    arches = [arch(x, 26 if fine else 13) for x in (FRONT, REAR)]
    red = ('Rest', flat('red'))
    if fine:
        lamps = [hole(HEADLAMP, ('Rest', flat('house')), depth=0.15, wall=('Rest', flat('bezel')), cover=CLEAR), hole(FANG, seal, depth=0.004, wall=chrome, cover=CLEAR), hole(BLINKER, ('Rest', on('blinker')), depth=0.022, wall=('Rest', flat('bezel')), cover=CLEAR),
                 hole(TAILLAMP, red, depth=-0.004, wall=red), *[hole(bar(lo, hi), ('Rest', on(name)), depth=0.022, wall=('Rest', flat('bezel')), cover=CLEAR) for name, lo, hi in CLUSTER]]
    else:
        lamps = [hole(HEADLAMP, ('Rest', flat('bezel'))), hole(FANG[::2], seal), hole(TAILLAMP, red), hole(bar(0.868, 0.980), ('Rest', flat('cap')))]
    if trim == 'taxi':
        band = np.concatenate([np.array(S([(x, lo) for x in q])) for q, lo in ((np.linspace(0.84, -1.0, 9), 0.69), (np.linspace(-1.0, 0.84, 9), 0.79))])
        lamps.append(hole(band, ('Rest', lambda q: atlas.uv('checker', np.column_stack([(q[:, 0] - band[0, 0]) / (band[8, 0] - band[0, 0]) * 16, (q[:, 1] - 0.69) / 0.05])))))
    details = [
        hole(FLAP, skin('flap')),
        hole(SLOT_FRAME, chrome, depth=-0.010, wall=edge), hole(SLOT, dark, depth=0.02),
        hole(GRILLE_FRAME, chrome, depth=-0.012, wall=edge), hole(GRILLE, ('Rest', on('grille')), depth=0.03, wall=dark),
        *[hole(c, dark, depth=0.03) for c in CELLS],
        hole(POCKET, plain, depth=0.018), hole(circle(*FOG, 0.060, 14), edge, depth=0.022), hole(circle(*FOG, 0.048, 14), ('Rest', lambda p: atlas.uv('fog', p - FOG)), depth=0.012, gap=0.005),
        hole(RIB, plain, depth=-0.004), hole(VALANCE, ('Rest', flat('mat')), depth=0.004), hole(NICHE, plain, depth=0.014), hole(STRIP, chrome, depth=-0.008, wall=edge),
    ] if fine else [hole(SLOT[::2], dark), hole(GRILLE_FRAME[::2], chrome), hole(GRILLE[::2], dark), hole(N([(2.2, 0, 0.457), (2.2, 0.41, 0.457), (2.2, 0.37, 0.338), (2.2, 0, 0.338)]), dark)]
    car.sheet(body.wrap, wrap_edge, [*[hole(a, None, gap=0.03) for a in arches], *lamps, *details],
              wrap_net, skin('wrap'), creases=body.creases(at=up[:, 0]) if fine else ())

    # The filler is on the right: the left side takes plain paint there.
    (u0, v0), (u1, v1) = coat.uv('flap', FLAP).min(0) - 1e-6, coat.uv('flap', FLAP).max(0) + 1e-6
    for i, (at, uv) in enumerate(zip(car.p, car.uv)):
        left = (at[:, :, 1].mean(1) > 0) & ((uv >= (u0, v0)) & (uv <= (u1, v1))).all((1, 2))
        car.uv[i] = np.where(left[:, None, None], white, uv)

    n = 7 if fine else 4
    car.sheet(body.deck, deck_edge, [h for a, b in (SCREEN, BACK) for h in (hole(pane(*a, n), seal, depth=0.003 * fine), hole(pane(*b, n), glass, depth=0.006 * fine, wall=seal))],
              deck_net, skin('deck'), creases=body.creases(0.12, body.ridges) if fine else ())
    step = 0.075 if fine else 0.2
    x = np.linspace(0.80, -1.255, 14)
    sill = body.cabin_edges(x)[0]
    mould = np.concatenate([np.column_stack([x, sill + 0.003]), np.column_stack([x, sill + 0.017])[::-1]])
    post = [(-0.120, 1.386), (-0.264, 1.390), (-0.262, 1.047), (-0.160, 1.045)]
    car.sheet(body.cabin, cabin_edge, [*([hole(post, seal, depth=0.002 * fine)] if rich else []), *[h for a, b in WINDOWS for h in (hole(rounded(a, step=step), seal, depth=0.003 * fine), hole(rounded(b, step=step), glass, depth=0.008 * fine, wall=seal))], *([hole(mould, chrome if rich else seal, depth=-0.004, wall=seal)] if fine else [])],
              cabin_net, skin('cabin'), sign=-1)

    for x, cut in zip((FRONT, REAR), arches):
        if fine:
            (wheel if rich else capped_wheel)(car, x, 0.752, TYRE, 0.195, RIM if rich else 0.192, atlas)
        else:
            far_wheel(car, x, 0.752, TYRE, 0.195, RIM, atlas)
        above = cut[cut[:, 1] > body.floor(cut[:, 0])]
        foot = lambda q: np.array([[q[0], body.floor(q[0])]])
        wheel_arch(car, body.wrap(np.concatenate([foot(above[0]), above, foot(above[-1])])), (x, 0, TYRE), 0.52, flat('dark'))

    # Under the floor: nobody should see the sky through the car.
    s = np.linspace(0, body.length, 30 if fine else 14)
    low = body.wrap(np.column_stack([s, body.floor(s)])) + [0, 0, 0.012]
    low[:, 1] = np.where((np.abs(low[:, 0] - FRONT) < 0.40) | (np.abs(low[:, 0] - REAR) < 0.40), np.minimum(low[:, 1], 0.52), low[:, 1] - 0.01)
    car.grid('Rest', [low, low * [1, -1, 1]], flat('dark'), out=(0, 0, 3))

    sides = (6, 10) if fine else (4, 6)
    grow = lambda p: p * np.column_stack([1 + 0 * p[:, 0], 1 - 1.2 * p[:, 0], 1 - 1.5 * p[:, 0]])
    car.blob('Body', (0.715, 0.925, 1.062), (0.135, 0.200, 0.138), white, 0.72, *sides, grow, True)
    car.blob('Rest', (0.722, 0.895, 1.004), (0.110, 0.235, 0.058), flat('black'), 0.6, 4, sides[1] - 2, None, True)
    at = lambda q, out=0.0: body.wrap(q)[0] + car.normals(body.wrap, q)[0] * out
    spot = lambda x, y, z, out=0.0: at(np.array(N([(x, y, z)])), out)
    frame = [(0, 0), (0.52, 0), (0.52, 0.112), (0, 0.112)]
    plate = lambda q: plates.uv(PLATES[0], q)
    for where, right, up in ((spot(2.2, 0, 0.47) + [0.010, -0.26, -0.015], (0, 1, 0), (-0.03, 0, 1)), (spot(-2.2, 0, 0.470) + [-0.006, 0.26, 0], (0, -1, 0), (0.05, 0, 1))):
        holder = [(-0.008, -0.008), (0.528, -0.008), (0.528, 0.120), (-0.008, 0.120)]
        car.plaque('Rest', holder, where, right, up, 0.007, flat('black'))
        car.plaque('Plate', frame, where + np.cross(right, up) * 0.0085, right, up, 0, plate)
    bowtie(car, atlas, spot(2.13, 0, 0.768) + [0.004, 0, 0], (0, 1, 0), (-0.2, 0, 0.98), 0.215)
    bowtie(car, atlas, spot(-2.2, 0, 0.985) - [0.006, 0, 0], (0, -1, 0), (0.1, 0, 0.995), 0.175)
    if trim == 'taxi':
        top = body.deck(np.array([[-0.28, 0]]))[0]
        for turn in (1, -1):
            car.plaque('Rest', [(-0.22, 0), (0.22, 0), (0.19, 0.115), (-0.19, 0.115)], top + [turn * 0.055, 0, -0.005], (0, turn, 0), (-turn * 0.25, 0, 0.97), 0, lambda q: atlas.uv('sign', np.column_stack([(q[:, 0] + 0.22) / 0.11, q[:, 1] / 0.115])))
        car.flat('Rest', [[top + [k * 0.055, y * 0.22, -0.005], top + [-0.055 * k, y * 0.22, -0.005], top + [-0.026 * k, y * 0.19, 0.107]] for y in (1, -1) for k in (1,)] + [[top + [0.055, y * 0.22, -0.005], top + [-0.026, y * 0.19, 0.107], top + [0.026, y * 0.19, 0.107]] for y in (1, -1)], flat('yellow'), towards=(0, 0, 1))
        car.flat('Rest', [[top + [0.026, -0.19, 0.107], top + [0.026, 0.19, 0.107], top + [-0.026, 0.19, 0.107]], [top + [0.026, -0.19, 0.107], top + [-0.026, 0.19, 0.107], top + [-0.026, -0.19, 0.107]]], flat('yellow'), towards=(0, 0, 1))
    if not fine:
        return car

    # Cabin: seen only through dark glass, so blocks will do. First the posts from within.
    car.sheet(lambda q: body.cabin(q) - [0, 0.024, 0.016], body.outlines(lambda s: 0.25, 14)[2], [hole(rounded(b, step=0.2), None) for _, b in WINDOWS], np.zeros((0, 2)), ('Rest', flat('inside')), towards=(0, -1, 0))
    s = np.linspace(body.s(0.98), body.s(-1.62), 8)
    top = body.wrap(np.column_stack([s, body.top(s) - 0.006])) - [0, 0.010, 0]
    inner = np.array([top, top * [1, 0.93, 0] + [0, 0, 0.40]])
    car.grid('Rest', inner, flat('inside'), True, out=(-0.3, 5, 0.8))
    car.grid('Rest', [inner[1], inner[1] * [1, -1, 1]], flat('inside'), out=(0, 0, -9))
    x = np.linspace(0.36, -1.12, 5)
    car.grid('Rest', [np.column_stack([x, 0 * x + y, body.deck(np.column_stack([x, 0 * x + y]))[:, 2] - 0.03]) for y in (-0.57, -0.25, 0.25, 0.57)], flat('seat'), out=(-0.4, 0, 9))
    # The dash and the shelf reach under the edge of the glass, else the road shines through.
    def beneath(x, bend, y):
        x = x - bend * (y / 0.67) ** 2
        return x, y, body.deck(np.array([[x, y]]))[0, 2] - 0.022
    across = np.linspace(-0.70, 0.70, 7)
    car.grid('Rest', [[beneath(1.225, 0.27, y), (0.80, y, 1.01), (0.62, y * 0.98, 0.985), (0.58, y * 0.98, 0.70), (0.60, y * 0.98, 0.40)] for y in across], flat('inside'), out=(1.0, 0, 0.4))
    car.grid('Rest', [[(-1.16, y, 0.40), (-1.20, y, 1.06), beneath(-1.705, -0.08, y * 0.92)] for y in across], flat('inside'), out=(-1.45, 0, 0.3))
    lean = lambda k: lambda p: p - np.column_stack([p[:, 2] * k, 0 * p[:, 0], 0 * p[:, 0]])
    # Reflectors stand in the dark housing of the headlamp, behind the clear cover.
    for centre, radius in BOWLS:
        car.bowl('Rest', centre, AHEAD, radius, radius * (0.6 if radius > 0.05 else 0.85), BOWL, 18 if radius > 0.05 else 12)
        car.blob('Rest', centre - AHEAD * radius * 0.50, [0.026 if radius > 0.05 else 0.016] * 3, flat('bulb'), 1, 4, 6, None, True)
    car.blob('Rest', body.deck(np.array([[0.36, 0]]))[0] - [0.05, 0, 0.10], (0.04, 0.22, 0.065), flat('black'), 0.6, 4, 8)
    for x, wide in ((-0.02, 0.48), (-0.98, 0.60)):
        car.blob('Rest', (x, 0.35, 0.82), (0.17, wide, 0.72), flat('seat'), 0.5, 4, 8, lean(0.28), True)
        car.blob('Rest', (x - 0.16, 0.35, 1.23), (0.10, 0.27, 0.17), flat('seat'), 0.5, 4, 6, lean(0.2), True)
    turn = np.linspace(0, 2 * np.pi, 11)
    car.rod('Rest', np.column_stack([0.50 + 0.07 * np.sin(turn), 0.35 + 0.18 * np.cos(turn), 0.93 + 0.17 * np.sin(turn)]), 0.013, flat('black'), 3)

    car.plaque('Rest', rounded([(-0.078, -0.045), (0.078, -0.045), (0.078, 0.045), (-0.078, 0.045)], 0.03, 0.05), (0.650, 0.925, 1.064), (0, -1, 0), (0, 0, 1), 0.002, flat('glassmirror'), mirror=True)
    for x, z in HANDLES:
        car.blob('Body', at(np.array([[body.s(x), z]]), 0.014), (0.175, 0.034, 0.040), white, 0.55, 5, 8, lambda p: p + np.column_stack([0 * p[:, 0], 0 * p[:, 0], -p[:, 0] * 0.04]), True)
    car.blob('Rest', spot(1.0, 0.86, 0.80, 0.002), (0.045, 0.012, 0.024), flat('orange'), 0.8, 4, 6, None, True)
    car.plaque('Rest', circle(0, 0, 0.014, 8), spot(-2.2, 0, 0.895), (0, -1, 0), (0.1, 0, 0.995), 0.003, flat('black'))
    car.words('Rest', 'COBALT', spot(-2.18, 0, 0.850) + [0.008, -0.30, 0], (0, -1, 0), (0.1, 0, 0.995), 0.026, flat('chrome'))
    car.rod('Rest', [(-1.95, 0.54, 0.330), (-2.150, 0.54, 0.318)], 0.019, flat('pipe'), 8)
    car.plaque('Rest', circle(0, 0, 0.016, 8), (-2.149, 0.54, 0.318), (0, -1, 0), (0, 0, 1), 0, flat('dark'))
    roof = body.deck(np.array([[0.23, 0]]))[0]
    car.rod('Rest', [roof, roof + [-0.02, 0, 0.03], roof + [-0.17, 0, 0.21]], [0.018, 0.007, 0.0025], flat('black'), 4)
    # The papers in the corner of the windscreen.
    for y in (-0.50, -0.43):
        q = np.array([[(0.50, y - 0.028), (0.50, y + 0.028), (0.445, y + 0.028)], [(0.50, y - 0.028), (0.445, y + 0.028), (0.445, y - 0.028)]])
        up = np.array([[(0, 0), (1, 0), (1, 1)], [(0, 0), (1, 1), (0, 1)]], float)
        car.add('Rest', body.deck(q.reshape(-1, 2)) + [0, 0, 0.004], car.normals(body.deck, q.reshape(-1, 2)), atlas.uv('sticker', up.reshape(-1, 2)))
    # What only some cars have: engine/people/variety.ts hides it on the rest.
    if not rich:
        roof_rack(car, body, 0.555, (0.12, -0.42, -0.95) if trim == 'base' else (0.20, -0.62, -0.95), flat('grey'))
    net = rounded(WINDOWS[1][1], step=0.15)
    car.sheet(lambda q: body.cabin(q) - [0, 0.013, 0], net, [], np.zeros((0, 2)), ('Shades', lambda q: atlas.uv('net', (q - net.min(0)) / 0.9)), sign=-1)
    for x, tops in ((np.linspace(0.62, -0.10, 9), WINDOWS[0][1][:5]), (np.linspace(-0.27, -1.09, 9), WINDOWS[1][1][1:])):
        tops = np.array(sorted(q[:2] for q in tops))
        visors(car, body, np.column_stack([x, np.interp(x, *tops.T) + 0.004]), flat('black'))
    for y0, y1 in ((0.05, 0.60), (-0.55, 0.02)):
        y = np.linspace(y0, y1, 4)
        car.rod('Rest', body.deck(np.column_stack([1.165 - 0.27 * (y / 0.67) ** 2, y])) + [0, 0, 0.012], 0.008, flat('black'), 3)
    for x in (FRONT, REAR):
        car.plaque('Rest', [(-0.080, 0), (0.080, 0), (0.085, 0.10), (-0.085, 0.10)], (x - 0.345, 0.745, 0.205), (0, -1, 0), (0.30, 0, 0.954), 0.020, flat('black'), mirror=True)
    return car


# ---------- out ----------

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clear()
    trimming = dict(image=atlas.image(), finish=atlas.image(finish=True))
    materials = {
        'Body': dict(image=coat.image(), rough=0.36, metal=0.0, coat=0.7), 'Glass': dict(image=panes.image(alpha=VEIL), rough=0.04, alpha=0.5),
        'Rest': trimming, 'Plate': dict(image=plates.image(), rough=0.35), **{name: trimming for name in ('Rack', 'Shades', 'Visors')},
    }
    print('OWN front', [lit(body, shine(body, c, AHEAD, r * 0.94), 0.012) for c, r in BOWLS], 'tail', [lit(body, bar(lo, hi)[1::3], 0.014) for name, lo, hi in CLUSTER if name != 'white'])
    folder, shown = args[0], args[3] if len(args) > 3 else 'base'
    for trim, name in (('base', 'cobalt'), ('rich', 'cobalt-ltz'), ('taxi', 'cobalt-taxi')):
        for fine in (False, True) if trim != 'rich' else (True,):
            car = assemble(trim, fine).build(materials, name)
            export(os.path.join(folder, f'{name}.glb' if fine else f'{name}-far.glb'))
            bpy.data.objects.remove(car)
    if len(args) > 1:
        assemble(shown).build(materials, 'shown')
        render(args[1], views={k: v for k, v in VIEWS.items() if len(args) < 3 or k in args[2].split(',')}, body=args[4] if len(args) > 4 else '#f4f4f2')
