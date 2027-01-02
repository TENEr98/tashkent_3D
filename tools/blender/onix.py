"""
Chevrolet Onix, the second generation saloon: on sale in Uzbekistan since November 2022, built in Asaka since February 2023.
blender --background --python-exit-code 1 --python tools/blender/onix.py -- frontend/public/models/cars [folder for pictures] [views] [trim] [colour]
Sizes: 4.474 x 1.730 x 1.471, wheelbase 2.600, track 1.506 / 1.510, tyres 185/65 R15 or 195/55 R16.
Trims: base (LT: halogen lamps, round fog lamps, wheel caps) and rich (Premier: projectors, running lights in the bumper, chrome round
the grille and under the windows, 16 inch alloys).
Measured off photographs with the axles at x = +-1.300; the finished car is moved so that its middle is at the origin.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car_kit import *  # noqa: E402,F403

FRONT, REAR, TYRE = 1.300, -1.300, 0.310
MIDDLE, LIFT = 0.018, 0.010  # the axles are not in the middle; photographs show the car on loaded springs

body = Body(
    plan=[(2.219, 0), (2.212, 0.15), (2.190, 0.30), (2.143, 0.45), (2.070, 0.58), (1.970, 0.695), (1.850, 0.783), (1.68, 0.834), (1.45, 0.854), (1.2, 0.858), (0.9, 0.860), (0, 0.862), (-0.9, 0.860),
          (-1.3, 0.856), (-1.55, 0.841), (-1.75, 0.816), (-1.95, 0.768), (-2.09, 0.695), (-2.175, 0.58), (-2.225, 0.43), (-2.248, 0.22), (-2.255, 0)],
    sections={
        ('front', 0): [(0, 0.045), (0.05, 0.004), (0.09, 0.0), (0.145, 0.032), (0.26, 0.040), (0.42, 0.042), (0.7, 0.060), (0.85, 0.10), (1, 0.12)],
        ('front', 0.5): [(0, 0.045), (0.05, 0.004), (0.09, 0.0), (0.145, 0.048), (0.26, 0.056), (0.42, 0.045), (0.67, 0.050), (0.82, 0.10), (1, 0.14)],
        ('front', 0.68): [(0, 0.04), (0.08, 0.008), (0.13, 0.0), (0.18, 0.040), (0.28, 0.050), (0.42, 0.036), (0.55, 0.030), (0.65, 0.045), (0.80, 0.085), (0.92, 0.13), (1, 0.165)],
        1.60: [(0, 0.045), (0.15, 0.02), (0.45, 0.0), (0.62, 0.012), (0.78, 0.048), (0.88, 0.068), (0.96, 0.090), (1, 0.13)],
        1.3: [(0, 0.035), (0.3, 0.012), (0.5, 0.008), (0.63, 0.010), (0.72, 0.020), (0.77, 0.036), (0.83, 0.066), (0.89, 0.094), (0.95, 0.117), (1, 0.135)],
        0.98: [(0, 0.110), (0.07, 0.060), (0.2, 0.045), (0.35, 0.030), (0.5, 0.013), (0.63, 0.008), (0.75, 0.020), (0.88, 0.052), (0.95, 0.083), (1, 0.120)],
        0.75: [(0, 0.085), (0.07, 0.045), (0.18, 0.012), (0.35, 0.004), (0.6, 0.004), (0.75, 0.018), (0.88, 0.046), (0.95, 0.075), (1, 0.110)],
        0.4: [(0, 0.075), (0.09, 0.050), (0.2, 0.010), (0.35, 0.002), (0.6, 0.004), (0.75, 0.016), (0.89, 0.043), (0.95, 0.068), (1, 0.105)],
        -0.6: [(0, 0.070), (0.09, 0.050), (0.2, 0.010), (0.35, 0.002), (0.6, 0.006), (0.75, 0.022), (0.87, 0.048), (0.94, 0.075), (1, 0.110)],
        -1.3: [(0, 0.050), (0.1, 0.030), (0.2, 0.016), (0.4, 0.010), (0.55, 0.014), (0.65, 0.028), (0.76, 0.055), (0.83, 0.078), (0.89, 0.106), (0.94, 0.140), (1, 0.180)],
        -1.75: [(0, 0.028), (0.12, 0.008), (0.3, 0.0), (0.45, 0.004), (0.6, 0.016), (0.75, 0.032), (0.86, 0.056), (0.93, 0.100), (1, 0.170)],
        ('rear', 0.70): [(0, 0.065), (0.1, 0.015), (0.3, 0.0), (0.45, 0.005), (0.58, 0.016), (0.65, 0.032), (0.75, 0.040), (0.88, 0.055), (0.95, 0.080), (1, 0.125)],
        ('rear', 0.45): [(0, 0.070), (0.1, 0.015), (0.2, 0.0), (0.4, 0.0), (0.55, 0.012), (0.64, 0.035), (0.72, 0.055), (0.86, 0.058), (0.94, 0.068), (1, 0.108)],
        ('rear', 0): [(0, 0.070), (0.1, 0.015), (0.2, 0.0), (0.4, 0.0), (0.55, 0.012), (0.64, 0.035), (0.72, 0.055), (0.86, 0.052), (0.94, 0.070), (1, 0.105)],
    },
    bottom=[(-2.24, 0.300), (-2.0, 0.292), (-1.88, 0.292), (-1.675, 0.271), (-1.3, 0.24), (-0.92, 0.235), (-0.18, 0.223), (0.46, 0.213), (0.93, 0.208), (1.67, 0.213), (2.02, 0.208), (2.13, 0.262), (2.2, 0.262)],
    spine=[(-2.3, 1.07), (-2.2, 1.090), (-2.1, 1.106), (-1.95, 1.118), (-1.80, 1.131), (-1.72, 1.158), (-1.6, 1.206), (-1.4, 1.288), (-1.2, 1.360), (-1.02, 1.409), (-0.85, 1.434), (-0.6, 1.451), (-0.36, 1.456), (-0.1, 1.446), (0.1, 1.425), (0.25, 1.400),
           (0.42, 1.364), (0.6, 1.290), (0.8, 1.194), (1.0, 1.093), (1.1, 1.041), (1.17, 1.004), (1.25, 0.990), (1.35, 0.978), (1.5, 0.957), (1.65, 0.931), (1.79, 0.903), (1.87, 0.876), (1.942, 0.841), (2.017, 0.792), (2.06, 0.762), (2.10, 0.730), (2.3, 0.56)],
    crown=[(-2.2, 0.045), (-2.0, 0.055), (-1.7, 0.035), (-1.4, 0.035), (-1.0, 0.030), (-0.4, 0.032), (0.1, 0.028), (0.35, 0.025), (0.7, 0.025), (0.95, 0.018), (1.1, 0.018), (1.2, 0.035), (1.3, 0.052), (1.5, 0.095), (1.7, 0.090), (1.85, 0.045), (1.96, -0.020), (2.1, -0.030)],
    sweep=[(-2.2, -0.09), (-2.0, -0.08), (-1.8, -0.06), (-1.1, -0.08), (-0.5, 0), (0, 0.03), (0.35, 0.10), (0.95, 0.20), (1.2, 0.12), (1.5, 0.08), (1.7, 0.09), (1.85, 0.12), (1.96, 0.14), (2.1, 0.14)],
    rail=[(1.02, 0), (0.92, 0.722), (0.65, 0.672), (0.35, 0.610), (0.1, 0.580), (-0.35, 0.563), (-0.9, 0.553), (-1.15, 0.560), (-1.4, 0.585), (-1.65, 0.630), (-1.80, 0)],
    belt=[(0.9, 0.952), (0.59, 0.964), (0.215, 0.989), (-0.045, 1.003), (-0.63, 1.032), (-1.07, 1.054), (-1.19, 1.070), (-1.40, 1.125)],
    folds=[
        # The scoop along the doors: its sharp lower edge and the soft valley above it.
        dict(line=[(0.90, 0.337), (0.58, 0.347), (0.33, 0.360), (0.075, 0.375), (-0.20, 0.389), (-0.60, 0.413), (-0.88, 0.436)], out=[(-0.10, 0), (-0.028, 0), (0, 0.013), (0.095, 0)], fade=0.10),
        dict(line=[(0.90, 0.415), (0.58, 0.438), (0.33, 0.476), (0.08, 0.497), (-0.20, 0.517), (-0.49, 0.525), (-0.74, 0.508), (-0.93, 0.480)], out=[(-0.085, 0), (0, -0.020), (0.17, 0)], fade=0.12),
        *[dict(ring=(x, z), out=[(0.364, 0.008), (0.410, 0.009), (0.440, 0.001), (0.475, 0)]) for x, z in ((1.283, 0.325), (-1.290, 0.333))],
        dict(line=[(-1.74, 0.982), (-1.43, 0.974), (-1.09, 0.964), (-0.7, 0.945), (-0.2, 0.922)], out=[(-0.10, 0), (0, 0.005), (0.05, -0.004), (0.12, 0)], fade=0.35),
        # Front bumper: the shelf under the lamps and the splitter.
        dict(line=[(('front', 0.50), 0.577), (('front', 0.64), 0.597), (1.80, 0.606), (1.62, 0.610)], out=[(-0.17, 0), (-0.035, -0.004), (0, 0.012), (0.05, 0)], fade=0.12),
        dict(line=[(('front', 0), 0.290), (('front', 0.40), 0.293), (('front', 0.62), 0.288), (1.69, 0.287)], out=[(-0.08, -0.024), (-0.010, 0.008), (0, 0.012), (0.024, 0.001), (0.05, 0)], fade=0.10),
        # Tail: the shelf across lid and bumper, the edge of the black insert.
        dict(line=[(-1.94, 0.797), (('rear', 0.64), 0.759), (('rear', 0.50), 0.748), (('rear', 0), 0.749)], out=[(-0.08, 0), (-0.02, 0), (0, 0.008), (0.075, -0.008), (0.16, 0)], fade=0.16),
        dict(line=[(('rear', 0.47), 0.484), (('rear', 0.32), 0.430), (('rear', 0), 0.427)], out=[(-0.10, -0.012), (0, 0.008), (0.05, -0.010), (0.16, -0.004), (0.2, 0)], fade=0.04),
    ],
    ridges=[dict(line=[(1.98, 0.455), (1.7, 0.505), (1.4, 0.53), (1.15, 0.545)], out=[(-0.25, 0), (0, 0.011), (0.018, 0.002), (0.045, -0.003), (0.085, -0.005), (0.12, -0.004), (0.18, 0)], fade=0.25)],
)
S = body.places

# ---------- outlines ----------
# Measured off photographs. Front and sides: (way along the body from the middle of the nose, height, radius of the corner).
# Tail: T() counts the way from the middle of the tail.
T = lambda points: [(body.length - t, *rest) for t, *rest in points]

HEADLAMP = rounded([(1.243, 0.811, 0.010), (1.118, 0.8045, 0.05), (1.0, 0.793, 0.05), (0.855, 0.773, 0.05), (0.72, 0.7555, 0.05), (0.606, 0.7345, 0.006), (0.568, 0.699, 0.04), (0.533, 0.666, 0.006), (0.567, 0.648, 0.03), (0.62, 0.630, 0.05),
                    (0.69, 0.6235, 0.05), (0.773, 0.626, 0.05), (0.883, 0.637, 0.05), (0.977, 0.648, 0.05), (1.028, 0.662, 0.05), (1.095, 0.697, 0.05), (1.15, 0.744, 0.05), (1.20, 0.782, 0.05)], step=0.03)
WING = [(0, 0.6515), (0.311, 0.652), (0.436, 0.658), (0.464, 0.667), (0.495, 0.6905), (0.528, 0.7155), (0.556, 0.7285), (0.598, 0.7325), (0.560, 0.698), (0.527, 0.666), (0.485, 0.655), (0.452, 0.646), (0.406, 0.640), (0.342, 0.638), (0, 0.634)]
UPPER = [(0, 0.719), (0.3, 0.7235), (0.5, 0.732), (0.552, 0.7365), (0.524, 0.7165), (0.490, 0.692), (0.458, 0.669), (0.430, 0.661), (0.311, 0.655), (0, 0.6545)]
FRAME = rounded([(0, 0.632, 0), (0.342, 0.636, 0.03), (0.406, 0.638, 0.03), (0.446, 0.6445, 0.004), (0.500, 0.6105, 0.05), (0.542, 0.574, 0.035), (0.519, 0.508, 0.06), (0.486, 0.440, 0.06), (0.447, 0.385, 0.06), (0.424, 0.350, 0.04), (0.392, 0.337, 0.04), (0.315, 0.330, 0.06), (0.15, 0.317, 0.06), (0, 0.3125, 0)], step=0.03)
GRILLE = rounded([(0, 0.630, 0), (0.342, 0.633, 0.03), (0.404, 0.634, 0.03), (0.440, 0.637, 0.004), (0.492, 0.605, 0.05), (0.530, 0.573, 0.035), (0.509, 0.510, 0.06), (0.476, 0.444, 0.06), (0.437, 0.390, 0.06), (0.416, 0.360, 0.04), (0.388, 0.347, 0.04), (0.315, 0.340, 0.06), (0.15, 0.327, 0.06), (0, 0.3225, 0)], step=0.03)
POCKET = rounded([(0.816, 0.530, 0.014), (0.889, 0.520, 0.02), (0.919, 0.497, 0.02), (0.937, 0.440, 0.04), (0.943, 0.385, 0.02), (0.926, 0.354, 0.03), (0.890, 0.335, 0.03), (0.770, 0.320, 0.06), (0.555, 0.308, 0.004), (0.572, 0.335, 0.012), (0.714, 0.377, 0.03), (0.738, 0.394, 0.03), (0.777, 0.460, 0.06)], step=0.03)
FOG = np.array((0.868, 0.416))
RUNNING = rounded([(0.568, 0.315, 0.004), (0.584, 0.332, 0.01), (0.745, 0.361, 0.02), (0.800, 0.385, 0.01), (0.830, 0.402, 0.004), (0.915, 0.398, 0.01), (0.900, 0.360, 0.02), (0.868, 0.343, 0.03), (0.805, 0.333, 0.03), (0.728, 0.325, 0.03)], step=0.03)
GLOW = rounded([(0.588, 0.320, 0.003), (0.590, 0.327, 0.003), (0.743, 0.351, 0.02), (0.815, 0.369, 0.02), (0.854, 0.393, 0.004), (0.886, 0.392, 0.004), (0.858, 0.355, 0.02), (0.743, 0.334, 0.02)], step=0.03)
REPEATER = rounded([(1.878, 0.727, 0.006), (1.800, 0.722, 0.02), (1.768, 0.709, 0.004), (1.796, 0.689, 0.02), (1.877, 0.688, 0.006)], step=0.02)
TAILLAMP = rounded(T([(0.350, 0.980, 0.010), (0.382, 0.990, 0.03), (0.470, 0.9975, 0.05), (0.618, 1.007, 0.05), (0.765, 1.0135, 0.05), (0.925, 1.012, 0.05), (1.020, 1.006, 0.05), (1.092, 0.979, 0.012), (1.044, 0.932, 0.05), (0.978, 0.890, 0.05), (0.918, 0.855, 0.012),
                       (0.80, 0.853, 0.05), (0.713, 0.859, 0.05), (0.588, 0.892, 0.004), (0.577, 0.877, 0.004), (0.470, 0.887, 0.05), (0.424, 0.902, 0.04), (0.383, 0.938, 0.05)]), step=0.035)
SPLIT = T([(0.622, 1.010), (0.600, 0.945), (0.581, 0.879)])
REFLECTOR = rounded(T([(0.728, 0.561, 0.006), (0.707, 0.582, 0.02), (0.600, 0.601, 0.05), (0.500, 0.605, 0.004), (0.530, 0.578, 0.03), (0.615, 0.565, 0.04)]), step=0.03)
WEDGE = rounded(T([(0.735, 0.555, 0.006), (0.709, 0.588, 0.02), (0.600, 0.606, 0.05), (0.452, 0.609, 0.002), (0.478, 0.590, 0.02), (0.530, 0.572, 0.03), (0.615, 0.559, 0.04)]), step=0.03)
INSERT = rounded(T([(0, 0.627, 0), (0.280, 0.626, 0.04), (0.338, 0.617, 0.04), (0.388, 0.572, 0.05), (0.465, 0.486, 0.02), (0.54, 0.467, 0.05), (0.665, 0.449, 0.05), (0.835, 0.430, 0.05), (0.874, 0.409, 0.03), (0.897, 0.365, 0.03), (0.953, 0.292, 0.03), (0.970, 0.20, 0), (0, 0.20, 0)]), step=0.035)
HANDLES = (-0.018, 0.900), (-0.988, 0.947)
CUP = [(-0.122, 0.004, 0.01), (-0.075, 0.030, 0.05), (0.0, 0.034, 0.05), (0.07, 0.024, 0.05), (0.122, 0.0, 0.01), (0.06, -0.034, 0.05), (0.0, -0.040, 0.05), (-0.07, -0.026, 0.05)]
cup = lambda x, z: np.array([(body.s(x) - q[0], z + q[1]) for q in rounded(CUP, step=0.03)])


def arch(x, z, n):
    a = np.linspace(-0.45, np.pi + 0.45, n)
    return np.column_stack([body.s(x) - 0.364 * np.cos(a), z + 0.364 * np.sin(a)])


ARCHES = (1.283, 0.325), (-1.290, 0.333)


def pane(front, rear, gaps, bulge, n=7):
    """Glass between two cross lines (x in the middle, how far back it bends), `gaps` in from the roof edge at each of them, sides bowed by `bulge`."""
    def across(x, sweep, gap):
        r = np.linspace(0, 1, n)
        x = x - sweep * r**2
        return np.column_stack([x, r * (body.rail(np.clip(x[-1], body.x1, body.x0)) - gap)])
    a, b = across(*front, gaps[0]), across(*rear, gaps[1])
    k = np.linspace(0, 1, n + 1)[1:-1, None]
    edge = a[-1] + (b[-1] - a[-1]) * k
    return np.concatenate([a, edge + np.column_stack([0 * k, bulge * 4 * k * (1 - k)]), b[::-1]])


SCREEN = ((1.205, 0.20), (0.425, 0.105), (0.034, 0.034), 0.006), ((1.135, 0.185), (0.462, 0.10), (0.062, 0.058), 0.006)
BACK = ((-1.020, 0.10), (-1.800, -0.06), (0.030, 0.088), 0.004), ((-1.045, 0.10), (-1.770, -0.05), (0.075, 0.145), 0.008)
# Side windows on (x, z): the black frame with the panel behind the rear door, and the panes in it.
DAYLIGHT = [(0.905, 0.950, 0.012), (0.868, 0.999, 0.05), (0.792, 1.052, 0.05), (0.678, 1.116, 0.05), (0.552, 1.185, 0.05), (0.422, 1.249, 0.05), (0.294, 1.301, 0.05), (0.162, 1.340, 0.05), (0.029, 1.368, 0.05), (-0.103, 1.388, 0.05), (-0.304, 1.401, 0.05), (-0.506, 1.401, 0.05), (-0.841, 1.381, 0.05), (-1.040, 1.337, 0.05), (-1.196, 1.268, 0.05),
            (-1.340, 1.190, 0.05), (-1.394, 1.150, 0.02), (-1.394, 1.080, 0), (-1.200, 1.045, 0), (-0.620, 1.010, 0), (0.0, 0.980, 0), (0.905, 0.930, 0)]  # its lower edge is the belt itself
PANES = [
    [(0.690, 0.968, 0.01), (0.640, 1.105, 0.02), (0.544, 1.160, 0.06), (0.42, 1.223, 0.08), (0.29, 1.276, 0.08), (0.16, 1.317, 0.08), (0.027, 1.346, 0.08), (-0.103, 1.364, 0.08), (-0.219, 1.373, 0.008), (-0.150, 1.019, 0.008), (0.081, 1.001, 0.05), (0.341, 0.985, 0.05)],
    [(-0.366, 1.376, 0.008), (-0.506, 1.376, 0.08), (-0.773, 1.361, 0.08), (-0.940, 1.329, 0.008), (-0.914, 1.055, 0.008), (-0.62, 1.040, 0.05), (-0.333, 1.028, 0.008)],
    [(-0.966, 1.320, 0.006), (-1.050, 1.296, 0.05), (-1.124, 1.266, 0.008), (-1.136, 1.095, 0.02), (-1.061, 1.070, 0.03), (-0.942, 1.057, 0.006)],
]

# Inside the headlamps. Base: a big free-form reflector and the turn signal. Rich: a projector, the high beam and the running light round them.
MAIN = rounded([(1.000, 0.752, 0.02), (0.950, 0.776, 0.03), (0.860, 0.763, 0.05), (0.778, 0.749, 0.02), (0.718, 0.700, 0.04), (0.748, 0.645, 0.03), (0.842, 0.643, 0.05), (0.938, 0.655, 0.03), (0.985, 0.700, 0.04)], step=0.035)
TURN = rounded([(0.735, 0.741, 0.008), (0.618, 0.7265, 0.008), (0.556, 0.670, 0.008), (0.590, 0.652, 0.02), (0.660, 0.641, 0.01), (0.686, 0.690, 0.03)], step=0.03)
EYE = circle(0.885, 0.7185, 0.038, 16)
BEAM = rounded([(0.716, 0.735, 0.008), (0.618, 0.7215, 0.008), (0.562, 0.672, 0.008), (0.600, 0.657, 0.02), (0.725, 0.672, 0.02), (0.757, 0.704, 0.03)], step=0.03)
JAY = rounded([(1.196, 0.790, 0.003), (1.131, 0.743, 0.04), (1.041, 0.693, 0.05), (0.980, 0.673, 0.04), (0.919, 0.664, 0.05), (0.840, 0.660, 0.05), (0.735, 0.664, 0.003), (0.776, 0.670, 0.03), (0.850, 0.671, 0.04), (0.930, 0.685, 0.04), (1.003, 0.716, 0.05), (1.057, 0.758, 0.04), (1.096, 0.785, 0.004)], step=0.03)

# ---------- pictures ----------

class Canvas(Picture):
    """The same drawing, but only the pixels near a shape are measured: the big tiles are mostly empty."""

    def cover(self, points, reach, measure):
        p, px = self.grid()
        points = np.array(points, float)[:, :2]
        close = ((p > points.min(0) - reach - px) & (p < points.max(0) + reach + px)).all(1)
        out = np.zeros(len(p))
        out[close] = measure(points, p[close], px)
        return out

    def fill(self, poly, colour, soft=0.0, alpha=1.0, finish=None):
        return self.blend(self.cover(poly, soft, lambda q, p, px: np.clip(0.5 + distance(q, p) * np.where(inside(q, p), 1, -1) / max(px, soft), 0, 1) * alpha), colour, finish)

    def line(self, points, width, colour, closed=False, soft=0.0, alpha=1.0):
        return self.blend(self.cover(points, width + soft, lambda q, p, px: np.clip(0.5 + (width / 2 - distance(q, p, closed)) / max(px, soft), 0, 1) * min(1, width / px) * alpha), colour)


SEAM = '#17191b'
coat = Canvas('coat', 2048, 936)
coat.tile('wrap', 2048, 380, (0, 0.17, body.length, 0.17 + 376 * body.length / 2044)).tile('deck', 1660, 314, (-2.2, 0, 2.2, 0.82)).tile('white', 12, 12).tile('cabin', 1160, 210, (-1.90, 0.92, 1.10, 1.455))
coat.at = 'wrap'
coat.shade(lambda s, z: 0.30 * np.clip((0.38 - z) / 0.2, 0, 1) ** 1.5, '#5a5c60')


def under(path, drop, wide, dark):
    """The shade under a pressed line: a white car shows its folds by it. Dies away at its ends."""
    for cut in range(5):
        coat.line(path[cut * 2:len(path) - cut * 2] - [0, drop], wide, '#7f848a', soft=wide, alpha=dark / 5)


def scoop(s, z):
    """The doors under their sharp edge look at the road, the valley above it lies in half shade."""
    low, high = (np.interp(s, *f['path'].T) for f in body.folds[:2])
    sill = np.interp(s, *np.array(S([(0.82, 0.266), (-0.18, 0.291), (-0.74, 0.308)])).T)
    a, b = body.folds[0]['path'][[0, -1], 0]
    ends = np.clip(np.minimum(s - a, b - s) / 0.14, 0, 1)
    return ends * np.where(z < low, 0.18 * np.clip((z - sill) / 0.008, 0, 1), 0.13 * np.clip(np.where(z > high, 1 - (z - high) / 0.15, (z - low) / (high - low)), 0, 1))


coat.shade(scoop, '#767d86')
for f, dark in zip(body.folds, (0.22, 0, 0, 0, 0.10, 0.10, 0.26, 0.30, 0.2)):
    if 'ring' in f:
        a = np.linspace(-0.1, np.pi + 0.1, 40)
        coat.line(np.column_stack([f['at'][0] + 0.424 * np.cos(a), f['at'][1] + 0.424 * np.sin(a)]), 0.012, '#7f848a', soft=0.014, alpha=0.20)
    elif dark:
        q = np.linspace(max(f['path'][0, 0], 0) + 0.02, min(f['path'][-1, 0], body.length) - 0.02, 40)
        under(np.column_stack([q, np.interp(q, *f['path'].T)]), 0.012, 0.016, dark)
for path, radius in [
    (S([(0.82, 0.965), (0.834, 0.928), (0.852, 0.862), (0.861, 0.774), (0.856, 0.639), (0.844, 0.513), (0.826, 0.359), (0.820, 0.267)]), 0.05),
    (S([(-0.240, 1.020), (-0.210, 0.906), (-0.196, 0.817), (-0.191, 0.692), (-0.193, 0.520), (-0.188, 0.394), (-0.194, 0.291)]), 0.05),
    (S([(-1.198, 1.08), (-1.209, 0.964), (-1.181, 0.886), (-1.108, 0.785), (-1.036, 0.682), (-0.957, 0.569), (-0.893, 0.461), (-0.848, 0.384), (-0.795, 0.325), (-0.720, 0.307), (-0.176, 0.291), (0.462, 0.273), (0.822, 0.265)]), 0.06),
    (S([(-1.846, 0.888), (-1.64, 0.786), (-1.425, 0.660)]), 0.05), (S([(1.660, 0.702), (1.480, 0.620)]), 0),
    (S([(1.535, 0.811), (1.482, 0.831), (1.360, 0.853), (1.239, 0.874), (1.175, 0.910), (1.120, 0.99)]), 0.05),
    (T([(0.651, 1.06), (0.622, 1.010), (0.581, 0.879), (0.562, 0.840), (0.525, 0.782), (0.477, 0.738), (0.424, 0.706), (0.368, 0.692), (0.280, 0.686), (0, 0.684)]), 0.05),
    ([(0, 0.7195), (0.3, 0.7240), (0.5, 0.7325), (0.60, 0.7365), (0.72, 0.7575), (0.855, 0.775), (1.0, 0.795), (1.118, 0.8065), (1.24, 0.813)], 0.05),
]:
    coat.line(rounded(path, radius, closed=False), 0.0042, SEAM)
for x, z in HANDLES:
    coat.fill(cup(x, z), '#a3a6a9', soft=0.012).fill(cup(x, z - 0.010), '#8e9194', soft=0.02, alpha=0.5)
coat.fill([(0.60, 0.32), (0.70, 0.44), (0.75, 0.56), (0.86, 0.578), (1.05, 0.585), (1.12, 0.50), (1.10, 0.31)], '#b9bcc0', soft=0.06, alpha=0.40)
coat.at = 'deck'
for f in body.ridges:
    q = np.linspace(f['path'][0, 0] + 0.1, f['path'][-1, 0] - 0.1, 40)
    under(np.column_stack([q, np.interp(q, *f['path'].T)]), -0.020, 0.022, 0.30)
coat.line(rounded([(1.155, 0.750), (1.132, 0.728), (1.09, 0.706), (1.02, 0.690)], 0.03, closed=False), 0.0042, SEAM)
coat.line(rounded([(-1.735, 0.545), (-1.735, 0.575), (-1.80, 0.587), (-1.90, 0.590), (-1.975, 0.584), (-2.055, 0.560)], 0.04, closed=False), 0.0042, SEAM)
coat.line([(x, body.rail(x) - 0.026) for x in np.linspace(0.30, -1.10, 20)], 0.006, '#3b3e41')
coat.at = 'cabin'
coat.line([(0.905, 0.955), (0.965, 0.985), (1.01, 1.02)], 0.0036, SEAM)

atlas = Canvas('trim', 512, 512).swatches({
    'wall': ('#222426', 0.85, 0), 'dark': ('#08090a', 0.8, 0), 'black': ('#111214', 0.30, 0), 'mat': ('#212325', 0.75, 0), 'field': ('#383a3d', 0.8, 0), 'grey': ('#55585b', 0.5, 0.2), 'chrome': ('#dfe4e7', 0.07, 1), 'gold': ('#cf9a3a', 0.2, 0.75), 'letter': ('#8f959a', 0.38, 0.7),
    'rim': ('#c3c8cc', 0.32, 0.45), 'slat': ('#1f2123', 0.45, 0), 'rimside': ('#74787c', 0.4, 0.4), 'inside': ('#3a3e42', 0.85, 0), 'seat': ('#4b5055', 0.9, 0), 'red': ('#a01216', 0.12, 0.1), 'wine': ('#43080c', 0.2, 0.2),
    'pipe': ('#4b4846', 0.5, 0.6), 'lens': ('#5d6a74', 0.03, 1), 'light': ('#e9eef1', 0.22, 0), 'bezel': ('#8e969c', 0.2, 0.8), 'glassmirror': ('#a9bac6', 0.04, 1)})
atlas.tile('tread', 48, 12, colour='#17181a', finish=(0.95, 0))
for x in (0.22, 0.42, 0.62, 0.82):
    atlas.line([(x - 0.02, 0), (x - 0.02, 1)], 0.05, '#050506')
atlas.tile('side', 64, 12, colour='#232527', finish=(0.85, 0)).line([(0.10, 0), (0.10, 1)], 0.05, '#0c0d0e', soft=0.04).line([(0.19, 0), (0.19, 1)], 0.03, '#34373a', soft=0.03).line([(0.66, 0), (0.66, 1)], 0.02, '#33363a', soft=0.02).line([(0.74, 0), (0.74, 1)], 0.03, '#101112', soft=0.03)
flat = lambda name: atlas.uv(name)[0]
box = lambda poly, m=0.004: (*(poly.min(0) - m), *(poly.max(0) + m))
on = lambda name: lambda p: atlas.uv(name, p)

# What lies behind the clear covers, drawn in the places of the body.
CHROME = (0.30, 0.9)


def facets(poly, eye, spread, tint='#ffffff'):
    """A free-form reflector: bright round its bulb, darker towards the rim, cut by upright ribs."""
    atlas.fill(poly, '#7f8a93', finish=CHROME).fill(circle(*eye, spread * 1.6, 24, spread * 1.15), '#dfe6ea', soft=spread * 1.2)
    lo, hi = poly.min(0), poly.max(0)
    for k, x in enumerate(np.arange(lo[0], hi[0], 0.019)):
        lean = (x - eye[0]) * 0.18
        atlas.fill([(x - lean, lo[1]), (x + 0.008 - lean, lo[1]), (x + 0.008 + lean, hi[1]), (x + lean, hi[1])], '#4d575f' if k % 2 else '#f4f7f8', soft=0.006, alpha=0.32)
    atlas.fill(circle(*eye, spread * 0.42, 16), tint, soft=spread * 0.35).line(poly, 0.006, '#454e55', closed=True, soft=0.004)


atlas.tile('lamp-base', 336, 92, box(HEADLAMP), '#232b33', (0.22, 0.6))
facets(MAIN, (0.868, 0.712), 0.050), facets(TURN, (0.640, 0.690), 0.030, '#e8a04a')
atlas.line([(1.225, 0.806), (1.12, 0.797), (1.04, 0.775), (1.018, 0.744)], 0.013, '#c5d0d8', soft=0.004).line([(1.022, 0.722), (1.072, 0.722)], 0.009, '#aab6be', soft=0.004).line([(1.20, 0.775), (1.11, 0.705), (1.02, 0.665)], 0.010, '#1a1f24', soft=0.008)
atlas.line([(0.757, 0.735), (0.700, 0.690), (0.722, 0.636)], 0.014, '#e4eaee', soft=0.005).line([(0.60, 0.641), (0.70, 0.632), (0.95, 0.644)], 0.008, '#b4bfc7', soft=0.004)
atlas.tile('lamp-rich', 336, 92, box(HEADLAMP), '#1b2025', (0.22, 0.5))
facets(BEAM, (0.655, 0.696), 0.030)
atlas.line([(0.616, 0.7315), (0.72, 0.748), (0.86, 0.766), (1.0, 0.786), (1.12, 0.797), (1.21, 0.803)], 0.009, '#c9d2d9', soft=0.003).line([(0.545, 0.670), (0.606, 0.728)], 0.012, '#d5dde2', soft=0.003)
atlas.line([(0.565, 0.655), (0.66, 0.6455), (0.76, 0.650)], 0.007, '#aeb9c1', soft=0.003).line([(1.03, 0.755), (0.96, 0.740), (0.945, 0.700)], 0.010, '#5e6a73', soft=0.006)
for x in np.arange(0.60, 0.98, 0.012):
    atlas.line([(x, 0.632 + 0.016 * max(0, x - 0.8)), (x, 0.644 + 0.016 * max(0, x - 0.8))], 0.006, '#8f9ba4' if not 0.70 < x < 0.75 else '#c9701a', soft=0.003)
atlas.tile('tail', 400, 92, box(TAILLAMP), '#33060b', (0.16, 0.25))
atlas.shade(lambda s, z: 0.45 * np.clip((z - 0.985) / 0.03, 0, 1), '#6d1019').shade(lambda s, z: 0.55 * np.clip((body.length - 0.89 - s) / 0.05, 0, 1), '#5a0b11')
for t in np.arange(0.44, 0.80, 0.024):
    atlas.line(T([(t, 0.982 + 0.02 * max(0, t - 0.6)), (t + 0.006, 0.990 + 0.02 * max(0, t - 0.6))]), 0.007, '#a31b20', soft=0.003)
for k in np.arange(0.89, 1.08, 0.016):
    atlas.line(T([(k, 0.90), (k + 0.03, 1.0)]), 0.003, '#420609', soft=0.002).line(T([(k + 0.03, 0.90), (k, 1.0)]), 0.003, '#420609', soft=0.002)
GLOWS = [T(q) for q in (
    [(0.605, 0.9645), (0.750, 0.969), (0.785, 0.975), (0.808, 0.9945), (0.836, 0.996), (0.872, 0.956), (0.761, 0.957), (0.600, 0.952)],
    [(0.600, 0.944), (0.765, 0.9425), (0.790, 0.937), (0.868, 0.886), (0.806, 0.886), (0.752, 0.920), (0.735, 0.9265), (0.597, 0.931)],
    [(0.577, 0.972), (0.378, 0.967), (0.398, 0.938), (0.475, 0.936), (0.508, 0.908), (0.559, 0.907), (0.523, 0.950), (0.426, 0.949), (0.416, 0.957), (0.577, 0.960)])]
for q, tint in zip(GLOWS, ('#ad171a', '#dd211e', '#c91d1c')):
    atlas.fill(q, tint, soft=0.005).fill(np.mean(q, 0) + (np.array(q) - np.mean(q, 0)) * [0.97, 0.80], '#f4473a', soft=0.010, alpha=0.45)
for q in ([(0.760, 0.895), (0.708, 0.922), (0.595, 0.924), (0.590, 0.907), (0.660, 0.895)], [(0.500, 0.903), (0.475, 0.928), (0.406, 0.930), (0.400, 0.918), (0.426, 0.902)]):
    q = T(q)
    atlas.fill(q, '#d9d2cf', soft=0.003, finish=(0.15, 0.6))
    for x in np.arange(min(a for a, _ in q) + 0.012, max(a for a, _ in q) - 0.006, 0.011):
        atlas.line([(x, 0.903), (x, 0.922)], 0.0035, '#8d8683', soft=0.003, alpha=0.8)
atlas.tile('fog', 48, 48, (-0.05, -0.05, 0.05, 0.05), '#16181a').fill(circle(0, 0, 0.041, 24), '#b9c2c8', finish=CHROME).shade(lambda x, y: 0.75 * np.clip(1 - np.hypot(x, y - 0.006) / 0.032, 0, 1), '#3c444a')
for x in np.arange(-0.03, 0.031, 0.01):
    atlas.line([(x, -0.026), (x, 0.026)], 0.003, '#dfe6ea', soft=0.003, alpha=0.5)
atlas.fill(circle(0, 0.002, 0.009, 12), '#fff3dc', soft=0.004)

# Wheels, in shares of their radius.
turned = lambda poly, a: np.array(poly) @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
both = lambda half: [*half, *[(u, -v) for u, v in half[::-1] if v]]
FIFTHS = np.pi / 2 + np.arange(5) * 2 * np.pi / 5
CAP_WINDOWS = [turned(both([(0.36, 0), (0.42, 0.060), (0.60, 0.135), (0.77, 0.195), (0.87, 0.175), (0.895, 0)]), a + np.pi / 5) for a in FIFTHS] + [turned(both([(0.47, 0), (0.51, 0.030), (0.80, 0.055), (0.865, 0.035)]), a) for a in FIFTHS]
ALLOY_WINDOWS = [turned(both([(0.28, 0), (0.33, 0.115), (0.46, 0.195), (0.70, 0.245), (0.885, 0.262), (0.915, 0.20), (0.93, 0)]), a + np.pi / 5) for a in FIFTHS]
for name, ground, windows in (('cap', '#ced2d5', CAP_WINDOWS), ('alloy', '#d6dadd', ALLOY_WINDOWS)):
    atlas.tile(name, 160, 160, (-1.02, -1.02, 1.02, 1.02), ground, (0.36, 0.3))
    atlas.shade(lambda u, v: 0.30 * np.clip(1 - np.hypot(u, v) / 0.5, 0, 1), '#7d8388')
    for a in FIFTHS:
        for side in (-1, 1):
            if name == 'cap':  # the sloping sides of the openings and the bright backs of the spokes
                atlas.fill(turned([(0.34, 0), (0.42, side * 0.085), (0.60, side * 0.165), (0.77, side * 0.235), (0.90, side * 0.20), (0.92, 0)], a + np.pi / 5), '#8b9197' if side > 0 else '#dfe4e7', soft=0.04)
                atlas.line(turned([(0.22, side * 0.085), (0.55, side * 0.085), (0.93, side * 0.125)], a), 0.035, '#f3f5f7', soft=0.03, alpha=0.8)
            else:
                atlas.line(turned([(0.22, side * 0.028), (0.93, side * 0.020)], a), 0.016, '#3f4347', soft=0.010)
                atlas.line(turned([(0.66, side * 0.035), (0.74, side * 0.085), (0.97, side * 0.14)], a), 0.020, '#4b4f53', soft=0.012)
                atlas.fill(turned([(0.74, side * 0.075), (0.97, side * 0.13), (0.97, side * 0.03), (0.80, side * 0.03)], a), '#9aa0a5', soft=0.03)
    for w in windows:  # dark: the light copy has no real openings
        atlas.line(w, 0.024, '#5d6267', closed=True, soft=0.02).fill(w, '#17191b', soft=0.012)
    atlas.line(circle(0, 0, 0.955, 60), 0.02, '#8a8f94', closed=True, soft=0.015)
    atlas.shade(lambda u, v: (np.hypot(u, v) - 0.976) / 0.014, '#191b1d')  # rubber: the edge one sees is a drawn circle, not the corners of the disc
    for k in range(4):
        c = 0.262 * np.array([np.cos(np.pi / 4 + k * np.pi / 2), np.sin(np.pi / 4 + k * np.pi / 2)])
        atlas.fill(circle(*c, 0.068, 20), '#15171a', soft=0.012).fill(circle(*c, 0.036, 14), '#8f959a', soft=0.012)
    atlas.fill(circle(0, 0, 0.165, 30), '#aeb4b9', soft=0.01).line(circle(0, 0, 0.165, 40), 0.014, '#5d6267', closed=True).fill(np.array(BOWTIE) * 0.20, '#8d9398', soft=0.01)
atlas.tile('behind', 96, 96, (-1, -1, 1, 1), '#0b0c0d', (0.6, 0.2)).fill(circle(0, 0, 0.66, 40), '#5d6164', finish=(0.35, 0.8)).fill(circle(0, 0, 0.36, 30), '#1d1f21').line(circle(0, 0, 0.52, 40), 0.02, '#777b7e', closed=True)
atlas.fill(turned([(0.42, -0.30), (0.80, -0.26), (0.80, 0.26), (0.42, 0.30)], 0.5), '#8a8f92', soft=0.03)

PLATES = ['01 B 547 NA', '01 T 208 PC', '01 E 916 KB', '10 A 375 MA', '01 Y 064 LB', '01 N 283 SA', '01 G 719 VA', '30 B 452 CA', '01 X 831 FB', '01 V 690 HA', '10 D 127 QA', '01 O 358 TB', '01 J 946 EA', '20 A 503 RA', '01 W 772 DB', '01 Q 415 ZA']
plates = number_plates(PLATES)

# Three tints of glass side by side: windows on the left half, which some cars have under dark film (engine/people/variety.ts),
# then the clear cover of the headlamps and the red one of the tail lamps.
panes = Canvas('panes', 64, 16)
panes.px[:, :32], panes.px[:, 32:48], panes.px[:, 48:] = rgb('#16211f'), rgb('#b9c6cd'), rgb('#4a050a')
VEIL = np.repeat([0.55, 0.55, 0.05, 0.28], 16)[None].repeat(16, 0)
WINDOW, CLEAR, RUBY = (('Glass', (k, 0.5)) for k in (0.25, 0.625, 0.875))


# ---------- parts ----------

def at(q, out=0.0):
    """Places on the wrap, `out` metres off the paint."""
    q = np.atleast_2d(np.array(q, float))
    return body.wrap(q) + Car.normals(body.wrap, q) * np.reshape(out, (-1, 1))


def thin(poly, slack=0.0017):
    """The outline without the points that hardly bend it."""
    p = [np.array(q[:2], float) for q in poly]
    while len(p) > 4:
        off = [distance(np.array([p[i - 1], p[(i + 1) % len(p)]]), p[i][None], False)[0] for i in range(len(p))]
        i = int(np.argmin(off))
        if off[i] > slack:
            break
        p.pop(i)
    return np.array(p)


def stitch(wrap_edge, cabin_edge, places):
    """More points of the belt that both sheets share: where an outline crosses it, else a crack opens beside the crossing."""
    s = np.linspace(body.sa, body.sc, 4000)
    x = body.wrap(np.column_stack([s, body.top(s)]))[:, 0]
    for at_x in places:
        k = np.interp(-at_x, -x, s)
        wrap_edge = np.insert(wrap_edge, np.argmax(wrap_edge[:, 0] > k), (k, body.top(k)), 0)
        cabin_edge = np.insert(cabin_edge, np.argmax(cabin_edge[:, 0] < at_x), (at_x, body.cabin_edges(np.array([at_x]))[0][0]), 0)
    return wrap_edge, cabin_edge


STROKES = {'O': [[(0.1, 0), (0.7, 0), (0.8, 0.12), (0.8, 0.88), (0.7, 1), (0.1, 1), (0, 0.88), (0, 0.12), (0.1, 0)]], 'N': [[(0, 0), (0, 1), (0.8, 0), (0.8, 1)]], 'I': [[(0.1, 0), (0.1, 1)]], 'X': [[(0, 0), (0.85, 1)], [(0, 1), (0.85, 0)]], 'L': [[(0, 1), (0, 0), (0.6, 0)]], 'T': [[(0, 1), (0.8, 1)], [(0.4, 1), (0.4, 0)]],
           'P': [[(0, 0), (0, 1), (0.65, 1), (0.75, 0.88), (0.75, 0.55), (0.65, 0.43), (0, 0.43)]], 'R': [[(0, 0), (0, 1), (0.65, 1), (0.75, 0.88), (0.75, 0.55), (0.65, 0.43), (0, 0.43)], [(0.35, 0.43), (0.75, 0)]], 'E': [[(0.65, 1), (0, 1), (0, 0), (0.65, 0)], [(0, 0.5), (0.6, 0.5)]], 'M': [[(0, 0), (0, 1), (0.45, 0.35), (0.9, 1), (0.9, 0)]]}


def badge(car, word, t, z, height, wide, thick=0.15):
    """Metal letters on the tail, `t` metres to the left of its middle: strokes of a wide square hand along the paint, lit as one plate."""
    x, middle = 0.0, np.array([[body.length - abs(t), z + height / 2]])
    normal = Car.normals(body.wrap, middle)[0] * [1, np.sign(t), 1]
    for letter in word:
        for stroke in STROKES[letter]:
            for a, b in zip(np.array(stroke), np.array(stroke)[1:]):
                d = (b - a) / np.linalg.norm(b - a) * thick
                n = np.array([-d[1], d[0]])
                q = np.array([a - d * 0.6 - n, b + d * 0.6 - n, b + d * 0.6 + n, a - d * 0.6 + n]) * [wide, 1] * height + [x, 0]
                y = t - q[:, 0]
                p = at(np.column_stack([body.length - np.abs(y), z + q[:, 1]]), 0.005) * np.column_stack([1 + 0 * y, np.sign(y), 1 + 0 * y])
                car.add('Rest', [p[[0, 1, 2]], p[[0, 2, 3]]], np.broadcast_to(normal, (2, 3, 3)), flat('letter'))
        x += (max(q[0] for k in STROKES[letter] for q in k) + 0.42) * height * wide


def dish(car, poly, depths, uv):
    """A hollow mirror with the outline of `poly`: rings of (size, depth) down to its middle."""
    poly = thin(poly)
    c = poly.mean(0)
    net = np.array([c + (poly - c) * k for k, _ in depths])
    place = np.array([at(q, -d) for q, (_, d) in zip(net, depths)])
    first = len(car.p)
    car.grid('Rest', place, uv if not callable(uv) else (0, 0), True, out=at(c, 0.3)[0], closed=(False, True), inward=True)
    if callable(uv):  # drawn in the places of the body, corner by corner
        for k in range(first, len(car.p)):
            corner = car.p[k].reshape(-1, 1, 3) * [1, 1 if k == first else -1, 1]
            car.uv[k] = uv(net.reshape(-1, 2)[((corner - place.reshape(1, -1, 3)) ** 2).sum(2).argmin(1)]).reshape(-1, 3, 2)


def slats(car, opening, levels, sag, deep, n=7):
    """Fins across a grille, each a wedge from the middle of the car to the edge of the opening; they hang by `sag` in the middle."""
    for z, half in levels:
        s = np.linspace(0, 0.6, 400)
        line = np.column_stack([s, z + sag * (s / 0.5) ** 2])
        s = np.linspace(0, s[inside(opening, line + [1e-4, 0])].max() + 0.002, n)
        z = z + sag * (s / 0.5) ** 2
        taper = 1 - 0.25 * (s / s[-1]) ** 4
        top, nose, low = (at(np.column_stack([s, z + dz * half * taper]), -np.full(n, d) - 0.004 * (d < deep) * (s / s[-1]) ** 2) for dz, d in ((1, deep), (-0.25, 0.012), (-0.8, deep)))
        car.grid('Rest', [top, nose], flat('slat'), True, out=(1.5, 0, -2))
        car.grid('Rest', [nose, low], flat('slat'), True, out=(1.5, 0, 3))


def rubber(car, x, y, r, width, rim, segments):
    """A tyre with both of its sides and a closed back: from behind one looks at it from the inside."""
    a = np.linspace(0, 2 * np.pi, segments, endpoint=False) - np.pi / 2
    ring = lambda rad, out: np.column_stack([x + rad * np.cos(a), np.full(segments, y + out), r + rad * np.sin(a)])
    h, mid = width / 2, (rim + r) / 2 + 0.012
    side = [(rim * 0.99, h - 0.004), (mid, h + 0.004), (r - 0.024, h - 0.005), (r - 0.007, h - 0.017)]
    wall, across = [atlas.uv('side', [[k, 0.5]])[0] for k in (0, 0.45, 0.88, 1)], lambda k: atlas.uv('tread', [[k, 0.5]])[0]
    car.grid('Rest', [ring(*q) for q in side], wall, True, closed=(False, True), out=(x, y, r))
    car.grid('Rest', [ring(*side[-1]), ring(r, h - 0.034), ring(r, 0.034 - h), ring(side[-1][0], -side[-1][1])], [across(0), across(0.1), across(0.9), across(1)], True, closed=(False, True), out=(x, y, r))
    car.grid('Rest', [ring(q, -o) for q, o in (side[-1], side[0])], [wall[-1], wall[0]], True, closed=(False, True), out=(x, y, r))
    back = ring(rim * 0.99, 0.004 - h)
    car.flat('Rest', [[p, q, (x, y - h + 0.05, r)] for p, q in zip(back, np.roll(back, -1, 0))], flat('dark'), True, (0, -1, 0))


def disc(car, x, y, r, width, rim, art, windows, hollow, profile, segments=32):
    """A tyre and the face of a wheel cut out of one sheet: `windows` in shares of the radius, sunk by `hollow`; profile: (share, metres out)."""
    rubber(car, x, y, r, width, rim, segments)
    def face(q):
        return np.column_stack([x + q[:, 0], y + width / 2 + np.interp(np.hypot(*q.T) / rim, *np.array(profile).T), r + q[:, 1]])
    a = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    rings = np.concatenate([np.column_stack([np.cos(a), np.sin(a)]) * k * rim for k in (0.17, 0.94)] + [[(0, 0)]])
    car.sheet(face, circle(0, 0, rim, segments), [dict(poly=thin(rounded(w * rim, 0.012, 0.012), 0.0018), look=('Rest', lambda p: atlas.uv('behind', p / rim)), depth=hollow, wall=('Rest', flat('rimside')), gap=0.004) for w in windows], rings, ('Rest', lambda p: atlas.uv(art, p / rim)), sign=-1)


# ---------- the car ----------

def assemble(trim='base', fine=True):
    """The whole car, or a light copy of the same shape for the distance. trim: base (LT) or rich (Premier)."""
    rich = trim == 'rich'
    car = Car()
    white = coat.uv('white')[0]
    skin = lambda name: ('Body', lambda p: coat.uv(name, p))
    hole = lambda poly, look, **k: dict(poly=thin(poly, 0.0017 if fine else 0.007), look=look, **k)
    dark, seal, edge, mat, chrome, bezel, wine, slat = (('Rest', flat(n)) for n in ('dark', 'black', 'grey', 'mat', 'chrome', 'bezel', 'wine', 'slat'))
    glass = WINDOW if fine else seal
    round_nose, round_tail = body.s(1.0), body.s(-1.0)
    dense, sparse = (0.09, 0.16) if fine else (0.15, 0.36)
    rows = (0.1, 0.22, 0.35, 0.48, 0.61, 0.73, 0.83, 0.91, 0.965) if fine else (0.14, 0.36, 0.6, 0.83)
    wrap_edge, deck_edge, cabin_edge = body.outlines(lambda s: dense if s < round_nose or s > round_tail else sparse, 26 if fine else 12, rows)
    wrap_edge, cabin_edge = stitch(wrap_edge, cabin_edge, (0.905, 0.875, -1.394, -1.405))
    up = wrap_edge[1:np.argmax(wrap_edge[:, 0])]
    if fine:
        wrap_net, deck_net, cabin_net = body.nets((wrap_edge, deck_edge, cabin_edge), rows, (0.26, 0.5, 0.7, 0.85, 0.955), (0.3, 0.7, 0.92))
        cabin_net = cabin_net[~np.any([inside(rounded(q, step=0.1), cabin_net) for q in PANES], 0)]  # glass is flat enough without
        lip = (up[:9, 0] + up[1:10, 0]) / 2  # the steep top of the splitter bends too quickly for the columns alone
        wrap_net = np.concatenate([wrap_net, np.column_stack([lip, np.interp(lip, *body.folds[6]['path'].T) + 0.026])])
    else:
        lo, hi = body.floor(up[:, 0]), body.top(up[:, 0])
        wrap_net, deck_net, cabin_net = np.concatenate([np.column_stack([up[:, 0], lo + (hi - lo) * v]) for v in rows]), lattice(np.arange(-2.0, 1.98, 0.28), [0.25, 0.42, 0.56]), lattice(np.arange(-1.7, 0.9, 0.3), [1.1, 1.25])
    arches = [arch(x, z, 30 if fine else 15) for x, z in ARCHES]
    gap = np.array(SPLIT)
    gap = np.concatenate([gap - [0.003, 0], (gap + [0.003, 0])[::-1]])
    if fine:
        # The insert of the tail is lighter round the plate, where it looks at the sky, than below its edge.
        insert, brow = thin(INSERT), body.folds[8]['path']
        below = insert[insert[:, 1] < np.interp(insert[:, 0], *brow.T, left=1) - 0.004]
        below = np.concatenate([below, [(s, np.interp(s, *brow.T) - 0.005) for s in np.linspace(body.length, brow[0, 0] + 0.012, 8)]])
        lamp = hole(HEADLAMP, ('Rest', on('lamp-rich' if rich else 'lamp-base')), depth=0.036, wall=seal, cover=CLEAR)
        inner = [hole(JAY, ('Rest', flat('light')), depth=0.022, wall=bezel, cover=CLEAR), hole(EYE, dark, depth=0.105, wall=chrome, cover=CLEAR), hole(BEAM, dark, depth=0.100, wall=chrome, cover=CLEAR)] if rich else [hole(MAIN, dark, depth=0.110, wall=chrome, cover=CLEAR), hole(TURN, dark, depth=0.095, wall=chrome, cover=CLEAR)]
        fog = [hole(RUNNING, chrome, depth=-0.002, wall=chrome), hole(GLOW, ('Rest', flat('light')), depth=0.006, wall=chrome)] if rich else [hole(circle(*FOG, 0.044, 16), edge, depth=0.012), hole(circle(*FOG, 0.039, 16), ('Rest', lambda p: atlas.uv('fog', p - FOG)), depth=0.018, gap=0.004)]
        details = [
            lamp, *inner, hole(UPPER, dark, depth=0.035), hole(FRAME, chrome if rich else seal, depth=-0.004 if rich else 0.002, wall=edge if rich else seal), hole(GRILLE, dark, depth=0.055, wall=seal), hole(WING, chrome, depth=-0.007, wall=edge),
            hole(POCKET, seal, depth=0.030, wall=seal), *fog, hole(REPEATER, chrome, depth=-0.003, wall=chrome), hole(REPEATER.mean(0) + (REPEATER - REPEATER.mean(0)) * [0.80, 0.52], ('Rest', flat('grey')), depth=0.0),
            hole(TAILLAMP, ('Rest', on('tail')), depth=0.018, wall=wine, cover=RUBY), hole(gap, dark, depth=0.022), dict(poly=insert, look=('Rest', flat('field')), depth=0.010, wall=mat), dict(poly=below, look=mat, depth=0.010), hole(WEDGE, ('Body', lambda p: np.repeat(coat.uv('white'), len(p), 0)), depth=0.006), hole(REFLECTOR, ('Rest', flat('red')), depth=0.003, wall=wine),
            *[hole(cup(x, z), skin('wrap'), depth=0.011) for x, z in HANDLES],
        ]
    else:
        details = [hole(HEADLAMP, ('Rest', on('lamp-base'))), hole(UPPER, dark), hole(GRILLE, slat), hole(WING, chrome), hole(POCKET, seal), hole(TAILLAMP, ('Rest', on('tail'))), hole(INSERT, mat), hole(REFLECTOR, ('Rest', flat('red')))]
    car.sheet(body.wrap, wrap_edge, [*[hole(a, None, gap=0.03) for a in arches], *details], wrap_net, skin('wrap'), creases=body.creases(at=up[:, 0], of=None if fine else body.folds[6:7]))

    n = 7 if fine else 5
    car.sheet(body.deck, deck_edge, [h for a, b in (SCREEN, BACK) for h in (hole(pane(*a, n), seal, depth=0.003 * fine), hole(pane(*b, n), glass, depth=0.006 * fine, wall=seal))],
              deck_net, skin('deck'), creases=body.creases(0.12, body.ridges) if fine else ())
    step = 0.06 if fine else 0.12
    frame = rounded(DAYLIGHT, step=step)
    sides = [hole(frame, seal, depth=0.003 * fine)]
    if rich and fine:  # a chrome strip under the windows, round their rear corner
        x = np.append(np.linspace(0.875, -1.33, 12), -1.405)
        belt = body.cabin_edges(x)[0]
        tail = rounded([(-1.405, 1.128, 0), (-1.413, 1.138, 0.01), (-1.360, 1.187, 0.03), (-1.296, 1.221, 0), (-1.292, 1.211, 0), (-1.350, 1.180, 0.03), (-1.399, 1.137, 0.008), (-1.375, 1.126, 0.01)], step=0.03, closed=False)
        sides.append(hole(np.concatenate([np.column_stack([x, belt - 0.004]), tail, np.column_stack([x, belt + 0.012])[-2::-1]]), chrome, depth=-0.003, wall=chrome))
    car.sheet(body.cabin, cabin_edge, [*sides, *[hole(rounded(p, step=step), glass, depth=0.008 * fine, wall=seal) for p in PANES[:3 if fine else 2]]],
              cabin_net, skin('cabin'), sign=-1, lining=(flat('inside'), 0.022) if fine else None)

    for (x, z), cut in zip(ARCHES, arches):
        above = cut[cut[:, 1] > body.floor(cut[:, 0])]
        foot = lambda q: np.array([[q[0], body.floor(q[0])]])
        wheel_arch(car, body.wrap(np.concatenate([foot(above[0]), above, foot(above[-1])])), (x, 0, z), 0.52, flat('dark'))
    # Under the floor: nobody should see the sky through the car. It shares the points of the body's lower edge, else a line of light crosses the shadow.
    ends = np.array([cut[cut[:, 1] > body.floor(cut[:, 0])][[0, -1], 0] for cut in arches])
    s = np.sort(np.concatenate([[0], up[:, 0], [body.length], ends.ravel(), (ends + [-0.001, 0.001]).ravel()]))
    low = body.wrap(np.column_stack([s, body.floor(s)]))
    for a, b in ends:
        low[(s > a - 1e-4) & (s < b + 1e-4), 1] = 0.63  # up to the wheels
    car.grid('Rest', [low, low * [1, -1, 1]], flat('dark'), out=(0, 0, 3))
    s = np.linspace(0, body.s(1.72), 12 if fine else 5)  # the black apron under the front bumper
    apron = at(np.column_stack([s, body.floor(s) + 0.004]), -0.022)
    car.grid('Rest', [apron, apron + [-0.02, 0, -0.052]], flat('mat'), True, out=(0, 0, 0.2))

    ends = (6, 10) if fine else (4, 6)
    # Mirrors: a black housing, and over its upper part the painted cap, which narrows to the outer end; the front runs back outwards.
    def housing(low, high, grow):
        def shape(p):
            t = np.clip(p[:, 1] / 0.24 + 0.5, 0, 1)
            share = lambda k: 0.5 + p[:, k] / np.abs(p[:, k]).max() / 2
            back, front = 0.577 - 0.028 * t - grow, 0.785 - 0.150 * t**1.4 + grow
            return np.column_stack([back + (front - back) * share(0) - 0.65, p[:, 1], low(t) + (high(t) - low(t)) * share(2) - 1.01])
        return shape
    car.blob('Body', (0.65, 0.893, 1.01), (0.1, 0.240, 0.1), white, 0.62, *ends, housing(lambda t: 0.969 + 0.068 * t**4, lambda t: 1.069 - 0.014 * t**3, 0.002), True)
    car.blob('Rest', (0.65, 0.892, 1.01), (0.1, 0.234, 0.1), flat('black'), 0.62, *ends, housing(lambda t: 0.937 + 0.040 * t**3, lambda t: 1.062 - 0.014 * t**3, -0.002), True)
    car.blob('Rest', (0.805, 0.776, 0.962), (0.200, 0.066, 0.050), flat('black'), 0.7, 4, 6, lambda p: p + np.column_stack([0 * p[:, 0], -0.25 * p[:, 0], 0 * p[:, 0]]), True)
    spot = lambda s, z, out=0.0: at([(s, z)], out)[0]
    plate = lambda q: plates.uv(PLATES[0], q)
    paper = [(0, 0), (0.52, 0), (0.52, 0.112), (0, 0.112)]
    for where, right, tilt in ((spot(0, 0.452) + [0.004, -0.26, 0], (0, 1, 0), (-0.05, 0, 1)), (spot(body.length, 0.470) + [-0.002, 0.26, 0], (0, -1, 0), (0.02, 0, 1))):
        car.plaque('Rest', [(-0.012, -0.012), (0.532, -0.012), (0.532, 0.124), (-0.012, 0.124)], where, right, tilt, 0.007, flat('black'))
        car.plaque('Plate', paper, where + np.cross(right, tilt) * 0.0085, right, tilt, 0, plate)
        car.flat('Rest', [[where + np.array(right) * u + np.array(tilt) * v for u, v in t] for t in (((-0.012, -0.012), (0.532, -0.012), (0.532, 0.124)), ((-0.012, -0.012), (0.532, 0.124), (-0.012, 0.124)))], flat('black'), towards=-np.cross(right, tilt))
    bowtie(car, atlas, spot(0, 0.6505) + [0.004, 0, 0], (0, 1, 0), (-0.13, 0, 0.66), 0.150)
    bowtie(car, atlas, spot(body.length, 0.968) - [0.004, 0, 0], (0, -1, 0), (0.05, 0, 0.66), 0.145)
    if fine:
        furnish(car, rich, white)
    car.p = [p + [MIDDLE, 0, LIFT] for p in car.p]

    for x in (FRONT + MIDDLE, REAR + MIDDLE):
        if not fine:
            far_wheel(car, x, 0.754, TYRE, 0.19, 0.2, atlas)
            car.plaque('Rest', circle(0, 0, 0.199, 14), (x, 0.754 + 0.096, TYRE), (-1, 0, 0), (0, 0, 1), 0, lambda q: atlas.uv('cap', q / 0.199), mirror=True)
        elif rich:
            disc(car, x, 0.754, TYRE, 0.195, 0.207, 'alloy', ALLOY_WINDOWS, 0.045, [(0, -0.016), (0.17, -0.014), (0.30, -0.020), (0.72, -0.012), (0.90, -0.004), (0.96, 0.004), (1, -0.006)])
        else:
            disc(car, x, 0.754, TYRE, 0.185, 0.197, 'cap', CAP_WINDOWS, 0.022, [(0, 0.006), (0.17, 0.007), (0.32, 0.002), (0.80, 0.004), (0.93, 0.003), (0.97, 0.005), (1, -0.006)])
    return car


def shining(rich):
    """What burns at night, for OWN in engine/models/models.ts: patches of light over the glass, the third stop light and the middle of the beams."""
    strips = [[(0.605, 0.9645), (0.750, 0.969), (0.761, 0.957), (0.600, 0.952)], [(0.750, 0.969), (0.785, 0.975), (0.808, 0.9945), (0.836, 0.996), (0.872, 0.956), (0.761, 0.957)],
              [(0.600, 0.944), (0.765, 0.9425), (0.735, 0.9265), (0.597, 0.931)], [(0.765, 0.9425), (0.790, 0.937), (0.868, 0.886), (0.806, 0.886), (0.752, 0.920), (0.735, 0.9265)],
              [(0.577, 0.972), (0.378, 0.967), (0.385, 0.957), (0.577, 0.960)], [(0.523, 0.950), (0.392, 0.948), (0.398, 0.938), (0.475, 0.936)], [(0.523, 0.950), (0.475, 0.936), (0.508, 0.908), (0.559, 0.907)]]
    bow = [[(0.735, 0.664), (0.840, 0.660), (0.850, 0.671), (0.776, 0.670)], [(0.840, 0.660), (0.980, 0.673), (0.930, 0.685), (0.850, 0.671)], [(0.980, 0.673), (1.041, 0.693), (1.003, 0.716), (0.930, 0.685)],
           [(1.041, 0.693), (1.131, 0.743), (1.057, 0.758), (1.003, 0.716)], [(1.131, 0.743), (1.196, 0.790), (1.096, 0.785), (1.057, 0.758)]]
    patch = lambda q: [[round(x + MIDDLE, 3), round(up + LIFT, 3), y] for x, up, y in lit(body, q, 0.010)]
    x, up, y = patch([(0.88, 0.715)])[0]
    return dict(front=[patch(q) for q in ((EYE[::2], thin(BEAM, 0.004), *bow) if rich else (thin(MAIN, 0.004),))], tail=[patch(T(q)) for q in strips], third=[round(MIDDLE - 1.70, 3), round(1.098 + LIFT, 3)], cones=[x, up, y])


def furnish(car, rich, white):
    """What only a near view shows: lamps, grille, cabin, handles, letters."""
    spot = lambda s, z, out=0.0: at([(s, z)], out)[0]
    if rich:
        dish(car, BEAM, [(1, 0.038), (0.86, 0.066), (0.58, 0.088), (0.28, 0.095), (0.01, 0.097)], on('lamp-rich'))
        dish(car, EYE, [(1, 0.034), (0.84, 0.036), (0.82, 0.056)], flat('chrome'))
        dish(car, EYE, [(0.83, 0.056), (0.72, 0.042), (0.48, 0.033), (0.22, 0.029), (0.01, 0.028)], flat('lens'))
        for z in (0.496, 0.464, 0.432):  # three short fins over the running light
            a, b = 0.912, 0.790 - 0.25 * (0.50 - z)
            top, nose, low = (at([(a, z + dz), ((a + b) / 2, z + dz * 0.8), (b, z + dz * 0.4 - 0.006)], [-d, -d, -min(d + 0.012, 0.029)]) for dz, d in ((0.013, 0.029), (-0.004, 0.004), (-0.012, 0.029)))
            car.grid('Rest', [top, nose], flat('slat'), True, out=(1.5, 0, -2)), car.grid('Rest', [nose, low], flat('slat'), True, out=(1.5, 0, 3))
    else:
        dish(car, MAIN, [(1, 0.038), (0.90, 0.062), (0.68, 0.090), (0.38, 0.103), (0.01, 0.107)], on('lamp-base'))
        dish(car, TURN, [(1, 0.038), (0.84, 0.064), (0.50, 0.085), (0.01, 0.091)], on('lamp-base'))
    slats(car, GRILLE, [(0.600, 0.022), (0.553, 0.023), (0.506, 0.023), (0.459, 0.023), (0.412, 0.023), (0.373, 0.018)], 0.016, 0.050)
    slats(car, np.array(UPPER), [(0.702, 0.015), (0.673, 0.014)], 0.006, 0.032)

    # Cabin: seen only through dark glass, so blocks will do.
    s = np.linspace(body.s(0.92), body.s(-1.62), 8)
    top = body.wrap(np.column_stack([s, body.top(s) - 0.006])) - [0, 0.010, 0]
    inner = np.array([top, np.column_stack([top[:, 0], top[:, 1] * 0.93, np.interp(top[:, 0], [-0.95, -0.75], [0.72, 0.40])])])  # over the rear wheels it ends higher
    car.grid('Rest', inner, flat('inside'), True, out=(-0.3, 5, 0.8))
    car.grid('Rest', [inner[1], inner[1] * [1, -1, 1]], flat('inside'), out=(0, 0, -9))
    # The headlining reaches the frames of both windows, and their pillars have an inner side too.
    ahead, astern = SCREEN[1], BACK[1]
    net = []
    for y in (-1, -0.45, 0.45, 1):
        x = np.linspace(ahead[1][0] - ahead[1][1] * y * y, astern[0][0] - astern[0][1] * y * y, 6)
        q = np.column_stack([x, y * (body.rail(x) - 0.012)])
        net.append(np.column_stack([q, body.deck(q)[:, 2] - np.array([0.007, 0.025, 0.030, 0.030, 0.025, 0.007]) * (0.5 if abs(y) == 1 else 1)]))
    car.grid('Rest', net, flat('seat'), out=(-0.4, 0, 9))
    for front, rear, gaps, _ in (ahead, astern):
        x = np.linspace(front[0] - front[1], rear[0] - rear[1], 4)
        rim = body.rail(np.clip(x, body.x1 + 0.03, body.x0 - 0.03))
        rows = [np.column_stack([x, y]) for y in (rim - 0.010, rim - np.linspace(*gaps, 4))]
        car.grid('Rest', [np.column_stack([q, body.deck(q)[:, 2] - 0.014]) for q in rows], flat('inside'), True, out=(-0.4, 0, 9))
    # The dash and the shelf reach under the edge of the glass, else the road shines through.
    def under(x, bend, y):
        x = x - bend * (y / 0.67) ** 2
        return x, y, body.deck(np.array([[x, y]]))[0, 2] - 0.022
    across = np.linspace(-0.68, 0.68, 7)
    car.grid('Rest', [[under(1.180, 0.19, y), (0.80, y, 0.965), (0.60, y * 0.98, 0.945), (0.56, y * 0.98, 0.68), (0.58, y * 0.98, 0.38)] for y in across], flat('inside'), out=(1.0, 0, 0.4))
    car.grid('Rest', [[(-1.18, y, 0.71), (-1.22, y, 1.02), under(-1.795, -0.06, y * 0.86)] for y in across], flat('inside'), out=(-1.45, 0, 0.3))
    # The backs of the front seats run up into the head rests.
    seat = lambda k, neck: lambda p: np.column_stack([p[:, 0] - p[:, 2] * k, p[:, 1] * (1 - neck * np.clip((p[:, 2] - 0.10) / 0.3, 0, 1)), p[:, 2]])
    car.blob('Rest', (-0.09, 0.35, 0.83), (0.15, 0.49, 0.84), flat('seat'), 0.55, 7, 10, seat(0.26, 0.42), True)
    car.blob('Rest', (0.16, 0.35, 0.52), (0.50, 0.49, 0.16), flat('seat'), 0.5, 4, 8, None, True)
    car.blob('Rest', (-1.05, 0.33, 0.90), (0.16, 0.62, 0.40), flat('seat'), 0.5, 4, 8, seat(0.28, 0), True)
    car.blob('Rest', (-1.17, 0.35, 1.13), (0.09, 0.25, 0.14), flat('seat'), 0.5, 4, 6, None, True)
    car.blob('Rest', (-1.70, 0, 1.098), (0.03, 0.26, 0.022), flat('wine'), 0.4, 3, 4)  # the third stop light
    turn = np.linspace(0, 2 * np.pi, 17)
    car.rod('Rest', np.column_stack([0.46 + 0.07 * np.sin(turn), 0.35 + 0.18 * np.cos(turn), 0.90 + 0.17 * np.sin(turn)]), 0.013, flat('black'), 3)
    car.blob('Rest', (0.50, 0.35, 0.89), (0.05, 0.13, 0.11), flat('black'), 0.7, 4, 6)
    car.blob('Rest', body.deck(np.array([[0.40, 0]]))[0] - [0.05, 0, 0.085], (0.04, 0.23, 0.065), flat('black'), 0.6, 4, 8)

    car.plaque('Rest', rounded([(-0.090, -0.034), (0.084, -0.048), (0.088, 0.044), (-0.094, 0.032)], 0.03, 0.05), (0.5595, 0.892, 1.006), (0.117, -1, 0), (0, 0, 1), 0.002, flat('glassmirror'), mirror=True)
    for x, z in HANDLES:
        car.blob('Body', spot(body.s(x), z + 0.010, 0.010), (0.225, 0.030, 0.026), white, 0.75, 4, 8, lambda p: p + np.column_stack([0 * p[:, 0], 0 * p[:, 0], -1.1 * p[:, 0] ** 2]), True)
    flap = rounded(S([(-1.250, 0.900), (-1.290, 0.985), (-1.400, 0.996), (-1.465, 0.975), (-1.485, 0.915), (-1.440, 0.842), (-1.285, 0.838), (-1.250, 0.900)]), 0.04, 0.05, closed=False)
    car.rod('Rest', at(flap, 0.0012), 0.0024, flat('grey'), 3)
    badge(car, 'ONIX', 0.412, 0.709, 0.023, 1.30), badge(car, 'PREMIER' if rich else 'LT', -0.245 if rich else -0.355, 0.711, 0.018 if rich else 0.022, 1.20)
    car.rod('Rest', [(-1.98, y, 0.275) for y in (-0.31, -0.29, 0.29, 0.31)], [0.02, 0.040, 0.040, 0.02], flat('pipe'), 8)
    roof = body.deck(np.array([[-0.95, 0]]))[0]
    car.blob('Rest', roof + [0, 0, 0.010], (0.085, 0.042, 0.038), flat('black'), 0.8, 5, 8)
    car.rod('Rest', [roof + [-0.02, 0, 0.02], roof + [-0.05, 0, 0.09], roof + [-0.125, 0, 0.24]], [0.006, 0.0035, 0.0025], flat('black'), 4)
    for y0, y1 in ((0.04, 0.62), (-0.56, 0.0)):
        y = np.linspace(y0, y1, 4)
        car.rod('Rest', body.deck(np.column_stack([1.170 - 0.20 * (y / 0.67) ** 2, y])) + [0, 0, 0.012], 0.008, flat('black'), 3)


# ---------- out ----------

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clear()
    materials = {
        'Body': dict(image=coat.image(), rough=0.36, metal=0.0, coat=0.7), 'Glass': dict(image=panes.image(alpha=VEIL), rough=0.04, alpha=0.5),
        'Rest': dict(image=atlas.image(), finish=atlas.image(finish=True)), 'Plate': dict(image=plates.image(), rough=0.35),
    }
    folder, shown = args[0], args[3] if len(args) > 3 else 'base'
    print('OWN base', shining(False), '\nOWN rich', shining(True))
    small = Picture('plates-far', plates.w // 4, plates.h // 4)  # nobody reads a number from a hundred metres
    small.px = plates.px.reshape(small.h, 4, small.w, 4, 3).mean((1, 3))
    light = {'Body': materials['Body'], 'Rest': materials['Rest'], 'Plate': dict(image=small.image(), rough=0.35)}
    for name, trim, fine in (('onix-far', 'base', False), ('onix', 'base', True), ('onix-premier', 'rich', True)):
        car = assemble(trim, fine).build(materials if fine else light, name)
        path, (most, heaviest) = os.path.join(folder, f'{name}.glb'), (14000, 600) if fine else (3000, 150)
        export(path)
        assert len(car.data.polygons) <= most and os.path.getsize(path) <= heaviest * 1024, f'{path} is heavier than {most} triangles and {heaviest} KB'
        bpy.data.objects.remove(car)
    if len(args) > 1:
        assemble(shown).build(materials, 'shown')
        render(args[1], views={k: v for k, v in VIEWS.items() if len(args) < 3 or k in args[2].split(',')}, body=args[4] if len(args) > 4 else '#f4f4f2')
