"""The inside of a blue carriage 81-717 of Tashkent: white walls, brown sofas, chrome rails.

    tools/blender.sh tools/blender/metro/salon.py -- frontend/public/models/metro [--look .studio/shots/salon [--dark]] [--draft]

Made after these photographs, which were only looked at:
    https://commons.wikimedia.org/wiki/File:Tashkent_metro_drushbanarod.jpg      the same carriage at a platform with its doors open
    https://commons.wikimedia.org/wiki/File:Tashkent_Metro_(3926797234).jpg      rails, lamps and handles
    https://www.gazeta.uz/ru/2022/11/06/metro/                                   along the salon, the base of the sofas, the floor
Width, aisle and sofas: https://studfile.net/preview/11193231/page:5/ and the drawing of Christo on Commons. Where doors and windows are is measured
on the body, frontend/public/models/metro/carriage.glb, so that one sees through both.

Axes are those of the body: x along, y up from the rails, z across, metres; the cab is where x is least. Nodes:
    bay, cab, tail        between two doors (its middle at x = 0), before the first door, behind the last one
    *_small               frames, strips and boxes of each: how much light comes to them is the colour of their corners
    *_metal               chrome, glass and lamps of each: no light is counted for them
    leaf                  half a door from inside, its edge at x = 0, for the side where z > 0
    handle                hangs from its top; where: extras of bay
salon-light.webp is how much light comes to walls, floor and sofas from the lamps (second uv), with the shadows under the sofas.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]
LOOK = argv[argv.index('--look') + 1] if '--look' in argv else None
DRAFT = '--draft' in argv
DARK = '--dark' in argv      # only the shapes, without counting the light

# ---------- sizes ----------
FLOOR = 1.166               # above the rails
HALF = 1.290                # half the width between the walls
DOORS = (-6.576, -2.143, 2.297, 6.694)
BAY = 4.423                 # from door to door, as the middle one; the others differ by less than a centimetre a metre
LEAF, TALL = 0.694, 1.885   # half a door
CAB, TAIL = -7.578, 9.10    # the walls at both ends
WINDOW = (1.30, 1.024, 1.886, 0.095)      # width, from, to above the floor, radius of the corners
SEAT = 0.437
RAIL = (0.70, 1.86)         # the rail overhead: across, above the floor
TUBE = 0.0165

COLOURS = {  # css, roughness, metal
    'Wall': ('#e6e4db', 0.42, 0), 'Ceiling': ('#e4e4df', 0.5, 0), 'Floor': ('#82705f', 0.5, 0), 'Back': ('#4f2b1d', 0.36, 0), 'Seat': ('#2c1d18', 0.45, 0),
    'Base': ('#59615f', 0.55, 0.2), 'Trim': ('#b4b7b8', 0.4, 0.7), 'Rubber': ('#151617', 0.7, 0), 'Door': ('#a9abc2', 0.42, 0), 'Skirt': ('#7c3b2a', 0.6, 0),
    'Box': ('#75849a', 0.5, 0), 'Paper': ('#f1f1ee', 0.5, 0), 'Words': ('#f1f1ee', 0.5, 0), 'Scheme': ('#f1f1ee', 0.5, 0), 'Chrome': ('#d9dcde', 0.16, 1), 'Lamp': ('#ffffff', 0.4, 0), 'Glass': ('#dfe8ea', 0.05, 0),
}
#: Seen by themselves, not by the light that falls on them.
BRIGHT = {'Chrome', 'Lamp', 'Glass'}
#: Too small to have a place of their own in the picture of the light.
SMALL = {'Trim', 'Rubber', 'Skirt', 'Box', 'Paper', 'Words', 'Scheme'}


def rgb(css):
    return [((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in (int(css[i:i + 2], 16) / 255 for i in (1, 3, 5))]


# ---------- shapes, all in the axes of the body with y from the floor ----------
class Node:
    """Shapes by material. Every face is a list of points going round it, seen from the side it faces."""

    def __init__(self, name):
        self.name, self.faces = name, []

    def face(self, look, points):
        self.faces.append((look, [tuple(p) for p in points]))

    def skin(self, look, loops, closed=True):
        """Quads between loops of as many points each."""
        for a, b in zip(loops, loops[1:]):
            n = len(a)
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                self.face(look, [a[i], a[j], b[j], b[i]])

    def plate(self, look, outline, holes, place):
        """A flat piece with holes. `outline` goes counterclockwise in (a, b); `place` puts a point of it into space."""
        lines = [outline, *holes]
        every = [p for line in lines for p in line]
        for triangle in tessellate_polygon([[Vector((a, b, 0)) for a, b in line] for line in lines]):
            p = [every[i] for i in triangle]
            turn = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])
            if abs(turn) > 1e-10:
                self.face(look, [place(*q) for q in (p if turn > 0 else p[::-1])])

    def box(self, look, low, high):
        (x0, y0, z0), (x1, y1, z1) = low, high
        c = lambda i, j, k: ((x0, x1)[i], (y0, y1)[j], (z0, z1)[k])
        for quad in ([(1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)], [(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)], [(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)],
                     [(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)], [(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)], [(0, 0, 0), (0, 1, 0), (1, 1, 0), (1, 0, 0)]):
            self.face(look, [c(*q) for q in quad])

    def bar(self, look, profile, stations, caps=True):
        """A profile of points (z, y), counterclockwise seen from +x, drawn through stations (x, inset): with an inset its edges are rounded."""
        loops = [[(x, y, z) for z, y in inset(profile, by)] for x, by in stations]
        self.skin(look, [loop[::-1] for loop in loops])
        if caps:
            for loop, back in ((loops[0], True), (loops[-1], False)):
                self.end(look, [(p[2], p[1]) for p in loop], loop[0][0], -1 if back else 1)

    def end(self, look, shape, x, way):
        """A flat piece of points (z, y) across the salon that looks along `way`."""
        flat = [(-way * z, y) for z, y in shape]
        self.plate(look, flat if area(flat) > 0 else flat[::-1], [], lambda a, b: (x, b, -way * a))

    def tube(self, points, r=TUBE, sides=9, look='Chrome', caps=True):
        points = [Vector(p) for p in points]
        ahead = [(points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized() for i in range(len(points))]
        up = Vector((0, 1, 0)) if abs(ahead[0].y) < 0.9 else Vector((1, 0, 0))
        loops = []
        for p, d in zip(points, ahead):
            up = (up - d * up.dot(d)).normalized()
            side = d.cross(up)
            loops.append([tuple(p + (up * math.cos(a) + side * math.sin(a)) * r) for a in (2 * math.pi * k / sides for k in range(sides))])
        self.skin(look, loops)
        if caps:
            self.face(look, loops[0][::-1])
            self.face(look, loops[-1])

    def disc(self, look, centre, normal, r, thick=0.006, sides=13):
        """A flange or a button that stands `thick` out of a surface."""
        c, n = Vector(centre), Vector(normal).normalized()
        u = n.orthogonal().normalized()
        v = n.cross(u)
        ring = lambda radius, out: [tuple(c + n * out + (u * math.cos(a) + v * math.sin(a)) * radius) for a in (2 * math.pi * k / sides for k in range(sides))]
        loops = [ring(r, 0), ring(r, thick * 0.6), ring(r * 0.86, thick)]
        self.skin(look, loops)
        self.face(look, loops[-1])


def area(p):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) / 2


def inset(line, by):
    """Every point of a closed line moved inwards."""
    if not by:
        return list(line)
    sign, out = (1 if area(line) > 0 else -1), []
    for i, p in enumerate(line):
        a, b = Vector(p) - Vector(line[i - 1]), Vector(line[(i + 1) % len(line)]) - Vector(p)
        n = (Vector((-a.y, a.x)).normalized() + Vector((-b.y, b.x)).normalized()) * sign
        n = n.normalized() if n.length > 1e-6 else Vector((0, 0))
        out.append((p[0] + n.x * by, p[1] + n.y * by))
    return out


def rounded(a, b, w, h, r, n=7):
    """A rectangle with round corners, counterclockwise, its middle at a, b."""
    return [(a + sx * (w / 2 - r) + math.cos(t) * r, b + sy * (h / 2 - r) + math.sin(t) * r)
            for sx, sy, start in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for t in ((start + k / (n - 1)) * math.pi / 2 for k in range(n))]


def softened(line, radii, n=5):
    """A closed line with its corners rounded, each by its own radius."""
    out = []
    for i, (p, r) in enumerate(zip(line, radii)):
        a, p, b = Vector(line[i - 1]), Vector(p), Vector(line[(i + 1) % len(line)])
        r = min(r, (p - a).length * 0.48, (b - p).length * 0.48)
        if not r:
            out.append(tuple(p))
            continue
        s, e = p + (a - p).normalized() * r, p + (b - p).normalized() * r
        out += [tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t ** 2) for t in (k / n for k in range(n + 1))]
    return out


def bent(points, radius, n=6):
    """A broken line with its corners rounded."""
    points = [Vector(p) for p in points]
    line = [points[0]]
    for a, p, b in zip(points, points[1:], points[2:]):
        r = min(radius, (p - a).length * 0.48, (b - p).length * 0.48)
        s, e = p + (a - p).normalized() * r, p + (b - p).normalized() * r
        line += [s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t ** 2 for t in (k / n for k in range(n + 1))]
    return line + [points[-1]]


def across(node, draw):
    """Draws on one side of the salon and mirrors it to the other."""
    one = Node('')
    draw(one)
    node.faces += one.faces
    node.faces += [(look, [(x, y, -z) for x, y, z in points[::-1]]) for look, points in one.faces]


# ---------- what the salon is made of; z > 0 is drawn, across() mirrors it ----------
#: The wall of the far side faces -z: seen from inside, x goes to the left.
def on_wall(z):
    return lambda a, b: (-a, b, z)


def window(node, x, wide=WINDOW[0], bars=True):
    _, low, high, r = WINDOW
    middle, tall, wall = (low + high) / 2, high - low, on_wall
    loop = lambda grow, z: [wall(z)(a, b) for a, b in rounded(-x, middle, wide + grow * 2, tall + grow * 2, r + grow)]
    # A frame of aluminium on the wall, then the black rubber that holds the glass.
    node.skin('Trim', [loop(0.030, HALF), loop(0.027, HALF - 0.007), loop(0.006, HALF - 0.007), loop(0.004, HALF - 0.003)][::-1])
    node.skin('Rubber', [loop(0.004, HALF - 0.003), loop(-0.004, HALF - 0.008), loop(-0.020, HALF - 0.002), loop(-0.020, HALF + 0.022)][::-1])
    if bars:
        y = 1.621
        node.box('Trim', (x - wide / 2 + 0.018, y - 0.014, HALF - 0.004), (x + wide / 2 - 0.018, y + 0.014, HALF + 0.022))
        node.box('Trim', (x - 0.014, y, HALF), (x + 0.014, high - 0.018, HALF + 0.022))
        for side in (-1, 1):  # catches of the two vents
            node.box('Trim', (x + side * 0.25 - 0.03, y + 0.014, HALF - 0.012), (x + side * 0.25 + 0.03, y + 0.026, HALF + 0.006))
    node.box('Trim', (x - 0.02, low - 0.045, HALF - 0.016), (x + 0.02, low - 0.022, HALF))


def sofa(node, x0, x1, pieces, screens):
    """From x0 to x1. `screens`: at which ends there is one."""
    gap = 0.005
    edges = [x0 + (x1 - x0) * i / pieces for i in range(pieces + 1)]
    cushion = softened([(0.656, 0.350), (1.13, 0.350), (1.13, 0.414), (1.00, 0.430), (0.86, SEAT + 0.006), (0.740, SEAT + 0.004), (0.640, 0.424)], [0.016, 0, 0.01, 0.05, 0.05, 0.03, 0.040])
    back = softened([(1.128, 0.398), (1.266, 1.000), (1.222, 1.004), (1.168, 0.800), (1.120, 0.600), (1.086, 0.428)], [0, 0.010, 0.022, 0.06, 0.06, 0.016])
    for a, b in zip(edges, edges[1:]):
        a, b = a + gap, b - gap
        for look, shape, soft in (('Seat', cushion, 0.020), ('Back', back, 0.012)):
            node.bar(look, shape[::-1] if area(shape) < 0 else shape, [(a, soft), (a + soft * 0.35, soft * 0.3), (a + soft, 0), (b - soft, 0), (b - soft * 0.35, soft * 0.3), (b, soft)])
    for x in edges[1:-1]:  # a strip over the joint of the backs
        node.bar('Trim', [(1.088, 0.45), (1.124, 0.62), (1.171, 0.82), (1.218, 0.992), (1.228, 0.992), (1.181, 0.82), (1.134, 0.62), (1.098, 0.45)][::-1], [(x - 0.006, 0), (x + 0.006, 0)])
    # The base leans back towards the floor, its front is pressed into slanting ribs.
    (zt, yt), (zb, yb) = (0.712, 0.345), (0.822, 0.052)
    node.face('Base', [(x1, yb, zb), (x0, yb, zb), (x0, yt, zt), (x1, yt, zt)])
    node.face('Base', [(x1, 0, zb + 0.02), (x0, 0, zb + 0.02), (x0, yb, zb + 0.02), (x1, yb, zb + 0.02)])
    node.face('Base', [(x1, yb, zb + 0.02), (x0, yb, zb + 0.02), (x0, yb, zb), (x1, yb, zb)])
    out = Vector((0, -(zb - zt), -(yt - yb))).normalized()
    spot = lambda x, t, lift: tuple(Vector((x, yb + (yt - yb) * t, zb + (zt - zb) * t)) + out * lift)
    step, lean = 0.074, 0.115
    for i in range(int((x1 - x0 - lean) / step)):
        x = x0 + 0.03 + i * step
        low, high = (x, 0.09), (x + lean, 0.91)
        loops = [[spot(px + dx, t, lift) for px, t in (low, high)] for dx, lift in ((0, 0), (0.009, 0.006), (0.021, 0.006), (0.030, 0))]
        node.skin('Base', [[loop[1], loop[0]] for loop in loops], closed=False)
    for x, outwards in ((x0, -1), (x1, 1)):
        end = [(zt, yt), (zb, yb), (zb + 0.02, yb), (zb + 0.02, 0), (HALF, 0), (HALF, yt)]
        node.end('Base', end, x, outwards)
    for x, outwards in screens:
        screen(node, x, outwards)


def screen(node, x, out):
    """The white board at the end of a sofa and the rail round it."""
    shape = [(HALF, 0.300), (0.716, 0.312), (0.690, 0.345), (0.684, 0.405), (0.706, 0.452), (1.186, 1.035), (1.214, 1.052), (HALF, 1.056)]
    thick = 0.024
    a, b = (x, x + out * thick) if out > 0 else (x + out * thick, x)
    node.bar('Wall', shape if area(shape) > 0 else shape[::-1], [(a, 0.003), (a + 0.003, 0), (b - 0.003, 0), (b, 0.003)])
    middle = x + out * thick / 2
    node.tube(bent([(middle, 0.345, 0.688), (middle, 0.440, 0.690), (middle, 1.046, 1.190), (middle, 1.058, HALF)], 0.05, 4), 0.0085, 8, 'Trim')
    far = x + out * 0.040
    node.tube(bent([(far, 0.352, 0.668), (far, 0.655, 0.640), (far, 1.118, 1.010), (far, 1.150, HALF)], 0.11, 7))
    node.disc('Chrome', (far, 1.150, HALF), (0, 0, -1), 0.034, 0.010)
    node.box('Trim', (min(x, far) - 0.006, 0.330, 0.654), (max(x, far) + 0.018, 0.376, 0.690))


def overhead(node, x0, x1, handles):
    """The rail over the edge of a sofa; at the doors it bends up and parts in two."""
    z, y = RAIL
    node.tube([(x0 + 0.16, y, z), (x1 - 0.16, y, z)], caps=False)
    for end, way in ((x0, -1), (x1, 1)):
        knot = (end + way * 0.05, 2.02, z + 0.035)
        node.tube(bent([(end - way * 0.16, y, z), (end - way * 0.02, y, z), knot], 0.10, 6), caps=False)
        node.tube([knot, (knot[0], ceiling(z + 0.045), z + 0.045)], 0.0135, 8)
        far = (knot[0] + way * 0.16, ceiling(0.99), 0.99)
        node.tube([knot, far], 0.0135, 8)
        for p in ((knot[0], ceiling(z + 0.045), z + 0.045), far):
            node.disc('Chrome', (p[0], p[1], p[2]), (0, -1, -0.12), 0.036, 0.008)
    middle = (x0 + x1) / 2
    if x1 - x0 > 2:
        for top in ((middle, ceiling(z + 0.03), z + 0.03), (middle + 0.13, ceiling(0.99), 0.99)):
            node.tube([(middle, y, z), top], 0.0135, 8)
            node.disc('Chrome', top, (0, -1, -0.12), 0.036, 0.008)
        node.tube([(middle - 0.035, y, z), (middle + 0.035, y, z)], TUBE + 0.005, 12)
    return [(x, y - TUBE, z) for x in handles]


#: From the wall up and to the middle: a board for notices, a wide panel, the slot of the vent, the panel by the lamps.
VAULT = [(HALF, 1.965), (1.252, 2.072), (1.238, 2.079), (0.622, 2.150), (0.622, 2.172), (0.560, 2.176), (0.560, 2.156), (0.158, 2.196), (0.158, 2.215), (0, 2.215)]


def ceiling(z):
    return np.interp(z, [p[0] for p in VAULT[::-1]], [p[1] for p in VAULT[::-1]])


def vault(node, x0, x1, seams):
    looks = ['Wall', 'Ceiling', 'Ceiling', 'Rubber', 'Rubber', 'Rubber', 'Ceiling', 'Ceiling', 'Ceiling']
    for (z0, y0), (z1, y1), look in zip(VAULT, VAULT[1:], looks):
        node.face(look, [(x0, y1, z1), (x1, y1, z1), (x1, y0, z0), (x0, y0, z0)])
    for z, y, h in ((HALF - 0.005, 1.953, 0.024), (1.248, 2.074, 0.016)):  # aluminium strips along the whole carriage
        node.bar('Trim', [(z - 0.007, y - h / 2), (z + 0.004, y - h / 2), (z + 0.004, y + h / 2), (z - 0.007, y + h / 2)], [(x0, 0), (x1, 0)], caps=False)
    for i in range(4):  # slats of the vent
        z = 0.566 + i * 0.0145
        node.box('Rubber', (x0, 2.150, z), (x1, 2.160, z + 0.005))
    for x in seams:
        node.face('Trim', [(x - 0.006, 2.148, 0.624), (x + 0.006, 2.148, 0.624), (x + 0.006, ceiling(1.232) - 0.002, 1.232), (x - 0.006, ceiling(1.232) - 0.002, 1.232)])
        node.face('Trim', [(x - 0.006, 2.194, 0.160), (x + 0.006, 2.194, 0.160), (x + 0.006, 2.154, 0.558), (x - 0.006, 2.154, 0.558)])
        node.box('Trim', (x - 0.012, 2.150, 0.566), (x + 0.012, 2.156, 0.616))


def lamps(node, metal, x0, x1, count):
    """One bright line down the middle, of glasses a metre long."""
    shape = [(0.142, 2.214), (-0.142, 2.214), (-0.137, 2.156), (-0.118, 2.134), (0, 2.126), (0.118, 2.134), (0.137, 2.156)]
    shape = shape if area(shape) > 0 else shape[::-1]
    step = (x1 - x0) / count
    for i in range(count):
        a, b = x0 + i * step, x0 + (i + 1) * step
        metal.bar('Lamp', shape, [(a + 0.010, 0.004), (a + 0.014, 0), (b - 0.014, 0), (b - 0.010, 0.004)])
        node.bar('Trim', inset(shape, -0.004), [(a - 0.010, 0), (a + 0.010, 0)], caps=False)


def ground(node, x0, x1, hatch=None):
    node.face('Floor', [(x0, 0, HALF), (x1, 0, HALF), (x1, 0, -HALF), (x0, 0, -HALF)])
    if hatch:  # lids over the motors, framed with strips of metal
        a, b, w = hatch
        for low, high in (((a, 0, -w), (b, 0.0022, -w + 0.014)), ((a, 0, w - 0.014), (b, 0.0022, w)), ((a, 0, -w), (a + 0.014, 0.0022, w)), ((b - 0.014, 0, -w), (b, 0.0022, w))):
            node.box('Trim', low, high)


def sill(node, a, b):
    """Ribbed metal along the edge of a doorway."""
    node.box('Trim', (a, 0, 1.196), (b, 0.004, HALF + 0.045))
    for i in range(5):
        z = 1.206 + i * 0.017
        node.box('Trim', (a, 0.004, z), (b, 0.0075, z + 0.007))


def poster(node, x, y=1.415, w=0.385, h=0.50, look='Paper'):
    loop = lambda grow, z, r=0.022: [on_wall(z)(a, b) for a, b in rounded(-x, y, w + grow * 2, h + grow * 2, r, 5)]
    node.skin('Rubber', [loop(0, HALF), loop(0, HALF - 0.010), loop(-0.004, HALF - 0.013), loop(-0.016, HALF - 0.013), loop(-0.020, HALF - 0.006, 0.010)][::-1])
    flat = rounded(0, 0, w - 0.04, h - 0.04, 0.010, 5)
    node.plate(look, [(-x + a, y + b) for a, b in flat], [], on_wall(HALF - 0.006))


def talk(node, x, y=1.45):
    """The box one speaks to the driver through, the number of the carriage over it, a warning under it."""
    w, h, d = 0.172, 0.078, 0.034
    loop = lambda grow, z: [on_wall(z)(a, b) for a, b in rounded(-x, y, w + grow * 2, h + grow * 2, 0.008, 4)]
    node.skin('Box', [loop(0, HALF), loop(0, HALF - d + 0.004), loop(-0.004, HALF - d)][::-1])
    node.plate('Box', [(-x + a, y + b) for a, b in rounded(0, 0, w - 0.008, h - 0.008, 0.005, 4)], [], on_wall(HALF - d))
    node.disc('Rubber', (x + 0.058, y, HALF - d), (0, 0, -1), 0.016, 0.004)
    for i in range(4):
        node.box('Rubber', (x - 0.066, y - 0.021 + i * 0.013, HALF - d - 0.0012), (x + 0.028, y - 0.018 + i * 0.013, HALF - d))
    node.face('Words', [on_wall(HALF - 0.0015)(-x + a, y + 0.088 + b) for a, b in ((-0.06, -0.016), (0.06, -0.016), (0.06, 0.016), (-0.06, 0.016))])


def side(node, metal, x0, x1, doors, windows):
    """A wall from x0 to x1. `doors`: openings in it, from, to; None where the wall itself ends with half a doorway."""
    r = 0.085
    line = [(x0, 0)]
    for a, b in doors:
        half_a, half_b = a <= x0 + 1e-6, b >= x1 - 1e-6
        if half_a:
            line = [(x0, TALL)]
        else:
            line += [(a, 0), (a, TALL - r)] + [(a + r - math.cos(t) * r, TALL - r + math.sin(t) * r) for t in (k / 6 * math.pi / 2 for k in range(1, 7))]
        if half_b:
            line += [(x1, TALL)]
        else:
            line += [(b - r + math.sin(t) * r, TALL - r + math.cos(t) * r) for t in (k / 6 * math.pi / 2 for k in range(0, 6))] + [(b, TALL - r), (b, 0)]
    if not doors or doors[-1][1] < x1 - 1e-6:
        line += [(x1, 0)]
    line += [(x1, 1.965), (x0, 1.965)]
    line = [p for i, p in enumerate(line) if p != line[i - 1]]
    flat = [(-x, y) for x, y in line]
    flat = flat if area(flat) > 0 else flat[::-1]
    _, low, high, radius = WINDOW
    holes = [rounded(-x, (low + high) / 2, w + 0.008, high - low + 0.008, radius + 0.004)[::-1] for x, w in windows]
    node.plate('Wall', flat, holes, on_wall(HALF))
    for x, w in windows:
        window(node, x, w, w > 1)
    for a, b in doors:
        ca, cb = a > x0 + 1e-6, b < x1 - 1e-6
        # The edge of the doorway: metal on the wall and a dark slot into which the leaf goes.
        jamb = ([(a, 0), (a, TALL - r)] + [(a + r - math.cos(t) * r, TALL - r + math.sin(t) * r) for t in (k / 6 * math.pi / 2 for k in range(1, 7))] if ca else [(a, TALL)]) \
            + ([(b - r + math.sin(t) * r, TALL - r + math.cos(t) * r) for t in (k / 6 * math.pi / 2 for k in range(0, 7))] + [(b, 0)] if cb else [(b, TALL)])
        offset = lambda by: [(x + (-by if x < (a if ca else -9) + r * 1.01 and ca and x < (a + b) / 2 else by if cb and x > b - r * 1.01 else 0), y + (by if y > TALL - r * 1.01 else 0)) for x, y in jamb]
        strips = [[(x, y, z) for x, y in offset(by)] for by, z in ((0.022, HALF - 0.0005), (0.020, HALF - 0.005), (0.0, HALF - 0.005), (0.0, HALF + 0.012))]
        node.skin('Trim', strips, closed=False)
        node.skin('Rubber', [[(x, y, z) for x, y in jamb] for z in (HALF + 0.012, HALF + 0.030)], closed=False)
        sill(node, a, b)


def notice(node, x, wide=0.94):
    """A strip over the window or the door: the stations of the line."""
    (z0, y0), (z1, y1) = VAULT[0], VAULT[1]
    at = lambda t: (y0 + (y1 - y0) * t, z0 + (z1 - z0) * t - 0.0015)
    (ya, za), (yb, zb) = at(0.14), at(0.88)
    node.face('Scheme', [(x + wide / 2, ya, za), (x - wide / 2, ya, za), (x - wide / 2, yb, zb), (x + wide / 2, yb, zb)])


def strip(node, x0, x1):
    """Under the sofa's height a wall has a thin strip, and a brown skirting at the floor."""
    node.box('Trim', (x0, 0.905, HALF - 0.004), (x1, 0.917, HALF))
    node.box('Skirt', (x0, 0, HALF - 0.010), (x1, 0.055, HALF))


# ---------- the pieces ----------
def make_bay():
    lit, metal = Node('bay'), Node('bay_metal')
    h = BAY / 2
    sofa_end = 1.372
    vent = [-h + BAY / 4 * (i + 0.5) for i in range(4)]
    def one(n):
        m = n
        side(n, m, -h, h, [(-h, -h + LEAF), (h - LEAF, h)], [(0, WINDOW[0])])
        vault(n, -h, h, vent)
        sofa(n, -sofa_end, sofa_end, 2, [(-sofa_end, -1), (sofa_end, 1)])
        overhead(n, -1.22, 1.22, [])
        poster(n, -1.135)
        for a, b in ((-h + LEAF, -sofa_end - 0.024), (sofa_end + 0.024, h - LEAF)):
            strip(n, a + 0.022, b) if a < 0 else strip(n, a, b - 0.022)
        notice(n, 0)
    across(lit, one)
    # What is not the same on both sides.
    right, left = Node(''), Node('')
    poster(right, 1.135)
    talk(right, 0.795)
    poster(left, 1.135, look='Paper')
    lit.faces += right.faces + [(look, [(x, y, -z) for x, y, z in p[::-1]]) for look, p in left.faces]
    ground(lit, -h, h, (-0.62, 0.62, 0.31))
    lamps(lit, metal, -h, h, 4)
    return lit, metal


def wall_at(node, x, way, door, windows, low=0.0):
    """A wall across the carriage that looks along `way`, with a door in it."""
    place = (lambda a, b: (x, b, a)) if way < 0 else (lambda a, b: (x, b, -a))
    top = [(z, y) for z, y in VAULT[:-1]]
    outline = [(-HALF, 0), (HALF, 0)] + top + [(-z, y) for z, y in top[::-1]]
    w, h = door
    holes = [rounded(0, h / 2 - 0.02, w, h + 0.04, 0.05, 5)[::-1]]
    outline = [(-HALF, 0), (-w / 2, 0)] + [p for p in rounded(0, h / 2, w, h, 0.05, 5) if False] + [(-w / 2, h - 0.05)] + \
        [(-w / 2 + 0.05 - math.cos(t) * 0.05, h - 0.05 + math.sin(t) * 0.05) for t in (k / 4 * math.pi / 2 for k in range(1, 5))] + \
        [(w / 2 - 0.05 + math.sin(t) * 0.05, h - 0.05 + math.cos(t) * 0.05) for t in (k / 4 * math.pi / 2 for k in range(0, 4))] + [(w / 2, h - 0.05), (w / 2, 0)] + [(HALF, 0)] + top + [(-z, y) for z, y in top[::-1]]
    cut = [rounded(z, (a + b) / 2, wide, b - a, 0.09)[::-1] for z, wide, a, b in windows]
    node.plate('Wall', outline, cut, place)
    def ring(points_of, looks):
        for look, loops in looks:
            node.skin(look, [[place(a, b) if d == 0 else (x + way * d, b, place(a, b)[2]) for a, b in points_of(g)] for g, d in loops][::-1])
    for z, wide, a, b in windows:
        ring(lambda g, z=z, wide=wide, a=a, b=b: rounded(z, (a + b) / 2, wide + g * 2, b - a + g * 2, 0.09 + g),
             (('Trim', ((0.026, 0.0005), (0.024, 0.007), (0.004, 0.007), (0.002, 0.003))), ('Rubber', ((0.002, 0.003), (-0.006, 0.008), (-0.020, 0.002), (-0.020, -0.03)))))
    # The door itself lies a little deeper.
    deep = x - way * 0.018
    leafplace = (lambda a, b: (deep, b, a)) if way < 0 else (lambda a, b: (deep, b, -a))
    return leafplace


def make_end(name, x0, x1):
    """What is left before the first door or behind the last one; x as in the carriage."""
    lit, metal = Node(name), Node(f'{name}_metal')
    door = (DOORS[0] - LEAF, DOORS[0]) if name == 'cab' else (DOORS[3], DOORS[3] + LEAF)
    def one(n):
        if name == 'cab':
            side(n, n, x0, x1, [(door[0], x1)], [])
            strip(n, x0, door[0] - 0.022)
        else:
            side(n, n, x0, x1, [(x0, door[1])], [(8.571, 0.648)])
            sofa(n, 7.505, x1 - 0.004, 1, [(7.505, -1)])
            strip(n, door[1] + 0.022, 7.505 - 0.024)
            poster(n, 7.92, w=0.34)
            notice(n, 8.3, 0.94)
        vault(n, x0, x1, [] if name == 'cab' else [x0 + 0.55, x0 + 1.65])
    across(lit, one)
    if name == 'tail':
        across(metal, lambda n: overhead(n, 7.66, 8.95, []))
    ground(lit, x0, x1)
    lamps(lit, metal, x0, x1, 1 if name == 'cab' else 2)
    if name == 'cab':
        place = wall_at(lit, x0, 1, (0.60, 1.86), [])
        lit.plate('Door', [(-0.30, 0.0), (0.30, 0.0), (0.30, 1.86), (-0.30, 1.86)], [], place)
        for z in (-0.93, 0.93):  # cupboards with the instruments of the driver
            for a, b in ((0.42, 1.90),):
                loop = lambda g, d, z=z, a=a, b=b: [(x0 + d, y, -q) for q, y in rounded(z, (a + b) / 2, 0.50 + g * 2, b - a + g * 2, 0.02, 4)]
                lit.skin('Trim', [loop(0.006, 0.0005), loop(0.004, 0.006), loop(-0.006, 0.006), loop(-0.008, 0.002)][::-1])
                lit.disc('Trim', (x0, 1.12, -z + (0.20 if z > 0 else -0.20)), (1, 0, 0), 0.016, 0.008)
        handle = (x0 - 0.018 + 0.03, 0.98, 0.22)
    else:
        place = wall_at(lit, x1, -1, (0.62, 1.86), [(-0.868, 0.64, 1.030, 1.720), (0.868, 0.64, 1.030, 1.720)])
        hole = rounded(0.007, 1.335, 0.45, 0.62, 0.08)
        lit.plate('Door', [(-0.31, 0.0), (0.31, 0.0), (0.31, 1.86), (-0.31, 1.86)], [hole[::-1]], place)
        loop = lambda g, d: [(x1 + 0.018 + d, y, z) for z, y in rounded(0.007, 1.335, 0.45 + g * 2, 0.62 + g * 2, 0.08 + g)]
        lit.skin('Rubber', [loop(0.016, -0.0005), loop(0.012, -0.008), loop(-0.004, -0.004), loop(-0.004, 0.03)][::-1])
        handle = (x1 + 0.018 - 0.03, 0.98, 0.24)
        # Two gauges over the door.
        board = [(x1 - 0.022, 1.915, -0.30), (x1 - 0.002, 2.075, 0.30)]
        lit.box('Box', *[(min(a, b), c, d) if i == 0 else (max(a, b), c, d) for i, (a, b, c, d) in enumerate(((board[0][0], board[1][0], 1.925, -0.24), (board[0][0], board[1][0], 2.06, 0.24)))])
        for z in (-0.11, 0.11):
            lit.disc('Trim', (x1 - 0.022, 1.992, z), (-1, 0, 0), 0.050, 0.010, 20)
            lit.disc('Paper', (x1 - 0.031, 1.992, z), (-1, 0, 0), 0.040, 0.002, 20)
            lit.box('Rubber', (x1 - 0.0345, 1.990, z - 0.002), (x1 - 0.0335, 2.022, z + 0.002))
    hx, hy, hz = handle
    metal.tube(bent([(hx, hy, hz), (hx, hy, hz - 0.11)], 0.01), 0.009, 8)
    metal.tube([(hx - (0.03 if name == 'cab' else -0.03), hy, hz), (hx, hy, hz)], 0.011, 8)
    return lit, metal


def make_leaf():
    """The right half of a door on the side where z > 0, seen from inside; its edge at x = 0."""
    lit = Node('leaf')
    z = HALF + 0.016
    wall = on_wall(z)
    hole = (0.3675, 1.4655, 0.545, 0.735, 0.10)
    flat = [(-LEAF, 0.006), (-0.030, 0.006), (-0.030, TALL + 0.004), (-LEAF, TALL + 0.004)]
    lit.plate('Door', flat, [rounded(-hole[0], *hole[1:])[::-1]], wall)
    loop = lambda grow, d: [wall(a, b)[:2] + (z + d,) for a, b in rounded(-hole[0], hole[1], hole[2] + grow * 2, hole[3] + grow * 2, hole[4] + grow)]
    lit.skin('Rubber', [loop(0.020, -0.0005), loop(0.017, -0.007), loop(0.000, -0.007), loop(-0.006, 0.001), loop(-0.006, 0.016)][::-1])
    # Soft rubber where the halves meet, and a line across near the floor.
    lit.bar('Rubber', [(z - 0.008, 0.006), (z + 0.01, 0.006), (z + 0.01, TALL + 0.004), (z - 0.008, TALL + 0.004)], [(0.0, 0.005), (0.006, 0), (0.030, 0)])
    lit.box('Base', (0.030, 0.128, z - 0.003), (LEAF, 0.137, z))
    lit.box('Base', (0.030, 0.006, z - 0.002), (LEAF, 0.020, z))
    words = Node('')
    words.face('Words', [wall(a, b)[:2] + (z + 0.009,) for a, b in ((-0.60, 1.60), (-0.135, 1.60), (-0.135, 1.70), (-0.60, 1.70))])
    return lit, words


def make_handle():
    """A loop of clear plastic on a clip: it hangs from y = 0 down, across the carriage."""
    node = Node('handle')
    node.tube([(-0.016, 0, 0), (0.016, 0, 0)], TUBE + 0.0055, 14)
    node.box('Chrome', (-0.010, -0.050, -0.007), (0.010, -0.014, 0.007))
    node.box('Rubber', (-0.012, -0.070, -0.010), (0.012, -0.048, 0.010))
    top, low = -0.070, -0.190
    frame = bent([(0, top, -0.030), (0, top - 0.004, -0.052), (0, low + 0.014, -0.066), (0, low, -0.050), (0, low, 0.050), (0, low + 0.014, 0.066), (0, top - 0.004, 0.052), (0, top, 0.030), (0, top, -0.030)], 0.018, 2)
    node.tube(frame, 0.0075, 6, 'Glass')
    node.box('Glass', (-0.011, low - 0.006, -0.046), (0.011, low + 0.013, 0.046))
    return node


# ---------- Blender ----------
def material(name):
    found = bpy.data.materials.get(name)
    if found:
        return found
    css, rough, metal = COLOURS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*rgb(css), 1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if name == 'Lamp':
        shader.inputs['Emission Color'].default_value = (1, 0.985, 0.95, 1)
        shader.inputs['Emission Strength'].default_value = 9.0
    if name == 'Glass':
        shader.inputs['Alpha'].default_value = 0.35
    m.use_backface_culling = True
    return m


def to_object(node, lift=FLOOR):
    """One mesh of a node: points that meet are one point, edges sharper than 32 degrees stay sharp, uv are metres."""
    index, points, faces, looks, names = {}, [], [], [], []
    for look, loop in node.faces:
        ids = []
        for x, y, z in loop:
            key = (look, round(x, 5), round(y, 5), round(z, 5))
            if key not in index:
                index[key] = len(points)
                points.append((x, -z, y + lift))
            if index[key] not in ids:
                ids.append(index[key])
        if len(ids) < 3:
            continue
        if look not in names:
            names.append(look)
        faces.append(ids)
        looks.append(names.index(look))
    mesh = bpy.data.meshes.new(node.name)
    mesh.from_pydata(points, [], faces)
    for name in names:
        mesh.materials.append(material(name))
    mesh.polygons.foreach_set('material_index', looks)
    mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
    mesh.update()
    mesh.set_sharp_from_angle(angle=math.radians(32))
    uv = mesh.uv_layers.new(name='UVMap')
    for p in mesh.polygons:
        n = p.normal
        k = max(range(3), key=lambda i: abs(n[i]))
        for i in p.loop_indices:
            v = mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv = (v.y, v.z) if k == 0 else (v.x, v.z) if k == 1 else (v.x, v.y)
    # Pictures fill their own piece of paper.
    for name in ('Words', 'Scheme', 'Paper'):
        if name in names:
            which = names.index(name)
            parts = {}
            for p in mesh.polygons:
                if p.material_index == which:
                    c = p.center
                    key = next((k for k in parts if (Vector(k) - c).length < 0.6 and abs(k[1] - c.y) < 0.05), None) or tuple(c)
                    parts.setdefault(key, []).append(p)
            for group in parts.values():
                flat = [(mesh.vertices[mesh.loops[i].vertex_index].co, i, p.normal) for p in group for i in p.loop_indices]
                along = (lambda v, n: v.x * (1 if n.y < 0 else -1)) if abs(group[0].normal.y) > 0.5 or abs(group[0].normal.z) > 0.5 else (lambda v, n: v.y * (1 if n.x > 0 else -1))
                us, vs = [along(v, n) for v, _, n in flat], [v.z for v, _, _ in flat]
                for (v, i, n), u in zip(flat, us):
                    uv.data[i].uv = ((u - min(us)) / (max(us) - min(us)), (v.z - min(vs)) / (max(vs) - min(vs)))
    found = bpy.data.objects.new(node.name, mesh)
    bpy.context.collection.objects.link(found)
    return found


def turned(nodes):
    """Floor, walls and ceilings that show their back to somebody in the middle of the salon."""
    for node in nodes:
        wrong = {}
        for look, p in node.faces:
            if look not in ('Floor', 'Ceiling', 'Wall', 'Door', 'Scheme', 'Words') or len(p) < 3:
                continue
            a, b, c = (Vector(q) for q in p[:3])
            n, middle = (b - a).cross(c - a), sum((Vector(q) for q in p), Vector()) / len(p)
            if n.length < 1e-4:
                continue
            eye = Vector((min(max(middle.x, CAB + 1), TAIL - 1) if node.name != 'leaf' else middle.x, 1.1, 0))
            if n.normalized().dot((eye - middle).normalized()) < -0.15:
                wrong[look] = wrong.get(look, 0) + n.length / 2
        print(node.name, 'изнанкой к салону, м²:', {k: round(v, 2) for k, v in wrong.items()} or 'нет')


def split(lit, metal):
    """Into the large surfaces, the small things and what shines."""
    small = Node(f'{lit.name}_small')
    every = lit.faces + metal.faces
    lit.faces, metal.faces, small.faces = [[f for f in every if (f[0] in BRIGHT, f[0] in SMALL) == which] for which in ((False, False), (True, False), (False, True))]
    return lit, small, metal


def unwrap(objects, size):
    """The second uv: every surface has its own place in one picture."""
    for o in objects:
        o.data.uv_layers.new(name='Light')
        o.data.uv_layers.active = o.data.uv_layers['Light']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.0, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=2.5 / size)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(objects, size, samples):
    image = bpy.data.images.new('light', size, size, float_buffer=True, alpha=False)
    image.colorspace_settings.name = 'Linear Rec.709' if 'Linear Rec.709' in [c.name for c in type(image).bl_rna.properties['colorspace_settings'].fixed_type.properties['name'].enum_items] else 'Non-Color'
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        node = m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        m.node_tree.nodes.active = node
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 6
    scene.render.bake.margin = 6
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        o.data.uv_layers.active = o.data.uv_layers['Light']
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='Light', margin=6)
    pixels = np.empty(size * size * 4, np.float32)
    image.pixels.foreach_get(pixels)
    for m in bpy.data.materials:
        if m.use_nodes:
            m.node_tree.nodes.remove(next(n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'))
    light = pixels.reshape(size, size, 4)[:, :, :3]
    there = (light.sum(2, keepdims=True) > 0).astype(np.float32)
    near = lambda v: sum(w * np.roll(v, (dy, dx), (0, 1)) for dy, dx, w in ((0, 0, 4), (0, 1, 2), (0, -1, 2), (1, 0, 2), (-1, 0, 2), (1, 1, 1), (1, -1, 1), (-1, 1, 1), (-1, -1, 1)))
    return smooth(near(light) / np.maximum(near(there), 1e-6) * there, there)


def smooth(light, there):
    """Takes the speckles out of the counted light and leaves the edges of shadows: wider and wider steps, and only between places that are nearly as bright."""
    weights = ((-2, 1), (-1, 4), (0, 6), (1, 4), (2, 1))
    for n, step in enumerate((1, 2, 4)):
        level = np.log(light.mean(2, keepdims=True) + 1e-3)
        total, sums = np.zeros_like(there), np.zeros_like(light)
        for dy, wy in weights:
            for dx, wx in weights:
                move = lambda v: np.roll(v, (dy * step, dx * step), (0, 1))
                w = wy * wx * move(there) * np.exp(-((move(level) - level) / (0.14 / (n + 1) ** 0.5)) ** 2)
                total += w
                sums += w * move(light)
        light = sums / np.maximum(total, 1e-6) * there
    return light


def bake_corners(objects, samples):
    """The same light, kept in the corners of the shapes."""
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.data.color_attributes.new(name='Lit', type='FLOAT_COLOR', domain='CORNER')
        o.data.color_attributes.active_color_index = 0
        o.data.color_attributes.render_color_index = 0
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    scene.render.bake.target = 'IMAGE_TEXTURES'


def gpu():
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    bpy.context.scene.cycles.device = 'GPU'


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = 'CYCLES'
    try:
        gpu()
    except Exception as error:
        print('без видеокарты:', error)
    world = bpy.data.worlds.new('World')
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.02, 0.02, 1)

    nodes = {}
    bay, bay_metal = make_bay()
    cab, cab_metal = make_end('cab', CAB, DOORS[0])
    tail, tail_metal = make_end('tail', DOORS[3], TAIL)
    leaf, leaf_metal = make_leaf()
    turned((bay, cab, tail, leaf))
    for pair in ((bay, bay_metal), (cab, cab_metal), (tail, tail_metal), (leaf, leaf_metal)):
        for node in split(*pair):
            if node.faces:
                nodes[node.name] = to_object(node)
    nodes['handle'] = to_object(make_handle(), 0)
    # Where the bays, the halves of the doors and the handles go.
    starts = [(a + b) / 2 for a, b in zip(DOORS, DOORS[1:])]
    hang = [(x, FLOOR + RAIL[1], z * RAIL[0]) for z in (1, -1) for x in (-0.98, -0.62, -0.28, 0.28, 0.62, 0.98)]
    nodes['bay']['at'] = [round(v, 4) for v in starts]
    nodes['bay']['length'] = BAY
    nodes['bay']['doors'] = list(DOORS)
    nodes['bay']['handles'] = [round(v, 4) for p in hang for v in p]
    nodes['tail']['handles'] = [round(v, 4) for z in (1, -1) for x in (7.98, 8.30, 8.62) for v in (x, FLOOR + RAIL[1], z * RAIL[0])]

    lit = [nodes[n] for n in ('bay', 'cab', 'tail', 'leaf')]
    size = 512 if DRAFT else 1024
    unwrap(lit, size)
    # A whole carriage stands around while the light is counted: bays beside the one that is measured, and shut doors.
    extra = []
    gaps = [b - a for a, b in zip(DOORS, DOORS[1:])]
    def copy(name, x, mirror=False, way=1, long=1):
        o = nodes[name].copy()
        o.location.x = x
        o.scale = (way * long, -1 if mirror else 1, 1)
        bpy.context.collection.objects.link(o)
        extra.append(o)
        return o
    for name in ('bay', 'bay_small', 'bay_metal'):
        nodes[name].location.x, nodes[name].scale.x = starts[1], gaps[1] / BAY
        for i in (0, 2):
            copy(name, starts[i], long=gaps[i] / BAY)
    for d in DOORS:
        for way in (1, -1):
            for mirror in (False, True):
                if d == DOORS[2] and way == 1 and not mirror:
                    continue
                for name in ('leaf', 'leaf_small'):
                    copy(name, d, mirror=mirror, way=way)
    nodes['leaf'].location.x = nodes['leaf_small'].location.x = DOORS[2]
    back = bpy.data.lights.new('back', 'AREA')
    back.shape, back.size, back.size_y, back.energy = 'RECTANGLE', TAIL - CAB - 0.6, 1.1, 26
    thrown = bpy.data.objects.new('back', back)
    thrown.location, thrown.rotation_euler = ((CAB + TAIL) / 2, 0, FLOOR + 1.0), (math.pi, 0, 0)
    bpy.context.collection.objects.link(thrown)
    bpy.context.view_layer.update()
    if DARK:
        return look(nodes, extra, hang)
    light = bake(lit, size, 48 if DRAFT else 1600)
    small = [o for name, o in nodes.items() if name.endswith('_small')]
    bake_corners(small, 64 if DRAFT else 512)
    for o in lit + small:
        print(o.name, 'треугольников', sum(len(p.vertices) - 2 for p in o.data.polygons))
    print('металл', sum(len(p.vertices) - 2 for n in ('bay_metal', 'cab_metal', 'tail_metal', 'handle') for p in nodes[n].data.polygons))
    bright = light[light.sum(2) > 0.001]
    # Right beside the lamps it is twenty times as bright as on the seats: there the picture is simply white.
    print('свет: середина', np.median(bright), 'почти самое светлое', np.percentile(bright, 99))
    scale = 0.4 / np.median(bright)
    for o in small:
        corners = o.data.color_attributes['Lit'].data
        v = np.empty(len(corners) * 4, np.float32)
        corners.foreach_get('color', v)
        v = np.clip(v * scale, 0, 1)
        v[3::4] = 1
        corners.foreach_set('color', v)
    shown = np.clip(light * scale, 0, 1)
    shown = np.where(shown <= 0.0031308, shown * 12.92, 1.055 * shown ** (1 / 2.4) - 0.055)
    picture = bpy.data.images.new('salon-light', size, size, alpha=False)
    picture.pixels.foreach_set(np.concatenate([shown, np.ones((size, size, 1))], 2).astype(np.float32).ravel())
    picture.file_format = 'WEBP'
    picture.save(filepath=os.path.join(OUT, 'salon-light.webp'), quality=95)
    if LOOK:
        look(nodes, extra, hang)
    for o in extra:
        bpy.data.objects.remove(o)
    for name in ('bay', 'bay_small', 'bay_metal', 'leaf', 'leaf_small'):
        nodes[name].location.x, nodes[name].scale.x = 0, 1
    bpy.ops.object.select_all(action='DESELECT')
    path = os.path.join(OUT, 'salon.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_animations=False, export_skins=False, export_morph=False, export_extras=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    pack(path)
    print(path, os.path.getsize(path) // 1024, 'КБ; свет', os.path.getsize(os.path.join(OUT, 'salon-light.webp')) // 1024, 'КБ')


def pack(path):
    """Places in steps of a third of a millimetre, directions and uv in 16 bits: two thirds off the file, and nothing to be seen."""
    raw = open(path, 'rb').read()
    size = int.from_bytes(raw[12:16], 'little')
    doc, data = json.loads(raw[20:20 + size]), raw[28 + size:]
    step, kinds = 9.6 / 32767, {}
    for mesh in doc['meshes']:
        for part in mesh['primitives']:
            for key, accessor in part['attributes'].items():
                kinds[doc['accessors'][accessor]['bufferView']] = (key, accessor)
    for node in doc['nodes']:
        if 'mesh' in node:
            assert not {'translation', 'rotation', 'scale', 'matrix'} & set(node), node['name']
            node['scale'] = [step] * 3
    out = b''
    for i, view in enumerate(doc['bufferViews']):
        piece = data[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
        if i in kinds:
            key, number = kinds[i]
            accessor = doc['accessors'][number]
            form = {5126: np.float32, 5123: np.uint16, 5121: np.uint8}[accessor['componentType']]
            v = np.frombuffer(piece, form).reshape(accessor['count'], -1).astype(np.float32)
            if key == 'POSITION':
                v, kind, code = np.pad(np.round(v / step), ((0, 0), (0, 1))), np.int16, 5122
                accessor.update(min=[int(c) for c in v[:, :3].min(0)], max=[int(c) for c in v[:, :3].max(0)])
            elif key == 'NORMAL':
                v, kind, code = np.pad(np.round(v * 127), ((0, 0), (0, 1))), np.int8, 5120
                accessor['normalized'] = True
            elif key == 'COLOR_0':
                v, kind, code = np.round(v[:, :3] / (1 if form is np.float32 else np.iinfo(form).max) * 255), np.uint8, 5121
                v = np.pad(v, ((0, 0), (0, 1)), constant_values=255)
                accessor.update(normalized=True, type='VEC4')
            elif key == 'TEXCOORD_1':
                v, kind, code = np.round(np.clip(v, 0, 1) * 65535), np.uint16, 5123
                accessor['normalized'] = True
            else:
                v, kind, code = v, np.float32, 5126
            accessor['componentType'] = code
            piece = v.astype(kind).tobytes()
            view['byteStride'] = len(piece) // accessor['count']
        out += b'\0' * (-len(out) % 4)
        view.update(byteOffset=len(out), byteLength=len(piece))
        out += piece
    out += b'\0' * (-len(out) % 4)
    doc['buffers'] = [{'byteLength': len(out)}]
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = [*doc.get(key, []), 'KHR_mesh_quantization']
    head = json.dumps(doc, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    word = lambda n: n.to_bytes(4, 'little')
    with open(path, 'wb') as f:
        f.write(b'glTF' + word(2) + word(28 + len(head) + len(out)) + word(len(head)) + b'JSON' + head + word(len(out)) + b'BIN\0' + out)


def look(nodes, extra, hang):
    """Pictures of the whole salon as Cycles sees it: from the door as on the photograph, along it, a sofa."""
    folder = LOOK
    os.makedirs(folder, exist_ok=True)
    for x0 in [(a + b) / 2 for a, b in zip(DOORS, DOORS[1:])]:
        for x, y, z in hang:
            o = nodes['handle'].copy()
            o.location = (x0 + x, -z, y)
            bpy.context.collection.objects.link(o)
            extra.append(o)
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = 1000, 750
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'
    camera = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    bpy.context.collection.objects.link(camera)
    scene.camera = camera
    door = [o for o in [nodes['leaf'], nodes['leaf_small'], *extra] if o.name.startswith('leaf') and abs(o.location.x - DOORS[2]) < 0.01 and o.scale.y > 0]
    for name, eye, to, fov in (('с платформы', (2.95, 1.55, 2.25), (1.05, 1.02, -1.29), 62), ('вдоль', (-6.9, 1.62, 0.1), (3, 1.25, -0.05), 72), ('диван', (0.3, 1.6, 0.85), (-0.35, 0.95, -1.3), 75), ('дверь', (1.3, 1.6, 0.55), (2.5, 1.1, -1.3), 75), ('хвост', (5.6, 1.6, 0.0), (9.1, 1.25, 0), 62)):
        for o in door:
            o.hide_render = name == 'с платформы'
        camera.data.angle = math.radians(fov)
        a, b = (Vector((p[0], -p[2], p[1] + FLOOR)) for p in (eye, to))
        camera.location = a
        camera.rotation_euler = (b - a).to_track_quat('-Z', 'Y').to_euler()
        camera.data.clip_start = 0.02
        scene.render.image_settings.file_format = 'JPEG'
        scene.render.filepath = os.path.join(folder, f'{name}.jpg')
        bpy.ops.render.render(write_still=True)


main()
