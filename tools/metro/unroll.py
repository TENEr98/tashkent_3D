"""Lays a floor, a wall or a vault of a hall flat, as a plan drawn to scale, out of a photograph whose camera solve.py has found.

    PY=/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13
    $PY tools/metro/unroll.py views.json axis plan.jpg  floor           -5:20   -5:5    100 [--grid 1:1]
    $PY tools/metro/unroll.py views.json axis plan.jpg  wall:-8.05      -5:20   -1:2    100
    $PY tools/metro/unroll.py views.json axis plan.jpg  arch:10.3:-4.1  0:12    -52:52  100 [--grid 0.8:3.7]

What to unroll: the floor; a wall at that z (to the right when one looks along x more than 0); a ceiling at that height, ceiling:5; a vault
round the axis by its radius and the height of its middle. Then metres along x from and to, then across from and to: z for a floor and a
ceiling, height for a wall, degrees from the top for a vault, more than 0 to the right. Then points for a metre. --grid: lines along and
across, every so many metres (degrees), and --light 1.6 makes it lighter. x counts from where solve.py had it. Several photographs of one
place laid flat one over another show at once whether the sizes are true, and a pattern can be read off as from a drawing."""
import json
import os
import subprocess
import sys

import numpy as np


def load(path):
    w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path]).decode().strip().split(',')[:2])
    return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), np.uint8).reshape(h, w, 3).astype(np.float32)


def save(path, a):
    h, w = a.shape[:2]
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-i', '-', '-q:v', '2', path], input=np.clip(a, 0, 255).astype(np.uint8).tobytes(), check=True)


def see(view, places):
    """Where places (..., 3) are on the photograph; the same camera as in solve.py."""
    y, t, r, f, bend = -view['yaw'], view['pitch'], view.get('roll', 0), view['f'], view.get('bend', 0)
    ahead = np.array([np.cos(y) * np.cos(t), np.sin(t), np.sin(y) * np.cos(t)])
    right = np.array([-np.sin(y), 0, np.cos(y)])
    up = np.cross(right, ahead)
    right, up = np.cos(r) * right + np.sin(r) * up, np.cos(r) * up - np.sin(r) * right
    d = places - np.array(view['eye'])
    far = np.where(d @ ahead < 0.05, np.nan, d @ ahead)
    u, v = (d @ right) / far, (d @ up) / far
    k = (1 + bend * (u * u + v * v)) * f
    return view['at'][0] + u * k, view['at'][1] - v * k


def sample(img, x, y):
    h, w = img.shape[:2]
    ok = (x >= 0) & (x < w - 1) & (y >= 0) & (y < h - 1)
    x, y = np.where(ok, x, 0), np.where(ok, y, 0)
    x0, y0 = x.astype(int), y.astype(int)
    u, v = (x - x0)[..., None], (y - y0)[..., None]
    out = img[y0, x0] * (1 - u) * (1 - v) + img[y0, x0 + 1] * u * (1 - v) + img[y0 + 1, x0] * (1 - u) * v + img[y0 + 1, x0 + 1] * u * v
    return np.where(ok[..., None], out, 0)


def plan(what, xs, across):
    """Places of a net on that surface; its rows run from the top of the picture down."""
    kind, *more = what.split(':')
    x, q = np.meshgrid(xs, across)
    if kind == 'arch':
        r, c = map(float, more)
        return np.stack([x, c + r * np.cos(np.radians(q)), r * np.sin(np.radians(q))], -1)
    if kind == 'wall':
        return np.stack([x, q, 0 * x + float(more[0])], -1)
    return np.stack([x, 0 * x + (float(more[0]) if more else 0), q], -1)


if __name__ == '__main__':
    given, grid, light = sys.argv[1:], None, 1.0
    for name in ('--grid', '--light'):
        if name in given:
            at = given.index(name)
            value = given[at + 1]
            del given[at:at + 2]
            if name == '--grid':
                grid = value
            else:
                light = float(value)
    if len(given) != 7:
        raise SystemExit(__doc__)
    views, name, out, what, along, across, scale = given
    scale = float(scale)
    view = json.load(open(views))[name]
    (x0, x1), (q0, q1) = (map(float, v.split(':')) for v in (along, across))
    metre = np.radians(1) * float(what.split(':')[1]) if what.startswith('arch') else 1
    xs, qs = np.arange(x0, x1, 1 / scale), np.arange(q0, q1, 1 / scale / metre)
    if what.startswith('wall'):
        qs = qs[::-1]
    photo = view['photo'] if os.path.exists(view['photo']) else os.path.join(os.path.dirname(os.path.abspath(views)), view['photo'])
    flat = sample(load(photo), *see(view, plan(what, xs, qs))) * light
    if grid:
        for values, every, put in zip((xs, qs), map(float, grid.split(':')), (lambda i: (slice(None, None, 4), i), lambda i: (i, slice(None, None, 4)))):
            for n in range(int(np.ceil(values.min() / every)), int(values.max() / every) + 1):
                flat[put(int(np.argmin(abs(values - n * every))))] = (255, 50, 50) if n % 5 else (40, 120, 255)
    save(out, flat)
