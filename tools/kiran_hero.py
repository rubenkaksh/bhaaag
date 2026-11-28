"""Kiran: rebuild the hero_newari GLB as the owner's reference art (art/kiran/kiran.png).

Run: blender -b --python tools/kiran_hero.py -- <hero_newari.glb> public/models/hero.glb

Keeps the source armature (Quaternius CC0 rig under the madtrollstudio "Character Base"), its
bone names and its x100 armature scale, re-places the bones for chunky toy proportions (head ~1/5
of the height, short sturdy legs, broad shoulders), drops the finger bones and the source mesh,
and builds one new low-poly skinned mesh from faceted lofts with per-face vertex colours:
spiky hair, painted face (eyes, brows, red tika, smile), stand-up collar, gold-tan shoulder
guards, red tunic split in front over an orange flap with tan trim, belt with a square buckle,
baggy grey trousers, cuffed boots with two straps, wristbands and big fist gloves.

Skinning contract with src/adapters/render/heroModel.ts (it re-skins onto a 14-joint proxy):
- body parts follow Body/Abdomen/Torso/Chest/Neck/Head with smooth blends along the spine;
- shoulder guards are rigid on Chest (no stretch when the arm lifts; the sleeve slides under);
- sleeves on UpperArm, forearm and wristband on LowerArm (the loader re-weights arm vertices
  along the shoulder->hand line anyway), the fist glove on Wrist (the loader treats
  wrist-weighted vertices as the hand, rigid on the forearm);
- trousers blend LowerLeg -> UpperLeg across the knee and UpperLeg -> Body at the seat; the
  tunic skirt is split front and back, each half blends from Body at the belt to its own
  thigh at the hem (more in front), so raised knees swing the skirt instead of piercing it;
- boots on LowerLeg and Foot.
Facing: -Y in Blender (+Z in glTF), like the source; the Foot bones keep pointing at the toes.
"""
import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], argv[1]


def srgb(h):
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


# Palette sampled by eye from art/kiran/kiran.png (sRGB).
SKIN = srgb('cc7f54')
SKIN_D = srgb('b06a45')
HAIR = srgb('3b2622')
RED = srgb('c4452f')
ORANGE = srgb('e8702a')
TAN = srgb('c9935a')
GOLD = srgb('bf8a3e')
BELT = srgb('6e4430')
BUCKLE = srgb('b8853e')
GREY = srgb('6c605c')
BOOT = srgb('74422f')
BOOT_L = srgb('8c5238')
GLOVE = srgb('7a4636')
BAND = srgb('66402f')
EYE_W = srgb('f2eee8')
EYE_D = srgb('241815')
BROW = srgb('2c1c18')
TIKA = srgb('d83a24')
MOUTH = srgb('7a3628')

# ---------------------------------------------------------------- layout (metres, Blender world)
# Character faces -Y, +X is the character's left (.L). Top of the hair ~1.9.
S_ARM = 0.25  # shoulder joint x
Z_ARM = 1.33  # shoulder joint height
ELBOW_AT = 0.222  # along the arm (the loader puts the elbow at 0.4 of shoulder->hand centroid)
WRIST_AT = 0.44
HIP_X = 0.11
KNEE_Z = 0.45


def arm_dir(sx):
    return Vector((sx * 0.26, -0.06, -0.96)).normalized()


def legx(z, sx):
    return sx * (0.13 - 0.02 * min(z, 0.82) / 0.82)


BONES = {
    'Root': (0, 0, 0),
    'Body': (0, 0, 0.88),
    'Hips': (0, 0, 0.90),
    'Abdomen': (0, 0, 1.00),
    'Torso': (0, 0, 1.10),
    'Chest': (0, 0, 1.22),
    'Neck': (0, 0, 1.42),
    'Head': (0, 0, 1.50),
}
for _s, _sx in (('L', 1), ('R', -1)):
    _S = Vector((_sx * S_ARM, 0, Z_ARM))
    _d = arm_dir(_sx)
    BONES['Shoulder.' + _s] = (_sx * 0.10, 0, 1.31)
    BONES['UpperArm.' + _s] = tuple(_S)
    BONES['LowerArm.' + _s] = tuple(_S + _d * ELBOW_AT)
    BONES['Wrist.' + _s] = tuple(_S + _d * WRIST_AT)
    BONES['UpperLeg.' + _s] = (_sx * HIP_X, 0, 0.82)
    BONES['LowerLeg.' + _s] = (legx(KNEE_Z, _sx), 0, KNEE_Z)
    BONES['Foot.' + _s] = (legx(0.06, _sx), 0, 0.06)

# ---------------------------------------------------------------- mesh builder
V, W, F, FC, INSIDE = [], [], [], [], []


def vert(p, w):
    V.append(Vector(p))
    W.append({k: x for k, x in w.items() if x > 1e-4})
    return len(V) - 1


def face(ids, col, inside):
    """inside: a point behind the face; the winding is fixed to face away from it before export."""
    F.append(list(ids))
    FC.append(col)
    INSIDE.append(Vector(inside))


def centre(ids):
    return sum((V[i] for i in ids), Vector()) / len(ids)


def pick(col, i, k, ids):
    return col(i, k, centre(ids)) if callable(col) else col


def loft(rings, prof, col, wf, caps=(True, True), skip=(), closed=True):
    """rings: [(C, X, Y)]; ring point = C + X*px + Y*py for each profile point (px, py)."""
    n = len(prof)
    idx = []
    for C, X, Y in rings:
        row = []
        for px, py in prof:
            p = C + X * px + Y * py
            row.append(vert(p, wf(p)))
        idx.append(row)
    for i in range(len(rings) - 1):
        a, b = idx[i], idx[i + 1]
        for k in range(n if closed else n - 1):
            if (i, k) in skip:
                continue
            k1 = (k + 1) % n
            q = [a[k], a[k1], b[k1], b[k]]
            face(q, pick(col, i, k, q), (rings[i][0] + rings[i + 1][0]) / 2)
    if closed and caps[0]:
        q = list(reversed(idx[0]))
        face(q, pick(col, -1, -1, q), rings[1][0])
    if closed and caps[1]:
        q = idx[-1]
        face(q, pick(col, -2, -1, q), rings[-2][0])


C225 = math.cos(math.radians(22.5))
OCT = [(math.cos(math.radians(-67.5 + 45 * k)) / C225, math.sin(math.radians(-67.5 + 45 * k)) / C225)
       for k in range(8)]  # flat front face = side 7 (between points 7 and 0)
HEXA = [(math.cos(math.radians(-90 + 60 * k + 30)), math.sin(math.radians(-90 + 60 * k + 30))) for k in range(6)]
HEAD_PROF = [(0.62, -1), (1, -0.45), (1, 0.35), (0.68, 0.92), (0, 1.05), (-0.68, 0.92), (-1, 0.35), (-1, -0.45),
             (-0.62, -1)]


def vr(z, hw, hd, cx=0.0, cy=0.0):
    return (Vector((cx, cy, z)), Vector((hw, 0, 0)), Vector((0, hd, 0)))


def frame(d):
    fwd = Vector((0, -1, 0))
    a = (fwd - d * fwd.dot(d)).normalized()  # toward the front, across the limb
    b = a.cross(d).normalized()
    return a, b


def lr(S, d, t, rx, ry=None, off=Vector()):
    a, b = frame(d)
    return (S + d * t + off, b * rx, -a * (ry if ry is not None else rx))


def box(c, hx, hy, hz, col, wf):
    c = Vector(c)
    sq = [(1, -1), (1, 1), (-1, 1), (-1, -1)]
    loft([vr(c.z - hz, hx, hy, c.x, c.y), vr(c.z + hz, hx, hy, c.x, c.y)], sq, col, wf)


def band(rings_fn, zlo, zhi, rin, rout, col, wf):
    """Thick ring (lipped tube) without caps; rings_fn(z, r) -> ring."""
    e = min(0.006, (zhi - zlo) / 4)
    loft([rings_fn(zlo, rin), rings_fn(zlo + e, rout), rings_fn(zhi - e, rout), rings_fn(zhi, rin)], OCT, col, wf,
         caps=(False, False))


def spike(base, tip, r, col, wf):
    base, tip = Vector(base), Vector(tip)
    dd = (tip - base).normalized()
    e1 = dd.orthogonal().normalized()
    e2 = dd.cross(e1)
    b = [vert(base + (e1 * math.cos(a) + e2 * math.sin(a)) * r, wf(base)) for a in
         (0, math.pi / 2, math.pi, 1.5 * math.pi)]
    t = vert(tip, wf(tip))
    for k in range(4):
        face([b[k], b[(k + 1) % 4], t], col, base)


def decal(pts, y_of, col, eps, wf):
    """Flat polygon on the face front; pts [(x, z)] counter-clockwise as seen from the front."""
    ids = [vert((x, y_of(z) - eps, z), wf(None)) for x, z in pts]
    face(ids, col, centre(ids) + Vector((0, 0.05, 0)))


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- weights
KN = [('Body', 0.88), ('Abdomen', 1.00), ('Torso', 1.10), ('Chest', 1.22), ('Neck', 1.42)]


def spine_w(z, last=4):
    kn = KN[:last + 1]
    if z <= kn[0][1]:
        return {kn[0][0]: 1.0}
    if z >= kn[-1][1]:
        return {kn[-1][0]: 1.0}
    for (n0, z0), (n1, z1) in zip(kn, kn[1:]):
        if z <= z1:
            u = (z - z0) / (z1 - z0)
            return {n0: 1 - u, n1: u}


def leg_w(s):
    def f(p):
        u = smooth(KNEE_Z - 0.05, KNEE_Z + 0.09, p.z)
        v = 0.5 * smooth(0.80, 0.93, p.z)
        return {'LowerLeg.' + s: 1 - u, 'UpperLeg.' + s: u * (1 - v), 'Body': u * v}
    return f


def one(name):
    return lambda p: {name: 1.0}


# ---------------------------------------------------------------- parts
for s, sx in (('L', 1), ('R', -1)):
    fx = legx(0.0, sx)
    # Boot: chunky foot block, shaft, lighter cuff and two straps.
    loft([vr(0.0, 0.10, 0.15, fx, -0.06), vr(0.03, 0.108, 0.165, fx, -0.06), vr(0.10, 0.102, 0.14, fx, -0.045),
          vr(0.15, 0.09, 0.095, fx, -0.005)], OCT, BOOT, one('Foot.' + s))
    loft([vr(z, r, r, legx(z, sx), 0.005) for z, r in ((0.12, 0.088), (0.36, 0.092))], OCT, BOOT, one('LowerLeg.' + s))
    ring_leg = lambda z, r, sx=sx: vr(z, r, r, legx(z, sx), 0.005)
    band(ring_leg, 0.30, 0.39, 0.094, 0.11, BOOT_L, one('LowerLeg.' + s))
    band(ring_leg, 0.155, 0.19, 0.09, 0.10, BOOT_L, one('LowerLeg.' + s))
    band(ring_leg, 0.225, 0.26, 0.091, 0.101, BOOT_L, one('LowerLeg.' + s))
    # Baggy trousers, tucked into the cuff, smooth across knee and seat.
    tr = [(0.33, 0.088, 0.088, 0.0), (0.40, 0.118, 0.122, -0.005), (0.46, 0.128, 0.132, -0.01),
          (0.54, 0.13, 0.132, -0.005), (0.66, 0.13, 0.13, 0.0), (0.78, 0.12, 0.12, 0.0), (0.90, 0.10, 0.10, 0.0)]
    loft([vr(z, hw, hd, legx(z, sx), cy) for z, hw, hd, cy in tr], OCT, GREY, leg_w(s), caps=(False, False))

# Seat (under the skirt).
loft([vr(0.70, 0.12, 0.09), vr(0.76, 0.18, 0.12), vr(0.86, 0.195, 0.13), vr(0.97, 0.195, 0.135)], OCT, GREY,
     lambda p: spine_w(p.z))

# Tunic body.
loft([vr(0.90, 0.205, 0.148), vr(1.00, 0.208, 0.15), vr(1.10, 0.222, 0.158, 0, -0.005),
      vr(1.22, 0.242, 0.168, 0, -0.01), vr(1.31, 0.245, 0.168, 0, -0.01), vr(1.38, 0.225, 0.152),
      vr(1.43, 0.15, 0.115)], OCT, RED, lambda p: spine_w(p.z, last=3))

# Belt and square buckle (frame with the strap showing through).
band(lambda z, r: vr(z, 0.21 * r, 0.152 * r), 0.92, 1.00, 1.0, 1.075, BELT, lambda p: spine_w(p.z))
box((0, -0.178, 0.96), 0.05, 0.012, 0.044, BUCKLE, lambda p: spine_w(0.96))
decal([(-0.025, 0.942), (0.025, 0.942), (0.025, 0.978), (-0.025, 0.978)], lambda z: -0.19, BELT, 0.0015,
      lambda p: spine_w(0.96))

# Split skirt: two half-tubes (front and back split), tan hem and front-edge trim.
SK = [(0.95, 0.222, 0.16), (0.84, 0.25, 0.18), (0.70, 0.275, 0.195), (0.61, 0.285, 0.2), (0.565, 0.288, 0.202)]


def skirt_hd(z):
    for (z0, _, h0), (z1, _, h1) in zip(SK, SK[1:]):
        if z1 <= z <= z0:
            return h1 + (h0 - h1) * (z - z1) / (z0 - z1)
    return SK[0][2] if z > SK[0][0] else SK[-1][2]


def skirt_hw(z):
    for (z0, w0, _), (z1, w1, _) in zip(SK, SK[1:]):
        if z1 <= z <= z0:
            return w1 + (w0 - w1) * (z - z1) / (z0 - z1)
    return SK[0][1] if z > SK[0][0] else SK[-1][1]


def skirt_w(s):
    def f(p):
        front = max(-1.0, min(1.0, -p.y / 0.19))
        t = max(0.0, min(1.0, (0.92 - p.z) / 0.33)) * (0.675 + 0.175 * front)
        return {'UpperLeg.' + s: t, 'Body': 1 - t}
    return f


for s, sx in (('L', 1), ('R', -1)):
    a0 = -65.0 if sx > 0 else -98.0  # the right half overlaps past the centre, the left one leaves room for the flap
    angs = [a0, a0 + 7] + [a0 + 7 + (90 - a0 - 7) * i / 5 for i in range(1, 6)]
    prof = [(sx * math.cos(math.radians(a)), math.sin(math.radians(a))) for a in angs]
    if sx < 0:
        prof = list(reversed(prof))
    front_k = 0 if sx > 0 else len(prof) - 2
    col = (lambda i, k, c, fk=front_k: TAN if i == len(SK) - 2 or k == fk else RED)
    loft([vr(z, hw, hd) for z, hw, hd in SK], prof, col, skirt_w(s), closed=False)

# Orange inner flap behind the front split (character's left).
fl_x = [-0.01, 0.03, 0.07, 0.115]
fl_z = [0.92, 0.75, 0.585]
rows = []
for z in fl_z:
    hw, hd = skirt_hw(z), skirt_hd(z)
    rows.append([vert((x, -hd * math.sqrt(max(0.0, 1 - (x / hw) ** 2)) * 0.965, z),
                      skirt_w('L')(Vector((x, -hd, z)))) for x in fl_x])
for r0, r1 in zip(rows, rows[1:]):
    for k in range(len(fl_x) - 1):
        face([r1[k], r1[k + 1], r0[k + 1], r0[k]], ORANGE, (V[r0[k]] + V[r1[k + 1]]) / 2 + Vector((0, 0.1, 0)))

# Stand-up collar (open at the front) and neck.
loft([vr(1.37, 0.118, 0.104, 0, -0.005), vr(1.44, 0.113, 0.10), vr(1.47, 0.11, 0.097), vr(1.51, 0.106, 0.094)], OCT,
     lambda i, k, c: TAN if i == 2 else RED, lambda p: spine_w(p.z), caps=(False, False),
     skip={(i, 7) for i in range(3)})
loft([vr(1.36, 0.068, 0.064), vr(1.53, 0.066, 0.062)], OCT, SKIN, lambda p: spine_w(p.z), caps=(False, False))

# Head: big, flat-fronted, hair painted on the skull above the hairline.
HR = [(1.49, 0.06, 0.05, -0.04), (1.53, 0.115, 0.11, -0.015), (1.58, 0.145, 0.14, 0.0), (1.64, 0.155, 0.15, 0.0),
      (1.70, 0.155, 0.15, 0.0), (1.76, 0.145, 0.145, 0.005), (1.81, 0.115, 0.12, 0.01), (1.835, 0.06, 0.06, 0.01)]


def front_y(z):
    for (z0, _, h0, c0), (z1, _, h1, c1) in zip(HR, HR[1:]):
        if z0 <= z <= z1:
            u = (z - z0) / (z1 - z0)
            return (c0 - h0) * (1 - u) + (c1 - h1) * u
    return HR[0][3] - HR[0][2]


def head_col(i, k, c):
    if i == -1:
        return SKIN
    if i == -2:
        return HAIR
    ny = c.y / 0.15
    line = 1.755 if ny < -0.7 else 1.655 if ny < 0.35 else 1.55
    return HAIR if c.z > line else SKIN


HEADW = one('Head')
loft([vr(z, hw, hd, 0, cy) for z, hw, hd, cy in HR], HEAD_PROF, head_col, HEADW)
for sx in (1, -1):
    box((sx * 0.157, 0.012, 1.635), 0.022, 0.03, 0.038, SKIN, HEADW)  # ears

# Face (vertex-colour decals on the flat front).
fw = lambda p: {'Head': 1.0}


def gon(cx, cz, hw, hh, n=6):
    return [(cx + hw * math.cos(2 * math.pi * k / n), cz + hh * math.sin(2 * math.pi * k / n)) for k in range(n)]


def mirror(pts, sx):
    return pts if sx > 0 else [(-x, z) for x, z in reversed(pts)]


for sx in (1, -1):
    decal(mirror(gon(0.055, 1.64, 0.024, 0.028), sx), front_y, EYE_W, 0.002, fw)
    decal(mirror(gon(0.053, 1.639, 0.016, 0.023), sx), front_y, EYE_D, 0.0035, fw)
    decal(mirror([(0.045, 1.646), (0.053, 1.646), (0.053, 1.655), (0.045, 1.655)], sx), front_y, EYE_W, 0.005, fw)
    decal(mirror([(0.026, 1.676), (0.09, 1.692), (0.09, 1.708), (0.026, 1.693)], sx), front_y, BROW, 0.002, fw)
decal([(0.0, 1.708), (0.009, 1.728), (0.0, 1.75), (-0.009, 1.728)], front_y, TIKA, 0.002, fw)
xs = [-0.03, -0.015, 0.0, 0.015, 0.03]
mz = [1.548 + 0.008 * (x / 0.03) ** 2 for x in xs]
for k in range(4):
    decal([(xs[k], mz[k] - 0.0035), (xs[k + 1], mz[k + 1] - 0.0035), (xs[k + 1], mz[k + 1] + 0.0035),
           (xs[k], mz[k] + 0.0035)], front_y, MOUTH, 0.003, fw)
n_top = vert((0, front_y(1.612), 1.612), {'Head': 1})
n_l = vert((-0.017, front_y(1.576) - 0.002, 1.576), {'Head': 1})
n_r = vert((0.017, front_y(1.576) - 0.002, 1.576), {'Head': 1})
n_tip = vert((0, front_y(1.58) - 0.024, 1.58), {'Head': 1})
n_in = Vector((0, front_y(1.59) + 0.03, 1.59))
face([n_top, n_tip, n_l], SKIN_D, n_in)
face([n_top, n_r, n_tip], SKIN_D, n_in)
face([n_l, n_tip, n_r], SKIN_D, n_in)

# Spiky hair: pyramids from inside the skull (az from +x counter-clockwise, -90 = front).
HC = Vector((0, 0.005, 1.665))


def hdir(az, el):
    az, el = math.radians(az), math.radians(el)
    return Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))


# Hair volume: a shell over the skull, its rings tilted so the hairline is high in front, low at the nape.
HS = [(1.665, 0.163, 0.158, 0.005, 0.085), (1.765, 0.16, 0.16, 0.01, 0.045), (1.845, 0.12, 0.13, 0.015, 0.02),
      (1.88, 0.055, 0.06, 0.015, 0.0)]
loft([(Vector((0, cy, z)), Vector((hw, 0, 0)), Vector((0, hd, -tilt))) for z, hw, hd, cy, tilt in HS], HEAD_PROF, HAIR,
     HEADW, caps=(False, True))
# Chunky tufts (az, base elevation, tip elevation, reach, base radius).
SPIKES = [(-90, 65, 75, 0.10, 0.065), (-35, 65, 70, 0.11, 0.065), (35, 65, 68, 0.11, 0.065), (90, 65, 55, 0.11, 0.065),
          (145, 65, 62, 0.11, 0.065), (215, 65, 68, 0.11, 0.065),
          (-10, 35, 30, 0.10, 0.06), (40, 35, 28, 0.10, 0.06), (90, 35, 22, 0.10, 0.06), (140, 35, 28, 0.10, 0.06),
          (190, 35, 30, 0.10, 0.06),
          (-120, 45, 20, 0.085, 0.05), (-70, 45, 20, 0.085, 0.05), (-95, 50, 35, 0.08, 0.05),
          (65, 5, -10, 0.075, 0.05), (115, 5, -10, 0.075, 0.05)]
for az, eb, et, reach, r in SPIKES:
    base = HC + hdir(az, eb) * 0.15
    spike(base, base + hdir(az, et) * reach, r, HAIR, HEADW)

# Shoulder guards: faceted gold-tan domes, rigid on the chest, tilted outward.
for sx in (1, -1):
    P = Vector((sx * 0.26, 0, 1.40))
    tl = math.radians(25)
    up = Vector((sx * math.sin(tl), 0, math.cos(tl)))
    X = Vector((math.cos(tl), 0, -sx * math.sin(tl)))
    Y = Vector((0, 1, 0))
    rings = [(P + up * zl, X * 0.14 * rr, Y * 0.135 * rr) for zl, rr in
             ((-0.035, 0.95), (-0.02, 1.0), (0.025, 0.97), (0.062, 0.75), (0.085, 0.35))]
    loft(rings, OCT, lambda i, k, c: TAN if i == 0 else GOLD, one('Chest'))

# Arms: red sleeve, brown elbow band, bare forearm, chunky wristband, big fist glove with a thumb.
for s, sx in (('L', 1), ('R', -1)):
    S = Vector((sx * S_ARM, 0, Z_ARM))
    d = arm_dir(sx)
    a, _ = frame(d)
    ua, la, wr = one('UpperArm.' + s), one('LowerArm.' + s), one('Wrist.' + s)
    loft([lr(S, d, t, r) for t, r in ((-0.03, 0.095), (0.05, 0.10), (0.15, 0.094), (0.215, 0.09))], OCT, RED, ua)
    loft([lr(S, d, t, r) for t, r in ((0.19, 0.084), (0.195, 0.099), (0.25, 0.097), (0.255, 0.082))], OCT, BAND,
         lambda p, S=S, d=d, s=s: {('UpperArm.' if (p - S).dot(d) < ELBOW_AT else 'LowerArm.') + s: 1.0},
         caps=(False, False))
    loft([lr(S, d, t, r) for t, r in ((0.22, 0.072), (0.31, 0.068), (0.39, 0.064))], OCT, SKIN, la,
         caps=(False, False))
    loft([lr(S, d, t, r) for t, r in ((0.36, 0.078), (0.365, 0.09), (0.455, 0.092), (0.46, 0.08))], OCT, BAND, la,
         caps=(False, False))
    loft([lr(S, d, t, rx, ry) for t, rx, ry in
          ((0.44, 0.068, 0.072), (0.48, 0.084, 0.092), (0.56, 0.088, 0.096), (0.615, 0.078, 0.084),
           (0.64, 0.048, 0.05))], OCT, GLOVE, wr)
    loft([lr(S, d, t, r, off=a * 0.085) for t, r in ((0.48, 0.03), (0.56, 0.026))], HEXA, GLOVE, wr)

# ---------------------------------------------------------------- scene: source rig, new mesh
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o is not arm and o.name != 'RootNode':
        bpy.data.objects.remove(o)  # source mesh, Icosphere, bone-end empties
for act in list(bpy.data.actions):
    bpy.data.actions.remove(act)
arm.animation_data_clear()
for pb in arm.pose.bones:
    pb.location = (0, 0, 0)
    pb.rotation_mode = 'QUATERNION'
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.scale = (1, 1, 1)

bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
for b in list(eb):
    if b.name.split('.')[0].rstrip('0123456789') in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb'):
        eb.remove(b)
imw = arm.matrix_world.inverted()
for b in eb:
    b.use_connect = False
for name, p in BONES.items():
    b = eb[name]
    dv = b.tail - b.head
    h = imw @ Vector(p)
    b.head = h
    b.tail = h + dv
bpy.ops.object.mode_set(mode='OBJECT')

# Winding: every face points away from its inside point (open panels included).
for j, f in enumerate(F):
    n = Vector()
    for i in range(len(f)):
        a, b = V[f[i]], V[f[(i + 1) % len(f)]]
        n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    if n.dot(centre(f) - INSIDE[j]) < 0:
        F[j] = list(reversed(f))
me = bpy.data.meshes.new('Kiran')
me.from_pydata([imw @ v for v in V], [], F)
ca = me.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
for poly in me.polygons:
    c = FC[poly.index]
    for li in poly.loop_indices:
        ca.data[li].color_srgb = (c[0], c[1], c[2], 1.0)
try:
    me.color_attributes.active_color = ca
except AttributeError:
    pass
me.validate()

obj = bpy.data.objects.new('Kiran', me)
bpy.context.scene.collection.objects.link(obj)
obj.parent = arm
mod = obj.modifiers.new('Armature', 'ARMATURE')
mod.object = arm
groups = {}
for i, w in enumerate(W):
    for name, x in w.items():
        if name not in groups:
            groups[name] = obj.vertex_groups.new(name=name)
        groups[name].add([i], x, 'REPLACE')

mat = bpy.data.materials.new('KiranMat')
mat.use_nodes = True
mat.use_backface_culling = False
nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
vc = nt.nodes.new('ShaderNodeVertexColor')
vc.layer_name = 'Color'
nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
bsdf.inputs['Roughness'].default_value = 0.8
obj.data.materials.append(mat)

# ---------------------------------------------------------------- report + export
tris = sum(len(f) - 2 for f in F)
top = max(v.z for v in V)
print('KIRAN tris', tris, 'verts', len(V), 'height', round(top, 3), 'head share', round((top - HR[0][0]) / top, 3))
hand_gap = 0.2 * top / 1.9
stray = 0
wrist = {'L': 0, 'R': 0}
for v, w in zip(V, W):
    dom = max(w, key=w.get)
    if dom.startswith('UpperLeg') and abs(v.x - BONES[dom][0]) > hand_gap:
        stray += 1
    if dom.startswith('Wrist'):
        wrist[dom[-1]] += 1
print('KIRAN thigh verts beyond HAND_GAP', stray, 'wrist verts', wrist)

for o in bpy.data.objects:
    o.select_set(False)
kw = dict(filepath=OUT, export_format='GLB', export_animations=False, export_morph=False, export_texcoords=False,
          export_normals=False)
try:
    bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE')
except TypeError:
    bpy.ops.export_scene.gltf(**kw, export_colors=True)
print('KIRAN wrote', OUT)
