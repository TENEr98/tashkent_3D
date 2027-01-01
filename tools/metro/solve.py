"""Sizes of a hall out of two or more photographs taken from different places, all solved at once: cameras, curved lenses and the hall.

    /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/metro/solve.py clicks.json [views.json]

One photograph along the axis leaves the scale open: its f and its height above the floor hide in one number. A second one, taken at an angle,
settles it. x along the hall, y up, z across to the right when one looks along x; metres. clicks.json:

    {"sizes": {"step": 6, "a": 2.95, "foot": 0.35, "neck": 0.3, "high": 3.9}, "fixed": ["step"],      first ideas
     "photos": {"axis": {"file": "platform-b.jpg", "size": [1100, 742], "eye": [-5.6, 1.7, 0], "yaw": 0, "tilt": 0.1, "f": 520,
                         "points": [["foot*c(202.5)", "0", "-a + foot*s(202.5)", 240, 617], ["step", "high", "a", 682.5, 352]]}}}

A point is three formulas of the sizes and where it is seen; c and s take degrees. Yaw is to the right, as z. What helps most: corners of a
near column at its foot and its head, columns far away on both sides, and the same kind of place on every photograph. Columns are all alike, so
each photograph may count them from the one nearest to it. A circle that is round in life (a dome) pins down the lens: give its near and far edge.
Is the model of the phone written in the file (sips -g model)? Then its lens is known: f = millimetres on 35 mm film / 43.27 * diagonal in points,
and "lens": true beside that f holds it. A good result: two or three points of error at a width of 1500. With a second file the cameras are written there as tools/look/hall.mjs reads them;
add the x of the column that was counted as the first one to `eye`.
"""
import json
import math
import sys

import numpy as np

KEYS = ('ex', 'ey', 'ez', 'yaw', 'tilt', 'roll', 'f', 'cy', 'bend')
# What each of them costs when it leaves zero: a picture is seldom cut off-centre, lenses are seldom very curved.
SOFT = {'roll': 30, 'cy': 100, 'bend': 60}
SAY = {'__builtins__': {}, 'c': lambda d: math.cos(math.radians(d)), 's': lambda d: math.sin(math.radians(d)), 'sqrt': math.sqrt}


def project(cam, place, size):
    ex, ey, ez, y, t, r, f, cy, bend = cam
    d = np.array(place) - (ex, ey, ez)
    ahead = np.array([math.cos(y) * math.cos(t), math.sin(t), math.sin(y) * math.cos(t)])
    right = np.array([-math.sin(y), 0, math.cos(y)])
    up = np.cross(right, ahead)
    right, up = math.cos(r) * right + math.sin(r) * up, math.cos(r) * up - math.sin(r) * right
    u, v = d @ right / (d @ ahead), d @ up / (d @ ahead)
    k = (1 + bend * (u * u + v * v)) * math.exp(f)
    return np.array([size[0] / 2 + u * k, size[1] / 2 + cy * size[0] - v * k])


def solve(data):
    photos, sizes, fixed = data['photos'], data['sizes'], data.get('fixed', [])
    loose = [k for k in sizes if k not in fixed]
    points = [(n, [compile(str(q), '?', 'eval') for q in p[:3]], p[3:5]) for n, photo in enumerate(photos.values()) for p in photo['points']]
    shapes = [p['size'] for p in photos.values()]
    first = [sizes[k] for k in loose]
    for p in photos.values():
        first += [*p['eye'], p.get('yaw', 0), p.get('tilt', 0), 0, math.log(p['f']), 0, 0]

    def miss(v):
        now = {**SAY, **{k: sizes[k] for k in fixed}, **dict(zip(loose, v))}
        cams = np.reshape(v[len(loose):], (-1, 9))
        out = [(project(cams[n], [eval(q, now) for q in place], shapes[n]) - pixel) / shapes[n][0] * 1500 for n, place, pixel in points]
        held = [(cams[n][6] - math.log(p['f'])) * 3000 for n, p in enumerate(photos.values()) if p.get('lens')]
        return np.concatenate([*out, *[[cam[KEYS.index(k)] * w for k, w in SOFT.items()] for cam in cams], held])

    v, damp = np.array(first, float), 1e-2
    r = miss(v)
    for _ in range(200):
        J = np.array([(miss(v + e) - r) / 1e-6 for e in np.eye(len(v)) * 1e-6]).T
        A, g = J.T @ J, J.T @ r
        for _ in range(15):
            step = np.linalg.solve(A + damp * np.diag(np.diag(A) + 1e-6), -g)
            r2 = miss(v + step)
            if r2 @ r2 < r @ r:
                break
            damp *= 4
        else:
            break
        gain = r @ r - r2 @ r2
        v, r, damp = v + step, r2, damp / 5
        if gain < 1e-9:
            break
    # How far each size could be off, from how sharply the error grows.
    error = np.hypot(*r[:2 * len(points)].reshape(-1, 2).T)
    sure = np.sqrt(np.diag(np.linalg.pinv(J.T @ J)) * (r @ r) / max(1, len(r) - len(v)))
    print('размеры:', ', '.join(f'{k} {x:.3f} ± {e:.3f}' for k, x, e in zip(loose, v, sure)))
    views = {}
    for n, (name, p) in enumerate(photos.items()):
        cam, mine = v[len(loose) + n * 9:][:9], [i for i, q in enumerate(points) if q[0] == n]
        worst = sorted(mine, key=lambda i: -error[i])[:3]
        print(f'{name}: глаз {cam[:3].round(3)}, поворот {cam[3]:.3f}, наклон {cam[4]:.3f}, крен {cam[5]:.3f}, f {math.exp(cam[6]):.0f}, середина {cam[7]:.3f}, кривизна {cam[8]:.3f}, ошибка {error[mine].mean():.2f}; хуже всех', '; '.join(f'{p["points"][i - mine[0]]} {error[i]:.1f}' for i in worst))
        views[name] = {'photo': p.get('file'), 'eye': [round(float(x), 3) for x in cam[:3]], 'yaw': round(-float(cam[3]), 4), 'pitch': round(float(cam[4]), 4), 'f': round(math.exp(cam[6])), 'roll': round(float(cam[5]), 4), 'bend': round(float(cam[8]), 4), 'at': [p['size'][0] / 2, round(p['size'][1] / 2 + float(cam[7]) * p['size'][0], 1)], 'size': p['size']}
    print(f'в среднем {error.mean():.2f} точки при ширине 1500')
    return views


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    views = solve(json.load(open(sys.argv[1])))
    if len(sys.argv) > 2:
        json.dump(views, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
