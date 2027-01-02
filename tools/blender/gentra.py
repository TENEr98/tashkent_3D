"""
Chevrolet Lacetti of the second kind, called Gentra by everybody in Tashkent: the J200 saloon with the new face, made in Asaka from 2013 to 2024.
blender --background --python-exit-code 1 --python tools/blender/gentra.py -- frontend/public/models/cars [folder for pictures] [views] [trim] [colour]
Sizes: 4.515 x 1.725 x 1.445, wheelbase 2.600, track 1.480, tyres 195/55 R15; overhangs 0.889 / 1.026 measured.
Trims: base (steel wheels under plastic caps, lamps with a black bed), rich (alloy wheels, silver lamps, sunroof) and a taxi.
The lid says LACETTI on some cars and GENTRA on others: base and rich have one each.
The lines were measured off eleven photographs whose cameras were found together, so each place is known to about a centimetre.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car_kit import *  # noqa: E402,F403

FRONT, REAR, TYRE = 1.3685, -1.2315, 0.298
SAG = 0.016  # the hub stands lower than the tyre is high: the car presses it flat on the road


class Saloon(Body):
    """What this car does its own way: the lips over the wheels and the round rear posts."""

    def fold(self, s, z):
        """The lips run on into the step of the sill instead of crossing it, and fade with it towards the lower edge."""
        lip = sum(f['fn'](np.hypot(s - f['at'][0], z - f['at'][1])) for f in self.folds if 'ring' in f) * np.clip((z - self.floor(s)) / 0.07, 0, 1)
        return lip + sum(self.across(f, s, z) for f in self.folds if 'ring' not in f) * np.clip(1 - lip / 0.012, 0, 1)

    def creases(self, step=0.12, of=None, at=None):
        """More corners along the lips than the kit gives them, else their light breaks into teeth."""
        of = self.folds if of is None else of
        a = np.linspace(0, np.pi, 29)
        return [np.column_stack([f['at'][0] - w * np.cos(a), f['at'][1] + w * np.sin(a)]) for f in of if 'ring' in f for w in f['hard']] + super().creases(step, [f for f in of if 'ring' not in f], at)

    @staticmethod
    def post(x):
        """The side bends over into the roof here instead of meeting it at an edge."""
        return np.clip(np.minimum(-0.85 - x, x + 1.76) / 0.25, 0, 1)

    def deck(self, q):
        p = super().deck(q)
        x, y = q[:, 0], np.abs(q[:, 1])
        r = y / np.where((x < self.x0) & (x > self.x1), self.rail(x), self.edge_y(x))
        p[:, 2] -= 0.012 * self.post(x) * r ** 10
        return p

    def cabin(self, q, bulge=0.018):
        p = super().cabin(q, bulge)
        p[:, 0] = q[:, 0]  # the kit stops half a millimetre short of the foot of the pillar, that shows as a hairline
        lo, hi, _, _ = self.cabin_edges(np.clip(q[:, 0], self.x1, self.x0))
        t = np.clip((q[:, 1] - lo) / np.maximum(hi - lo, 1e-4), 0, 1)
        p[:, 1] += 0.014 * self.post(q[:, 0]) * np.clip((hi - lo) / 0.2, 0, 1) * 6.75 * t * t * (1 - t)
        return p


body = Saloon(
    plan=[(2.243, 0), (2.241, 0.18), (2.228, 0.36), (2.188, 0.52), (2.115, 0.645), (2.005, 0.737), (1.86, 0.792), (1.70, 0.819), (1.5, 0.828), (1.2, 0.830), (0.85, 0.831), (0.4, 0.839), (-0.15, 0.843), (-0.6, 0.840),
          (-1.0, 0.832), (-1.3, 0.829), (-1.5, 0.825), (-1.7, 0.811), (-1.88, 0.786), (-2.02, 0.752), (-2.13, 0.68), (-2.198, 0.56), (-2.234, 0.38), (-2.251, 0.18), (-2.2575, 0)],
    sections={
        ('front', 0): [(0, 0.045), (0.043, 0.022), (0.13, 0.006), (0.317, 0), (0.45, 0.002), (0.563, 0.009), (0.637, 0.024), (0.741, 0.056), (0.874, 0.092), (0.97, 0.126), (1, 0.138)],
        ('front', 0.42): [(0, 0.045), (0.043, 0.022), (0.13, 0.006), (0.317, 0), (0.45, 0.004), (0.563, 0.016), (0.637, 0.034), (0.741, 0.066), (0.874, 0.102), (0.96, 0.134), (1, 0.156)],
        1.95: [(0, 0.035), (0.06, 0.012), (0.2, 0.004), (0.4, 0), (0.55, 0.004), (0.65, 0.014), (0.75, 0.03), (0.86, 0.067), (0.93, 0.1), (0.965, 0.13), (1, 0.178)],
        1.70: [(0, 0.03), (0.1, 0.01), (0.3, 0.0), (0.6, 0.0), (0.72, 0.006), (0.82, 0.026), (0.9, 0.06), (0.95, 0.095), (1, 0.168)],
        1.35: [(0, 0.03), (0.1, 0.01), (0.3, 0.0), (0.65, 0.0), (0.78, 0.008), (0.86, 0.028), (0.92, 0.06), (0.955, 0.096), (1, 0.172)],
        1.02: [(0, 0.045), (0.12, 0.03), (0.3, 0.012), (0.5, 0.0), (0.65, 0.004), (0.76, 0.016), (0.84, 0.036), (0.90, 0.072), (0.95, 0.114), (1, 0.178)],
        0.82: [(0, 0.045), (0.12, 0.045), (0.25, 0.022), (0.4, 0.006), (0.55, 0.0), (0.7, 0.006), (0.82, 0.018), (0.91, 0.036), (0.96, 0.056), (1, 0.077)],
        0.4: [(0, 0.045), (0.12, 0.042), (0.25, 0.020), (0.4, 0.005), (0.55, 0.0), (0.7, 0.006), (0.82, 0.018), (0.91, 0.036), (0.96, 0.057), (1, 0.080)],
        -0.2: [(0, 0.042), (0.12, 0.038), (0.25, 0.018), (0.4, 0.004), (0.55, 0.0), (0.7, 0.006), (0.82, 0.019), (0.91, 0.038), (0.96, 0.060), (1, 0.082)],
        -1.0: [(0, 0.038), (0.12, 0.030), (0.25, 0.016), (0.4, 0.004), (0.55, 0.002), (0.7, 0.010), (0.82, 0.024), (0.91, 0.042), (0.96, 0.066), (1, 0.098)],
        -1.3: [(0, 0.03), (0.12, 0.012), (0.3, 0.0), (0.6, 0.002), (0.75, 0.014), (0.85, 0.030), (0.92, 0.052), (0.96, 0.076), (1, 0.112)],
        -1.65: [(0, 0.03), (0.12, 0.010), (0.3, 0.0), (0.55, 0.002), (0.72, 0.014), (0.85, 0.034), (0.92, 0.062), (0.96, 0.092), (1, 0.132)],
        -1.88: [(0, 0.03), (0.12, 0.010), (0.3, 0.0), (0.5, 0.003), (0.65, 0.012), (0.8, 0.032), (0.9, 0.060), (0.95, 0.092), (1, 0.19)],
        -1.97: [(0, 0.05), (0.1, 0.012), (0.3, 0.0), (0.45, 0.004), (0.6, 0.015), (0.72, 0.026), (0.85, 0.050), (0.93, 0.082), (1, 0.170)],
        ('rear', 0.68): [(0, 0.07), (0.06, 0.018), (0.12, 0.004), (0.28, 0.0), (0.395, 0.003), (0.42, 0.012), (0.46, 0.034), (0.51, 0.052), (0.57, 0.060), (0.7, 0.070), (0.85, 0.088), (0.93, 0.110), (1, 0.165)],
        ('rear', 0.5): [(0, 0.08), (0.05, 0.022), (0.10, 0.005), (0.25, 0.0), (0.38, 0.0005), (0.40, 0.006), (0.425, 0.020), (0.46, 0.043), (0.51, 0.065), (0.57, 0.080), (0.7, 0.092), (0.85, 0.108), (0.93, 0.124), (1, 0.146)],
        ('rear', 0): [(0, 0.08), (0.05, 0.022), (0.10, 0.005), (0.25, 0.0), (0.375, 0.0005), (0.395, 0.006), (0.42, 0.023), (0.46, 0.054), (0.50, 0.077), (0.56, 0.091), (0.7, 0.103), (0.85, 0.113), (0.93, 0.126), (1, 0.148)],
    },
    bottom=[(-2.2575, 0.290), (-2.1, 0.282), (-1.94, 0.270), (-1.81, 0.255), (-1.6, 0.232), (-0.87, 0.208), (0.9, 0.206), (1.7, 0.200), (1.9, 0.210), (2.05, 0.222), (2.15, 0.234), (2.2575, 0.240)],
    spine=[(-2.3, 0.97), (-2.107, 1.010), (-2.039, 1.028), (-1.903, 1.046), (-1.80, 1.056), (-1.72, 1.070), (-1.63, 1.115), (-1.40, 1.235), (-1.255, 1.3), (-1.105, 1.36), (-0.948, 1.4065), (-0.764, 1.428), (-0.478, 1.439), (-0.30, 1.440),
           (-0.063, 1.430), (0.096, 1.412), (0.168, 1.396), (0.26, 1.370), (0.321, 1.344), (0.457, 1.280), (0.627, 1.194), (0.784, 1.114), (0.954, 1.028), (1.05, 0.998), (1.139, 0.9767), (1.295, 0.948), (1.415, 0.929), (1.571, 0.898), (1.701, 0.868), (1.834, 0.835),
           (1.913, 0.8125), (1.981, 0.787), (2.049, 0.753), (2.10, 0.712), (2.16, 0.66)],
    crown=[(-2.2, 0.02), (-1.9, 0.052), (-1.6, 0.060), (-1.2, 0.065), (-0.3, 0.075), (0.3, 0.070), (0.8, 0.05), (1.1, 0.050), (1.5, 0.070), (1.8, 0.075), (2.0, 0.045), (2.12, 0.015)],
    sweep=[(-2.2, 0), (-1.8, -0.06), (-1.2, -0.05), (-0.6, 0), (0, 0.02), (0.4, 0.05), (1.0, 0.18), (1.35, 0.08), (1.7, 0.0), (2.1, 0)],
    rail=[(1.0, 0), (0.80, 0.668), (0.62, 0.650), (0.45, 0.618), (0.28, 0.574), (0, 0.553), (-0.5, 0.545), (-0.9, 0.548), (-1.2, 0.580), (-1.5, 0.633), (-1.74, 0)],
    belt=[(0.86, 0.868), (0.67, 0.882), (0.32, 0.905), (-0.2, 0.947), (-0.7, 0.974), (-1.13, 0.988), (-1.3, 0.992), (-1.55, 1.000)],
    folds=[
        # The wide lips over the wheels, the shoulder under the windows, the step over the sill. `rows`: triangles follow a soft line there.
        *[dict(ring=(x, 0.292), out=[(0.33, 0.019), (0.430, 0.0165), (0.446, 0.004), (0.50, 0)]) for x in (FRONT, REAR)],
        dict(line=[(1.62, 0.735), (1.287, 0.767), (1.061, 0.793), (0.836, 0.819), (0.32, 0.852), (-0.162, 0.880), (-0.645, 0.908), (-1.096, 0.931), (-1.514, 0.941), (-1.80, 0.938)],
             out=[(-0.14, 0), (-0.012, 0.0072), (0, 0.008), (0.008, 0.006), (0.035, 0)], fade=0.2, rows=(-0.024, 0, 0.018)),
        dict(line=[(0.95, 0.286), (-0.86, 0.293)], out=[(-0.09, 0), (-0.014, 0.012), (0, -0.004), (0.05, 0)], fade=0.05),
        # Front bumper: a crease from under the lamp down to the number plate, and the painted lip around the air intake.
        dict(line=[(('front', 0.335), 0.392), (('front', 0.360), 0.428), (('front', 0.385), 0.468), (('front', 0.426), 0.508), (('front', 0.487), 0.534), (('front', 0.56), 0.553), (('front', 0.64), 0.569), (2.00, 0.596), (1.93, 0.622)],
             out=[(-0.10, 0), (-0.010, 0.0062), (0, 0.007), (0.008, 0.005), (0.045, 0)], fade=0.06, rows=(-0.020, 0, 0.016)),
        dict(line=[(('front', 0), 0.353), (('front', 0.37), 0.352), (('front', 0.415), 0.343), (('front', 0.45), 0.316), (('front', 0.49), 0.294), (2.08, 0.284), (1.95, 0.281), (1.74, 0.284)], out=[(-0.08, 0), (-0.030, 0.007), (-0.012, 0.012), (0, 0.011), (0.010, 0.006), (0.025, 0)], fade=0.16),
        # Rear bumper: the edge of its shelf and the rib along its foot.
        dict(line=[(-2.055, 0.604), (-2.080, 0.592), (-2.110, 0.580), (('rear', 0.636), 0.570), (('rear', 0.54), 0.566), (('rear', 0.38), 0.563), (('rear', 0), 0.561)],
             out=[(-0.05, 0), (0, 0.001), (0.012, -0.0060), (0.03, -0.0095), (0.07, -0.004), (0.11, 0)], fade=0.12, rows=(-0.030, 0.030, 0.075)),
        dict(line=[(-1.63, 0.321), (-1.955, 0.355), (('rear', 0.69), 0.371), (('rear', 0.40), 0.381), (('rear', 0), 0.384)], out=[(-0.10, 0), (-0.010, 0.007), (0, -0.004), (0.04, 0)], fade=0.05),
    ],
    ridges=[dict(line=[(2.04, 0.395), (1.776, 0.460), (1.543, 0.522), (1.343, 0.577), (1.05, 0.640)], out=[(-0.20, 0), (0, 0.007), (0.05, 0)], fade=0.2)],
)
S, N = body.places, body.near
unit = lambda *v: np.array(v) / np.linalg.norm(v)


# ---------- outlines ----------

def shape(points, longest=0.08, miss=0.0010):
    """The rounded outline without the points that nobody would miss: closer than `miss` to the line between their neighbours."""
    p = [np.array(q) for q in rounded(points, step=0.02)]
    while len(p) > 4:
        far = []
        for a, b, c in zip([p[-1]] + p[:-1], p, p[1:] + p[:1]):
            d = c - a
            size = np.linalg.norm(d)
            far.append(9 if size > longest else abs(d[0] * (b - a)[1] - d[1] * (b - a)[0]) / max(size, 1e-9))
        if min(far) > miss:
            break
        p.pop(int(np.argmin(far)))
    return np.array(p)


# Places are (x, y, z, radius of the corner) on the left side, along the edge of each part.

LAMP = [(2.176, 0.341, 0.572, 0.004), (2.149, 0.370, 0.612, 0.05), (2.124, 0.400, 0.650, 0.05), (2.098, 0.429, 0.684, 0.05), (2.063, 0.472, 0.711, 0.05), (2.015, 0.508, 0.730, 0.05), (1.960, 0.552, 0.742, 0.05),
        (1.892, 0.607, 0.750, 0.05), (1.833, 0.656, 0.750, 0.05), (1.779, 0.729, 0.731, 0.05), (1.762, 0.757, 0.707, 0.05), (1.768, 0.771, 0.682, 0.05), (1.838, 0.762, 0.652, 0.05), (1.968, 0.706, 0.626, 0.05), (2.075, 0.606, 0.607, 0.05), (2.138, 0.486, 0.592, 0.05)]
HEADLAMP = shape(N(LAMP))
EYE = circle(*N([(2.050, 0.556, 0.672)])[0], 0.055, 18, 0.049)
FRAMES = [shape(N([(2.12, 0, 0.687, 0), (2.109, 0.328, 0.687, 0.008), (2.113, 0.338, 0.678, 0.006), (2.139, 0.312, 0.639, 0.006), (2.158, 0, 0.636, 0)])),
          shape(N([(2.16, 0, 0.624, 0), (2.149, 0.302, 0.623, 0.003), (2.157, 0.293, 0.610, 0.02), (2.170, 0.276, 0.590, 0.03), (2.182, 0.262, 0.575, 0.03), (2.192, 0.243, 0.562, 0.03), (2.203, 0.195, 0.552, 0.05), (2.211, 0.12, 0.546, 0.05), (2.216, 0, 0.544, 0)]))]
OPENINGS = [shape(N([(2.125, 0, 0.678, 0), (2.115, 0.320, 0.678, 0.006), (2.137, 0.303, 0.645, 0.006), (2.153, 0, 0.643, 0)])),
            shape(N([(2.16, 0, 0.615, 0), (2.154, 0.283, 0.615, 0.003), (2.169, 0.263, 0.592, 0.03), (2.181, 0.248, 0.577, 0.03), (2.190, 0.225, 0.567, 0.03), (2.202, 0.180, 0.559, 0.05), (2.211, 0, 0.553, 0)]))]
WING = N([(2.15, 0, 0.637), (2.153, 0.078, 0.637), (2.166, 0.100, 0.621), (2.166, 0, 0.621)])
POCKET = shape(N([(2.255, 0, 0.388, 0), (2.232, 0.330, 0.388, 0.05), (2.205, 0.460, 0.382, 0.05), (2.170, 0.545, 0.384, 0.05), (2.115, 0.638, 0.376, 0.05), (2.065, 0.686, 0.345, 0.05), (2.030, 0.710, 0.285, 0.004),
                    (2.100, 0.648, 0.286, 0.02), (2.183, 0.508, 0.293, 0.03), (2.206, 0.440, 0.322, 0.02), (2.220, 0.390, 0.352, 0.03), (2.255, 0, 0.354, 0)]))
FOG = shape(N([(2.064, 0.686, 0.304, 0.006), (2.080, 0.671, 0.335, 0.03), (2.103, 0.651, 0.359, 0.02), (2.185, 0.519, 0.364, 0.01), (2.210, 0.438, 0.363, 0.006), (2.210, 0.434, 0.351, 0.01), (2.193, 0.483, 0.310, 0.02), (2.115, 0.628, 0.305, 0.05)]))
INTAKE = shape(N([(2.25, 0, 0.335, 0), (2.222, 0.370, 0.335, 0.03), (2.211, 0.420, 0.302, 0.02), (2.199, 0.458, 0.266, 0.01), (2.205, 0.440, 0.247, 0.01), (2.24, 0, 0.246, 0)]))
MOUTH = shape(N([(2.25, 0, 0.327, 0), (2.222, 0.362, 0.327, 0.03), (2.211, 0.408, 0.296, 0.02), (2.205, 0.430, 0.272, 0.01), (2.24, 0, 0.268, 0)]))

TAIL = [(-1.880, 0.625, 0.986, 0.01), (-1.985, 0.599, 0.980, 0.05), (-2.018, 0.584, 0.972, 0.012), (-2.034, 0.585, 0.962, 0.02), (-2.058, 0.584, 0.936, 0.05), (-2.080, 0.578, 0.893, 0.05), (-2.098, 0.563, 0.838, 0.05), (-2.122, 0.529, 0.706, 0.006),
        (-2.090, 0.634, 0.718, 0.05), (-2.035, 0.703, 0.726, 0.05), (-1.990, 0.733, 0.729, 0.03), (-1.952, 0.745, 0.760, 0.05), (-1.915, 0.749, 0.812, 0.05), (-1.877, 0.739, 0.885, 0.05), (-1.854, 0.730, 0.918, 0.03), (-1.832, 0.714, 0.943, 0.01)]
TAILLAMP = shape(N(TAIL))
WINDOW = shape(N([(-2.010, 0.638, 0.945, 0.006), (-2.030, 0.605, 0.955, 0.006), (-2.077, 0.593, 0.882, 0.05), (-2.104, 0.564, 0.797, 0.004), (-2.088, 0.615, 0.798, 0.02), (-2.073, 0.640, 0.818, 0.02), (-2.054, 0.643, 0.875, 0.05)]))
BAR = shape(N([(-2.1, 0, 0.925, 0), (-2.113, 0.399, 0.918, 0.012), (-2.114, 0.417, 0.905, 0.01), (-2.118, 0.417, 0.878, 0.006), (-2.12, 0, 0.876, 0)]))
RECESS = shape(N([(-2.12, 0, 0.8755, 0), (-2.122, 0.403, 0.8755, 0.004), (-2.129, 0.389, 0.835, 0.05), (-2.141, 0.359, 0.755, 0.05), (-2.150, 0.335, 0.690, 0.04), (-2.157, 0.300, 0.658, 0.02), (-2.168, 0, 0.655, 0)]))
LID = [(-1.643, 0.639, 1.021), (-1.671, 0.652, 1.008), (-1.734, 0.658, 0.997), (-1.796, 0.641, 0.993), (-1.880, 0.619, 0.988), (-1.985, 0.593, 0.982), (-2.022, 0.576, 0.972), (-2.062, 0.577, 0.934), (-2.103, 0.556, 0.838), (-2.126, 0.522, 0.700), (-2.132, 0.510, 0.660), (-2.146, 0.490, 0.622),
       (-2.162, 0.455, 0.605), (-2.178, 0.390, 0.599), (-2.205, 0, 0.597)]

BONNET = [(0.945, 0.638), (1.020, 0.664), (1.120, 0.679), (1.250, 0.684), (1.400, 0.682), (1.550, 0.676), (1.700, 0.667), (1.861, 0.652)]
NOSE = [(2.046, 0.482, 0.720), (2.063, 0.468, 0.713), (2.092, 0.425, 0.693), (2.107, 0.360, 0.693), (2.112, 0.200, 0.695), (2.115, 0, 0.696)]
SCREEN = [(1.205, 0, 0), (1.190, 0.175), (1.155, 0.300), (1.100, 0.420), (1.035, 0.510), (0.940, 0.632, 0.01), (0.800, 0.634, 0.05), (0.650, 0.622, 0.05), (0.470, 0.588, 0.05), (0.330, 0.545, 0.05), (0.262, 0.512, 0.04), (0.290, 0.400, 0.1), (0.325, 0.200, 0.1), (0.343, 0, 0)]
PANE = [(1.045, 0, 0), (1.010, 0.250), (0.955, 0.420), (0.880, 0.560), (0.820, 0.612, 0.02), (0.650, 0.599, 0.05), (0.480, 0.566, 0.05), (0.350, 0.524, 0.05), (0.303, 0.490, 0.04), (0.325, 0.390, 0.1), (0.360, 0.200, 0.1), (0.378, 0, 0)]
BACK = [(-1.092, 0, 0), (-1.080, 0.180), (-1.052, 0.360), (-1.000, 0.512, 0.02), (-1.110, 0.533, 0.05), (-1.230, 0.558, 0.05), (-1.430, 0.598, 0.05), (-1.612, 0.630, 0.02), (-1.690, 0.420, 0.1), (-1.755, 0.200, 0.1), (-1.774, 0, 0)]
BACKPANE = [(-1.122, 0, 0), (-1.110, 0.180), (-1.082, 0.355), (-1.040, 0.488, 0.02), (-1.110, 0.506, 0.05), (-1.230, 0.533, 0.05), (-1.430, 0.574, 0.05), (-1.580, 0.600, 0.03), (-1.655, 0.410, 0.1), (-1.722, 0.200, 0.1), (-1.742, 0, 0)]
DITCH = [(0.262, 0.506), (0.170, 0.487), (0.030, 0.471), (-0.100, 0.461), (-0.400, 0.452), (-0.650, 0.453), (-0.780, 0.466), (-0.920, 0.487), (-1.000, 0.508)]
SUNROOF = shape([(0.095, 0, 0), (0.080, 0.415, 0.05), (-0.265, 0.425, 0.05), (-0.265, 0, 0)], 0.25)

FRAME = [(0.840, 0.877, 0.01), (0.805, 0.930, 0.03), (0.735, 0.998, 0.05), (0.645, 1.063, 0.05), (0.490, 1.147, 0.05), (0.330, 1.227, 0.05), (0.168, 1.296, 0.05), (0.030, 1.328, 0.05), (-0.210, 1.351, 0.05), (-0.460, 1.355, 0.05), (-0.650, 1.341, 0.05), (-0.855, 1.303, 0.05), (-1.015, 1.248, 0.05),
         (-1.150, 1.180, 0.05), (-1.250, 1.108, 0.05), (-1.316, 1.030, 0.03), (-1.292, 1.001, 0.02), (-0.710, 0.983), (-0.205, 0.957), (0.324, 0.916)]
WINDOWS = [
    [(-0.112, 0.966, 0.01), (-0.205, 1.329, 0.01), (0.020, 1.310, 0.05), (0.168, 1.273, 0.05), (0.310, 1.206, 0.05), (0.480, 1.117, 0.05), (0.590, 1.058, 0.01), (0.620, 0.914, 0.01)],
    [(-0.264, 0.973, 0.01), (-0.304, 1.337, 0.01), (-0.460, 1.337, 0.05), (-0.590, 1.331, 0.05), (-0.720, 1.314, 0.05), (-0.840, 1.291, 0.01), (-0.956, 1.143, 0.01), (-0.947, 1.004, 0.01)],
    [(-0.892, 1.287, 0.006), (-1.015, 1.246, 0.05), (-1.110, 1.198, 0.05), (-1.220, 1.123, 0.05), (-1.299, 1.036, 0.02), (-1.276, 1.011, 0.02), (-1.084, 1.013, 0.006)],
]
GAPS = [[(0.838, 0.880), (0.855, 0.800), (0.863, 0.720), (0.868, 0.590), (0.861, 0.450), (0.848, 0.320), (0.838, 0.289)], [(-0.182, 0.960), (-0.158, 0.850), (-0.146, 0.720), (-0.144, 0.550), (-0.155, 0.291)],
        [(-1.096, 1.00), (-1.113, 0.890), (-1.125, 0.780), (-1.124, 0.720), (-1.095, 0.680), (-1.020, 0.637), (-0.940, 0.566), (-0.882, 0.500), (-0.845, 0.410), (-0.818, 0.320), (-0.790, 0.294)]]
MOULDS = [np.array(S(m)) for m in ([(0.848, 0.563), (0.838, 0.579), (0.40, 0.5965), (-0.143, 0.6165), (-0.143, 0.5635), (0.40, 0.553), (0.838, 0.544)], [(-0.149, 0.617), (-0.55, 0.626), (-0.922, 0.635), (-0.876, 0.582), (-0.55, 0.573), (-0.149, 0.564)])]
HANDLES = (0.045, 0.823), (-0.912, 0.868)
FLAP = np.array(S([(-1.354, 0.876), (-1.404, 0.876), (-1.4535, 0.876), (-1.503, 0.876), (-1.553, 0.876), (-1.553, 0.825), (-1.553, 0.774), (-1.553, 0.7235), (-1.503, 0.7235), (-1.4535, 0.7235), (-1.404, 0.7235), (-1.354, 0.7235), (-1.354, 0.774), (-1.354, 0.825)]))


def arch(x, n):
    a = np.linspace(-0.45, np.pi + 0.45, n)
    return np.column_stack([body.s(x) - 0.343 * np.cos(a), 0.287 + 0.343 * np.sin(a)])


def beside(points):
    """[(x, y)] seen from above -> places near the top of the wrap."""
    s, k = lattice(np.linspace(0, body.length, 1500), np.linspace(0.7, 1, 90)).T
    q = np.column_stack([s, body.floor(s) + (body.top(s) - body.floor(s)) * k])
    at = body.wrap(q)[:, :2]
    return [tuple(q[np.argmin(np.hypot(*(at - p).T))]) for p in np.array(points)]


# ---------- pictures ----------

SEAM = '#17191b'
tile_box = lambda x, y, wide, w, h: (x, y, x + wide, y + wide * (h - 4) / (w - 4))
coat = Picture('coat', 2048, 936)
coat.tile('wrap', 2048, 370, tile_box(0, 0.17, body.length, 2048, 370)).tile('deck', 1660, 314, tile_box(-2.2, 0, 4.4, 1660, 314)).tile('white', 12, 12)
coat.tile('flap', 82, 68, (FLAP[:, 0].min(), FLAP[:, 1].min(), FLAP[:, 0].max(), FLAP[:, 1].max())).tile('hollow', 12, 64, (0, 0.66, 1, 0.88)).tile('cabin', 1160, 210, tile_box(-1.85, 0.845, 2.96, 1160, 210))
coat.at = 'wrap'
coat.shade(lambda s, z: 0.35 * np.clip((0.36 - z) / 0.2, 0, 1) ** 1.5, '#5a5c60')
# The shade under every pressing: a white car shows its folds by it.
bell = lambda d, wide: np.exp(-(d / wide) ** 2)


def shaded(path, drop, wide, dark, fade=0.25):
    a, b = path[0, 0], path[-1, 0]
    coat.shade(lambda s, z: dark * np.clip(np.minimum(s - a, b - s) / fade, 0, 1) * bell(z - np.interp(s, *path[:, :2].T) + drop, wide), '#7f848a')


for tile in ('flap', 'wrap'):
    coat.at = tile
    for f in body.folds:
        if 'ring' in f:
            coat.shade(lambda s, z: 0.32 * bell(np.hypot(s - f['at'][0], z - f['at'][1]) - 0.452, 0.011), '#7f848a')
        else:
            shaded(f['path'], 0.012, 0.010, 0.18 if 'rows' in f else 0.30)
for x, z in HANDLES:  # the dish behind the handle
    dish = rounded(S([(x - 0.125, z - 0.036), (x - 0.125, z + 0.036), (x + 0.125, z + 0.036), (x + 0.125, z - 0.036)]), 0.032, 0.02)
    coat.fill(dish, '#c3c7ca', soft=0.012).line(dish, 0.0032, '#7d8287', closed=True, alpha=0.8)
    coat.shade(lambda s, h: 0.75 * bell((s - body.s(x)) / 0.075, 1) * bell(h - z + 0.014, 0.010), '#80858a')
for m in MOULDS:  # a bright upper side, a shadow below
    top, low = (np.array(sorted(map(tuple, q))) for q in (m[m[:, 1] > np.median(m[:, 1])], m[m[:, 1] <= np.median(m[:, 1])]))
    end = lambda z: low[-1, 0] + (z - low[-1, 1]) * (top[-1, 0] - low[-1, 0]) / (top[-1, 1] - low[-1, 1])
    coat.shade(lambda s, z: ((s > low[0, 0]) & (s < end(z))) * (0.55 * bell(z - np.interp(s, *low.T) + 0.004, 0.006) + 0.30 * bell(z - np.interp(s, *low.T) - 0.010, 0.012) + 0.35 * bell(z - np.interp(s, *top.T), 0.003)), '#6f747a')
for path, radius in [(S(g), 0.06) for g in GAPS] + [
    (S([(0.838, 0.289), (-0.790, 0.294)]), 0),
    (S([(0.835, 0.289), (0.832, 0.205)]), 0),
    (N([(1.766, 0.770, 0.683), (1.650, 0.808, 0.676), (1.592, 0.833, 0.658), (1.500, 0.846, 0.608)]), 0.05),
    (N([(-1.992, 0.731, 0.728), (-1.955, 0.755, 0.668), (-1.900, 0.77, 0.654), (-1.570, 0.821, 0.634), (-1.517, 0.831, 0.628), (-1.435, 0.845, 0.582)]), 0.04),
    (N(LID), 0.02), (N(NOSE), 0.02), (N([(2.172, 0.345, 0.576), (2.168, 0.285, 0.586)]), 0),
]:
    coat.line(rounded(path, radius, 0.03, closed=False), 0.0048, SEAM, soft=0.005)
coat.line(beside(BONNET[-2:]), 0.0024, SEAM, soft=0.003)  # the rest of this gap is on the deck
coat.line(RECESS[:, :2], 0.004, '#7d8287', soft=0.004, alpha=0.7)
shaded(np.array(N([(-2.118, 0.417, 0.872), (-2.12, 0.2, 0.872), (-2.12, 0, 0.872)])), 0.0, 0.008, 0.6, 0.01)
coat.at = 'flap'
coat.line(rounded(S([(-1.364, 0.868), (-1.543, 0.868), (-1.543, 0.730), (-1.364, 0.730)]), 0.035), 0.0036, SEAM, closed=True)
coat.at = 'hollow'
coat.shade(lambda x, z: 0.10 + 0.55 * np.clip((z - 0.835) / 0.04, 0, 1), '#6f747a')
coat.at = 'deck'
for f in body.ridges:
    shaded(np.array(f['path']), -0.014, 0.014, 0.20)
for path in (BONNET, NOSE, LID):
    coat.line(np.array(path)[:, :2], 0.0048, SEAM, soft=0.005)
coat.line(DITCH, 0.016, '#202225', soft=0.004).line([(0.805, 0.690), (0.842, 0.628)], 0.0030, SEAM, soft=0.003)
coat.at = 'cabin'
coat.line(np.array(LID[:4])[:, [0, 2]], 0.0048, SEAM, soft=0.005)
coat.line([(0.780, 0.942), (0.812, 0.976), (0.835, 1.005)], 0.0030, SEAM, soft=0.003)  # the foot of the pillar, up to the windscreen

atlas = Picture('trim', 640, 512).swatches({
    'wall': ('#222426', 0.85, 0), 'dark': ('#08090a', 0.8, 0), 'black': ('#111214', 0.32, 0), 'mat': ('#1c1e20', 0.75, 0), 'grey': ('#55585b', 0.5, 0.2), 'chrome': ('#dfe4e7', 0.07, 1), 'badge': ('#a7aeb3', 0.15, 1), 'gold': ('#d9a441', 0.2, 0.75),
    'rim': ('#d3d7da', 0.30, 0.40), 'rimside': ('#b4b9bd', 0.30, 0.5), 'cap': ('#b9bec2', 0.36, 0.25), 'capside': ('#6c7175', 0.5, 0.2), 'brake': ('#4b4e51', 0.4, 0.7), 'inside': ('#3a3e42', 0.85, 0), 'seat': ('#5b6065', 0.9, 0), 'amber': ('#ecbf94', 0.2, 0),
    'red': ('#8f0f13', 0.12, 0), 'slat': ('#24272a', 0.35, 0), 'pipe': ('#77797b', 0.35, 0.8), 'glassmirror': ('#a9bac6', 0.04, 1)})
atlas.tile('tread', 48, 12, colour='#17181a', finish=(0.95, 0))
for x in (0.22, 0.42, 0.62, 0.82):
    atlas.line([(x - 0.02, 0), (x - 0.02, 1)], 0.05, '#050506')
atlas.tile('flank', 32, 32, (0, 0.20, 1, TYRE), '#222426', (0.85, 0)).shade(lambda x, r: (r > 0.274) * (np.sin(x * 6 * np.pi) > 0.3), '#08090a')
for r, css in ((0.271, '#34373a'), (0.266, '#121314'), (0.222, '#34373a'), (0.216, '#121314')):
    atlas.line([(0, r), (1, r)], 0.004, css)
flat = lambda name: atlas.uv(name)[0]
box = lambda poly, m=0.004: (*(poly.min(0) - m), *(poly.max(0) + m))
on = lambda name: lambda p: atlas.uv(name, p)
SILVER, GLOSS = (0.12, 0.7), (0.20, 0)


def crystal(zone, count, tones, seed, finish=SILVER, tall=0.4):
    """Fills a shape with bright and dark facets, the way a lamp looks through its glass."""
    p, _ = atlas.grid()
    dice = np.random.default_rng(seed)
    at = zone.min(0) + dice.random((count, 2)) * np.ptp(zone, 0)
    near = (((p[:, None] - at) * [1, tall]) ** 2).sum(2).argmin(1)
    _, _, w, h, _ = atlas.tiles[atlas.at]
    atlas.blend(inside(zone, p).astype(float), np.array([rgb(c) for c in tones])[dice.integers(len(tones), size=count)][near].reshape(h, w, 3), finish)


# The headlamp: upright flutes over the whole reflector, a smooth chrome arch, the faceted indicator, black around it all.
# The dear trim is bright inside and silver at its inner end, the others are smoky.
# Upwards these shapes go on over the edge, there the black border cuts them.
TURN = rounded(N([(1.815, 0.737, 0.690, 0.03), (1.821, 0.704, 0.732, 0.03), (1.850, 0.640, 0.752, 0.01), (1.955, 0.545, 0.752, 0.01), (1.990, 0.632, 0.690, 0.05), (2.020, 0.667, 0.630, 0.01), (1.950, 0.710, 0.644, 0.04), (1.870, 0.738, 0.662, 0.03)]), step=0.02)
BAND = np.array(N([(1.955, 0.545, 0.752), (1.985, 0.515, 0.752), (2.018, 0.607, 0.690), (2.052, 0.636, 0.622), (2.020, 0.667, 0.630), (1.990, 0.632, 0.690)]))
MAIN = rounded(N([(1.985, 0.515, 0.752, 0.01), (2.080, 0.420, 0.720, 0.01), (2.150, 0.340, 0.650, 0.01), (2.155, 0.385, 0.606, 0.02), (2.152, 0.410, 0.598, 0.01), (2.120, 0.530, 0.608, 0.05), (2.055, 0.632, 0.624, 0.01), (2.021, 0.604, 0.690, 0.05)]), step=0.02)
# One centimetre inside the edge of the glass, measured over the curved body.
RIM = np.array([a + (HEADLAMP.mean(0) - a) * np.interp(0.010, np.linalg.norm(body.wrap(a + (HEADLAMP.mean(0) - a) * np.linspace(0, 0.5, 40)[:, None]) - body.wrap(a[None]), axis=1), np.linspace(0, 0.5, 40)) for a in HEADLAMP])
bulb = EYE.mean(0)
step = lambda v, soft: np.clip(v / soft + 0.5, 0, 1)


def reflection(s, z):
    """How bright the main reflector is: light flutes above, a dark belly with finer ribs, a light foot; in the middle the shield of the bulb."""
    flute, z = np.sin(s * 2 * np.pi / 0.0080), z - bulb[1]
    light = 0.26 + 0.24 * (np.sin(s * 2 * np.pi / 0.0050) > 0)
    light += (0.76 + 2.8 * z - 0.36 * (flute > 0.45) - light) * step(z + 0.003 * flute - 0.004, 0.004)
    light += (0.72 - light) * step(-0.036 - z, 0.008)
    for size, tone in ((0.0270, 0.95), (0.0240, 0.12), (0.0215, 0.60), (0.0105, 0.14), (0.0075, 1)):
        light += (tone - light) * step(size - np.hypot(s - bulb[0], z), 0.0015)
    return light


def chrome_of(zone, light, tint=(0.93, 0.97, 1)):
    """Fills a shape with greys, light(s, z) from 0 to 1."""
    p, _ = atlas.grid()
    _, _, w, h, _ = atlas.tiles[atlas.at]
    atlas.blend(inside(zone, p).astype(float), (np.clip(light(*p.T), 0, 1)[:, None] * tint).reshape(h, w, 3), SILVER)


ALL = np.array([(-9, -9), (9, -9), (9, 9), (-9, 9)])
for kind, bed, dark in (('', '#0b0d0f', 1.9), ('clear', '#aab4bb', 0.6)):
    atlas.tile('lamp' + kind, 390, 132, box(HEADLAMP), bed, SILVER if kind else GLOSS)
    if kind:
        atlas.fill(N([(1.70, 0.80, 0.80), (1.900, 0.66, 0.80), (1.840, 0.690, 0.735), (1.822, 0.725, 0.690), (1.900, 0.735, 0.640), (2.090, 0.600, 0.600), (2.090, 0.600, 0.56), (1.70, 0.80, 0.56)]), '#0b0d0f', soft=0.004, finish=GLOSS)
    grey = lambda v: '#' + 3 * f'{int(255 * v ** (0.4 + 0.6 * dark)):02x}'
    crystal(TURN, 190, [grey(v) for v in (0.96, 0.86, 0.74, 0.62, 0.90, 0.48)], 5, tall=0.6)
    glow = N([(1.848, 0.712, 0.706)])[0]
    atlas.shade(lambda x, y: 0.55 * inside(TURN, np.column_stack([x, y])) * np.clip(1.3 - np.hypot((x - glow[0]) / 0.034, (y - glow[1]) / 0.026), 0, 1) * (0.55 + 0.45 * np.sin(np.arctan2(y - glow[1], x - glow[0]) * 9)), '#e0803a')
    atlas.fill(circle(*glow, 0.0125, 16, 0.0105), '#c9601c', soft=0.004).fill(circle(glow[0] - 0.003, glow[1] + 0.003, 0.004, 10), '#ffd2a0', soft=0.003)
    atlas.line(TURN, 0.003, grey(0.95), closed=True)
    chrome_of(MAIN, lambda s, z: reflection(s, z).clip(0, 1) ** dark)
    chrome_of(BAND, lambda s, z: (0.98 - 0.45 * step(0.655 - z, 0.05)) ** dark, (1, 0.97, 0.93))
    atlas.line(BAND[:2], 0.003, '#5b6469').line([BAND[1], BAND[2], BAND[3]], 0.003, '#3d454b').line([BAND[0], BAND[5], BAND[4]], 0.003, '#3d454b')
    p, px = atlas.grid()
    atlas.line(MAIN, 0.0030, grey(0.92), closed=True).blend(step(distance(RIM, p) * np.where(inside(RIM, p), -1, 1), px), '#0a0b0d', GLOSS)
    # The hollow around the bulb goes on with the same flutes; in shares of its size.
    atlas.tile('bowl' + kind, 100, 100, (-1, -1, 1, 1), '#a9b4ba', SILVER)
    chrome_of(ALL, lambda x, y: reflection(bulb[0] + x * 0.055, bulb[1] + y * 0.049).clip(0, 1) ** dark)
    atlas.line(circle(0, 0, 0.96, 28), 0.05, grey(0.9), closed=True)

# The tail lamp: a smooth border, four bulbs in rings of prisms, below them a plain panel and a fifth one.
atlas.tile('tail', 230, 180, box(TAILLAMP), '#9c0f15', (0.10, 0))
inner = TAILLAMP.mean(0) + (TAILLAMP - TAILLAMP.mean(0)) * 0.90
BULBS = np.array(N([(-1.949, 0.699, 0.911), (-1.990, 0.667, 0.924), (-1.986, 0.708, 0.841), (-2.028, 0.671, 0.853), (-2.078, 0.629, 0.766)]))


def around(x, z, centres):
    """The nearest of the centres: how far it is, and at which angle."""
    away = np.column_stack([x, z])[:, None] - centres
    away = away[np.arange(len(x)), np.hypot(away[..., 0], away[..., 1]).argmin(1)]
    return np.hypot(*away.T), np.arctan2(away[:, 1], away[:, 0])


def prisms(x, z):
    r, turn = around(x, z, BULBS)
    ring = np.floor(r / 0.0085)
    return inside(inner, np.column_stack([x, z])) * (z < 0.945) * (r > 0.015) * np.clip((0.044 - r) / 0.012, 0, 1) * (r / 0.0085 % 1 < 0.7) * (np.sin(turn * (5 * ring + 3) + 1.7 * ring) > 0)


atlas.fill(inner, '#b8161c', soft=0.004)
for zone in ([(4.800, 0.793), (4.768, 0.880), (4.762, 0.938), (4.890, 0.946), (4.960, 0.800)], [(4.956, 0.792), (4.940, 0.735), (5.062, 0.722), (5.078, 0.794)]):
    atlas.fill(zone, '#850c12', soft=0.010)
atlas.shade(lambda x, z: inside(inner, np.column_stack([x, z])) * (z < 0.945) * 0.6 * np.clip((0.036 - around(x, z, BULBS)[0]) / 0.020, 0, 1), '#4a060a').shade(lambda x, z: 0.8 * prisms(x, z), '#f0443b')
for c in BULBS:
    atlas.fill(circle(*c, 0.0135, 18), '#3f0408', soft=0.006).line(circle(*c, 0.0140, 18), 0.0025, '#c92a26', closed=True, alpha=0.5)
atlas.fill([(4.812, 0.789), (4.948, 0.796), (4.932, 0.737), (4.850, 0.741)], '#c81d23', soft=0.004).shade(lambda x, z: (z < 0.786) * (x > 4.835) * (x < 4.930) * (z > 0.744) * np.clip((0.775 - z) / 0.03, 0, 1) * 0.5, '#f0524a')
atlas.line([(4.795, 0.790), (4.952, 0.798)], 0.0035, '#5a070c')
atlas.fill(N([(-1.846, 0.725, 0.930), (-2.026, 0.590, 0.945), (-2.016, 0.590, 0.966), (-1.985, 0.602, 0.973), (-1.884, 0.628, 0.978), (-1.845, 0.705, 0.945)]), '#d85a5c', soft=0.01, alpha=0.8)
# Its white window: the amber bulb above, the reversing light below, each in a ribbed bowl.
atlas.tile('back', 64, 100, box(WINDOW, 0.002), '#b9c1c5', (0.12, 0.35))
CELLS = np.array([(4.942, 0.908), (4.973, 0.844)])
for (cx, cz), ribs, bulb, spark in zip(CELLS, ('#f3cf9a', '#f8fafb'), ('#b8631d', '#6f7a80'), ('#ffd9a0', '#e9eef0')):
    atlas.shade(lambda x, z: ((z > 0.8775) == (cz > 0.8775)) * np.clip((0.036 - np.hypot(x - cx, z - cz)) / 0.004, 0, 1) * (0.5 + 0.5 * np.sin(np.arctan2(z - cz, x - cx) * 20)), ribs)
    atlas.shade(lambda x, z: ((z > 0.8775) == (cz > 0.8775)) * np.clip((0.036 - np.hypot(x - cx, z - cz)) / 0.004, 0, 1) * (0.5 - 0.5 * np.sin(np.arctan2(z - cz, x - cx) * 20)) * 0.55, '#7a858b')
    atlas.fill(circle(cx, cz, 0.0115, 16), '#59646a', soft=0.004).fill(circle(cx, cz, 0.0080, 12), bulb, soft=0.003).fill(circle(cx - 0.002, cz + 0.002, 0.003, 8), spark, soft=0.002)
atlas.line([(4.93, 0.877), (5.03, 0.878)], 0.005, '#f4f6f7').line(WINDOW, 0.007, '#eef1f3', closed=True)

atlas.tile('fog', 170, 52, box(FOG, 0.002), '#e4e9eb', SILVER)
crystal(FOG, 26, ('#f6f8f9', '#dfe5e8', '#b4bdc2', '#eef2f3'), 3)
(half, _), (lens, height) = N([(2.176, 0.536, 0.33)])[0], N([(2.147, 0.586, 0.334)])[0]
atlas.shade(lambda x, y: 0.7 * (x < half) * (np.sin(x * 2 * np.pi / 0.0085) > 0), '#8d979d')
atlas.fill(circle(lens, height, 0.040, 20, 0.027), '#3a4247', soft=0.006).fill(circle(lens, height, 0.030, 16, 0.021), '#c6d0d6', soft=0.008).fill(circle(lens + 0.006, height + 0.006, 0.010, 12, 0.008), '#ffffff', soft=0.006)
atlas.line([(half, 0.29), (half, 0.38)], 0.004, '#5a6166').line(FOG, 0.005, '#4a5055', closed=True)

# Wheels: along a spoke from the hub outwards, over the lip from inside, and what is in the middle.
atlas.tile('spoke', 40, 40, (-1, 0, 1, 1), '#cdd1d4', (0.30, 0.40))
atlas.tile('blade', 24, 12, (-1, 0, 1, 1), '#b4b9bd', (0.36, 0.25))
for side in (-1, 1):
    atlas.at = 'spoke'
    atlas.fill([(side * 0.80, 1.05), (side * 1.02, 1.05), (side * 0.90, 0.78)], '#70757a').line([(side * 0.93, 0), (side * 0.93, 0.60), (side * 0.78, 1)], 0.05, '#f7f9fa')
    atlas.at = 'blade'
    atlas.line([(side * 0.84, 0), (side * 0.84, 1)], 0.12, '#e6eaec').line([(side * 0.68, 0), (side * 0.68, 1)], 0.10, '#8b9094')
atlas.tile('lip', 12, 24, (0, 0, 1, 1), '#c6cbce', (0.25, 0.5)).shade(lambda x, r: r > 0.52, '#f1f4f5').line([(0, 0.46), (1, 0.46)], 0.10, '#83888c')
atlas.tile('cone', 12, 24, (0, 0, 1, 1), '#b9bec2', (0.36, 0.25)).shade(lambda x, r: np.clip(1 - r / 0.8, 0, 1) * 0.8, '#3c4043').line([(0, 0.93), (1, 0.93)], 0.05, '#7f8488')
atlas.tile('hub', 32, 32, (-1, -1, 1, 1), '#c9ced2', (0.3, 0.4)).line(circle(0, 0, 0.88, 24), 0.10, '#6b7074', closed=True).fill(np.array(BOWTIE) * 1.1, '#b98a35')
atlas.tile('cover', 40, 40, (-1, -1, 1, 1), '#b4b9bd', (0.36, 0.25)).line(circle(0, 0, 0.90, 28), 0.09, '#6c7175', closed=True).line(np.array(BOWTIE) * 0.95, 0.07, '#7b8084', closed=True)
atlas.tile('squares', 128, 16, (0, 0, 16, 2), '#15171a', (0.4, 0)).shade(lambda x, y: (np.floor(x) + np.floor(y)) % 2, '#f5b800')
atlas.tile('sign', 128, 32, (0, 0, 4, 1), '#f08a12', (0.35, 0)).text('TAXI', 0.62, 0.2, 0.62, '#101214', bold=1.2)

# Made up: none of them is taken from the photographs.
PLATES = ['01 U 413 TB', '01 E 860 QA', '01 G 275 SA', '10 H 519 RB', '01 L 638 ZA', '01 Y 194 VB', '01 O 752 MA', '01 C 087 PC', '01 T 926 EB', '10 D 341 HA', '01 R 508 YA', '01 N 163 GB', '01 K 897 FB', '30 B 452 NA', '01 V 730 DB', '20 M 615 OA']
plates = number_plates(PLATES)

# Two tints of glass side by side: windows, and the clear cover of the lamps.
panes = Picture('panes', 32, 16)
panes.px[:, :16], panes.px[:, 16:] = rgb('#16211f'), rgb('#b9c6cd')
VEIL = np.where(np.arange(32) < 16, 0.55, 0.05)[None].repeat(16, 0)
GLASS, CLEAR = ('Glass', (0.25, 0.5)), ('Glass', (0.75, 0.5))


# ---------- the car ----------

# The names on the lid and the wings, drawn with a broad pen: each letter one high and one wide.
LETTERS = {
    'A': [[(0, 0), (0.35, 1), (0.65, 1), (1, 0)], [(0.2, 0.33), (0.8, 0.33)]], 'C': [[(1, 1), (0.2, 1), (0, 0.75), (0, 0.25), (0.2, 0), (1, 0)]], 'D': [[(0.7, 0), (0, 0), (0, 1), (0.7, 1), (1, 0.7), (1, 0.3), (0.7, 0), (0.6, 0)]],
    'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, 0.5), (0.9, 0.5)]], 'G': [[(1, 1), (0.2, 1), (0, 0.75), (0, 0.25), (0.2, 0), (1, 0), (1, 0.5), (0.55, 0.5)]], 'I': [[(0, 0), (0, 1)]], 'L': [[(0, 1), (0, 0), (0.9, 0)]],
    'N': [[(0, 0), (0, 1)], [(0, 1), (1, 0)], [(1, 0), (1, 1)]], 'R': [[(0, 0), (0, 1), (0.8, 1), (1, 0.85), (1, 0.6), (0.8, 0.42), (0.1, 0.42)], [(0.55, 0.42), (1, 0)]], 'T': [[(0, 1), (1, 1)], [(0.5, 1), (0.5, 0)]], 'X': [[(0, 0), (1, 1)], [(0, 1), (1, 0)]],
}

def disc(car, x, y, alloy):
    """A tyre with the alloy wheel of six spreading spokes, or a steel one under a cap with seven straight blades; facing +y, drawn at both sides."""
    rim, first = 0.1996, len(car.p)
    ring, h = tyre(car, x, y, TYRE, 0.195 if alloy else 0.185, rim, atlas, 32)
    for p, uv in zip(car.p[first:first + 2], car.uv[first:first + 2]):  # the ribs of the tread come over the edge
        q = p.reshape(-1, 3) - [x, 0, TYRE]
        uv[:] = atlas.uv('flank', np.column_stack([np.round(np.arctan2(q[:, 2], q[:, 0]) * 16 / np.pi) % 2, np.hypot(q[:, 0], q[:, 2])])).reshape(-1, 3, 2)
    band = lambda a, b, uv, step=1, **k: car.grid('Rest', [a[::step], b[::step]], uv, True, closed=(False, True), **k)
    slope = lambda name: atlas.uv(name, [(0.5, 1), (0.5, 0)])
    def fan(c, uv):
        car.flat('Rest', [[p, q, c.mean(0)] for p, q in zip(c, np.roll(c, -1, 0))], uv, True, (0, 1, 0))
    if alloy:
        count, look, flank, hub, middle, low, high = 6, 'spoke', 'rimside', 0.42, ('hub', 0.16), h - 0.020, h - 0.009
        rows = (0.37, 0.113, 0), (0.72, 0.172, 0.5), (0.935, 0.252, 1)
        band(ring(rim * 1.025, h + 0.002), ring(rim * 0.915, h - 0.008), slope('lip'), out=(x, y - 0.6, TYRE))
        band(ring(rim * 0.915, h - 0.008), ring(rim * 0.88, h - 0.085), flat(flank), out=(x, y, TYRE), inward=True)
        fan(ring(rim * 0.88, h - 0.085), flat('dark')), fan(ring(rim * 0.66, h - 0.070)[::2], flat('brake'))
    else:
        count, look, flank, hub, middle, low, high = 7, 'blade', 'capside', 0.36, ('cover', 0.26), h + 0.004, h + 0.0015
        rows = (0.30, 0.145, 0), (0.62, 0.150, 0), (1.01, 0.160, 1)
        band(ring(rim * 1.025, h + 0.002), ring(rim * 0.74, h - 0.030), slope('cone'), out=(x, y - 0.6, TYRE))
        fan(ring(rim * 0.74, h - 0.030), flat('dark'))
    metal = flat('rim' if alloy else 'cap')
    a, b = ring(rim * hub, low)[::2], ring(rim * middle[1], low)[::2]
    car.flat('Rest', [t for p, q, r, s in zip(a, np.roll(a, -1, 0), np.roll(b, -1, 0), b) for t in ([p, q, r], [p, r, s])], metal, True, (0, 1, 0))
    band(ring(rim * hub * 1.07, low - 0.035), ring(rim * hub, low), flat(flank), 2, out=(x, y, TYRE))
    c = ring(rim * middle[1], low + 0.001)[::2]
    q = (c - [x, 0, TYRE])[:, [0, 2]] / (rim * middle[1])
    fan(c, atlas.uv(middle[0], np.stack([q, np.roll(q, -1, 0), 0 * q], 1).reshape(-1, 2)).reshape(-1, 3, 2))
    for k in range(count):
        a = np.pi / 2 + 2 * np.pi * k / count
        at = lambda d, w, out: (x + rim * (d * math.cos(a) - w * math.sin(a)), y + out, TYRE + rim * (d * math.sin(a) + w * math.cos(a)))
        for (d, w, o), (d1, w1, o1) in zip(rows, rows[1:]):
            o, o1 = (low + (high - low) * v - 0.0005 * (not v) for v in (o, o1))
            share, share1 = ((v - rows[0][0]) / (rows[-1][0] - rows[0][0]) for v in (d, d1))
            car.flat('Rest', [[at(d, -w, o), at(d1, -w1, o1), at(d1, w1, o1)], [at(d, -w, o), at(d1, w1, o1), at(d, w, o)]], atlas.uv(look, [(-1, share), (-1, share1), (1, share1), (-1, share), (1, share1), (1, share)]), True, (0, 1, 0))
            for s in (-1, 1):  # the flanks spread towards the dark
                e = [at(d, s * w, o), at(d1, s * w1, o1), at(d1, s * (w1 + 0.045), o1 - 0.034), at(d, s * (w + 0.045), o - 0.034)]
                car.flat('Rest', [[e[0], e[1], e[2]], [e[0], e[2], e[3]]], flat(flank), True, np.array(at(0, s, 0.6)) - (x, y, TYRE))
    if alloy:
        for k in range(4):
            b = math.radians(55 + 90 * k)
            for size, corners, name, out in ((0.0150, 8, 'dark', 0.0032), (0.0090, 6, 'badge', 0.0045)):
                car.plaque('Rest', circle(0, 0, size, corners), (x + rim * 0.285 * math.cos(b), y + low + out, TYRE + rim * 0.285 * math.sin(b)), (-1, 0, 0), (0, 0, 1), 0, flat(name), mirror=True)


def reflector(car, look):
    """The main lamp: a bowl let into the floor of the headlamp, with the picture of its flutes and bulb, behind the same glass."""
    out = car.normals(body.wrap, EYE)
    rim, back = body.wrap(EYE) - out * 0.022, -unit(*(out.mean(0) + [0.8, 0, 0]))
    share = np.array([1, 0.80, 0.45, 0.04])[:, None, None]
    p = rim.mean(0) + (rim - rim.mean(0)) * share + back * 0.055 * (1 - share ** 2)
    turn = (EYE - EYE.mean(0)) / np.abs(EYE - EYE.mean(0)).max(0)
    uv, n = atlas.uv(look, (turn * share).reshape(-1, 2)).reshape(4, -1, 2), len(EYE)
    i, j = (v.ravel() for v in np.meshgrid(range(3), range(n), indexing='ij'))
    corner = [uv[i, j], uv[i + 1, j], uv[i + 1, (j + 1) % n], uv[i, (j + 1) % n]]
    car.grid('Rest', p, np.concatenate([np.stack([corner[c] for c in t], 1) for t in ((0, 1, 2), (0, 2, 3))]), True, out=rim.mean(0) - back * 0.1, closed=(False, True), inward=True)
    car.sheet(body.wrap, EYE, [], EYE.mean(0)[None], CLEAR)


def mirror(car, white):
    """The outside mirror: slices across it, each a flat back and a bent front, on a black foot."""
    slices = [(0.790, 0.62, 0.66), (0.803, 0.86, 0.86), (0.840, 0.97, 0.97), (0.890, 1, 1), (0.935, 0.96, 0.93), (0.958, 0.78, 0.74), (0.969, 0.45, 0.42), (0.973, 0.05, 0.05)]
    profile = [(0, 0.90), (0.10, 1), (0.45, 0.93), (0.78, 0.62), (0.97, 0.12), (0.92, -0.42), (0.60, -0.86), (0.12, -1), (0, -0.92)]
    net = np.array([[(0.590 - 0.010 * d + 0.150 * d * x, y, 1.010 + 0.066 * h * z) for x, z in profile] for y, h, d in slices])
    car.grid('Body', net, white, True, out=(0.64, 0.88, 1.0))
    for end, side in ((net[0], -1), (net[-1], 1)):
        car.flat('Body', [[a, b, end.mean(0)] for a, b in zip(end, np.roll(end, -1, 0))], white, True, (0, side, 0))
    top, low = net[:, 0], net[:, -1]
    car.flat('Rest', [t for a, b, c, d in zip(top, top[1:], low[1:], low) for t in ([a, b, c], [a, c, d])], flat('black'), True, (-1, 0, 0))
    car.plaque('Rest', rounded([(-0.074, -0.050), (0.072, -0.050), (0.074, 0.050), (-0.072, 0.054)], 0.03, 0.05), (0.5785, 0.880, 1.008), (0, -1, 0), (0, 0, 1), 0, flat('glassmirror'), mirror=True)
    car.blob('Rest', (0.652, 0.836, 0.940), (0.112, 0.190, 0.046), flat('mat'), 0.9, 5, 8, None, True)


def grip(car, x, z, white):
    """A door handle: a bar over its dish, thinner at both ends."""
    share = np.array([-1, -0.93, -0.45, 0.45, 0.93, 1])
    q = np.column_stack([np.full(6, body.s(x)) + 0.104 * share, z + 0.005 - 0.004 * share])
    base, out = body.wrap(q), car.normals(body.wrap, q)
    size = np.array([0.45, 0.86, 1, 1, 0.86, 0.45])[:, None]
    net = np.stack([base + out * (0.002 + 0.024 * o * size) + np.array([0, 0, 0.0135]) * h * size for o, h in ((-0.1, -0.9), (0.75, -1), (1, -0.45), (1, 0.45), (0.75, 1), (-0.1, 0.9))], 1)
    car.grid('Body', net, white, True, out=base.mean(0) - out.mean(0) * 0.05)


def mudflap(car, x):
    """Behind a wheel: a black wedge over the lip of the arch and a plate across, both hanging below the body."""
    edge = np.array([(-0.318, 0.374), (-0.350, 0.368), (-0.372, 0.335), (-0.392, 0.290), (-0.441, 0.220), (-0.439, 0.158), (-0.318, 0.158)]) + [x, 0]
    s = np.array([body.s(v) for v in edge[:, 0]])
    y = body.wrap(np.column_stack([s, np.maximum(edge[:, 1], body.floor(s) + 0.012)]))[:, 1] + 0.010
    side = np.column_stack([edge[:, 0], y, edge[:, 1]])
    car.flat('Rest', [[side[0], a, b] for a, b in zip(side[1:], side[2:])], flat('mat'), True, (0, 1, 0))
    a, b = side[0], side[-1]
    c, d = b * [1, 0, 1] + [0, 0.66, 0], a * [1, 0, 1] + [0, 0.66, 0]
    for look in (-1, 1):
        car.flat('Rest', [[a, b, c], [a, c, d]], flat('mat'), True, (look, 0, 0))


def assemble(trim='base', fine=True):
    """The whole car, or a light copy of the same shape for the middle distance. trim: base, rich or taxi."""
    rich = trim == 'rich'
    car = Car()
    white = coat.uv('white')[0]
    skin = lambda name: ('Body', lambda p: coat.uv(name, p))
    plain = ('Body', lambda p: np.repeat(coat.uv('white'), len(p), 0))
    hole = lambda poly, look, **k: dict(poly=poly, look=look, **k)
    dark, seal, edge, mat, chrome, red = (('Rest', flat(n)) for n in ('dark', 'black', 'grey', 'mat', 'chrome', 'red'))
    glass = GLASS if fine else seal
    round_nose, round_tail = body.s(1.0), body.s(-1.0)
    dense, sparse = (0.07, 0.13) if fine else (0.2, 0.4)
    wrap_edge, deck_edge, cabin_edge = body.outlines(lambda s: dense if s < round_nose or s > round_tail else sparse, 26 if fine else 10)
    up = wrap_edge[:np.argmax(wrap_edge[:, 0]) + 1]
    lo, hi = body.floor(up[:, 0]), body.top(up[:, 0])
    rows = (0.1, 0.22, 0.35, 0.48, 0.61, 0.74, 0.85, 0.92, 0.965) if fine else (0.3, 0.62, 0.88)
    points = np.concatenate([np.column_stack([up[1:-1, 0], (lo + (hi - lo) * v)[1:-1]]) for v in rows])
    if not fine:  # the same rows in the middle of the car: one more would look like a dent in a net this coarse
        share = np.array(rows)
        middle = [np.column_stack([0 * share + up[i, 0], lo[i] + (hi[i] - lo[i]) * share]) for i in (0, -1)]
        wrap_edge = np.concatenate([up, middle[1][::-1], np.column_stack([up[:, 0], lo])[::-1], middle[0]])
    arches = [arch(x, 33 if fine else 13) for x in (FRONT, REAR)]
    lamp = 'lampclear' if rich else 'lamp'
    if fine:
        wanted = []
        for f in body.folds:
            if 'rows' in f:
                path = f['path']
                s = up[(up[:, 0] > max(path[0, 0], 0) + 0.01) & (up[:, 0] < min(path[-1, 0], body.length) - 0.01), 0]
                wanted += [np.column_stack([s, np.interp(s, *path.T) + w]) for w in f['rows']]
        # A row of points a finger away from the lamps.
        for poly in (HEADLAMP, TAILLAMP):
            along = np.roll(poly, -1, 0) - np.roll(poly, 1, 0)
            away = np.column_stack([along[:, 1], -along[:, 0]]) / np.linalg.norm(along, axis=1)[:, None]
            wanted.append((poly + away * 0.026 * (1 if inside(poly, poly[:1] - away[:1] * 1e-4)[0] else -1))[::3])
        # Close neighbours make needles.
        kept = []
        for q, room in [(q, 0.015) for q in np.concatenate(wanted)] + [(q, 0.032) for q in points]:
            if not kept or np.hypot(*(np.array(kept) - q).T).min() > room:
                kept.append(q)
        points = np.array(kept)
        parts = [
            hole(HEADLAMP, ('Rest', on(lamp)), depth=0.022, wall=seal, cover=CLEAR), hole(EYE, None, depth=0.022), hole(TAILLAMP, ('Rest', on('tail')), depth=-0.004, wall=red), hole(WINDOW, ('Rest', on('back')), depth=0.004, wall=chrome),
            hole(FRAMES[0], chrome, depth=-0.008, wall=edge), hole(FRAMES[1], chrome, depth=-0.008, wall=edge), hole(WING, chrome, depth=-0.008), *[hole(o, dark, depth=0.035) for o in OPENINGS],
            hole(POCKET, mat, depth=0.012), hole(FOG, ('Rest', on('fog')), depth=0.024, wall=seal), hole(INTAKE, mat, depth=0.004), hole(MOUTH, dark, depth=0.045, wall=mat),
            hole(RECESS, None), hole(BAR, plain, depth=-0.020), *[hole(m, skin('wrap'), depth=-0.012, wall=plain) for m in MOULDS], hole(FLAP, skin('flap')),
        ]
    else:
        coarse = lambda poly: shape([(*q, 0) for q in poly], 0.3, 0.006)
        parts = [hole(coarse(HEADLAMP), ('Rest', on(lamp))), hole(coarse(TAILLAMP), ('Rest', on('tail'))), hole(coarse(WINDOW), ('Rest', flat('cap'))), *[hole(coarse(f), chrome) for f in FRAMES], *[hole(coarse(o), dark) for o in OPENINGS],
                 hole(coarse(POCKET), mat), hole(coarse(INTAKE), dark)]
    if fine:
        # Beside the bonnet the wing lies almost flat: there it takes the picture seen from above, the gap runs straight in it.
        s = up[(up[:, 0] > body.s(1.878)) & (up[:, 0] < body.sa + 1e-6)]
        parts.append(hole(np.concatenate([s, np.column_stack([s[:, 0], np.maximum(body.floor(s[:, 0]) * 0.045 + s[:, 1] * 0.955, 0.755)])[::-1]]), ('Body', lambda q: coat.uv('deck', body.wrap(q)[:, :2]))))
    if trim == 'taxi':
        a, b = body.s(0.79), body.s(-0.11)
        parts.append(hole([(a, 0.66), (a, 0.76), (b, 0.76), (b, 0.66)], ('Rest', lambda q: atlas.uv('squares', np.column_stack([(q[:, 0] - a) / (b - a) * 16, (q[:, 1] - 0.66) / 0.05])))))
    car.sheet(body.wrap, wrap_edge, [*[hole(a, None, gap=0.03) for a in arches], *parts], points, skin('wrap'), creases=body.creases() if fine else ())
    if fine:
        # The filler is on the right: the left side takes the same place from the picture without it.
        (u0, v0), (u1, v1) = coat.uv('flap', FLAP).min(0), coat.uv('flap', FLAP).max(0)
        for i, (at, uv) in enumerate(zip(car.p, car.uv)):
            left = (at[:, :, 1].mean(1) > 0) & ((uv > (u0 - 1e-6, v0 - 1e-6)) & (uv < (u1 + 1e-6, v1 + 1e-6))).all((1, 2))
            place = FLAP.min(0) + (uv[left] - (u0, v0)) / (u1 - u0, v1 - v0) * np.ptp(FLAP, 0)
            uv[left] = coat.uv('wrap', place.reshape(-1, 2)).reshape(-1, 3, 2)
        # The mouldings end in a slope lit like the door: a square end looks like a black hole on a dark car.
        for tips, way in ((S([(0.838, 0.579), (0.848, 0.563), (0.838, 0.544)]), 0.03), (S([(-0.922, 0.635), (-0.876, 0.582)]), -0.03)):
            lifted = lambda q: body.wrap(q) + car.normals(body.wrap, q) * 0.012
            old, out = lifted(np.array(tips)), car.normals(body.wrap, np.array(tips)).mean(0)
            shift = (lifted(np.array(tips) + [way, 0]) - old).mean(0)
            for p, n in zip(car.p, car.n):
                for side in (np.array([1, 1, 1]), np.array([1, -1, 1])):
                    n[((np.abs(n[..., 0]) > 0.6) & (np.linalg.norm(p - old.mean(0) * side, axis=2) < 0.05)).all(1)] = out * side
                    p[distance(old * side, p.reshape(-1, 3), False).reshape(-1, 3) < 2e-3] += shift * side
    ridge = deck_edge[(deck_edge[:, 0] < body.x0) & (deck_edge[:, 0] > body.x1) & (deck_edge[:, 1] > 0.3), 0]  # along the roof edge
    trimmed = lambda poly: shape(poly, 0.3, 0.0015 if fine else 0.012)
    roof = [hole(trimmed(p), look, depth=sunk * fine, wall=seal) for p, look, sunk in ((SCREEN, seal, 0.003), (PANE, glass, 0.007), (BACK, seal, 0.003), (BACKPANE, glass, 0.007))]
    if rich:
        roof.append(hole(SUNROOF, seal, depth=0.003 * fine))
    if fine:
        # Beside the edges the rows stand opposite their points: anything else makes the light ripple there.
        way = np.roll(deck_edge, -1, 0) - np.roll(deck_edge, 1, 0)
        inward = np.column_stack([-way[:, 1], way[:, 0]]) / np.linalg.norm(way, axis=1)[:, None]
        rim = deck_edge[:, 1] > 0.03
        inner = np.concatenate([body.deck_points(np.arange(-2.05, 2.05, 0.145), [0.34, 0.68]), *[(deck_edge + inward * d)[rim] for d in (0.022, 0.075)]])
        inner = inner[inner[:, 1] > 0.02]
    else:
        inner = lattice(np.arange(-2.0, 2.0, 0.35), [0.35, 0.58])
    car.sheet(body.deck, deck_edge, roof, inner, skin('deck'), creases=body.creases(0.12, body.ridges) if fine else ())
    # The rear post turns from the side to the roof within a hand's breadth.
    low_edge = np.array([p[:2] for p in FRAME[10:16]] + [(-1.36, 1.004), (-1.70, 1.004)])[::-1]
    def post(x, share):
        lo, hi = np.interp(x, *low_edge.T), body.cabin_edges(x)[1]
        return np.column_stack([x, lo + (hi - lo) * share])
    car.sheet(body.cabin, cabin_edge, [hole(trimmed(FRAME), seal, depth=0.003 * fine), *[hole(trimmed(w), glass, depth=0.009 * fine, wall=seal) for w in WINDOWS if fine]],
              np.concatenate([lattice(np.arange(-1.0, 0.9, 0.16), [1.09, 1.21]), *[post(ridge[(ridge > -1.67) & (ridge < -0.9)], k) for k in (0.30, 0.62, 0.90)]]) if fine else lattice(np.arange(-1.6, 0.9, 0.4), [1.15]), skin('cabin'), sign=-1, lining=(flat('inside'), 0.022) if fine else None)

    for x, cut in zip((FRONT, REAR), arches):
        first = len(car.p)
        if fine:
            disc(car, x, 0.740, rich)
        else:
            far_wheel(car, x, 0.740, TYRE, 0.195, 0.2, atlas)
            back = np.insert(circle(x, TYRE, TYRE, 12), 1, 0.740 - 0.0975, 1)
            car.flat('Rest', [[a, b, back.mean(0)] for a, b in zip(back, np.roll(back, -1, 0))], flat('dark'), True, (0, -1, 0))
        for p in car.p[first:]:
            p[..., 2] = np.maximum(p[..., 2] - SAG, 0)
        above = cut[cut[:, 1] > body.floor(cut[:, 0])]
        foot = lambda q: np.array([[q[0], body.floor(q[0])]])
        cut = body.wrap(np.concatenate([foot(above[0]), above, foot(above[-1])]))
        wheel_arch(car, cut, (x, 0, TYRE), 0.52, flat('dark'))
        # The back wall of the niche down to the floor.
        car.flat('Rest', [[*(cut[[0, -1]] * [1, 0, 1] + [0, 0.52, 0]), (x, 0.52, TYRE)]], flat('dark'), True, (0, 1, 0))

    # Under the floor: nobody should see the sky through the car. It steps in at the wheels, else the sun comes through beside them.
    keel = lambda x: body.wrap(np.array([[x, body.floor(x)]]))[0] + [0, -0.002, 0.004]
    low = [(s, 0, keel(s)) for s in np.linspace(0, body.length, 26 if fine else 12) if all(abs(keel(s)[0] - x) > 0.35 for x in (FRONT, REAR))]
    for x in (FRONT, REAR):
        for side in (1, -1):
            s = body.s(x + side * 0.345)
            low += [(s, 0, keel(s)), (s, side, keel(s) * [1, 0, 1] + [0, 0.52, 0])]
    low = np.array([p for *_, p in sorted(low, key=lambda q: q[:2])])
    car.grid('Rest', [low, low * [1, -1, 1]], flat('dark'), out=(0, 0, 3))

    if fine:
        mirror(car, white)
    else:
        car.blob('Body', (0.655, 0.880, 1.004), (0.150, 0.180, 0.140), white, 0.6, 4, 6, None, True)
    at = lambda q, out=0.0: body.wrap(q)[0] + car.normals(body.wrap, q)[0] * out
    spot = lambda x, y, z, out=0.0: at(np.array(N([(x, y, z)])), out)
    number, holder = [(0, 0), (0.52, 0), (0.52, 0.112), (0, 0.112)], [(-0.006, -0.006), (0.526, -0.006), (0.526, 0.118), (-0.006, 0.118)]
    for where, right, tall in (((2.2415, -0.26, 0.374), (0, 1, 0), unit(-0.047, 0, 1)), ((-2.1165 if fine else -2.160, 0.26, 0.704), (0, -1, 0), unit(0.097, 0, 1))):
        car.plaque('Rest', holder, where, right, tall, 0.007, flat('black'))
        car.plaque('Plate', number, where + np.cross(right, tall) * 0.0085, right, tall, 0, lambda q: plates.uv(PLATES[0], q))
    bowtie(car, atlas, spot(2.183, 0, 0.6285) + [0.006, 0, 0], (0, 1, 0), unit(-0.40, 0, 0.92), 0.125)
    bowtie(car, atlas, spot(-2.135, 0, 0.958) - [0.004, 0, 0], (0, -1, 0), unit(0.33, 0, 0.94), 0.145)
    if trim == 'taxi':
        top = body.deck(np.array([[-0.05, 0]]))[0]
        for turn in (1, -1):
            car.plaque('Rest', [(-0.22, 0), (0.22, 0), (0.19, 0.115), (-0.19, 0.115)], top + [turn * 0.055, 0, -0.005], (0, turn, 0), (-turn * 0.25, 0, 0.97), 0, lambda q: atlas.uv('sign', np.column_stack([(q[:, 0] + 0.22) / 0.11, q[:, 1] / 0.115])))
        rim = lambda x, y, z: top + [x, y, z]
        car.flat('Rest', [t for y in (1, -1) for t in ([rim(0.055, y * 0.22, -0.005), rim(-0.055, y * 0.22, -0.005), rim(-0.026, y * 0.19, 0.107)], [rim(0.055, y * 0.22, -0.005), rim(-0.026, y * 0.19, 0.107), rim(0.026, y * 0.19, 0.107)])]
                 + [[rim(0.026, -0.19, 0.107), rim(0.026, 0.19, 0.107), rim(-0.026, 0.19, 0.107)], [rim(0.026, -0.19, 0.107), rim(-0.026, 0.19, 0.107), rim(-0.026, -0.19, 0.107)]], atlas.uv('sign', [[0.2, 0.9]])[0], towards=(0, 0, 1))
    if not fine:
        return car

    # The number plate at the back stands in a hollow with sloping sides and a ledge below.
    rim = body.wrap(RECESS)
    deep = np.column_stack([0 * rim[:, 0], np.minimum(rim[:, 1], 0.268), np.clip(rim[:, 2], 0.668, 0.8755)])
    deep[:, 0] = -2.112 + 0.097 * (deep[:, 2] - 0.76)
    side = np.clip((rim[:, 2] - 0.660) / 0.03, 0, 1)[:, None]
    face = side * unit(-1, -0.28, 0.1) + (1 - side) * unit(-0.3, 0, 1)
    face /= np.linalg.norm(face, axis=1)[:, None]
    net = [((i, 0), (i + 1, 0), (i + 1, 1)) for i in range(len(rim) - 1)] + [((i, 0), (i + 1, 1), (i, 1)) for i in range(len(rim) - 1)]
    tone = lambda z: coat.uv('hollow', np.column_stack([0 * z + 0.5, z]))
    car.add('Body', [[(rim, deep)[k][i] for i, k in q] for q in net], [[face[i] for i, _ in q] for q in net], np.array([[tone(np.array([(rim, deep)[k][i][2]]))[0] for i, k in q] for q in net]), True)
    wall = np.array([[p, q, deep.mean(0) * [1, 0, 1]] for p, q in zip(deep, deep[1:])])
    car.flat('Body', wall, tone(wall[..., 2].ravel()), True, (-1, 0, 0))

    # Black bars of the grille, bent like the nose.
    for z, wide in ((0.6655, 0.309), (0.6545, 0.302), (0.605, 0.269), (0.5925, 0.258), (0.580, 0.244), (0.567, 0.215), (0.309, 0.396), (0.290, 0.404)):
        y = np.linspace(-wide, wide, 7)
        s = np.array([body.s(('front', abs(k))) for k in y])
        front = [(body.wrap(np.column_stack([s, z + dz + 0 * s])) - car.normals(body.wrap, np.column_stack([s, z + 0 * s])) * sunk) * np.column_stack([1 + 0 * y, np.where(y < 0, -1, 1), 1 + 0 * y]) for dz, sunk in ((0.0022, 0.030), (0.0022, 0.010), (-0.0022, 0.011))]
        car.grid('Rest', front, flat('slat'), out=(1.9, 0, z - 0.25))

    # Cabin: seen only through dark glass, so blocks will do.
    s = np.linspace(body.s(0.95), body.s(-1.60), 8)
    top = body.wrap(np.column_stack([s, body.top(s) - 0.006])) - [0, 0.017, 0]
    # Not into the wheel arches.
    inner = np.array([top, np.column_stack([top[:, 0], top[:, 1] * 0.93, np.where(top[:, 0] < -0.75, 0.66, 0.40)])])
    car.grid('Rest', inner, flat('inside'), True, out=(-0.3, 5, 0.8))
    car.grid('Rest', [inner[1], inner[1] * [1, -1, 1]], flat('inside'), out=(0, 0, -9))
    x = np.linspace(0.28, -1.04, 5)
    car.grid('Rest', [np.column_stack([x, 0 * x + y, body.deck(np.column_stack([x, 0 * x + y]))[:, 2] - 0.03]) for y in (-0.49, -0.25, 0.25, 0.49)], flat('seat'), out=(-0.4, 0, 9))
    # The dash and the shelf reach under the edge of the glass, else the road shines through.
    def below(x, bend, y):
        x = x - bend * (y / 0.62) ** 2
        return x, y, body.deck(np.array([[x, y]]))[0, 2] - 0.024
    across = np.linspace(-0.62, 0.62, 7)
    car.grid('Rest', [[below(1.09, 0.24, y), (0.70, y * 1.13, 0.936), (0.55, y * 1.15, 0.92), (0.51, y * 1.12, 0.66), (0.53, y * 1.12, 0.40)] for y in across], flat('inside'), out=(0.95, 0, 0.4))
    car.grid('Rest', [[(-1.10, y, 0.40), (-1.14, y, 0.965), below(-1.77, -0.16, y * 0.97)] for y in across], flat('inside'), out=(-1.45, 0, 0.3))
    lean = lambda k: lambda p: p - np.column_stack([p[:, 2] * k, 0 * p[:, 0], 0 * p[:, 0]])
    for x, y, wide, head in ((-0.10, 0.33, 0.48, 1.155), (-0.98, 0.27, 0.48, 1.095)):
        car.blob('Rest', (x, y, 0.76), (0.17, wide, 0.66), flat('seat'), 0.5, 5, 8, lean(0.28), True)
        car.blob('Rest', (x - 0.16, y, head), (0.10, 0.25, 0.16), flat('seat'), 0.65, 5, 8, lean(0.2), True)
    car.blob('Rest', body.deck(np.array([[-1.62, 0]]))[0] - [0, 0, 0.045], (0.05, 0.26, 0.035), flat('red'), 0.5, 4, 8)  # the third brake light
    turn = np.linspace(0, 2 * np.pi, 11)
    car.rod('Rest', np.column_stack([0.43 + 0.07 * np.sin(turn), 0.33 + 0.18 * np.cos(turn), 0.90 + 0.16 * np.sin(turn)]), 0.013, flat('black'), 3)
    car.blob('Rest', body.deck(np.array([[0.30, 0]]))[0] - [0.05, 0, 0.085], (0.04, 0.22, 0.060), flat('black'), 0.6, 4, 8)

    reflector(car, 'bowlclear' if rich else 'bowl')
    for x, z in HANDLES:
        grip(car, x, z, white)
    for size, name, out in ((1, 'cap', 0.002), (0.72, 'amber', 0.003)):
        car.plaque('Rest', np.array([(-0.040, 0.016), (0.040, 0.016), (0.030, -0.016), (-0.030, -0.016)])[::-1] * size, spot(1.035, 0.82, 0.727, out), (-1, 0, 0), unit(0, -0.16, 1), 0.003, flat(name), mirror=True)
    car.plaque('Rest', circle(0, 0, 0.010, 8), spot(-2.14, 0, 0.901, 0.0205), (0, -1, 0), unit(0.15, 0, 1), 0, flat('dark'))
    # Names in metal, bent over the body: at the back, and on both wings.
    def letters(word, start, height, name, side=1):
        pen, q, along = 0.24, [], 0
        for c in word:
            for line in LETTERS[c]:
                p = np.array(line, float) * [0.95, 1 - pen] + [along + pen / 2, pen / 2]
                d = np.diff(p, axis=0) / np.linalg.norm(np.diff(p, axis=0), axis=1)[:, None]
                n = np.column_stack([-d[:, 1], d[:, 0]]) * pen / 2
                n = np.concatenate([n[:1], (n[:-1] + n[1:]) / (1 + (d[:-1] * d[1:]).sum(1))[:, None], n[-1:]])
                q += [t for a, b, m, k in zip(p, p[1:], n, n[1:]) for t in ([a + m, a - m, b - k], [a + m, b - k, b + k])]
            along += max(x for line in LETTERS[c] for x, _ in line) * 0.95 + pen + 0.08
        q = np.array(q).reshape(-1, 2) * height
        q = np.array(N([start])[0]) + np.column_stack([side * (q[:, 0] + q[:, 1] * 0.25), q[:, 1]])
        out = car.normals(body.wrap, q)
        car.add('Rest', (body.wrap(q) + out * 0.003) * [1, side, 1], out * [1, side, 1], flat(name))
    letters('GENTRA' if rich else 'LACETTI', (-2.076, 0.540, 0.932), 0.020, 'badge')
    letters('CDX', (1.068, 0.825, 0.668), 0.022, 'badge')
    letters('CDX', (0.992, 0.825, 0.668), 0.022, 'badge', -1)
    car.rod('Rest', [(-1.95, 0.44, 0.285), (-2.13, 0.44, 0.272)], 0.019, flat('pipe'), 8)
    car.plaque('Rest', circle(0, 0, 0.016, 8), (-2.129, 0.44, 0.272), (0, -1, 0), (0, 0, 1), 0, flat('dark'))
    for line in ([(1.110, 0), (1.043, -0.175), (0.907, -0.420), (0.825, -0.590)], [(0.985, 0.526), (1.015, 0.354), (1.030, 0.168), (1.040, -0.020)]):
        car.rod('Rest', body.deck(np.array(line)) + [0, 0, 0.012], 0.008, flat('black'), 3)
    for x in (FRONT, REAR):
        mudflap(car, x)
    return car


# ---------- out ----------

def lights():
    """What shines at night, for OWN in engine/models/models.ts. The game draws every patch flat, so the red glass, bent around the corner, goes there in small cells."""
    glass = TAILLAMP.mean(0) + (TAILLAMP - TAILLAMP.mean(0)) * 0.86
    def cells(places, rows, top=9):
        grid = []
        for s in places:
            z = [p[1] + (q[1] - p[1]) * (s - p[0]) / (q[0] - p[0]) for p, q in zip(glass, np.roll(glass, -1, 0)) if (p[0] - s) * (q[0] - s) < 0]
            grid.append([(s, h) for h in np.linspace(min(z), min(max(z), top), rows + 1)])
        return [lit(body, [a[i], a[i + 1], b[i + 1], b[i]], 0.016) for a, b in zip(grid, grid[1:]) for i in range(rows)]
    first, window, last = glass[:, 0].min() + 0.008, WINDOW[:, 0].min() - 0.008, glass[:, 0].max() - 0.006
    lamp, stop = body.wrap(EYE).mean(0), body.deck(np.array([[-1.62, 0]]))[0]
    return dict(front=[lit(body, EYE.mean(0) + (EYE - EYE.mean(0))[::2] * 0.95, 0.012)], tail=cells(np.linspace(first, window, 4), 3) + cells([window, (window + last) / 2, last], 1, 0.786), third=[-1.62, round(float(stop[2]) - 0.045, 3)], cones=[round(float(v), 2) for v in (lamp[0], lamp[2], lamp[1])])


def materials(shrink=1):
    """The pictures drawn above, for the light copies at a part of their size."""
    def small(image):
        if shrink > 1:
            image.scale(image.size[0] // shrink, image.size[1] // shrink)
            image.pack()
        return image
    return {
        'Body': dict(image=small(coat.image()), rough=0.36, metal=0.0, coat=0.7), 'Glass': dict(image=panes.image(alpha=VEIL), rough=0.04, alpha=0.5),
        'Rest': dict(image=small(atlas.image()), finish=small(atlas.image(finish=True))), 'Plate': dict(image=small(plates.image()), rough=0.35),
    }


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    folder, shown = args[0], args[3] if len(args) > 3 else 'base'
    print('OWN', lights())
    for fine in (False, True):
        clear()
        dress = materials(1 if fine else 2)
        for trim, name in (('base', 'gentra'), ('taxi', 'gentra-taxi'), ('rich', 'gentra-ltz')):
            if fine or trim != 'rich':
                car, path = assemble(trim, fine).build(dress, name), os.path.join(folder, f'{name}.glb' if fine else f'{name}-far.glb')
                export(path)
                assert len(car.data.polygons) <= (14000 if fine else 3000) and os.path.getsize(path) <= (600 if fine else 150) * 1024, f'{path} is too heavy'
                bpy.data.objects.remove(car)
    if len(args) > 1:
        assemble(shown).build(dress, 'shown')
        render(args[1], views={k: v for k, v in VIEWS.items() if len(args) < 3 or k in args[2].split(',')}, body=args[4] if len(args) > 4 else '#f4f4f2')
