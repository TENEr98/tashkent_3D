"""Unrolls the floor, the ceiling or a wall of a hall from one photograph taken along it, so that it can be measured like a plan.

    python3 tools/metro/flat.py photo.jpg out.jpg  f vx vy tall  floor:1.49      7 24  -5.3 5.3  90
    python3 tools/metro/flat.py photo.jpg out.jpg  f vx vy tall  ceiling:2.38    5 20  -5.6 5.6  90
    python3 tools/metro/flat.py photo.jpg out.jpg  f vx vy tall  wall:4.58       6 24  -1.9 3.4  90

f: focal length in points of the photograph, (vx, vy): where all lines along the hall meet, tall: 1, or less when somebody has pressed the
photograph together. The plane: how deep the floor lies under the eye, how high the ceiling is over it, how far the wall is aside (to the right
more than 0). Then metres ahead of the eye from and to, metres aside (for a wall: up from the eye) from and to, points for a metre.
How f, the vanishing point and the height of the eye are found: docs/metro.md. Needs numpy and ffmpeg."""
import subprocess, sys
import numpy as np
def load(path):
    w, h = map(int, subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path]).decode().strip().split(',')[:2])
    return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), np.uint8).reshape(h, w, 3).astype(np.float32)
def save(path, a):
    h, w = a.shape[:2]
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-i', '-', '-q:v', '2', path], input=np.clip(a, 0, 255).astype(np.uint8).tobytes(), check=True)
def sample(img, x, y):
    h, w = img.shape[:2]
    ok = (x >= 0) & (x < w - 1) & (y >= 0) & (y < h - 1)
    x0, y0 = np.clip(x.astype(int), 0, w - 2), np.clip(y.astype(int), 0, h - 2)
    u, v = (x - x0)[..., None], (y - y0)[..., None]
    out = img[y0, x0] * (1 - u) * (1 - v) + img[y0, x0 + 1] * u * (1 - v) + img[y0 + 1, x0] * (1 - u) * v + img[y0 + 1, x0 + 1] * u * v
    return np.where(ok[..., None], out, 0)
def flat(img, f, vx, vy, k, plane, off, a0, a1, b0, b1, s):
    a, b = np.meshgrid(np.arange(a0, a1, 1 / s), np.arange(b0, b1, 1 / s))
    if plane == 'wall': aside, up = off, b
    else: aside, up = b, -off if plane == 'floor' else off
    return sample(img, vx + f * aside / a, vy - f * k * up / a)
if __name__ == '__main__':
    photo, out, f, vx, vy, k, plane, a0, a1, b0, b1, s = sys.argv[1:]
    kind, off = plane.split(':')
    save(out, flat(load(photo), *map(float, (f, vx, vy, k)), kind, float(off), *map(float, (a0, a1, b0, b1, s))))
