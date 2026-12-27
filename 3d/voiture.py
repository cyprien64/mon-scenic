"""Construit la maquette 3D (Scenic E-Tech techno, noir) : voiture.glb et voiture.usdz.
Lancer : uv run -p 3.13 --with bpy --extra-index-url https://download.blender.org/pypi/ python 3d/voiture.py SORTIE [apercu]
Repère : x vers l'avant, y vers la gauche, z vers le haut, en mètres. Cotes officielles : 4,47 x 1,86 x 1,57 m, empattement 2,785 m."""
import bpy, bmesh, sys, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
OUT = sys.argv[1]
AV, AR, RR = 1.393, -1.392, 0.354  # essieux, rayon de roue
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

def mat(nom, c, metal=0., rug=.5, vernis=0., emet=0., alpha=1.):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rug
    b.inputs['Coat Weight'].default_value = vernis; b.inputs['Coat Roughness'].default_value = .04
    if alpha < 1: b.inputs['Alpha'].default_value = alpha; m.surface_render_method = 'BLENDED'
    if emet: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emet
    return m
M = dict(noir=mat('Noir étoilé', (.0085, .009, .012), .35, .28, 1), mate=mat('Plastique', (.028, .029, .031), 0, .72), vitre=mat('Vitre', (.006, .008, .011), 0, .04, 1, 0, .80),
         pare=mat('Pare-brise', (.02, .028, .034), 0, .03, 1, 0, .34), laque=mat('Laque', (.004, .004, .005), 0, .1, 1), chrome=mat('Satin', (.42, .43, .45), 1, .34), motif=mat('Motif', (.085, .09, .098), .7, .32, .6), reflet=mat('Réflecteur', (.55, .58, .62), .9, .18, 1), joint=mat('Joint', (.001, .001, .001), 0, .9),
         blanc=mat('Feu avant', (.92, .96, 1), 0, .3, 0, 2.5), rouge=mat('Feu arrière', (.62, .002, .004), 0, .3, 0, .75), catad=mat('Catadioptre', (.25, .004, .004), 0, .2, 1), fume=mat('Optique', (.03, .034, .04), .3, .1, 1), plaque=mat('Plaque', (.82, .83, .84), 0, .5),
         pneu=mat('Pneu', (.018, .018, .019), 0, .85), jante=mat('Jante noire', (.02, .021, .023), .4, .3, .5), alu=mat('Jante diamantée', (.7, .71, .73), 1, .24), trappe=mat('Trappe', (.0085, .009, .012), .35, .28, 1), tissu=mat('Tissu', (.15, .155, .165), 0, .9), cuir=mat('Habitacle', (.022, .023, .025), 0, .7), ecran=mat('Écran', (.03, .16, .13), 0, .2, 1, .8))

def objet(nom, verts, faces, m, lisse=True):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in verts], [], faces); me.materials.append(M[m]); me.update()
    if lisse: me.shade_smooth()
    o = bpy.data.objects.new(nom, me); SC.collection.objects.link(o); return o
def appliquer(o):
    bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)

# ---------- Carrosserie : lignes d'eau empilées ----------
# z côté, z avant, z arrière, x avant, x arrière, demi-largeur, exposant avant, exposant arrière
L = np.array([
    [.22, .24, .27, 1.80, -1.80, .70, 5.8, 6], [.17, .20, .24, 2.10, -2.05, .845, 5.8, 6], [.19, .22, .27, 2.185, -2.14, .872, 5.2, 6], [.23, .25, .30, 2.205, -2.175, .876, 5.4, 6],
    [.32, .33, .38, 2.190, -2.205, .882, 5.8, 6.4], [.46, .47, .49, 2.195, -2.222, .884, 5.8, 6.6], [.50, .52, .515, 2.215, -2.215, .884, 5.8, 6.6], [.53, .55, .54, 2.243, -2.165, .885, 5.6, 6.4],
    [.60, .60, .62, 2.248, -2.150, .886, 5.4, 6.2], [.70, .70, .715, 2.240, -2.165, .900, 5.0, 6.2], [.72, .725, .735, 2.238, -2.185, .905, 5.0, 6.2], [.74, .745, .755, 2.234, -2.183, .910, 4.9, 6.2],
    [.80, .80, .84, 2.218, -2.160, .926, 4.8, 6.2], [.862, .858, .93, 2.190, -2.135, .932, 4.7, 6.2], [.878, .875, .95, 2.178, -2.125, .932, 4.7, 6.2], [.892, .892, .965, 2.150, -2.115, .926, 4.6, 6],
    [.930, .918, 1.005, 2.06, -2.100, .902, 4.4, 5.6], [.955, .945, 1.03, 1.93, -2.085, .882, 4.2, 5.2], [.975, .993, 1.045, 1.60, -2.07, .862, 4.2, 5],
    [.99, 1.042, 1.055, 1.22, -2.06, .842, 4.4, 5], [1.00, 1.055, 1.065, 1.08, -2.05, .828, 3.6, 5], [1.03, 1.08, 1.09, 1.03, -2.035, .815, 3.4, 5],
    [1.20, 1.23, 1.24, .775, -1.935, .752, 3.4, 5], [1.36, 1.38, 1.375, .50, -1.835, .690, 3.4, 5], [1.455, 1.475, 1.455, .285, -1.80, .640, 3.6, 5],
    [1.495, 1.515, 1.485, .16, -1.80, .602, 3.8, 5], [1.520, 1.532, 1.497, .06, -1.76, .53, 4, 5], [1.535, 1.540, 1.503, 0., -1.72, .36, 4, 5],
    [1.543, 1.545, 1.506, -.03, -1.70, .18, 4, 5], [1.546, 1.547, 1.507, -.05, -1.69, 0., 4, 5]])
def chaikin(a, k):
    for _ in range(k):
        q, r = a[:-1] * .75 + a[1:] * .25, a[:-1] * .25 + a[1:] * .75
        a = np.vstack([a[:1], np.stack([q, r], 1).reshape(-1, a.shape[1])[1:-1], a[-1:]])
    return a
rangs = chaikin(L, 2)
def contour(l, t):  # t de 0 (milieu avant) à pi (milieu arrière)
    zc, zf, zr, xf, xr, w, nf, nr = l; av = t <= math.pi / 2; n = nf if av else nr
    c, s = abs(math.cos(t)) ** (2 / n), abs(math.sin(t)) ** (2 / n)
    mil = -.25; x = mil + ((xf - mil) if av else (xr - mil)) * c; y = w * s
    k = c ** 3.2; z = zc * (1 - k) + (zf if av else zr) * k
    # volumes : ailes musclées, bas de porte creusé avec une arête, épaule, nervures du capot
    if .25 < z < 1.0:
        ga, gr = math.exp(-((x - AV) / .44) ** 2), math.exp(-((x - AR) / .50) ** 2); porte = math.exp(-((x + .02) / .86) ** 6); f = s ** 4
        y += f * (.022 * ga * min(1, max(0, (.93 - z) / .12)) + .030 * gr * min(1, max(0, (.95 - z) / .12)))
        bas = .47 + .05 * (.9 - x) / 1.8  # l'arête monte vers l'arrière
        y -= f * porte * .034 * max(0, 1 - abs(z - bas - .10) / (.17 if z > bas + .10 else .075))
        y += f * .007 * max(0, 1 - abs(z - .872) / .035)
    if z > .88 and 1.0 < x < 2.12:
        b = .40 + .10 * (2.1 - x); m_ = min(1, (2.12 - x) * 5) * min(1, (x - 1.0) * 5)
        z += m_ * (.016 * max(0, 1 - abs(abs(y) - b) / .085) - .006 * max(0, 1 - abs(y) / .30))
    return Vector((x, y, z))
ref = max(L, key=lambda r: r[5])
fin = [contour(ref, t) for t in np.linspace(0, math.pi, 6001)]
ab = np.concatenate([[0], np.cumsum([(a - b).length for a, b in zip(fin, fin[1:])])]); LONG = ab[-1]
T = np.interp(np.linspace(0, LONG, 151), ab, np.linspace(0, math.pi, 6001))
nC = len(T); V = []; F = []
for l in rangs: V += [contour(l, t) for t in T]
for i in range(len(rangs) - 1):
    for j in range(nC - 1): a = i * nC + j; F.append((a, a + 1, a + nC + 1, a + nC))
n0 = len(V); V += [Vector((v.x, -v.y, v.z)) for v in V]; F += [tuple(n0 + k for k in reversed(f)) for f in F]
bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]
for f in F:
    try: bm.faces.new([vs[k] for k in f])
    except ValueError: pass
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0008); bmesh.ops.dissolve_degenerate(bm, dist=.0005, edges=bm.edges)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); ARBRE = BVHTree.FromBMesh(bm)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if (c := f.calc_center_median()) and abs(c.y) > .5 and min(math.hypot(c.x - AV, c.z - RR), math.hypot(c.x - AR, c.z - RR)) < .405], context='FACES')
vit = [[(.72, 1.055), (.32, 1.345), (.15, 1.425), (.02, 1.445), (-.04, 1.045)], [(-.10, 1.047), (-.055, 1.447), (-.55, 1.442), (-.90, 1.415), (-.985, 1.10), (-.94, 1.065)], [(-1.03, 1.10), (-.955, 1.405), (-1.10, 1.385), (-1.42, 1.245), (-1.36, 1.215)]]
PARE = [(-.76, 1.085), (.76, 1.085), (.735, 1.15), (.585, 1.44), (.30, 1.468), (-.30, 1.468), (-.585, 1.44), (-.735, 1.15)]
LUN = [(-.70, 1.09), (.70, 1.09), (.64, 1.27), (.555, 1.42), (-.555, 1.42), (-.64, 1.27)]
def dedans(p, po):
    k = False
    for (x1, y1), (x2, y2) in zip(po, po[1:] + po[:1]):
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1: k = not k
    return k
def percer(po, axe, garde):  # découpe la tôle derrière une vitre, au bord exact ; axe : direction du regard
    u = 1 - axe
    a0, a1, b0, b1 = min(p[0] for p in po) - .04, max(p[0] for p in po) + .04, min(p[1] for p in po) - .04, max(p[1] for p in po) + .04
    pres = lambda f: (c := f.calc_center_median()) and garde(c) and a0 < c[u] < a1 and b0 < c.z < b1
    for p, q in zip(po, po[1:] + po[:1]):
        fs = [f for f in bm.faces if pres(f)]; d = Vector((0, 0, q[1] - p[1])); d[u] = q[0] - p[0]; e = Vector((0, 0, 0)); e[axe] = 1; o = Vector((0, 0, p[1])); o[u] = p[0]
        bmesh.ops.bisect_plane(bm, geom=list({v for f in fs for v in f.verts}) + list({v for f in fs for v in f.edges}) + fs, plane_co=o, plane_no=d.cross(e).normalized(), dist=1e-5)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if pres(f) and dedans((f.calc_center_median()[u], f.calc_center_median().z), po)], context='FACES')
for po in vit:
    for c in (1, -1): percer(po, 1, lambda v, c=c: v.y * c > .4)
percer(PARE, 0, lambda v: v.x > .1); percer(LUN, 0, lambda v: v.x < -1.7)
me = bpy.data.meshes.new('Carrosserie'); bm.to_mesh(me); me.materials.append(M['noir']); me.shade_smooth(); corps = bpy.data.objects.new('Carrosserie', me); SC.collection.objects.link(corps)

# ---------- Pièces plaquées sur la carrosserie ----------
# Coordonnée s : longueur le long du pourtour, 0 au milieu de l'avant. Fv(y), Sd(x), Ar(y) la calculent.
X = np.array([p.x for p in fin]); Y = np.array([p.y for p in fin]); mi = int(np.argmax(Y))
Fv = lambda y: float(np.interp(y, Y[:mi], ab[:mi])); Ar = lambda y: float(-np.interp(-y, -Y[mi:], -ab[mi:]))
Sd = lambda x: float(np.interp(-x, -X, ab))
def rayon(mode, s, z, cote):
    if mode == 'tour':
        t = np.interp(abs(s), ab, np.linspace(0, math.pi, 6001)); e = 1e-3; p, q = contour(ref, max(0, t - e)), contour(ref, min(math.pi, t + e)); d = q - p; d.z = 0; d.normalize()
        o = contour(ref, t); n = Vector((d.y, -d.x, 0)) * -1
        if n.dot(Vector((o.x + .25, o.y * 2, 0))) < 0: n = -n
        o = Vector((o.x, o.y, z)) + n * .6
        if s < 0: o.y, n.y = -o.y, -n.y
    elif mode == 'cote': o, n = Vector((s, 1.6, z)), Vector((0, 1, 0))
    elif mode == 'avant': o, n = Vector((3, s, z)), Vector((1, 0, 0))
    else: o, n = Vector((-3, s, z)), Vector((-1, 0, 0))
    if cote < 0: o.y, n.y = -o.y, -n.y
    h = ARBRE.ray_cast(o, -n)
    if h[0] is None: h = ARBRE.find_nearest(Vector((o.x - n.x * .6, o.y - n.y * .6, z)))
    m = h[1] if h[1].dot(n) > 0 else -h[1]
    return h[0], m
def plaque(nom, polys, m, mode='tour', d=.004, ep=0, pas=.035, cotes=(1, -1)):
    """polys : liste de polygones 2D [(s, z)…], posés à d mètres de la tôle ; ep : épaisseur."""
    b = bmesh.new()
    for po in polys: b.faces.new([b.verts.new((p[0], p[1], 0)) for p in po])
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6)
    for k in (0, 1):
        q = [v.co[k] for v in b.verts]; no = Vector((k == 0, k == 1, 0))
        for c in np.arange(math.floor(min(q) / pas) * pas + pas, max(q), pas): bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=no * float(c), plane_no=no, dist=1e-5)
    bmesh.ops.triangulate(b, faces=b.faces); b.verts.index_update()
    P2 = [v.co.copy() for v in b.verts]; fa = [[v.index for v in f.verts] for f in b.faces]; b.free(); VV = []; FF = []
    for c in cotes:
        k0 = len(VV); pn = [rayon(mode, p.x, p.y, c) for p in P2]; VV += [p + n * d for p, n in pn]
        for f in fa:
            g = [k0 + i for i in f]; nrm = (VV[g[1]] - VV[g[0]]).cross(VV[g[2]] - VV[g[0]])
            FF.append(g if nrm.dot(pn[f[0]][1]) > 0 else g[::-1])
    o = objet(nom, VV, FF, m)
    if ep: md = o.modifiers.new('e', 'SOLIDIFY'); md.thickness = ep; md.offset = -1; appliquer(o); o.data.shade_smooth()
    return o
def trait(pts, l=.004, ferme=False):  # ligne -> petits quadrilatères
    pts = [Vector((*p, 0)) for p in pts]; pts += pts[:1] if ferme else []; r = []
    for a, b in zip(pts, pts[1:]):
        n = (b - a).normalized(); n = Vector((-n.y, n.x, 0)) * l / 2; e = (b - a).normalized() * l * .4
        r.append([tuple((q)[:2]) for q in (a - e + n, a - e - n, b + e - n, b + e + n)])
    return r
def arc(cx, cz, r, a, b, n=28): return [(cx + r * math.cos(math.radians(t)), cz + r * math.sin(math.radians(t))) for t in np.linspace(a, b, n)]

from mathutils.geometry import tessellate_polygon
# Protections noires : passages de roue, bas de caisse
def passage(nom, cx, a, b, n=48):  # lèvre lisse : la courbe suit la tôle en moyenne, sans ses petites bosses
    e = arc(cx, RR, .462, a, b, n); y = np.array([rayon('cote', x, max(z, .24), 1)[0].y for x, z in e]); xs = np.array([p[0] - cx for p in e])
    k = np.polyfit(xs, y, 4); lis = np.polyval(k, xs); lis += max(0, float(np.max(y - lis))) + .006
    for c in (1, -1):
        vv = []; ff = []; prof = [(.466, -.030), (.462, .002), (.452, .010), (.402, .013), (.390, .006), (.388, -.07)]; m = len(prof)
        for t, yy in zip(np.linspace(a, b, n), lis): t = math.radians(t); vv += [Vector((cx + q * math.cos(t), c * (yy + d), RR + q * math.sin(t))) for q, d in prof]
        for i in range(n - 1): ff += [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j)[::c] for j in range(m - 1)]
        objet(f'{nom} {c}', vv, ff, 'mate')
passage('Passage avant', AV, -22, 204); passage('Passage arrière', AR, -24, 202)
plaque('Bas de caisse', [[(-.97, .225), (.97, .225), (.955, .36), (.80, .345), (-.80, .345), (-.955, .36)]], 'mate', 'cote', .016, .03)
plaque('Protection portes', [[(-.90, .37), (.86, .37), (.60, .415), (-.10, .425), (-.70, .50), (-.86, .53)]], 'mate', 'cote', .012, .02)
plaque('Filet protection', [[(-.80, .505), (-.70, .49), (-.10, .417), (.58, .407), (.58, .400), (-.10, .408), (-.70, .478)]], 'laque', 'cote', .014)
# Vitres latérales, entourage satiné, custode
def cadre(ext, trous): pts = [p for b in [ext] + trous for p in b]; return [[pts[k] for k in t] for t in tessellate_polygon([[Vector((*p, 0)) for p in b] for b in [ext] + trous])]
tour = [(.80, 1.035), (.34, 1.372), (.16, 1.445), (-.10, 1.466), (-.55, 1.463), (-.93, 1.435), (-1.13, 1.405), (-1.47, 1.245), (-1.36, 1.195), (-1.00, 1.055), (-.90, 1.035)]
plaque('Entourage', cadre(tour, vit), 'laque', 'cote', .004, 0, .03)
plaque('Vitres avant', vit[:1], 'pare', 'cote', .002, 0, .05); plaque('Vitres arrière', vit[1:], 'vitre', 'cote', .002, 0, .05)
plaque('Jonc', trait([tuple(p) for p in chaikin(np.array(tour[:7]), 2)], .013), 'chrome', 'cote', .013, .010, .012)
plaque('Custode', [[(-1.14, 1.407), (-1.17, 1.44), (-1.52, 1.375), (-1.74, 1.155), (-1.49, 1.243)]], 'chrome', 'cote', .006, 0, .03)
# Portes, poignées, ailes, trappe
plaque('Lignes', trait([(.88, 1.02), (.93, .90), (.90, .62), (.84, .38)]) + trait([(-.055, 1.03), (-.05, .80), (-.07, .38)]) + trait([(-.98, 1.05), (-1.02, .95), (-.95, .80), (-.90, .70)])
       + trait([(.05, .845), (.24, .85), (.24, .815), (.05, .81)], .004, True) + trait([(-.90, .855), (-.71, .86), (-.71, .825), (-.90, .82)], .004, True), 'joint', 'cote', .0025)
tr = [(.985, .775), (1.00, .895), (1.03, .915), (1.15, .915), (1.165, .89), (1.10, .80), (1.02, .765)]
plaque('Trappe', [tr], 'trappe', 'cote', .003, 0, .03, (-1,)); plaque('Contour trappe', trait(tr, .005, True), 'joint', 'cote', .005, 0, .03, (-1,))
# ---------- Avant ----------
plaque('Bandeau', [[(-Fv(.36), .795), (Fv(.36), .795), (Fv(.36), .842), (-Fv(.36), .842)]], 'laque', d=.004, cotes=(1,))
plaque('Optiques', [[(Fv(.34), .795), (Fv(.60), .778), (Sd(1.90), .785), (Sd(1.80), .80), (Sd(1.70), .883), (Sd(1.86), .885), (Fv(.62), .858), (Fv(.34), .842)]], 'fume', d=.006)
plaque('Feux de jour', [[(Fv(.50), .846), (Fv(.66), .853), (Sd(1.93), .866), (Sd(1.93), .860), (Fv(.66), .846), (Fv(.50), .841)]] + [[(Sd(1.865 - k * .026), .818 + k * .010), (Sd(1.865 - k * .026) + .008, .818 + k * .010), (Sd(1.865 - k * .026) - .012, .873), (Sd(1.865 - k * .026) - .020, .873)] for k in range(4)], 'blanc', d=.009)
plaque('Réflecteurs', [[(Fv(y), .806), (Fv(y) + .048, .806), (Fv(y) + .053, .828), (Fv(y) + .007, .828)] for y in (.44, .51, .58, .65)], 'reflet', d=.008)
plaque('Dessous d’optique', trait([(Fv(.36), .793), (Fv(.60), .775), (Sd(1.91), .782), (Sd(1.80), .798)], .008), 'laque', d=.010)
plaque('Calandre', [[(-Fv(.72), .765), (-Fv(.45), .66), (-.12, .632), (.12, .632), (Fv(.45), .66), (Fv(.72), .765), (Fv(.36), .79), (-Fv(.36), .79)]], 'laque', d=.003, cotes=(1,))
motif = []
for i in range(6):
    for j in range(0, 24):
        s, z = .115 + j * .030 + (i % 2) * .015, .648 + i * .026; t = 1 - j / 34
        if z < .645 + max(0, s - .2) * .20 or z > .782: continue
        a, b = .0125 * t, .0115 * t; motif.append([(s - a, z), (s - a * .4, z + b), (s + a * .4, z + b), (s + a, z), (s + a * .4, z - b), (s - a * .4, z - b)])
plaque('Motif calandre', motif, 'motif', d=.0085)
def losange(e, h, z): return [(-e, z), (0, z + h), (e, z), (0, z - h)]
def logo(nom, mode, z, h, d):
    plaque(nom + ' fond', [losange(h * .70, h * 1.16, z)], 'laque', mode, d, .012, .02, (1,))
    plaque(nom, cadre(losange(h * .62, h * 1.02, z), [losange(h * .50, h * .82, z)]) + cadre(losange(h * .38, h * .625, z), [losange(h * .25, h * .41, z)]), 'chrome', mode, d + .006, 0, .02, (1,))
logo('Logo avant', 'tour', .735, .092, .014)
fl = [(Fv(.775), .665), (Sd(2.02), .672), (Sd(1.90), .545), (Fv(.835), .375), (Fv(.80), .40), (Fv(.85), .54)]
plaque('Flèches', [fl], 'laque', d=.004)
plaque('Feux flèches', [[(a + .012, z), (b - .010, z), (b - .010, z + .013), (a + .012, z + .013)] for z in np.arange(.425, .655, .026) for a, b in [(np.interp(z, [.375, .40, .54, .665], [fl[3][0], fl[4][0], fl[5][0], fl[0][0]]), np.interp(z, [.375, .545, .672], [fl[3][0], fl[2][0], fl[1][0]]))]], 'blanc', d=.008)
plaque('Bouclier', [[(-Fv(.80), .25), (-Fv(.66), .43), (-Fv(.56), .52), (Fv(.56), .52), (Fv(.66), .43), (Fv(.80), .25), (Fv(.78), .19), (-Fv(.78), .19)]], 'mate', d=.013, ep=.025, pas=.018, cotes=(1,))
plaque('Prise d’air', [[(-.50, .27), (-.44, .385), (.44, .385), (.50, .27)]], 'joint', d=.016, cotes=(1,))
plaque('Lames', [[(-.49 + k * .012, z), (.49 - k * .012, z), (.49 - k * .012, z + .010), (-.49 + k * .012, z + .010)] for k, z in enumerate(np.arange(.285, .38, .022))], 'mate', d=.024, cotes=(1,))
plaque('Lèvre avant', [[(-Fv(.80), .262), (-Fv(.62), .228), (0, .214), (Fv(.62), .228), (Fv(.80), .262), (Fv(.80), .238), (Fv(.62), .212), (0, .200), (-Fv(.62), .212), (-Fv(.80), .238)]], 'chrome', d=.019, cotes=(1,))
plaque('Plaque avant', [[(-.26, .405), (.26, .405), (.26, .515), (-.26, .515)]], 'plaque', d=.030, ep=.014, cotes=(1,))
plaque('Lignes capot', trait([(Fv(.0), .872), (Fv(.4), .876), (Fv(.70), .893), (Sd(1.82), .912), (Sd(1.55), .948), (Sd(1.20), .972)], .005), 'joint', d=.002)
# ---------- Pare-brise et arrière ----------
plaque('Pare-brise', [PARE], 'pare', 'avant', .002, 0, .05, (1,))
plaque('Bord pare-brise', cadre([(-.785, 1.07), (.785, 1.07), (.76, 1.15), (.605, 1.455), (.30, 1.482), (-.30, 1.482), (-.605, 1.455), (-.76, 1.15)], [[(-.72, 1.112), (.72, 1.112), (.70, 1.16), (.56, 1.415), (.30, 1.435), (-.30, 1.435), (-.56, 1.415), (-.70, 1.16)]]), 'laque', 'avant', .004, 0, .03, (1,))
plaque('Essuie-glaces', trait([(-.62, 1.10), (.05, 1.12)], .012) + trait([(.02, 1.095), (.62, 1.115)], .012), 'mate', 'avant', .012, .008, .05, (1,))
plaque('Lunette', [LUN], 'vitre', 'arriere', .002, 0, .05, (1,))
plaque('Bord lunette', cadre([(-.725, 1.075), (.725, 1.075), (.665, 1.27), (.575, 1.435), (-.575, 1.435), (-.665, 1.27)], [[(-.665, 1.115), (.665, 1.115), (.61, 1.27), (.53, 1.395), (-.53, 1.395), (-.61, 1.27)]]), 'laque', 'arriere', .004, 0, .03, (1,))
plaque('Essuie-glace arrière', trait([(-.02, 1.125), (.30, 1.15)], .018), 'laque', 'arriere', .016, .012, .05, (1,))
fr = [(Ar(.34), .925), (Ar(.66), .955), (Sd(-1.98), .965), (Sd(-1.86), .955), (Sd(-1.93), .86), (Sd(-1.90), .725), (Ar(.84), .715), (Ar(.80), .80), (Ar(.66), .875), (Ar(.36), .89)]
plaque('Feux arrière', [fr], 'fume', d=.007)
plaque('Signature arrière', trait([(Ar(.40), .905), (Ar(.60), .912), (Ar(.76), .905)], .013) + trait([(Sd(-1.915), .94), (Ar(.80), .872), (Sd(-1.945), .742)], .013), 'rouge', d=.011)
logo('Logo arrière', 'tour', .93, .062, .010); 
for nm in ('Logo arrière', 'Logo arrière fond'): bpy.data.objects.remove(bpy.data.objects[nm])
logo('Logo arrière', 'arriere', .92, .058, .008)
plaque('Ligne hayon', trait([(0, .735), (.56, .745), (.66, .80), (.68, .88)], .005) + trait([(.70, .96), (.735, 1.07)], .005), 'joint', 'arriere', .003)
plaque('Bouclier arrière', [[(-Ar(.70) + 2 * LONG, .43), (Ar(.70), .43), (Sd(-1.93), .475), (Sd(-1.84), .46), (Sd(-1.84), .20), (Ar(.70), .19)]][:0] or [[(0, .235), (.80, .235), (.845, .30), (.80, .46), (.62, .405), (0, .405)]], 'mate', 'arriere', .012, .02)
plaque('Coins arrière', [[(Ar(.78), .24), (Ar(.78), .45), (Sd(-1.98), .475), (Sd(-1.83), .45), (Sd(-1.83), .20)]], 'mate', d=.012, ep=.02)
plaque('Filet arrière', [[(0, .388), (.60, .388), (.70, .432), (.70, .418), (.61, .372), (0, .372)]], 'chrome', 'arriere', .016)
plaque('Catadioptres', [[(.40, .285), (.62, .295), (.62, .312), (.40, .302)]], 'catad', 'arriere', .016)
plaque('Plaque arrière', [[(-.26, .555), (.26, .555), (.26, .665), (-.26, .665)]], 'plaque', 'arriere', .016, .012, .04, (1,))
# Nom sur le hayon
cu = bpy.data.curves.new('t', 'FONT'); cu.body = 'SCENIC'; cu.size = .062; cu.align_x = 'CENTER'; cu.space_character = 1.35; cu.resolution_u = 3
t = bpy.data.objects.new('t', cu); SC.collection.objects.link(t); dg = bpy.context.evaluated_depsgraph_get(); mt = bpy.data.meshes.new_from_object(t.evaluated_get(dg)); VT = []
for v in mt.vertices:
    p, n = rayon('arriere', -v.co.x, .795 + v.co.y, 1); VT.append(p + n * .006)
objet('Nom', VT, [tuple(p.vertices) for p in mt.polygons], 'chrome', False); bpy.data.objects.remove(t)
# ---------- Barres de toit, becquet, antenne, rétroviseurs ----------
def tube(nom, pts, r, m, n=8, ap=.6):
    pts = [Vector(p) for p in chaikin(np.array(pts), 2)]; vv = []; ff = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = d.cross(Vector((0, 0, 1))).normalized(); b = a.cross(d)
        vv += [p + (a * math.cos(k * 2 * math.pi / n) * r + b * math.sin(k * 2 * math.pi / n) * r * ap) for k in range(n)]
        if i: ff += [((i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for k in range(n)]
    ff += [tuple(range(n)), tuple(range(len(vv) - 1, len(vv) - n - 1, -1))]; return objet(nom, vv, ff, m)
for c in (1, -1): tube(f'Barre de toit {c}', [(.19, c * .625, 1.472), (.08, c * .612, 1.530), (-.30, c * .600, 1.556), (-.85, c * .595, 1.554), (-1.30, c * .588, 1.530), (-1.52, c * .588, 1.468)], .017, 'chrome')
def bloc(nom, pts, faces, m, sub=2, bis=.01):
    o = objet(nom, pts, faces, m)
    if bis: b = o.modifiers.new('b', 'BEVEL'); b.width = bis; b.segments = 2
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = sub
    appliquer(o); o.data.shade_smooth(); return o
CUBE = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
bloc('Becquet', [(-1.60, -.60, 1.43), (-1.60, -.585, 1.492), (-1.60, .60, 1.43), (-1.60, .585, 1.492), (-1.90, -.60, 1.425), (-1.89, -.585, 1.458), (-1.90, .60, 1.425), (-1.89, .585, 1.458)], CUBE, 'noir', 0, .010)
bloc('Antenne', [(-1.36, -.022, 1.52), (-1.42, 0, 1.55), (-1.36, .022, 1.52), (-1.42, .001, 1.55), (-1.56, -.018, 1.505), (-1.545, 0, 1.566), (-1.56, .018, 1.505), (-1.545, .001, 1.566)], CUBE, 'noir', 1, 0)
for c in (1, -1):
    bloc(f'Rétroviseur {c}', [(x, c * y, z) for x, y, z in [(.90, .865, 1.04), (.87, .865, 1.175), (.82, 1.05, 1.055), (.80, 1.045, 1.16), (.69, .86, 1.035), (.69, .86, 1.185), (.685, 1.055, 1.05), (.685, 1.05, 1.17)]], CUBE, 'laque', 2, .03)
    bloc(f'Glace {c}', [(x, c * y, z) for x, y, z in [(.70, .892, 1.065), (.70, .892, 1.155), (.70, 1.02, 1.07), (.70, 1.018, 1.15), (.686, .892, 1.065), (.686, .892, 1.155), (.686, 1.02, 1.07), (.686, 1.018, 1.15)]], CUBE, 'chrome', 0, .004)
    bloc(f'Pied rétroviseur {c}', [(x, c * y, z) for x, y, z in [(.82, .80, 1.035), (.82, .80, 1.065), (.80, .92, 1.05), (.80, .92, 1.08), (.72, .80, 1.035), (.72, .80, 1.065), (.72, .92, 1.05), (.72, .92, 1.08)]], CUBE, 'laque', 1, .004)
# ---------- Roues ----------
def tourne(nom, prof, m, cx, c, n=56, bas=None):  # profil (rayon, y vers l'extérieur) tourné autour de l'essieu
    vv = []; ff = []; k = len(prof)
    for i in range(n):
        a = 2 * math.pi * i / n; vv += [Vector((cx + r * math.cos(a), c * y, RR + r * math.sin(a))) for r, y in prof]
        ff += [(i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j) for j in range(k - 1)]
    o = objet(nom, vv, ff, m); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
    if bas: bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, bas), plane_no=(0, 0, -1), clear_outer=True)
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); o.data.shade_smooth(); return o
for cx in (AV, AR):
    for c in (1, -1):
        q = f'{"avant" if cx > 0 else "arrière"} {"gauche" if c > 0 else "droite"}'; yo = .876
        tourne('Puits ' + q, [(.0, .56), (.398, .56), (.398, .845)], 'joint', cx, c, 40, .19)
        tourne('Pneu ' + q, [(.262, yo - .20), (.33, yo - .205), (.350, yo - .19), (.354, yo - .165), (.354, yo - .10), (.3535, yo - .035), (.349, yo - .010), (.340, yo + .003), (.322, yo + .009), (.300, yo + .010), (.280, yo + .006), (.268, yo - .001), (.262, yo - .012)], 'pneu', cx, c)
        tourne('Voile ' + q, [(.0, yo - .075), (.20, yo - .085), (.245, yo - .07), (.254, yo - .03)], 'jante', cx, c)
        tourne('Cerclage ' + q, [(.249, yo - .030), (.253, yo - .008), (.260, yo - .004), (.267, yo - .009)], 'alu', cx, c)
        tourne('Moyeu ' + q, [(.0, yo - .012), (.026, yo - .012), (.034, yo - .02), (.036, yo - .05)], 'laque', cx, c, 24)
        def branches(nom, forme, m, y0, ep, miroir=(1, -1), pente=.022):
            vv = []; ff = []
            for k in range(5):
                for mi_ in miroir:
                    a = math.radians(90 + 72 * k); b0 = len(vv); n = len(forme)
                    for y in (y0, y0 - ep):
                        for u, w in forme: w *= mi_; vv.append(Vector((cx + u * math.cos(a) - w * math.sin(a), c * (y - pente * (1 - u / .255)), RR + u * math.sin(a) + w * math.cos(a))))
                    ff.append(tuple(range(b0, b0 + n)) if mi_ * c < 0 else tuple(range(b0 + n - 1, b0 - 1, -1)))
                    for i in range(n): t_ = (b0 + i, b0 + (i + 1) % n, b0 + n + (i + 1) % n, b0 + n + i); ff.append(t_[::-1] if mi_ * c < 0 else t_)
            objet(nom + q, vv, ff, m, False)
        branches('Pales ', [(.028, 0), (.030, .020), (.10, .030), (.252, .072), (.256, 0)], 'laque', yo - .014, .03)      # large branche noire
        branches('Arêtes ', [(.036, .003), (.036, .0075), (.250, .0135), (.251, .0085)], 'alu', yo - .011, .006)             # filet clair double
        branches('Facettes ', [(.150, .046), (.248, .076), (.238, .128), (.205, .108)], 'alu', yo - .008, .026)              # facettes diamantées
        for k_ in range(3): branches(f'Stries {k_} ', [(.160 + k_ * .022, .047 + k_ * .007), (.166 + k_ * .022, .049 + k_ * .007), (.213 + k_ * .009, .1125 + k_ * .0055), (.207 + k_ * .009, .1095 + k_ * .0055)], 'jante', yo - .0065, .004)
# ---------- Habitacle, vu à travers les vitres ----------
def boite(nom, x0, x1, y0, y1, z0, z1, m, haut=0., bis=.02, sub=1):  # haut : recul du dessus (dossier incliné)
    return bloc(nom, [(x, y, z) for x, y, z in [(x1, y0, z0), (x1 - haut, y0, z1), (x1, y1, z0), (x1 - haut, y1, z1), (x0, y0, z0), (x0 - haut, y0, z1), (x0, y1, z0), (x0 - haut, y1, z1)]], CUBE, m, sub, bis)
boite('Planche de bord', .52, .98, -.74, .74, .80, 1.035, 'cuir', .06, .03); boite('Plancher', -1.9, 1.0, -.78, .78, .36, .40, 'cuir', 0, 0, 0)
boite('Console', -.30, .55, -.13, .13, .40, .72, 'cuir', 0, .03)
boite('Écran compteurs', .565, .58, .22, .54, 1.00, 1.115, 'ecran', .02, .003, 0); boite('Écran central', .50, .515, -.10, .10, .86, 1.10, 'ecran', .04, .003, 0)
for c in (1, -1):
    boite(f'Assise {c}', -.42, .10, c * .37 - .24, c * .37 + .24, .52, .68, 'tissu', 0, .05); boite(f'Dossier {c}', -.52, -.38, c * .37 - .23, c * .37 + .23, .64, 1.16, 'tissu', .16, .05); boite(f'Tête {c}', -.72, -.61, c * .37 - .125, c * .37 + .125, 1.19, 1.345, 'cuir', .03, .035)
    boite(f'Tête arrière {c}', -1.52, -1.43, c * .42 - .12, c * .42 + .12, 1.10, 1.21, 'cuir', .02, .03)
boite('Banquette', -1.25, -.72, -.66, .66, .50, .66, 'tissu', 0, .05); boite('Dossier arrière', -1.38, -1.24, -.66, .66, .62, 1.09, 'tissu', .12, .05)
boite('Tablette', -1.95, -1.46, -.66, .66, 1.00, 1.02, 'cuir', 0, 0, 0)
cv = [Vector((.40 - .10 * math.sin(a), .37 + .185 * math.cos(a), .965 + .160 * math.sin(a))) for a in np.linspace(0, 2 * math.pi, 41)]
tube('Volant', cv, .015, 'cuir', 8, 1); boite('Moyeu volant', .40, .45, .29, .45, .90, 1.02, 'cuir', .06, .02)
# Dessous
objet('Dessous', [(1.9, .75, .2), (1.9, -.75, .2), (-1.9, -.75, .22), (-1.9, .75, .22)], [(0, 1, 2, 3)], 'joint', False)
# ---------- Assemblage par matière (moins d'objets à dessiner), la trappe reste à part ----------
for n in M:
    os_ = [o for o in SC.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == M[n]]
    if not os_: continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]
    if len(os_) > 1: bpy.ops.object.join()
    os_[0].name = M[n].name; os_[0].data.name = M[n].name
print('triangles', sum(len(p.vertices) - 2 for o in SC.objects if o.type == 'MESH' for p in o.data.polygons))
bb = [o.matrix_world @ v.co for o in SC.objects if o.type == 'MESH' for v in o.data.vertices]
print('dimensions', [round(max(v[i] for v in bb) - min(v[i] for v in bb), 3) for i in range(3)])
if len(sys.argv) < 3 or sys.argv[2] != 'apercu':
    bpy.ops.export_scene.gltf(filepath=OUT + '/voiture.glb', export_format='GLB', export_apply=True, export_texcoords=False)
    bpy.ops.wm.usd_export(filepath=OUT + '/voiture.usdz', export_materials=True, generate_preview_surface=True, convert_orientation=True, export_global_forward_selection='NEGATIVE_Z', export_global_up_selection='Y')
if len(sys.argv) > 2:
    w = bpy.data.worlds.new('w'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; g = nt.nodes.new('ShaderNodeTexGradient'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); rp = nt.nodes.new('ShaderNodeValToRGB')
    mp.inputs['Rotation'].default_value = (0, math.radians(90), 0); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], g.inputs[0]); nt.links.new(g.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0]); rp.color_ramp.elements[0].color = (.9, .95, 1, 1); rp.color_ramp.elements[1].color = (.12, .14, .17, 1); bg.inputs[1].default_value = .9
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(mat('sol', (.35, .37, .4), 0, .6))
    for p, e, t_ in (((3, 4, 5), 500, 4), ((-4, -3, 5), 400, 4), ((0, 0, 6), 300, 5)):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = t_; lo = bpy.data.objects.new('l', l); lo.location = p; lo.rotation_euler = (Vector((0, 0, .6)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); SC.collection.objects.link(lo)
    ca = bpy.data.cameras.new('c'); ca.lens = 60; co = bpy.data.objects.new('c', ca); SC.collection.objects.link(co); SC.camera = co
    SC.render.engine = 'CYCLES'; SC.cycles.samples = 20; SC.cycles.use_denoising = True; SC.render.resolution_x, SC.render.resolution_y = 760, 430
    for i, p in enumerate([(6.2, -4.6, 1.7), (0, -8.2, 1.2), (-6.2, 4.6, 1.8), (8, 0, 1.2)]):
        co.location = p; co.rotation_euler = (Vector((0, 0, .72)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); SC.render.filepath = f'{OUT}/r{i}.png'; bpy.ops.render.render(write_still=True)
