#!/usr/bin/env python3
"""Build every Blender character and export the .glb files into the game assets.

Usage (from the worktree root):
    python3 blender/characters/build_all.py            # all models → game/src/assets/models/characters/
    python3 blender/characters/build_all.py hero lion   # only these
Options (environment):
    BLENDER   blender executable (default /usr/bin/blender)
    MESA_EGL  directory with a software EGL (libEGL) — enables preview renders (optional)

Each model is one Blender module (hero.py, lion.py, …) with a build() that returns (rig, meshes); common.py holds
the shared toolkit (lofts, voxel sculpt, vertex-colour painting, analytic skin weights, armature, glTF export, sheets).
Rig convention (common.upright): every bone gets an identity rest frame relative to its parent, so in three.js a
positive rotation.x swings a hanging limb forward exactly like the legacy group rigs (see game/src/entities/*.js).
"""
import os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'game', 'src', 'assets', 'models', 'characters')
BLENDER = os.environ.get('BLENDER', '/usr/bin/blender')
MESA = os.environ.get('MESA_EGL', '/home/z/projects/Haftkhan/work/tools/mesa-egl')

MODELS = ['hero', 'div_sepid', 'lion', 'dragon', 'witch', 'olad', 'arjang', 'simorgh', 'soldier', 'sheep']


def run(name, extra=()):
    """run one model module headlessly; returns the EXPORTED summary line (tris/bytes/bones)."""
    env = dict(os.environ)
    cmd = [BLENDER, '--background', '--factory-startup', '--python-exit-code', '1', '--python', os.path.join(HERE, name + '.py'), '--',
           os.path.join(OUT, name + '.glb'), 'render=-', *extra]
    if os.path.isdir(MESA):   # software GL: lets Blender render preview sheets (not needed for the export itself)
        env['LD_LIBRARY_PATH'] = os.path.join(MESA, 'usr/lib/x86_64-linux-gnu')
        env['__EGL_VENDOR_LIBRARY_DIRS'] = os.path.join(MESA, 'usr/share/glvnd/egl_vendor.d')
        env['LIBGL_ALWAYS_SOFTWARE'] = '1'
    t = time.time()
    p = subprocess.run(cmd, env=env, capture_output=True, text=True)
    line = next((l for l in p.stdout.splitlines() if l.startswith('EXPORTED')), '')
    if p.returncode:
        tail = '\n'.join(l for l in (p.stdout + p.stderr).splitlines() if 'Error' in l or 'File' in l)[-600:]
        print(f'{name:10s} FAILED (exit {p.returncode})\n{tail}')
    else:
        print(line.replace(OUT + os.sep, '') + f'  [{time.time() - t:.0f}s]')
    return line


if __name__ == '__main__':
    names = sys.argv[1:] or MODELS
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for n in names:
        line = run(n)
        try:
            total += int(line.split('bytes=')[1].split()[0])
        except Exception:
            pass
    print(f'total {total / 1e6:.2f} MB')
