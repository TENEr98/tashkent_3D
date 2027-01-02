"""
Chevrolet Tracker of the present generation as it is made in Asaka since July 2022: lamps high up beside the bonnet, angular
indicators in the bumper. The split lamps of 2025 are a Brazilian face that was never built there.
blender --background --python-exit-code 1 --python tools/blender/tracker.py -- frontend/public/models/cars [folder for pictures] [views] [trim] [colour]
Sizes: 4.270 x 1.791 x 1.627 (with the rails), wheelbase 2.570, track 1.547 / 1.551, overhangs 0.860 / 0.840, tyres 205/60 R16 or 215/55 R17.
Trims: base (LS: silver wheels, black rails), premier (two-tone wheels, diodes, chrome, silver rails, glass roof) and redline (black wheels, cross and bar).
"""
import os
import sys
from types import SimpleNamespace

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from car_kit import *  # noqa: E402,F403

FRONT, REAR, TYRE = 1.275, -1.295, 0.334


class Crossover(Body):
    """
    Body with sections by height above the road, {where: [(z, how far in from the plan)...]}: sills, bonnet edge and tailgate
    end at different heights here, and shares of the side would bend every line between them. The last height of a section
    is the edge where the side meets the deck; the deck is lifted by a few millimetres there so that both have the same edge.
    """

    LOW, HIGH = 0.22, 1.32

    def __init__(self, sections, **lines):
        self.measured, self.brink = sections, None
        for _ in range(3):
            super().__init__(sections={0: [(0, 0), (1, 0)]}, **lines)
            s = self.ds[(self.ds <= self.sa) | (self.ds >= self.sc)][::6]
            edge = self.at_height(s, self.rim(s))
            self.brink = edge, self.rim(s) - super().deck(edge)[:, 2]
        super().__init__(sections={0: [(0, 0), (1, 0)]}, **lines)

    def deck(self, q):
        p = super().deck(q)
        if self.brink:
            edge, lift = self.brink
            far = np.hypot(q[:, :1] - edge[:, 0], np.abs(q[:, 1:2]) - edge[:, 1])
            near = far.argmin(1)
            p[:, 2] += lift[near] * np.clip(1 - far[np.arange(len(q)), near] / 0.28, 0, 1) ** 2
        return p

    def table(self):
        z, rows = np.linspace(self.LOW, self.HIGH, 441), []
        for where, v in self.measured.items():
            v = np.array(v, float)
            down, up = (v[1] - v[0]) / (v[1, 0] - v[0, 0]), (v[-1] - v[-2]) / (v[-1, 0] - v[-2, 0])
            v = np.array([v[0] - down * (v[0, 0] - self.LOW), *v, v[-1] + up * (self.HIGH - v[-1, 0])])
            rows.append((self.s(where), *curve(v, 0.008)(z)))
        rows.sort()
        rows = [(-0.3, *rows[0][1:]), *rows, (self.length + 0.3, *rows[-1][1:])]
        return curve(rows, 0.05)(np.linspace(0, self.length, 800))

    def wrap_xy(self, s, share):
        if getattr(self, 'known', None) is not self.path:
            self.known, self.depth = self.path, self.table()
            self.rim = curve([(self.s(k), v[-1][0]) for k, v in self.measured.items()], 0.015)
        lo = self.floor(s)
        return self.at_height(s, lo + np.clip(share, 0, 1) * (self.rim(s) - lo))

    def at_height(self, s, z):
        f, g = np.clip(s / self.length, 0, 1) * 799, np.clip((z - self.LOW) / (self.HIGH - self.LOW), 0, 1) * 440
        i, j = np.clip(f.astype(int), 0, 798), np.clip(g.astype(int), 0, 439)
        a, b, t = f - i, g - j, self.depth
        d = (t[i, j] * (1 - a) + t[i + 1, j] * a) * (1 - b) + (t[i, j + 1] * (1 - a) + t[i + 1, j + 1] * a) * b
        at = lambda c: np.stack([np.interp(s, self.ds, c[:, k]) for k in (0, 1)], -1)
        return at(self.path) - at(self.out) * d[:, None]

    def cabin(self, q):
        return super().cabin(q, 0.0)  # flat side windows


# Every number below was measured off eleven photographs solved together: the same place seen from several of them.
body = Crossover(
    plan=[(2.135, 0), (2.130, 0.25), (2.114, 0.42), (2.093, 0.527), (1.995, 0.675), (1.86, 0.80), (1.724, 0.867), (1.60, 0.892), (1.40, 0.8955), (1.0, 0.8955), (0, 0.8955), (-1.0, 0.8955),
          (-1.40, 0.8955), (-1.55, 0.889), (-1.73, 0.870), (-1.85, 0.838), (-1.935, 0.80), (-1.985, 0.73), (-2.03, 0.62), (-2.066, 0.50), (-2.102, 0.35), (-2.126, 0.20), (-2.137, 0)],
    sections={
        ('front', 0): [(.27, .110), (.283, .055), (.30, .022), (.33, .008), (.40, .003), (.45, .008), (.52, .016), (.62, .018), (.72, .018), (.758, .016), (.772, .016), (.805, .022), (.85, .029), (.876, .035)],
        ('front', .30): [(.27, .110), (.283, .055), (.30, .022), (.33, .008), (.40, .002), (.45, .006), (.52, .014), (.62, .016), (.72, .014), (.758, .013), (.772, .013), (.805, .022), (.85, .040), (.876, .055)],
        ('front', .43): [(.27, .110), (.283, .055), (.30, .022), (.33, .006), (.40, .000), (.45, .004), (.52, .016), (.62, .018), (.72, .020), (.758, .021), (.805, .035), (.85, .066), (.876, .085)],
        ('front', .56): [(.27, .110), (.285, .055), (.31, .020), (.36, .003), (.416, .000), (.47, .022), (.526, .048), (.62, .052), (.70, .056), (.762, .072), (.82, .092), (.878, .115)],
        ('front', .69): [(.275, .105), (.29, .060), (.315, .028), (.36, .006), (.42, .000), (.47, .008), (.53, .022), (.62, .030), (.70, .035), (.77, .055), (.83, .080), (.90, .108)],
        1.86: [(.28, .085), (.30, .045), (.335, .015), (.38, .003), (.44, .003), (.474, .010), (.56, .006), (.684, .000), (.74, .012), (.80, .040), (.86, .064), (.905, .085)],
        1.79: [(.28, .070), (.30, .040), (.335, .016), (.38, .003), (.44, .002), (.474, .005), (.56, .003), (.684, .000), (.74, .009), (.80, .033), (.86, .056), (.9135, .078)],
        1.757: [(.28, .062), (.32, .025), (.39, .002), (.44, .001), (.474, .002), (.56, .001), (.684, .000), (.74, .007), (.805, .029), (.87, .051), (.9115, .066), (.947, .080)],
        1.73: [(.285, .055), (.33, .018), (.40, .002), (.433, .000), (.60, .000), (.74, .005), (.805, .026), (.87, .046), (.9115, .061), (.957, .082)],
        1.69: [(.284, .054), (.33, .017), (.40, .001), (.433, .000), (.60, .000), (.74, .004), (.805, .022), (.87, .042), (.915, .056), (.965, .089)],
        1.60: [(.28, .050), (.33, .015), (.40, .000), (.741, .000), (.80, .008), (.86, .028), (.909, .051), (.953, .074), (.982, .097)],
        1.45: [(.27, .053), (.34, .010), (.40, .000), (.79, .001), (.84, .006), (.88, .019), (.93, .044), (.965, .072), (.999, .094)],
        1.30: [(.262, .055), (.40, .000), (.84, .002), (.88, .012), (.93, .030), (.97, .055), (1.0, .080), (1.021, .097)],
        1.10: [(.255, .060), (.34, .030), (.44, .005), (.80, .002), (.86, .008), (.92, .020), (.97, .040), (1.01, .062), (1.05, .092)],
        .90: [(.255, .060), (.325, .046), (.417, .025), (.474, .009), (.60, .003), (.727, .003), (.80, .005), (.86, .011), (.92, .022), (.972, .041), (1.03, .067), (1.075, .095), (1.11, .122), (1.137, .145)],
        .83: [(.255, .060), (.325, .046), (.417, .0255), (.474, .0095), (.537, .0055), (.597, .0025), (.662, .0015), (.727, .0035), (.787, .0055), (.849, .0105), (.912, .0225), (.972, .0435), (1.03, .0705), (1.075, .098), (1.108, .1165)],
        .30: [(.255, .060), (.325, .046), (.40, .025), (.47, .008), (.54, .008), (.62, .016), (.70, .013), (.77, .009), (.842, .011), (.917, .020), (.99, .034), (1.055, .058), (1.085, .083), (1.112, .110)],
        -.20: [(.255, .060), (.325, .0465), (.397, .0235), (.472, .0075), (.547, .0045), (.622, .0095), (.697, .0095), (.767, .0095), (.842, .0115), (.917, .0205), (.992, .0325), (1.062, .0545), (1.09, .080), (1.119, .1085)],
        -.75: [(.255, .060), (.325, .046), (.41, .022), (.475, .006), (.55, .004), (.65, .010), (.75, .008), (.85, .009), (.93, .018), (1.0, .034), (1.06, .054), (1.11, .083), (1.152, .125)],
        -1.20: [(.26, .060), (.40, .000), (.837, .000), (.872, -.001), (.907, .0015), (.939, .0135), (.972, .0235), (1.005, .0345), (1.037, .0455), (1.069, .0575), (1.107, .0720), (1.142, .0985), (1.177, .1200), (1.21, .1525)],
        -1.50: [(.275, .060), (.40, .003), (.553, .000), (.85, -.002), (.92, .008), (1.0, .028), (1.05, .045), (1.109, .066), (1.16, .095), (1.225, .140)],
        -1.73: [(.31, .060), (.36, .020), (.45, .003), (.553, .000), (.70, .002), (.85, .012), (.95, .030), (1.058, .055), (1.109, .078), (1.16, .112), (1.227, .158)],
        ('rear', .78): [(.335, .10), (.36, .060), (.40, .030), (.46, .012), (.55, .002), (.62, .000), (.68, .000), (.72, .012), (.78, .000), (.83, .005), (.90, .025), (1.0, .042), (1.058, .062), (1.11, .086), (1.16, .114), (1.215, .150)],
        ('rear', .67): [(.343, .116), (.355, .081), (.393, .047), (.437, .024), (.51, .010), (.575, .005), (.618, .014), (.683, .035), (.72, .025), (.749, .011), (.80, .006), (.865, .035), (.923, .054), (.988, .072), (1.058, .102), (1.11, .114), (1.165, .134), (1.200, .165)],
        ('rear', .55): [(.345, .110), (.365, .070), (.40, .040), (.44, .020), (.51, .008), (.58, .003), (.63, .008), (.69, .030), (.726, .034), (.80, .020), (.865, .045), (.92, .066), (.99, .066), (1.064, .067), (1.12, .088), (1.187, .140)],
        ('rear', .42): [(.347, .110), (.37, .070), (.40, .045), (.48, .014), (.57, .003), (.651, .000), (.69, .015), (.726, .040), (.80, .035), (.85, .060), (.90, .082), (1.0, .076), (1.064, .066), (1.12, .084), (1.178, .138)],
        ('rear', .25): [(.35, .070), (.40, .030), (.46, .010), (.53, .004), (.56, .010), (.60, .040), (.68, .055), (.726, .066), (.80, .025), (.86, .050), (.92, .078), (1.0, .080), (1.064, .068), (1.11, .084), (1.173, .150)],
        ('rear', 0): [(.35, .070), (.40, .030), (.46, .010), (.53, .004), (.56, .012), (.60, .055), (.68, .065), (.726, .072), (.80, .018), (.86, .045), (.92, .074), (1.0, .080), (1.064, .068), (1.11, .084), (1.171, .157)],
    },
    bottom=[(-2.14, 0.350), (-2.02, 0.345), (-1.93, 0.335), (-1.76, 0.315), (-1.62, 0.29), (-1.3, 0.262), (-0.85, 0.255), (0.85, 0.255), (1.3, 0.262), (1.62, 0.282), (1.80, 0.285), (2.0, 0.275), (2.135, 0.270)],
    spine=[(-2.12, 1.150), (-1.985, 1.170), (-1.94, 1.246), (-1.89, 1.312), (-1.84, 1.370), (-1.78, 1.437), (-1.70, 1.494), (-1.59, 1.518), (-1.334, 1.552), (-0.80, 1.597), (-0.40, 1.602), (0.013, 1.587), (0.106, 1.575), (0.209, 1.551), (0.322, 1.512), (0.414, 1.473), (0.55, 1.409), (0.721, 1.317),
           (0.823, 1.255), (0.956, 1.177), (1.08, 1.130), (1.186, 1.112), (1.45, 1.082), (1.60, 1.066), (1.731, 1.050), (1.872, 1.028), (1.956, 1.000), (2.012, 0.962), (2.05, 0.928), (2.08, 0.893), (2.10, 0.876), (2.14, 0.850)],
    crown=[(-2.05, 0.0), (-1.93, 0.004), (-1.84, 0.020), (-1.62, 0.023), (-1.50, 0.045), (-0.3, 0.050), (0.3, 0.040), (0.87, 0.045), (1.0, 0.050), (1.2, 0.072), (1.3, 0.077), (1.55, 0.086), (1.68, 0.094), (1.74, 0.116), (1.82, 0.115), (1.90, 0.085), (1.95, 0.035), (1.98, 0.006), (2.10, 0.0)],
    sweep=[(-2.05, 0.0), (-1.955, -0.004), (-1.90, -0.075), (-1.83, -0.142), (-1.62, -0.142), (-1.50, -0.060), (-1.35, 0), (0.3, 0.0), (0.87, 0.03), (1.1, 0.06), (1.3, 0.0), (1.6, 0.0), (1.74, 0.05), (1.82, 0.08), (1.90, 0.100), (1.98, 0.105), (2.1, 0.105)],
    rail=[(0.885, 0), (0.74, 0.722), (0.57, 0.686), (0.40, 0.650), (0.30, 0.628), (0.10, 0.604), (-0.30, 0.592), (-0.70, 0.594), (-1.10, 0.596), (-1.40, 0.598), (-1.56, 0.598), (-1.66, 0.622), (-1.74, 0.650), (-1.815, 0)],
    belt=[(0.84, 1.102), (0.80, 1.090), (0.50, 1.088), (0, 1.093), (-0.25, 1.100), (-0.70, 1.126), (-1.164, 1.190), (-1.50, 1.212)],  # a hand under the windows: the strip of chrome is on the upper sheet
    folds=[
        dict(line=[(1.64, 0.952), (1.48, 0.975), (1.30, 0.984), (1.10, 0.987), (1.03, 0.983), (0.97, 0.968), (0.90, 0.941), (0.82, 0.912), (0.75, 0.885), (0.69, 0.863), (0.62, 0.850), (0.50, 0.847), (0.10, 0.852), (-0.45, 0.860)], out=[(-0.10, 0), (0, 0.012), (0.030, 0)], fade=0.30),  # over the wheel, down behind it and on along the door
        dict(line=[(0.80, 0.980), (0.59, 0.992), (0.34, 1.010), (0, 1.022), (-0.24, 1.033), (-0.57, 1.058), (-0.89, 1.082), (-1.20, 1.094), (-1.60, 1.104)], out=[(-0.09, 0), (0, 0.011), (0.026, 0)], fade=0.35),  # the shoulder, from the tail lamp forward
        *[dict(ring=(x, 0.352), out=[(0.455, -0.005), (0.520, -0.013), (0.62, 0)]) for x in (FRONT, REAR)],
        dict(line=[(('front', 0.60), 0.706), (('front', 0.74), 0.707), (1.872, 0.704)], out=[(-0.12, 0), (-0.035, -0.006), (0, 0.005), (0.07, 0)], fade=0.16),  # the dart that runs into the indicator
        dict(line=[(('front', 0), 0.772), (('front', 0.340), 0.772), (('front', 0.368), 0.7685), (('front', 0.392), 0.760), (('front', 0.415), 0.747)], out=[(-0.014, 0), (0, 0.010), (0.034, 0)], fade=0.04),  # the lower edge of the chrome bar
        dict(line=[(('front', 0.527), 0.411), (('front', 0.69), 0.448), (1.852, 0.474)], out=[(-0.10, 0.004), (-0.035, -0.008), (-0.014, -0.009), (0, 0.003), (0.05, 0)], fade=0.05),  # painted edge over the black bumper
        dict(line=[(('front', 0), 0.306), (('front', 0.45), 0.306), (1.88, 0.318)], out=[(-0.03, 0), (0, 0.004), (0.02, 0)], fade=0.15),
        dict(line=[(('rear', 0.46), 1.059), (('rear', 0), 1.061)], out=[(-0.05, -0.012), (0, 0.006), (0.03, 0)], fade=0.10),  # the hollow of the tailgate
        dict(line=[(('rear', 0.58), 0.806), (('rear', 0), 0.802)], out=[(-0.06, 0), (0, 0.006), (0.045, 0)], fade=0.10),
        dict(line=[(-1.70, 1.02), (-1.83, 0.88), (('rear', 0.775), 0.765)], out=[(-0.10, 0), (0, 0.013), (0.12, 0)], fade=0.10),  # the corner under the tail lamp
    ],
    ridges=[dict(line=[(2.05, 0.485), (1.94, 0.522), (1.80, 0.575), (1.66, 0.622), (1.43, 0.655), (1.18, 0.690)], out=[(-0.25, 0), (0, 0.015), (0.11, 0)], fade=0.30)],
)
END = body.length + 0.01

# ---------- outlines ----------
# Places on the wrap: way along the plan from the middle of the nose, height. A third number is the radius of the corner.

def outline(*points, step=0.03):
    """Corners are round only where a radius is given; the rest are places along a gentle line."""
    return rounded(points, 0, step)


def hug(poly, reach=0.12):
    """Short steps where the plan of the car curves: a long straight edge would cut inside the surface and leave a slit."""
    out, poly = [], np.array(poly, float)[:, :2]
    for a, b in zip(poly, np.roll(poly, -1, 0)):
        n = 1 if 1.25 < (a[0] + b[0]) / 2 < 4.45 else max(1, int(np.ceil(abs(b[0] - a[0]) / reach)))
        out += [a + (b - a) * k / n for k in range(n)]
    return np.array(out)


# A strip along the upper edge of the sides, in short steps: a long one would cut through the curve of the corner.
brim = lambda s: [(k, 1.35) for k in s] + [(k, float(body.top(np.array([k]))[0]) - 0.020) for k in s[::-1]]
# Lamps reach the bonnet and the rear window: this keeps them a hair below the edge of the sheet, so that they get a wall there.
under_lid = lambda pts, gap: [(s, min(z, float(body.top(np.array([s]))[0]) - gap), *r) for s, z, *r in pts]
CORNER, JOINT = 0.95, (0.984, 0.911)  # where the edge of the bonnet leaves the edge of the side, and where its shut line meets the lamp
LAMP = hug(outline((1.192, .909, .006), (1.165, .9165), (1.12, .918), (1.05, .916), JOINT, *under_lid([(k, 1.0) for k in (CORNER, .90, .75)] + [(.558, .89, .004)], .0070), (.531, .848), (.523, .826, .01), (.550, .802), (.60, .784), (.68, .768), (.78, .764), (.905, .770), (.975, .781), (1.03, .808), (1.12, .862)))
GUIDE_LINES = [  # lower and upper edge of the two bent light guides
    ([(.648, .776), (.80, .779), (.89, .786), (.942, .795), (.980, .811), (1.007, .833), (1.049, .872)], [(.660, .782), (.76, .7885), (.86, .796), (.925, .803), (.960, .816), (.990, .839), (1.028, .872)]),
    ([(.606, .789), (.67, .797), (.735, .809), (.770, .824), (.800, .863)], [(.610, .795), (.665, .808), (.715, .820), (.752, .832), (.782, .865)]),
]
GUIDES = [hug(outline(*low, *high[::-1])) for low, high in GUIDE_LINES]
STRIP = hug([(.562, .871), (.76, .883), (1.005, .899), (1.172, .909), (1.165, .900), (1.0, .886), (.76, .874), (.565, .864)])
EYE = [(.830, .866), (.797, .826), (.808, .808), (.862, .808), (.927, .816), (.960, .836), (.984, .866)]
SLOT = hug(outline((-.02, .864), (.44, .864), (.462, .857), (.428, .841), (.38, .827), (.31, .820), (-.02, .816)))
WING = hug(outline((-.02, .816), (.31, .820), (.38, .827), (.428, .841), (.462, .859), (.482, .870), (.553, .870), (.526, .848), (.518, .826), (.545, .800), (.575, .787), (.50, .768), (.420, .746), (.405, .751), (.385, .756), (.35, .758), (-.02, .758)))
GAP_LINE = lambda s: [*[(k, 1.35) for k in s], (CORNER, float(body.top(np.array([CORNER]))[0])), (JOINT[0], JOINT[1] + .007), (JOINT[0], .89), (.45, .86)]  # the thin black line between bonnet and lamp
SEAL = hug(outline((.50, .868), (.572, .868), (.555, .826), (.62, .782), (.57, .784), (.50, .80)))  # black between the bar and the lamp
FRAME = hug(outline((-.02, .758), (.35, .758), (.385, .756), (.405, .751), (.420, .746), (.47, .704), (.525, .655), (.572, .608), (.594, .565), (.599, .522), (.578, .499), (.525, .480), (.46, .467), (-.02, .460)))
GRILLE = hug(outline((-.02, .748), (.33, .746), (.385, .733), (.445, .694), (.507, .641), (.550, .588), (.562, .542), (.545, .512), (.495, .492), (.44, .480), (-.02, .471)))
LIP = hug(outline((-.02, .438), (.40, .441), (.45, .436), (.49, .424), (.525, .409), (.48, .414), (.318, .417), (.30, .404), (.12, .403), (.10, .416), (-.02, .417)))
INTAKE = hug(outline((-.02, .399), (.40, .403), (.46, .400), (.442, .355), (.40, .339), (-.02, .333)))
BRACKET = hug(outline((.752, .703), (.872, .701), (.904, .687), (.926, .650), (.936, .580), (.946, .505), (.932, .478), (.886, .477), (.892, .53), (.882, .60), (.868, .64), (.85, .66), (.80, .681)))
LIGHT = [(.772, .692), (.868, .687), (.897, .665), (.917, .58), (.932, .490), (.893, .483), (.897, .53), (.888, .60), (.873, .643), (.852, .664), (.81, .680)]
FLARES = [
    [(1.043, .433), (1.067, .50), (1.10, .573), (1.135, .65), (1.18, .719), (1.24, .770), (1.32, .805), (1.39, .819), (1.47, .825), (1.58, .826), (1.66, .820), (1.72, .795), (1.778, .75), (1.827, .69), (1.869, .62), (1.905, .535), (1.93, .46), (1.946, .410)],
    [(3.602, .475), (3.621, .536), (3.643, .60), (3.672, .665), (3.713, .73), (3.762, .783), (3.816, .815), (3.88, .830), (3.95, .839), (4.05, .843), (4.16, .842), (4.25, .832), (4.32, .806), (4.378, .755), (4.423, .69), (4.464, .62), (4.497, .554)],
]
ARCHES = [np.array(a) for a in (
    [(1.094, .20), (1.094, .262), (1.105, .31), (1.12, .40), (1.134, .48), (1.162, .557), (1.20, .631), (1.247, .69), (1.305, .727), (1.37, .748), (1.46, .758), (1.55, .758), (1.63, .752), (1.695, .728), (1.748, .678), (1.80, .60), (1.836, .503), (1.862, .41), (1.874, .33), (1.874, .20)],
    [(3.667, .20), (3.667, .33), (3.676, .42), (3.70, .52), (3.735, .61), (3.785, .69), (3.835, .738), (3.89, .757), (3.95, .766), (4.05, .770), (4.165, .765), (4.245, .741), (4.315, .695), (4.372, .62), (4.415, .533), (4.437, .445), (4.455, .36), (4.470, .20)])]
BUMPER = [(4.589, .588), (4.655, .620), (4.69, .652), (4.713, .685), (4.733, .710), (4.758, .740), (4.79, .755), (4.85, .758), (4.975, .759), (5.014, .729)]
# All the black plastic is one piece: bumper, flares, doors, bumper.
SKIRT = hug(outline((-.02, .438), (.40, .441), (.45, .436), (.49, .424), (.526, .410), (.59, .427), (.70, .450), (.80, .464), (.885, .476), (.946, .490), (.955, .475), (.966, .453), (.990, .441), *FLARES[0],
                (2.05, .433), (2.18, .454), (2.384, .478), (2.61, .495), (2.84, .503), (3.12, .508), (3.338, .500), (3.45, .490), *FLARES[1], *BUMPER, (END, .725), (END, .20), (-.02, .20)))
LAMP_ENDS = 4.583, 5.112  # its upper corners: at the pillar, and where the glass meets the painted tailgate
TAIL = hug(outline(*under_lid([(4.342, 1.108, .006), (4.40, 1.141), (4.483, 1.176), *[(s, 1.3) for s in np.linspace(LAMP_ENDS[0], LAMP_ENDS[1], 12)], (5.128, 1.144, .008), (5.085, 1.116), (5.048, 1.092), (5.012, 1.072), (4.975, 1.065), (4.90, 1.061), (4.71, 1.058), (4.59, 1.059), (4.50, 1.070), (4.42, 1.086)], .006)))
REFLECTOR = [(4.737, .711), (4.758, .737), (4.79, .752), (4.85, .756), (4.974, .757), (5.006, .731), (4.94, .726), (4.87, .721), (4.82, .712), (4.78, .708)]
NICHE = hug([(END, .720), (5.02, .722), (5.10, .702), (5.165, .668), (5.224, .602), (5.270, .553), (END, .548)])
SKID = hug(outline((END, .543), (5.287, .543), (5.25, .549), (5.15, .547), (5.06, .536), (5.01, .499), (4.947, .425), (4.947, .405), (4.982, .30), (END, .30)))
FOG = [(END, .457), (5.44, .457), (5.425, .440), (5.455, .413), (END, .413)]
EYELET = rounded([(-.105, .000), (-.055, .028), (.055, .028), (.108, -.004), (.060, -.050), (-.050, -.050)], 0.04)  # the hollow behind a door handle
FLAP = rounded([(4.068, 1.066, .036), (4.282, 1.069, .034), (4.274, .911, .046), (4.082, .906, .044)], step=.02)
FLAP_BOX = np.array([(4.052, .892), (4.296, .892), (4.296, 1.080), (4.052, 1.080)])
SEAMS = [
    [(1.968, 1.10), (1.948, 1.05), (1.937, 1.0), (1.931, .93), (1.93, .85), (1.93, .76), (1.935, .67), (1.942, .595), (1.952, .525), (1.962, .45), (1.962, .40), (1.978, .315)],
    [(3.022, 1.14), (3.0, 1.087), (2.983, 1.045), (2.974, .99), (2.969, .92), (2.965, .85), (2.963, .77), (2.964, .69), (2.967, .61), (2.962, .55), (2.956, .505), (2.958, .445), (2.967, .385), (2.973, .315)],
    [(3.935, 1.23), (3.978, 1.145), (3.99, 1.105), (3.994, 1.06), (3.987, 1.01), (3.972, .953), (3.957, .905), (3.948, .868), (3.940, .76)],
    [(1.062, .803), (1.11, .775), (1.165, .735), (1.19, .70)],
    [JOINT, (.9914, .929), (1.0025, .9415), (1.0136, .9480), (1.026, .9540)],
    [(4.503, 1.07), (4.495, 1.013), (4.483, .974), (4.441, .941), (4.375, .902), (4.26, .826)],
    [(4.838, 1.058), (4.838, 1.01), (4.839, .965), (4.842, .92), (4.85, .886), (4.868, .854), (4.90, .82), (4.945, .782), (4.985, .752), (5.014, .729)],
    [(1.978, .315), (2.97, .317), (3.60, .317)],
]
TAIL_CELLS = [(4.40, 1.095), (4.828, 1.088), (4.868, 1.150), (4.880, 1.180), (4.66, 1.190), (4.60, 1.150), (4.52, 1.112)], [(4.862, 1.088), (5.02, 1.088), (5.098, 1.143), (5.06, 1.170), (4.915, 1.176), (4.895, 1.140)]
TAIL_LINES = [  # the same two cells as a lower and an upper edge, for the patches of light: they must bend with the corner of the car
    ([(4.42, 1.094), (4.52, 1.092), (4.60, 1.091), (4.68, 1.090), (4.76, 1.089), (4.828, 1.088)], [(4.43, 1.099), (4.525, 1.113), (4.605, 1.151), (4.69, 1.186), (4.785, 1.185), (4.876, 1.178)]),
    ([(4.862, 1.088), (4.94, 1.088), (5.02, 1.088), (5.098, 1.143)], [(4.915, 1.175), (4.985, 1.173), (5.06, 1.169), (5.094, 1.146)]),
]
GAP = [(4.838, 1.05), (4.850, 1.09), (4.872, 1.13), (4.892, 1.173), (4.836, 1.212)]  # the tailgate splits the lamp

# Windows, (x, z) on the side of the cabin.
DLO = outline((.838, 1.117), (.50, 1.110), (-.23, 1.121), (-.489, 1.133), (-.826, 1.164), (-1.172, 1.215), (-1.334, 1.244), (-1.41, 1.268, .02), (-1.452, 1.314, .02), (-1.414, 1.359), (-1.315, 1.432), (-1.264, 1.465), (-1.205, 1.489),
              (-.985, 1.500), (-.60, 1.519), (-.277, 1.528), (-.068, 1.525), (.07, 1.514), (.168, 1.494), (.268, 1.459), (.368, 1.412), (.468, 1.358), (.567, 1.297), (.686, 1.218), (.768, 1.160))
PANES = [
    [(.585, 1.124, .01), (.585, 1.235, .01), (.47, 1.318), (.37, 1.380), (.27, 1.427), (.17, 1.464), (.072, 1.483), (-.066, 1.494), (-.203, 1.498, .01), (-.152, 1.133, .01), (.10, 1.126)],
    [(-.358, 1.499, .01), (-.645, 1.493), (-.915, 1.478, .02), (-1.018, 1.323, .02), (-1.012, 1.211, .01), (-.827, 1.186), (-.60, 1.164), (-.332, 1.148, .01)],
    [(-1.012, 1.480, .01), (-1.189, 1.476, .02), (-1.273, 1.440), (-1.343, 1.391), (-1.400, 1.343), (-1.408, 1.316, .015), (-1.340, 1.277), (-1.261, 1.257), (-1.180, 1.240, .01)],
]
BLADE = [(-1.600, 1.394), (-1.631, 1.362), (-1.664, 1.326), (-1.700, 1.281), (-1.733, 1.243)]  # the painted edge of the last pillar: behind it stands a black blade
BELT = np.array([(.62, 1.112), (.50, 1.109), (.07, 1.113), (-.23, 1.120), (-.489, 1.132), (-.667, 1.146), (-.826, 1.163), (-.995, 1.187), (-1.172, 1.214), (-1.334, 1.243), (-1.405, 1.265), (-1.446, 1.303)])

# The mirror, (y, z): outline of its back, glass, black lower part, blinker. Its glass looks a little inwards, so the back runs forward to the door.
MIRROR_TURN, MIRROR_CORE = 0.417, np.array([.915, 1.150])
MIRROR = np.array([(1.046, 1.196), (1.041, 1.165), (1.030, 1.131), (1.013, 1.108), (.980, 1.092), (.925, 1.083), (.868, 1.079), (.836, 1.083), (.820, 1.118), (.813, 1.160), (.812, 1.205), (.822, 1.228), (.850, 1.238), (.905, 1.239), (.968, 1.231), (1.018, 1.217), (1.040, 1.208)])
MIRROR_GLASS = np.array([(1.012, 1.200), (.998, 1.214), (.943, 1.222), (.870, 1.222), (.848, 1.212), (.840, 1.180), (.843, 1.137), (.853, 1.105), (.873, 1.094), (.923, 1.099), (.974, 1.114), (.994, 1.137)])
MIRROR_LOW = [(1.046, 1.191), (1.010, 1.183), (.990, 1.165), (.975, 1.152), (.906, 1.141), (.812, 1.137), (.79, 1.137), (.79, 1.06), (1.07, 1.06), (1.07, 1.191)]
MIRROR_LIGHT = [(1.08, 1.208), (1.036, 1.202), (1.007, 1.186), (1.010, 1.181), (1.044, 1.189), (1.08, 1.191)]
mirror_back = lambda y: 0.656 - MIRROR_TURN * (y - 0.818)


def mirror(q):
    """The shell in front of the glass: as deep as a rounded brick, thinner towards the tip."""
    d, e = q - MIRROR_CORE, MIRROR - MIRROR_CORE
    share = np.hypot(*d.T) / np.interp(np.arctan2(d[:, 1], d[:, 0]), np.arctan2(e[:, 1], e[:, 0]), np.hypot(*e.T), period=2 * np.pi)
    deep = np.interp(q[:, 0], [.82, .90, .975, 1.01, 1.05], [.090, .098, .078, .066, .030])
    return np.column_stack([mirror_back(q[:, 0]) + deep * (1 - np.clip(share, 0, 1) ** 3) ** 0.45, q])


# On the deck, (x, y).
SCREEN = [(.360, 0), (.355, .30), (.342, .42), (.325, .52), (.302, .607, .01), (.40, .636), (.57, .673), (.74, .708), (.86, .722), (.94, .716, .01), (.985, .668, .02), (1.05, .575), (1.13, .465), (1.20, .32), (1.225, .16), (1.225, 0)]
GLASS = [(.330, 0), (.325, .28), (.312, .42), (.292, .54, .02), (.40, .598), (.57, .636), (.74, .668), (.88, .680, .02), (.95, .61, .03), (1.03, .48), (1.08, .30), (1.10, 0)]
BACKGLASS = [(-1.825, 0), (-1.80, .25), (-1.755, .465, .03), (-1.795, .50, .04), (-1.85, .465, .05), (-1.895, .35, .06), (-1.925, .22, .05), (-1.942, 0)]
ROOF = [(.215, 0), (.21, .30, .02), (.13, .425, .04), (-.35, .440, .02), (-.70, .425, .02), (-.70, 0)]
HOOD = [(1.734, .769), (1.728, .7715), (1.715, .7755), (1.69, .778), (1.64, .781), (1.585, .783), (1.53, .786), (1.48, .789), (1.43, .791), (1.375, .7925), (1.32, .795), (1.25, .792), (1.21, .786), (1.18, .772), (1.12, .733), (1.05, .678), (1.0, .655)]

# ---------- pictures ----------

SEAM = '#17191b'
coat = Picture('coat', 2048, 900)
coat.tile('wrap', 2048, 372, (0, .27, body.length, .27 + 368 * body.length / 2044)).tile('deck', 1640, 342, (-2.0, 0, 2.13, .855)).tile('white', 12, 12).tile('flap', 94, 74, (*FLAP_BOX[0], *FLAP_BOX[2])).tile('cabin', 1100, 176, (-1.80, 1.08, .92, 1.56))


def under(path, drop, wide, dark):
    """The shade under a pressing: a white car shows its folds by it."""
    for cut in range(5):  # dies away at its ends
        coat.line(path[cut * 2:len(path) - cut * 2] - [0, drop], wide, '#7f848a', soft=wide, alpha=dark / 5)


for coat.at in ('flap', 'wrap'):  # the flap is another copy of its place on the side
    for f in body.folds:
        if 'ring' in f:
            a = np.linspace(-0.15, np.pi + 0.15, 40)
            coat.line(np.column_stack([f['at'][0] + 0.515 * np.cos(a), f['at'][1] + 0.515 * np.sin(a)]), 0.016, '#7f848a', soft=0.022, alpha=0.24)
        elif np.ptp(f['path'][:, 0]) > 0.3:  # short ones are deep enough without
            q = np.linspace(max(f['path'][0, 0], 0) + 0.03, min(f['path'][-1, 0], body.length) - 0.03, 40)
            under(np.column_stack([q, np.interp(q, *f['path'].T)]), 0.012, 0.016, 0.34)
    for path in SEAMS[:-1]:
        coat.line(path, 0.0038, SEAM)
    HANDLES = (body.s(-0.011), 1.026), (body.s(-1.025), 1.078)
    for s, z in HANDLES:
        coat.fill(EYELET + [s, z], '#c0c4c7', soft=0.008)
        coat.fill(circle(s + 0.058, z - 0.018, 0.034, 14, 0.024), '#7f8387', soft=0.030)
        coat.line([(s - 0.085, z - 0.006), (s + 0.085, z - 0.008)], 0.016, '#8b8f93', soft=0.018)
    for q in ((1.112, .60), (4.553, .660)):  # parking sensors
        coat.line(circle(*q, 0.013, 14), 0.003, '#85898d', closed=True)
coat.at = 'flap'
coat.line(FLAP, 0.0036, SEAM, closed=True)
coat.at = 'deck'
for f in body.ridges:
    q = np.linspace(f['path'][0, 0] + 0.1, f['path'][-1, 0] - 0.1, 40)
    under(np.column_stack([q, np.interp(q, *f['path'].T)]), -0.020, 0.022, 0.26)
x = np.linspace(HOOD[-1][0], HOOD[0][0], 60)
coat.line(np.column_stack([x, curve(HOOD, 0.03)(x)]), 0.0040, SEAM)
coat.line([(-1.500, 0), (-1.500, .45), (-1.490, .60)], 0.0040, SEAM)
for y in (.545,):  # the ditch the rails stand in
    coat.line([(.18, y), (-1.45, y - .03)], 0.010, '#55585c', soft=0.012, alpha=0.6)
coat.at = 'cabin'
for path in ([(-.277, 1.53), (-.283, 1.58)], [(-.985, 1.50), (-.98, 1.58)]):
    coat.line(path, 0.0036, SEAM)

atlas = Picture('trim', 1024, 420).swatches({
    'wall': ('#1f2123', 0.85, 0), 'dark': ('#08090a', 0.8, 0), 'black': ('#101113', 0.25, 0), 'mat': ('#1c1e20', 0.75, 0), 'grey': ('#55585b', 0.5, 0.2), 'chrome': ('#dfe4e7', 0.07, 1), 'gold': ('#d9a441', 0.2, 0.75),
    'silver': ('#b4b8bb', 0.42, 0.55), 'rim': ('#dfe2e4', 0.28, 0.35), 'rimside': ('#5d6165', 0.4, 0.4), 'gunmetal': ('#4a4d52', 0.32, 0.5), 'smoke': ('#4b4f54', 0.10, 1), 'brake': ('#4b4e51', 0.4, 0.7), 'inside': ('#3a3e42', 0.85, 0), 'seat': ('#565b60', 0.9, 0),
    'orange': ('#e08a1e', 0.2, 0), 'red': ('#8e0d10', 0.12, 0), 'caliper': ('#c5141a', 0.4, 0), 'led': ('#ffffff', 0.15, 0), 'house': ('#24282c', 0.22, 0.6), 'bezel': ('#8e969c', 0.2, 0.8), 'glassmirror': ('#a9bac6', 0.04, 1), 'lens': ('#c9d6e0', 0.03, 0.6)})
flat = lambda name: atlas.uv(name)[0]
box = lambda poly, m=0.004: (*(poly.min(0) - m), *(poly.max(0) + m))
on = lambda name: lambda p: atlas.uv(name, p)
atlas.tile('tread', 48, 12, colour='#17181a', finish=(0.95, 0))
for x in (0.22, 0.42, 0.62, 0.82):
    atlas.line([(x - 0.02, 0), (x - 0.02, 1)], 0.05, '#050506')

# The floor of the headlamp: chrome wedge that carries the bar of the grille on, ribbed blinker, black around the projector.
atlas.tile('lamp', 380, 96, box(LAMP), '#15181b', (0.25, 0.3))
CHROME = (0.08, 1.0)
atlas.fill([(.50, .90), (.72, .90), (.745, .846), (.64, .838), (.50, .835)], '#6c757c', soft=.006, finish=(0.15, 0.9))
for x in np.arange(.575, .735, .009):
    atlas.line([(x, .846), (x - .006, .868)], .0030, '#c9d2d8', alpha=.8)
atlas.fill([(.52, .826), (.585, .833), (.645, .838), (.690, .838), (.668, .816), (.63, .802), (.60, .790), (.56, .790)], '#dfe6ea', soft=.003, finish=CHROME)
atlas.fill([(1.06, .885), (1.19, .905), (1.13, .862), (1.05, .812), (1.0, .795), (1.02, .83)], '#7e878d', soft=.012, alpha=.7, finish=(0.12, 0.8))
atlas.line(EYE, .0035, '#aab3b9', closed=True, soft=.003)
atlas.fill([(.70, .868), (.79, .872), (.77, .85), (.75, .84), (.70, .845)], '#4e565c', soft=.01)

# The indicator in the bumper, unlit: a white line between two of chrome.
atlas.tile('light', 72, 96, box(np.array(LIGHT)), '#1d2125', (0.2, 0.4))
for path, wide, css in (([(.774, .690), (.866, .684), (.893, .663), (.913, .58), (.927, .487)], .008, '#cfd6db'), ([(.80, .685), (.861, .675), (.883, .652), (.902, .58), (.913, .487)], .013, '#ffffff'), ([(.815, .680), (.853, .666), (.875, .642), (.891, .58), (.899, .487)], .006, '#cfd6db')):
    atlas.line(path, wide, css)

# The tail lamp: arrows of light in dark red, a clear strip below with the ribs of the reverse and turn lamps.
atlas.tile('tail', 380, 88, box(TAIL), '#4a070a', (0.12, 0.1))
RED, DIM = '#ff2214', '#b01016'
atlas.fill([(4.36, 1.104), (4.56, 1.202), (4.63, 1.206), (4.60, 1.178), (4.47, 1.112)], '#e58f8b', soft=.010, alpha=.75)
for cell in TAIL_CELLS:
    atlas.fill(cell, DIM, soft=.006)
for path in ([(4.858, 1.168), (4.68, 1.168), (4.605, 1.142), (4.52, 1.108)], [(4.838, 1.128), (4.72, 1.130), (4.665, 1.112), (4.60, 1.098)], [(4.918, 1.158), (5.030, 1.155), (5.074, 1.142)], [(4.894, 1.124), (4.975, 1.122), (5.030, 1.108)]):
    atlas.line(path, .034, '#5b070b', soft=.006).line(path, .021, RED, soft=.007)
    atlas.line(path, .007, '#ff7a50', soft=.007, alpha=.8)
for lo, hi in ((4.45, 4.825), (4.856, 4.995)):
    atlas.fill([(lo, 1.068), (hi, 1.066), (hi, 1.086), (lo + .02, 1.088)], '#d5dadd', soft=.003, finish=(0.15, 0.5))
    for x in np.arange(lo + .01, hi, .011):
        atlas.line([(x, 1.066), (x, 1.087)], .004, '#8c9398', soft=.004, alpha=.7)
atlas.line(GAP, .007, '#12060a')

# Black plastic: unpainted, lighter where it faces the sky; the doors carry a stepped bevel.
atlas.tile('plastic', 1024, 122, (0, .24, body.length, .24 + 118 * body.length / 1020), '#25272a', (0.72, 0))
atlas.shade(lambda s, z: 0.75 * np.clip((0.36 - z) / 0.12, 0, 1), '#121315')
for a, b in ((1.98, 2.95), (2.99, 3.60)):
    edge = lambda x: np.interp(x, [1.95, 2.18, 2.61, 3.12, 3.45, 3.60], [.41, .454, .495, .508, .49, .475])
    n = b - a
    step = [(a, -.050), (a + n * .22, -.050), (a + n * .26, -.072), (a + n * .42, -.072), (a + n * .46, -.050), (a + n * .60, -.050), (a + n * .64, -.075), (a + n * .84, -.075), (a + n * .88, -.052), (b, -.052)]
    atlas.fill([*[(x, edge(x) + .02) for x in np.linspace(a, b, 8)], *[(x, edge(x) + d) for x, d in step[::-1]]], '#2f3235', soft=.006)
    atlas.line([(x, edge(x) + d) for x, d in step], .007, '#141618', soft=.007)
atlas.fill([(.565, .428), (.70, .455), (.885, .478), (.955, .478), (.965, .44), (.93, .40), (.80, .377), (.64, .375), (.585, .395)], '#3b3e42', soft=.008)
atlas.fill([(4.60, .60), (4.72, .71), (5.02, .722), (5.12, .69), (5.20, .60), (5.05, .575), (4.80, .585)], '#33363a', soft=.02)
for path in SEAMS[:2] + [SEAMS[-1], [(1.946, .41), (1.905, .33)], [(3.602, .475), (3.655, .478)], [(1.043, .433), (1.12, .425)], [(4.497, .554), (4.43, .53)]]:
    atlas.line(path, .0055, '#070809')
for q in ((.655, .335), (4.72, .635), (5.17, .612)):
    atlas.line(circle(*q, .012, 14), .004, '#090a0b', closed=True)

PLATES = ['01 V 731 KA', '01 X 268 TB', '01 Y 904 EA', '01 U 157 SC', '10 B 620 MA', '01 G 385 PB', '01 W 816 HA', '01 N 043 FB', '01 O 579 DA', '30 C 192 LA', '01 Q 647 AB', '01 J 360 VA', '01 E 925 RC', '01 H 418 MB', '20 K 273 FA', '01 L 506 NC']
plates = number_plates(PLATES)

# Two tints of glass side by side: windows, and the clear cover of the lamps.
panes = Picture('panes', 32, 16)
panes.px[:, :16], panes.px[:, 16:] = rgb('#16211f'), rgb('#b9c6cd')
VEIL = np.where(np.arange(32) < 16, 0.55, 0.06)[None].repeat(16, 0)
WINDOW, CLEAR = ('Glass', (0.25, 0.5)), ('Glass', (0.75, 0.5))


# ---------- parts ----------

def coarse(poly, slack=0.012):
    """Fewer corners for the far copy: drops those that hardly stand out of the line between their neighbours."""
    p = [tuple(q[:2]) for q in poly]
    while len(p) > 4:
        off = [distance(np.array([p[i - 1], p[(i + 1) % len(p)]]), np.array([p[i]]), False)[0] for i in range(len(p))]
        i = int(np.argmin(off))
        if off[i] > slack:
            break
        p.pop(i)
    return hug(p, 0.2)


# Bars of one fifth of a wheel: left and right line of (degrees from the top, share of the rim, metres out of its plane), swatch, depth of the sides.
SEVENTEEN = [  # a wedge cut bright with a thin line beside it, joined along the rim to a curved painted arm
    ([(-22, .20, -.034), (-20.6, .56, -.019), (-20.6, .98, -.010)], [(-3, .20, -.034), (-12, .56, -.019), (-3.5, .98, -.010)], 'side', 0.045),
    ([(3, .20, -.034), (6, .50, -.024), (7.8, .83, -.0165), (8.5, .93, -.013)], [(17, .20, -.034), (13, .50, -.024), (16, .83, -.0165), (15.2, .93, -.013)], 'side', 0.045),
    ([(-20.6, .36, -.0225), (-20.4, .98, -.0065)], [(-18.8, .36, -.0225), (-17.6, .98, -.0065)], 'face', 0),
    ([(-15.6, .58, -.0150), (-15.4, .98, -.0065)], [(-14.2, .58, -.0150), (-3, .98, -.0065)], 'face', 0),
    ([(-4, .925, -.008), (6, .93, -.008), (14, .925, -.008)], [(-3, .985, -.0065), (6, .985, -.0065), (15.2, .985, -.0065)], 'face', 0),
    ([(14, .93, -.008), (14.4, .83, -.011), (12.2, .56, -.0205)], [(15.4, .985, -.0065), (17.4, .83, -.011), (13.2, .56, -.0205)], 'face', 0),
]
SIXTEEN = [  # two broad silver spokes with a groove between them
    ([(-30, .20, -.034), (-19, .55, -.018), (-20, .98, -.007)], [(-3, .20, -.034), (-4.5, .55, -.020), (-4.5, .98, -.009)], 'face', 0.045),
    ([(3, .20, -.034), (4.5, .55, -.020), (4.5, .98, -.009)], [(30, .20, -.034), (19, .55, -.018), (20, .98, -.007)], 'face', 0.045),
]


def alloy_wheel(car, x, y, r, width, rim, pattern, face, side, stripes=False, segments=32):
    """`face` and `side` are swatches. The pattern turns the same way on both sides of the car, as on the real one."""
    ring, h = tyre(car, x, y, r, width, rim, atlas, segments)
    car.grid('Rest', [ring(rim * 1.02, h + 0.002), ring(rim * 0.965, h - 0.004)], flat(side), True, closed=(False, True), out=(x, y - 0.6, r))
    car.grid('Rest', [ring(rim * 0.965, h - 0.004), ring(rim * 0.90, h - 0.085)], flat('rimside'), True, closed=(False, True), out=(x, y, r), inward=True)

    def fan(name, rad, out, step=1):
        c = ring(rad, out)[::step]
        car.flat('Rest', [[p, q, (x, y + out, r)] for p, q in zip(c, np.roll(c, -1, 0))], flat(name), True, (0, 1, 0))
    fan('dark', rim * 0.90, h - 0.085), fan('brake', rim * 0.66, h - 0.070, 2)
    for hand in (1, -1):
        def at(deg, share, out):
            """Degrees run clockwise for who stands beside the car."""
            g = np.radians(deg)
            return np.array([x - hand * rim * share * np.sin(g), hand * (y + h + out), r + rim * share * np.cos(g)])

        def bar(left, right, name, foot, turn=0):
            a, b = ([at(deg + turn, *q) for deg, *q in line] for line in (left, right))
            car.flat('Rest', [t for p, q, u, v in zip(a, a[1:], b, b[1:]) for t in ([p, q, v], [p, v, u])], flat(name), False, (0, hand, 0))
            if foot:
                sink = np.array([0, hand * foot, 0])
                for line, other in ((a, b), (b, a)):
                    car.flat('Rest', [t for p, q in zip(line, line[1:]) for t in ([p, q, q - sink], [p, q - sink, p - sink])], flat('rimside' if face == 'rim' and side == 'rim' else side), False, line[1] - other[1])
        for k in range(5):
            for left, right, look, foot in pattern:
                bar(left, right, dict(face=face, side=side)[look], foot, 72 * k)
        for deg in (97, 107) if stripes else ():
            bar([(deg, .90, -.012), (deg, 1.0, .003)], [(deg + 6, .90, -.012), (deg + 6, 1.0, .003)], 'caliper', 0)
    car.grid('Rest', [ring(rim * 0.285, h - 0.045)[::3], ring(rim * 0.255, h - 0.024)[::3], ring(rim * 0.13, h - 0.016)[::3]], flat(side), True, closed=(False, True), out=(x, y - 0.3, r))
    fan('black' if side == 'black' else 'rim', rim * 0.13, h - 0.011, 3)
    for k in range(5):
        g = np.radians(72 * k)
        car.plaque('Rest', circle(0, 0, 0.0095, 6), (x + rim * 0.200 * np.sin(g), y + h - 0.017, r + rim * 0.200 * np.cos(g)), (-1, 0, 0), (0, 0, 1), 0, flat('dark' if side == 'rim' else 'rim'), mirror=True)


def assemble(trim='base', fine=True):
    """The whole car, or a light copy of the same shape for the middle distance. trim: base, premier or redline."""
    rich, sport = trim == 'premier', trim == 'redline'
    car = Car()
    white = coat.uv('white')[0]
    skin = lambda name: ('Body', lambda p: coat.uv(name, p))
    hole = lambda poly, look, **k: dict(poly=poly, look=look, **k)
    rest = lambda name: ('Rest', flat(name))
    plastic = ('Rest', on('plastic'))
    dark, seal, chrome = rest('dark'), rest('black'), rest('chrome')
    beam = rest('smoke') if sport else chrome  # the bar across the nose
    skid = rest('silver') if rich or sport else plastic
    glass = WINDOW if fine else seal
    rows = (.08, .18, .29, .40, .51, .62, .73, .83, .91, .96) if fine else (.3, .62, .86)
    dense, sparse = (0.10, 0.19) if fine else (0.25, 0.5)

    def step(s):
        """Even steps that land on the places where a strip along the edge begins or ends: without a common corner a slit opens there."""
        room = min(k for k in (CORNER, body.sa, LAMP_ENDS[0], body.sc, LAMP_ENDS[1], body.length) if k > s + 1e-6) - s
        return room / np.ceil(room / (0.045 if body.sa - 0.01 < s < body.sa + 0.12 else dense if s < 1.2 or s > 4.3 else sparse) - 1e-6) + 1e-9
    wrap_edge, deck_edge, cabin_edge = body.outlines(step, 26 if fine else 13, rows)
    if fine:
        # The cut down the middle of the tail follows its relief too.
        tail = wrap_edge[:, 0] == body.length
        z = wrap_edge[tail, 1]
        more = [h for h in (.56, .60, .775, .825, .875, .905, .935, .975, 1.035, 1.115) if np.abs(z - h).min() > .008]
        first = np.argmax(tail)
        wrap_edge = np.concatenate([wrap_edge[:first], [(body.length, h) for h in sorted([*z, *more])[::-1]], wrap_edge[first + tail.sum():]])
    up = wrap_edge[:np.argmax(wrap_edge[:, 0]) + 1]
    lo, hi = body.floor(up[:, 0]), body.top(up[:, 0])
    along = lambda a, b: up[(up[:, 0] >= a) & (up[:, 0] <= b), 0]
    arches = [np.array(a) if fine else coarse(a) for a in ARCHES]
    for a in arches:
        a[[0, -1], 0] = a[[1, -2], 0]  # down to the sill straight, as wheel_arch expects
    RAISED = -0.006
    if fine:
        holes = [
            hole(SKIRT, plastic, depth=RAISED, wall=dark), *[hole(a, None, gap=0.03, wall=dark) for a in arches],
            hole(brim([-.02, *along(0.01, 0.52)]), seal), hole(GAP_LINE(along(0.45, CORNER + 1e-6)), seal),
            hole(SEAL, seal, depth=0.004, wall=seal), hole(LAMP, ('Rest', on('lamp')), depth=0.040, wall=rest('house'), cover=CLEAR), hole(STRIP, chrome, depth=0.014, wall=chrome, cover=CLEAR, gap=0.004), hole(EYE, rest('house'), depth=0.075, wall=rest('house'), cover=CLEAR),
            *[hole(g, rest('led') if rich or sport else chrome, depth=0.020, wall=rest('lens'), cover=CLEAR, gap=0.004) for g in GUIDES],  # diodes from Premier up
            hole(SLOT, dark, depth=0.028, wall=seal), hole(WING, beam, depth=-0.004, wall=beam),
            hole(FRAME, plastic, depth=0.002, wall=dark), hole(GRILLE, dark, depth=0.045, wall=rest('mat')),
            hole(LIP, rest('silver' if rich else 'mat'), depth=-0.008, wall=rest('mat')), hole(INTAKE, dark, depth=0.030, wall=rest('mat')),
            hole(BRACKET, seal, depth=0.006, wall=seal), hole(LIGHT, ('Rest', on('light')), depth=-0.003, wall=chrome, gap=0.004),
            hole(FLAP_BOX, skin('flap')), hole(brim(along(LAMP_ENDS[0] - 1e-6, LAMP_ENDS[1] + 1e-6)), seal),
            hole(TAIL, ('Rest', on('tail')), depth=0.012, wall=rest('red'), cover=CLEAR),
            hole(REFLECTOR, rest('red'), depth=-0.008, wall=rest('red')), hole(NICHE, plastic, depth=0.012, wall=plastic), hole(SKID, skid, depth=-0.014, wall=skid), hole(FOG, rest('red'), depth=0.004, wall=rest('mat')),
        ]
    else:
        # The lip under the bar would break into odd triangles: here the bar ends at its crest, over a black field that reaches behind it.
        above = lambda poly, by: [(s, z + by * (s < .36 and .74 < z < .77)) for s, z in poly[:, :2]]
        holes = [
            hole(coarse(SKIRT), plastic), *[hole(a, None, gap=0.03) for a in arches], hole(coarse(LAMP), rest('house')), hole(coarse(STRIP, 0.003), chrome), *[hole(coarse(g, 0.004), rest('led')) for g in GUIDES], hole(hug([(-.02, .80), (.42, .82), (.45, .92), (-.02, .92)], 0.2), dark),
            hole(coarse(above(FRAME, .03)), dark), hole(coarse(above(WING, .014), 0.006), beam), hole(coarse(BRACKET, 0.006), seal), hole(coarse(LIGHT, 0.004), rest('led')), hole(coarse(TAIL), rest('red')), hole(coarse(REFLECTOR), rest('red')), hole(coarse(NICHE), rest('mat')),
        ]
    if fine:
        net, top_net, _ = body.nets((wrap_edge, deck_edge, cabin_edge), rows, (0.26, 0.5, 0.7, 0.85, 0.955), (0.5,))
    else:
        net = np.concatenate([np.column_stack([up[1:-1, 0], (lo + (hi - lo) * v)[1:-1]]) for v in rows])
    net = net[~inside(GRILLE, net)]  # nothing to follow behind the bars
    if fine:
        # A finer net where the surface turns within a hand's breadth: bar of chrome, corner of the bumper, lamp, hollow of the tailgate.
        relief = (0.64, 1.02, [.43, .47, .51, .56, .62, .67, .735]), (4.65, 5.10, [1.10, 1.14, 1.17]), (4.90, 5.52, [.775, .825, .875, .905, .935, .975, 1.035, 1.115]), (4.56, 4.85, [.80, .87, .93, .99, 1.03])
        net = np.concatenate([net[~((net[:, 0] > 4.88) & (net[:, 1] > .74))], *[lattice(along(a, b), z) for a, b, z in relief]])
    car.sheet(body.wrap, wrap_edge, holes, net, skin('wrap'), creases=body.creases(at=np.sort([*up[:, 0], .345, .372, .397])) if fine else ())

    if fine:  # the right side has no filler: there the same places go back to the plain picture
        (a, b), (c, d) = (coat.uv(name, FLAP_BOX)[[0, 2]] for name in ('flap', 'wrap'))
        for i, (at, uv, m) in enumerate(zip(car.p, car.uv, car.m)):
            right = (np.array(m) == 'Body') & (at[:, :, 1].mean(1) < 0) & ((uv > a - 1e-6) & (uv < b + 1e-6)).all((1, 2))
            car.uv[i] = np.where(right[:, None, None], c + (uv - a) / (b - a) * (d - c), uv)

    # Everything behind the roof is black; it begins at a corner of the edge, or a slit opens there.
    corner = min((q for q in deck_edge if q[1] > 0.5), key=lambda q: abs(q[0] + 1.555))
    back = [(corner[0] - 0.02, 0), (corner[0] - 0.02, .40), tuple(corner), (corner[0], .90), (-2.3, .90), (-2.3, 0)]
    half = lambda pts: rounded([(pts[0][0], -.02), *pts[1:-1], (pts[-1][0], -.02)], 0, .05 if fine else .4)
    shades = [hole(half(SCREEN), seal, depth=0.003 * fine), hole(half(GLASS), glass, depth=0.006 * fine, wall=seal), hole(half(back), seal), hole(half(BACKGLASS), glass, depth=0.004 * fine, wall=seal)]
    if rich or sport:
        shades.append(hole(half(ROOF), seal, depth=-0.002 * fine, wall=seal))
    car.sheet(body.deck, deck_edge, shades, top_net if fine else lattice([-1.85, -1.68, -1.56, -1.45, -1.1, -.6, -.1, .4, .8, 1.2, 1.6, 1.9], [0.35, 0.57]), skin('deck'), creases=body.creases(0.2, body.ridges) if fine else ())
    trimmed = np.concatenate([BELT, (BELT - [0, 0.013])[::-1]])
    low = min((q for q in cabin_edge if q[1] < 1.3), key=lambda q: abs(q[0] + 1.765))  # the blade too begins and ends at corners of the edge
    high = min((q for q in cabin_edge if q[1] > 1.3), key=lambda q: abs(q[0] - corner[0]))
    blade = [tuple(high), *[q for q in BLADE if low[0] + .02 < q[0] < high[0] - .02], tuple(low), (low[0] - .01, 1.0), (-2.2, 1.0), (-2.2, 1.7), (high[0], 1.7)]
    openings = [hole(blade, seal), hole(DLO if fine else coarse(DLO), seal, depth=0.004 * fine, wall=seal), *([hole(trimmed, chrome, depth=-0.003, wall=chrome)] if fine and rich else []), *[hole(outline(*p, step=.05 if fine else .3), glass, depth=0.009 * fine, wall=seal) for p in PANES]]
    car.sheet(body.cabin, cabin_edge, openings, lattice(np.arange(-1.65, 0.85, 0.3 if fine else 0.4), [1.18, 1.35] if fine else [1.3]), skin('cabin'), sign=-1)

    for x, cut in zip((FRONT, REAR), arches):
        y = 0.775
        if not fine:
            far_wheel(car, x, y, TYRE, 0.215, 0.234, SimpleNamespace(uv=lambda name: atlas.uv('gunmetal' if sport and name == 'rim' else name)))
        else:
            rim, *dress = {'base': (0.226, SIXTEEN, 'rim', 'rim'), 'premier': (0.240, SEVENTEEN, 'rim', 'gunmetal'), 'redline': (0.240, SEVENTEEN, 'black', 'black', True)}[trim]
            alloy_wheel(car, x, y, TYRE, 0.215, rim, *dress)
        above = cut[cut[:, 1] > body.floor(cut[:, 0])]
        foot = lambda q: np.array([[q[0], body.floor(q[0])]])
        q = np.concatenate([foot(above[0]), above, foot(above[-1])])
        wheel_arch(car, body.wrap(q) - car.normals(body.wrap, q) * (RAISED if fine else 0), (x, 0, TYRE), 0.52, flat('dark'))

    # Under the floor: nobody should see the sky through the car.
    s = np.linspace(0, body.length, 30 if fine else 14)
    low = body.wrap(np.column_stack([s, body.floor(s)])) + [0, 0, 0.012]
    low[:, 1] = np.where((np.abs(low[:, 0] - FRONT) < 0.42) | (np.abs(low[:, 0] - REAR) < 0.42), np.minimum(low[:, 1], 0.52), low[:, 1] - 0.01)
    car.grid('Rest', [low, low * [1, -1, 1]], flat('dark'), out=(0, 0, 3))

    # The spoiler carries the line of the roof on over the rear window: a thin brim, black underneath. Its edge runs along the side down into the pillar.
    k = np.array([0, .18, .36, .52, .66, .78, .87, .94, 1]) if fine else np.array([0, .36, .66, .87, 1])
    edge = curve([(0, -1.845, 0, 1.483), (.36, -1.838, .21, 1.480), (.52, -1.822, .33, 1.477), (.66, -1.788, .44, 1.473), (.78, -1.735, .525, 1.467), (.87, -1.680, .585, 1.458), (.94, -1.625, .619, 1.446), (1, -1.574, .622, 1.431)])(k)
    root = body.deck(np.column_stack([-1.500 + 0 * k, .590 * np.minimum(k / .87, 1)])) + [0, 0, 0.0015]
    side = np.clip((k - .87) / .13, 0, 1)[:, None]
    root += side * (edge[-1] - root[-1]) + side * (1 - side) * [0, 0.032, 0]  # its side stands a little proud of the pillar
    ridge = (root + edge) / 2 + np.column_stack([0 * k, 0 * k, 0.012 * (1 - k**3)])
    lower = edge + np.column_stack([0.006 * (1 - k**4), 0 * k, -0.016 * (1 - k**4)])
    x = np.linspace(-1.96, -1.55, 100)
    pane = lambda y, z: np.array([(np.interp(z, body.deck(np.column_stack([x, 0 * x + v]))[:, 2], x), v, z) for v in y])  # where the rear glass has this height
    foot = pane(edge[:, 1], 1.405) * (1 - side) + edge[-1] * side
    car.grid('Body', [root, ridge, edge], white, True, out=(-1.5, 0, 1.0))
    car.grid('Rest', [edge, lower, foot], flat('black'), True, out=(-1.60, 0, 1.70))
    under_brim = lambda t, y: lower[0] + (foot[0] - lower[0]) * t + [-0.003, y, -0.004]
    at = lambda s, z, out=0.0: (lambda q: body.wrap(q)[0] + car.normals(body.wrap, q)[0] * out)(np.array([[s, z]], float))

    # Rails: a flat bar on two feet.
    x = np.array([0.125, 0.04, -0.06, -0.33, -0.64, -0.99, -1.20, -1.34, -1.445]) if fine else np.array([0.12, -0.06, -0.64, -1.2, -1.44])
    y, top = np.interp(x, [-1.445, 0.125], [0.483, 0.518]), np.interp(x, [-1.445, -1.34, -1.20, -0.99, -0.64, -0.33, -0.06, 0.04, 0.125], [1.530, 1.568, 1.592, 1.610, 1.6265, 1.6270, 1.603, 1.583, 1.553])
    seat = body.deck(np.column_stack([x, y]))[:, 2]
    solid = (x > -0.10) | (x < -1.15)
    base = np.where(solid, seat - 0.004, top - 0.022)
    base[[0, -1]], top[[0, -1]] = seat[[0, -1]] - 0.004, seat[[0, -1]] + 0.004
    bar = lambda dy, z: np.column_stack([x, y + dy, z])
    metal = flat('silver' if rich else 'black')
    car.grid('Rest', [bar(-0.016, base), bar(-0.013, top), bar(0.013, top), bar(0.020, np.maximum(base, top - 0.022))], metal, True, out=(-0.6, 0.50, 1.50))
    car.grid('Rest', [bar(0.020, np.maximum(base, top - 0.022)), bar(0.022, base)], flat('black'), True, out=(-0.6, 0.45, 1.55))

    # Mirrors: a painted cap over a black shell that runs on to the door, a blinker at the tip.
    spread = lambda pts, ring: np.concatenate([MIRROR_CORE + (pts - MIRROR_CORE) * k for k in ring])
    rim = MIRROR if fine else MIRROR[::2]
    paint = rest('black') if sport else ('Body', white)
    car.sheet(mirror, rim, [hole(MIRROR_LOW, seal, depth=-0.002, wall=seal), *([hole(MIRROR_LIGHT, rest('lens'), depth=-0.003, wall=rest('lens'))] if fine else [])],
              spread(rim, (0, .5, .8, .95) if fine else (0, .7)), paint, towards=(1, 0, 0))
    side = np.array([MIRROR_TURN, -1, 0]) / math.hypot(MIRROR_TURN, 1)  # along the glass, towards the door
    flat_ = lambda pts: np.column_stack([(MIRROR_CORE[0] - pts[:, 0]) * math.hypot(MIRROR_TURN, 1), pts[:, 1]])
    car.plaque('Rest', flat_(rim), (mirror_back(MIRROR_CORE[0]), MIRROR_CORE[0], 0), side, (0, 0, 1), 0, flat('black'), mirror=True)
    if fine:
        car.plaque('Rest', flat_(MIRROR_GLASS), (mirror_back(MIRROR_CORE[0]) - 0.002, MIRROR_CORE[0], 0), side, (0, 0, 1), 0, flat('glassmirror'), mirror=True)
    arm = [[(x, y, z) for x, z in row] for y, row in ((.775, ((.838, 1.104), (.750, 1.130), (.690, 1.130), (.668, 1.105), (.690, 1.076), (.790, 1.078))), (.880, ((.706, 1.112), (.694, 1.129), (.662, 1.129), (.648, 1.112), (.656, 1.095), (.690, 1.094))))]
    car.grid('Rest', arm, flat('black'), True, closed=(False, True), out=(.70, .80, 1.105))

    frame = [(0, 0), (0.52, 0), (0.52, 0.112), (0, 0.112)]
    plate = lambda q: plates.uv(PLATES[0], q)
    for where, right, tilt in (((2.127, -0.26, 0.497), (0, 1, 0), (0, 0, 1)), ((-2.068, 0.26, 0.597), (0, -1, 0), (0.17, 0, 0.985))):
        out = np.cross(right, tilt)
        where = np.array(where) + out * (0 if fine else 0.012)
        car.plaque('Rest', [(-0.008, -0.008), (0.528, -0.008), (0.528, 0.120), (-0.008, 0.120)], where - out * 0.022, right, tilt, 0.030, flat('black'))
        car.plaque('Plate', frame, where + out * 0.0095, right, tilt, 0, plate)
    cross = SimpleNamespace(uv=lambda name: atlas.uv('black' if name == 'gold' and sport else name))
    bowtie(car, cross, at(0, .822) + [0.004, 0, 0], (0, 1, 0), (-0.10, 0, 0.78), 0.192)
    bowtie(car, cross, at(body.length, 1.100) - [0.004, 0, 0], (0, -1, 0), (0.33, 0, 0.70), 0.186)
    if not fine:
        return car

    # Bars of the grille, from the middle to the frame.
    tip = np.argmax(GRILLE[:, 0])
    upper, under_ = GRILLE[1:tip + 1][::-1], GRILLE[tip:-1][::-1]  # both by rising height
    for z in (.722, .680, .638, .596, .555, .515, .488):
        s = np.array([0, .50, .64, .86, 1]) * (np.interp(z, *(upper if z > GRILLE[tip, 1] else under_).T[::-1]) - 0.004)
        q = np.column_stack([s, 0 * s + z])
        p, n = body.wrap(q), car.normals(body.wrap, q)
        tall = np.array([.007, .007, .013, .013, .010])[:, None] * [0, 0, 1]  # a broad facet towards the frame
        car.grid('Rest', [p - n * 0.042 + tall, p - n * 0.013 + tall, p - n * 0.006 - tall, p - n * 0.040 - tall], flat('mat'), True, out=(1.95, 0, z))
    for z, sunk, end in ((.847, 0.008, .43), (.829, 0.010, .37)):
        s = np.linspace(0, end, 5)
        q = np.column_stack([s, 0 * s + z])
        p, n = body.wrap(q), car.normals(body.wrap, q)
        car.grid('Rest', [p - n * (sunk + 0.018) + [0, 0, 0.004], p - n * sunk, p - n * (sunk + 0.004) - [0, 0, 0.005]], flat('mat'), True, out=(1.95, 0, z - 0.02))

    # Cabin: seen only through dark glass, so blocks will do. Its floor is high: lower down the wheels would show it in their arches.
    s = np.linspace(body.s(0.98), body.s(-1.70), 8)
    top = body.wrap(np.column_stack([s, body.top(s) - 0.006])) - [0, 0.010, 0]
    inner_ = np.array([top, top * [1, 0.93, 0] + [0, 0, 0.80]])
    car.grid('Rest', inner_, flat('inside'), True, out=(-0.3, 5, 0.9))
    car.grid('Rest', [inner_[1], inner_[1] * [1, -1, 1]], flat('inside'), out=(0, 0, -9))
    within = lambda pts: body.cabin(np.array(pts, float)) - [0, 0.022, 0]
    x = np.array([.80, .60, .37, .07, -.28, -.98, -1.25, -1.50])
    lintel = np.interp(x, [-1.50, -1.25, -.98, -.28, .07, .37, .60, .80], [1.29, 1.455, 1.482, 1.505, 1.482, 1.380, 1.225, 1.12])
    car.grid('Rest', [within(np.column_stack([x, 0 * x + 1.7])), within(np.column_stack([x, lintel]))], flat('inside'), True, out=(-0.3, 5, 1.0))
    car.grid('Rest', [within([(-.200, 1.51), (-.360, 1.51)]), within([(-.150, 1.12), (-.334, 1.13)])], flat('inside'), True, out=(-0.3, 5, 1.0))
    car.grid('Rest', [within([(-.925, 1.49), (-1.012, 1.49)]), within([(-1.018, 1.32), (-1.10, 1.36)]), within([(-1.012, 1.20), (-1.185, 1.22)])], flat('inside'), True, out=(-0.3, 5, 1.0))
    car.grid('Rest', [within([(-1.40, 1.35), (-1.62, 1.35)]), within([(-1.18, 1.22), (-1.62, 1.22)])], flat('inside'), True, out=(-0.3, 5, 1.0))
    x = np.linspace(0.26, -1.48, 5)
    car.grid('Rest', [np.column_stack([x, 0 * x + y, body.deck(np.column_stack([x, 0 * x + y]))[:, 2] - 0.03]) for y in (-0.56, -0.25, 0.25, 0.56)], flat('seat'), out=(-0.4, 0, 9))

    def below(x, bend, y):
        x = x - bend * (y / 0.67) ** 2
        return x, y, body.deck(np.array([[x, y]]))[0, 2] - 0.022
    across = np.linspace(-0.68, 0.68, 7)
    car.grid('Rest', [[below(1.13, 0.22, y), (0.78, y, 1.095), (0.62, y * 0.98, 1.075), (0.58, y * 0.98, 0.76), (0.60, y * 0.98, 0.45)] for y in across], flat('inside'), out=(1.0, 0, 0.5))
    car.grid('Rest', [[(-1.32, y, 0.80), (-1.36, y, 1.10), below(-1.925, -0.10, y * 0.85)] for y in across], flat('inside'), out=(-1.62, 0, 0.4))
    lean = lambda k: lambda p: p - np.column_stack([p[:, 2] * k, 0 * p[:, 0], 0 * p[:, 0]])
    for x, wide in ((-0.08, 0.50), (-0.98, 0.60)):
        car.blob('Rest', (x, 0.36, 1.035), (0.17, wide, 0.50), flat('seat'), 0.5, 4, 8, lean(0.26), True)
        car.blob('Rest', (x - 0.16, 0.36, 1.345), (0.10, 0.27, 0.17), flat('seat'), 0.5, 4, 6, lean(0.2), True)
    turn = np.linspace(0, 2 * np.pi, 11)
    car.rod('Rest', np.column_stack([0.46 + 0.07 * np.sin(turn), 0.36 + 0.18 * np.cos(turn), 1.03 + 0.17 * np.sin(turn)]), 0.013, flat('black'), 3)
    car.blob('Rest', body.deck(np.array([[0.26, 0]]))[0] - [0.05, 0, 0.10], (0.04, 0.22, 0.065), flat('black'), 0.6, 4, 8)

    # Projector of the headlamp.
    car.blob('Rest', at(.878, .838, -0.060), [0.046] * 3, flat('lens'), 1, 5, 8, None, True)

    for s, z in HANDLES:
        bend = lambda p: p + np.column_stack([0 * p[:, 0], -p[:, 0] ** 2 * 1.2, -p[:, 0] * 0.10])
        car.blob('Body', at(s, z, 0.012), (0.210, 0.026, 0.030), white, 0.6, 4, 10, bend, True)
        if rich:
            car.blob('Rest', at(s, z + 0.004, 0.024), (0.180, 0.006, 0.012), flat('chrome'), 0.7, 3, 8, bend, True)
    for word, left, height, side in {'base': [('TRACKER', .300, 0.030, -1)], 'premier': [('TRACKER', .500, 0.030, 1), ('PREMIER', .340, 0.024, -1)], 'redline': [('TRACKER', .500, 0.030, 1)]}[trim]:
        # Laid flat first, then bent over the tailgate: `left` is how far from the middle line the word begins.
        car.words('Rest', word, (0, 0, 0), (1.5, 0, 0), (0, 1, 0), height, flat('black' if sport else 'chrome'))
        along, rise, _ = car.p[-1].reshape(-1, 3).T
        q = np.column_stack([body.length - left + side * along, .765 + rise])
        out = car.normals(body.wrap, q)
        car.p[-1] = ((body.wrap(q) + out * 0.005) * [1, side, 1]).reshape(-1, 3, 3)
        car.n[-1] = (out * [1, side, 1]).reshape(-1, 3, 3)
    q = under_brim(.12, .147), under_brim(.12, -.147), under_brim(.45, -.140), under_brim(.45, .140)
    car.flat('Rest', [[q[0], q[1], q[2]], [q[0], q[2], q[3]]], flat('red'), towards=(-1, 0, -1))
    fin = body.deck(np.array([[-1.36, 0]]))[0]
    car.blob('Rest', fin + [0, 0, 0.012], (0.150, 0.055, 0.050), flat('black'), 0.7, 4, 8, lambda p: p * np.column_stack([1 + 0 * p[:, 0], 1 - 3 * p[:, 0], 1 - 3 * p[:, 0]]))
    car.rod('Rest', [fin + [-0.02, 0, 0.03], fin + [-0.17, 0, 0.23]], [0.005, 0.0022], flat('black'), 4)
    for y0, y1, bend in ((0.02, 0.60, 0.26), (-0.60, -0.02, 0.26)):
        y = np.linspace(y0, y1, 4)
        car.rod('Rest', body.deck(np.column_stack([1.115 - bend * (y / 0.67) ** 2, y])) + [0, 0, 0.012], 0.009, flat('black'), 3)
    y = np.linspace(0.08, -0.28, 3)
    car.rod('Rest', body.deck(np.column_stack([-1.938 - 0.02 * (0.08 - y), y])) + [-0.014, 0, 0.012], [0.018, 0.013, 0.007], flat('black'), 4)
    car.rod('Rest', [(-1.72, 0.50, 0.300), (-1.80, 0.32, 0.295), (-1.80, -0.42, 0.295), (-1.72, -0.55, 0.300)], 0.055, flat('mat'), 6)
    k = np.linspace(.60, 1.10, 6)
    lip = body.wrap(np.column_stack([k, body.floor(k)])) - car.normals(body.wrap, np.column_stack([k, body.floor(k) + .1])) * 0.03
    car.grid('Rest', [lip + [0, 0, 0.02], lip * [1, 1, 0] + np.column_stack([0 * k, 0 * k, np.interp(k, [.60, .75, 1.10], [.275, .222, .212])])], flat('mat'), True, out=(0, 0, 0.3))
    return car


# ---------- out ----------

if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    clear()
    trimming = dict(image=atlas.image(), finish=atlas.image(finish=True))
    materials = {
        'Body': dict(image=coat.image(), rough=0.36, metal=0.0, coat=0.7), 'Glass': dict(image=panes.image(alpha=VEIL), rough=0.04, alpha=0.5),
        'Rest': trimming, 'Plate': dict(image=plates.image(), rough=0.35),
    }
    strips = lambda lines, step: [[low[i], low[i + step], high[i + step], high[i]] for low, high in lines for i in range(0, len(low) - step, step)]
    print('OWN front', [lit(body, q, 0.012) for q in (EYE, *strips(GUIDE_LINES, 2))], 'tail', [lit(body, q, 0.014) for q in strips(TAIL_LINES, 1)])
    folder, shown = args[0], args[3] if len(args) > 3 else 'premier'
    for trim, name, detail in (('base', 'tracker', (True, False)), ('premier', 'tracker-premier', (True,)), ('redline', 'tracker-redline', (True, False))):
        for fine in detail:
            car = assemble(trim, fine).build({k: v for k, v in materials.items() if fine or k != 'Glass'}, name)
            export(os.path.join(folder, f'{name}.glb' if fine else f'{name}-far.glb'))
            bpy.data.objects.remove(car)
    if len(args) > 1:
        assemble(shown).build(materials, 'shown')
        render(args[1], views={k: v for k, v in VIEWS.items() if len(args) < 3 or k in args[2].split(',')}, body=args[4] if len(args) > 4 else '#f4f4f2')
