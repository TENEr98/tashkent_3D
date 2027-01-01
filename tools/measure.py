"""Where was each photograph taken from, and where in space is every place clicked on it?

    python3 tools/measure.py clicks.json measured.json

Everything is solved at once from pixels clicked on several photographs of the same thing: five or more photographs, ten or more places on
each, every place on at least two. Metres; x forward, y left, z up. clicks.json:

    {"wheelbase": 2.57, "front": 1.275, "tyre": 0.334,          a car: its hubs are hubF and hubR, the front axle is at x = front
     "known": {"doorFoot": [0, null, 0]},                       places with known numbers; null is to be found
     "guess": {"lamp": [1.9, 0.6, 0.7]},                        a first idea by the beginning of the name, half a metre off is fine
     "photos": {"g4": {"size": [1500, 1001], "eye": [-7, 4.5, 1.6], "side": "+",      about where the camera stood
        "near": {"hubR": [719, 717]}, "far": {"lampR": [1322, 379]}, "middle": {"badge": [1225, 400]}}}}

In a hall everything is repeated: name its sizes and write places with them. A size is solved together with the cameras, one for all:

     "sizes": {"step": 6, "aside": 3, "high": 4.2},             first ideas; "fixed": ["step"] are left as they are
     "known": {"col3top": ["3*step", "-aside", "high"]},

A car is the same on both sides, so a click on its other side counts too: side says which one faces the camera ("+" left, "-" right), far
is the other one, middle lies on y = 0. For a room or a hall use side "+" and near only.
A good result: under 2 pixels on the average. A place with a large error was clicked wrongly: look at the photograph, do not hide it.

As a module: Eyes('measured.json') turns pixels into places: ray, cut, meet, line, middle, and back with put.
Needs numpy; the Python inside Blender has it.
"""
import json
import math
import sys

import numpy as np

# Where things usually are on a car with a wheelbase of 2.57 m.
CAR = {'hub': (0, .8, .33), 'dlo_front': (.75, .8, .95), 'dlo_rear': (-1.5, .7, 1.2), 'gapB': (-.2, .8, 1), 'gapC': (-1.1, .8, 1), 'lampF': (1.8, .7, .75), 'lampR': (-1.8, .75, 1), 'bump_f': (1.75, .85, .45),
       'bump_r': (-1.75, .85, .5), 'hood': (1.5, .6, .9), 'roof': (-1.6, .6, 1.4), 'handleF': (-.1, .85, .85), 'handleR': (-1, .85, .9), 'cowl': (.9, .75, 1), 'grille': (2, .5, .6), 'hatch': (-2, .5, .65),
       'badge_f': (2.1, 0, .7), 'badge_r': (-2.1, 0, .9), 'antenna': (-1, 0, 1.6)}


def axes(v):
    """Directions ahead, to the right and up of a camera (x, y, z, turn, tilt, roll, log focal, shift x, shift y)."""
    cy, sy, cp, sp, cr, sr = math.cos(v[3]), math.sin(v[3]), math.cos(v[4]), math.sin(v[4]), math.cos(v[5]), math.sin(v[5])
    ahead, right = np.array([cy * cp, sy * cp, sp]), np.array([sy, -cy, 0.])
    up = np.cross(right, ahead)
    return ahead, cr * right + sr * up, cr * up - sr * right


def project(v, places, size):
    ahead, right, up = axes(v)
    d = np.asarray(places, float) - v[:3]
    f = math.exp(v[6]) / np.maximum(d @ ahead, 1e-2)
    return np.stack([size[0] / 2 + v[7] * size[0] + d @ right * f, size[1] / 2 + v[8] * size[0] - d @ up * f], -1)


class Eyes:
    """Solved cameras: a pixel becomes a ray, two rays become a place."""

    def __init__(self, file):
        data = json.load(open(file)) if isinstance(file, str) else file
        self.cams, self.size, self.places = {k: np.array(v) for k, v in data['cams'].items()}, data['size'], {k: np.array(v) for k, v in data['pts'].items()}

    def ray(self, photo, pixel):
        c, s = self.cams[photo], self.size[photo]
        ahead, right, up = axes(c)
        d = ahead + ((pixel[0] - s[0] / 2 - c[7] * s[0]) * right - (pixel[1] - s[1] / 2 - c[8] * s[0]) * up) / math.exp(c[6])
        return c[:3], d / np.linalg.norm(d)

    def cut(self, photo, pixel, axis, value):
        """Where the ray through a pixel meets the plane axis = value (0 x, 1 y, 2 z)."""
        o, d = self.ray(photo, pixel)
        return o + d * (value - o[axis]) / d[axis]

    def meet(self, *clicks):
        """The place nearest to several rays, and how far each passes by. A click is (photo, pixel) or (photo, pixel, -1) for the other side."""
        rays = [(o * m, d * m) for photo, pixel, *side in clicks for m in [np.array([1, side[0] if side else 1, 1])] for o, d in [self.ray(photo, pixel)]]
        planes = [np.eye(3) - np.outer(d, d) for _, d in rays]
        place = np.linalg.solve(sum(planes), sum(q @ o for q, (o, _) in zip(planes, rays)))
        return place, np.array([np.linalg.norm(np.cross(place - o, d)) for o, d in rays])

    def put(self, photo, places, side=1):
        """Pixels of places on a photograph."""
        return project(self.cams[photo], np.atleast_2d(np.asarray(places, float)) * [1, side, 1], self.size[photo])

    def line(self, photo, pixels, other, others, sides=(1, 1), n=15, low=(-3, -.1, 0), high=(3, 1.2, 2)):
        """A line drawn on two photographs, as n places in space."""
        pixels, others, found = np.array(pixels, float), np.array(others, float), []
        walk = np.append(0, np.cumsum(np.hypot(*np.diff(pixels, axis=0).T)))
        for at in np.linspace(0, walk[-1], n):
            o, d = (part * [1, sides[0], 1] for part in self.ray(photo, [np.interp(at, walk, pixels[:, k]) for k in (0, 1)]))
            along = o + d * np.linspace(.3, 60, 12000)[:, None]
            along = along[((along > low) & (along < high)).all(1)]
            if not len(along):
                continue
            q = self.put(other, along, sides[1])
            for a, b in zip(others, others[1:]):
                e = b - a
                side = (q[:, 0] - a[0]) * e[1] - (q[:, 1] - a[1]) * e[0]
                hit = [i for i in np.where(side[:-1] * side[1:] <= 0)[0] if -.02 <= ((q[i] - a) @ e) / (e @ e) <= 1.02]
                if hit:
                    found.append(along[hit[0]])
                    break
        return np.array(found)


def solve(data, say=print):
    photos = data['photos']
    names = sorted({k for p in photos.values() for group in ('near', 'far', 'middle') for k in p.get(group, {})})
    index = {name: i for i, name in enumerate(names)}
    base = data.get('wheelbase', 2.57)
    known = {k: list(v) for k, v in data.get('known', {}).items()}
    if 'wheelbase' in data:
        front = data.get('front', base / 2)
        known.setdefault('hubF', [front, None, data['tyre']])
        known.setdefault('hubR', [front - base, None, data['tyre']])
    guess = {**{k: tuple(c * base / 2.57 for c in v) for k, v in CAR.items()}, **data.get('guess', {})}
    sizes_ = dict(data.get('sizes', {}))
    said = {}  # (place, axis): a formula of the sizes
    P, free = np.zeros((len(names), 3)), np.ones((len(names), 3), bool)
    for name, i in index.items():
        near = [v for k, v in sorted(guess.items(), key=lambda q: -len(q[0])) if name.startswith(k)]
        if near:
            P[i] = near[0]
        elif name not in known:
            say(f'нет догадки для {name}, начинаю с нуля')
        if any(name in p.get('middle', {}) for p in photos.values()):
            P[i, 1], free[i, 1] = 0, False
        for axis, value in enumerate(known.get(name, [None] * 3)):
            if isinstance(value, str):
                said[i, axis] = compile(value, name, 'eval')
                free[i, axis] = False
            elif value is not None:
                P[i, axis], free[i, axis] = value, False
    loose = [k for k in sizes_ if k not in data.get('fixed', [])]
    T = np.array([sizes_[k] for k in loose], float)

    def built(P, T):
        """The places with their formulas filled in."""
        if not said:
            return P
        P, now = P.copy(), {**sizes_, **dict(zip(loose, T))}
        for (i, axis), formula in said.items():
            P[i, axis] = eval(formula, {'__builtins__': {}, 'sin': math.sin, 'cos': math.cos, 'sqrt': math.sqrt}, now)
        return P

    P = built(P, T)
    rows = [(v, index[k], sign, *pixel) for v, p in enumerate(photos.values()) for side in [1 if p.get('side', '+') == '+' else -1]
            for group, sign in (('near', side), ('far', -side), ('middle', 0)) for k, pixel in p.get(group, {}).items()]
    O = np.array(rows, float)
    of, what, sign, pixel = O[:, 0].astype(int), O[:, 1].astype(int), O[:, 2], O[:, 3:]
    sizes = [p['size'] for p in photos.values()]

    def first(p):
        eye, target = np.array(p['eye'], float), np.array(p.get('target', [0, 0, .7]), float)
        look = target - eye
        return [*eye, math.atan2(look[1], look[0]), math.atan2(look[2], math.hypot(look[0], look[1])), 0, math.log(p.get('focal', 1.6) * p['size'][0]), 0, 0]

    cams = np.array([first(p) for p in photos.values()], float)

    def miss(cams, P, which):
        out = []
        for v in which:
            m = of == v
            q = P[what[m]] * np.stack([np.ones(m.sum()), sign[m], np.ones(m.sum())], -1)
            out += [(project(cams[v], q, sizes[v]) - pixel[m]) / sizes[v][0] * 1500, cams[v:v + 1, 7:] * 60]
        return np.concatenate(out)

    def descend(cams, P, T, which, rounds, places, huber):
        which = list(which)
        grow = range(len(T)) if places else []
        moves = np.argwhere(free) if places else np.zeros((0, 2), int)
        cost = lambda r: (lambda a: np.where(a < huber, a * a / 2, huber * (a - huber / 2)).sum())(np.hypot(*r.T))
        r, damp = miss(cams, P, which), 1e-2
        best = cost(r)
        for _ in range(rounds):
            a = np.hypot(*r.T)
            s = np.sqrt(np.where(a < huber, 1, huber / np.maximum(a, 1e-9)))[:, None]
            J = []
            for v in which:
                for j in range(9):
                    d = cams.copy()
                    d[v, j] += 1e-5
                    J.append(((miss(d, P, which) - r) * s / 1e-5).ravel())
            for k, j in moves:
                d = P.copy()
                d[k, j] += 1e-5
                J.append(((miss(cams, d, which) - r) * s / 1e-5).ravel())
            for j in grow:
                d = T.copy()
                d[j] += 1e-5
                J.append(((miss(cams, built(P, d), which) - r) * s / 1e-5).ravel())
            J = np.array(J).T
            A, g = J.T @ J, J.T @ (r * s).ravel()
            for _ in range(12):
                step = np.linalg.solve(A + damp * np.diag(np.diag(A) + 1e-6), -g)
                c2, P2, T2, own = cams.copy(), P.copy(), T.copy(), 9 * len(which)
                c2[which] += step[:own].reshape(-1, 9)
                P2[tuple(moves.T)] += step[own:own + len(moves)]
                T2[list(grow)] += step[own + len(moves):]
                P2 = built(P2, T2)
                r2 = miss(c2, P2, which)
                if cost(r2) < best:
                    break
                damp *= 4
            else:
                break
            done = best - cost(r2) < 1e-7 * best
            cams, P, T, r, best, damp = c2, P2, T2, r2, cost(r2), max(damp / 5, 1e-9)
            if done:
                break
        return cams, P, T

    for v in range(len(photos)):  # one photograph at a time first, on the guessed places
        cams, _, _ = descend(cams, P, T, [v], 80, False, 60.)
    for huber in (60., 12., 3.):
        cams, P, T = descend(cams, P, T, range(len(photos)), 80, True, huber)
    error = np.zeros(len(O))
    for v, (name, size) in enumerate(zip(photos, sizes)):
        m = of == v
        q = P[what[m]] * np.stack([np.ones(m.sum()), sign[m], np.ones(m.sum())], -1)
        error[m] = np.hypot(*((project(cams[v], q, size) - pixel[m]) / size[0] * 1500).T)
        worst = sorted(zip(error[m], what[m]), reverse=True)[:4]
        say(f'{name}: камера {cams[v, :3].round(2)}, объектив {36 * math.exp(cams[v, 6]) / size[0]:.0f} мм, ошибка {error[m].mean():.2f} точки, хуже всех', ', '.join(f'{names[k]} {e:.1f}' for e, k in worst))
    for name, i in index.items():
        say(f'  {name:16s} {P[i].round(3)}  на {(what == i).sum()} фото, ошибка {error[what == i].mean():.2f}')
    solved = {**sizes_, **dict(zip(loose, T.tolist()))}
    if solved:
        say('  размеры: ' + ', '.join(f'{k} {v:.3f}' for k, v in solved.items()))
    say(f'в среднем {error.mean():.2f} точки (при ширине 1500)')
    return {'sizes': solved, 'cams': {k: cams[v].tolist() for v, k in enumerate(photos)}, 'pts': {k: P[i].tolist() for k, i in index.items()}, 'size': dict(zip(photos, sizes))}


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    json.dump(solve(json.load(open(sys.argv[1]))), open(sys.argv[2], 'w'))
