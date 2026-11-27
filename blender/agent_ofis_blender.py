"""
Paws in Control — Blender betiği (v1.0.1)
==================================
Ofisin 3D modelini Blender'ın kendi araçlarıyla, sıfırdan kurar:
  • Maket   : mandala ofis (odalar, duvarlar, masalar, yin-yang bahçe, yürüyüş halkası, yollar, 640 ağaç, çalılar, fenerler, banklar)
  • Ağaçlar : ofisteki 6 ağaç türü yan yana (zeytin, selvi, fıstık çamı, yuvarlak ağaç, sakura, palmiye)
  • Kadro   : 29 karakter figürü, kıyafetleri ve isimleriyle iki sıra halinde

Hiçbir şey indirmez, internete bağlanmaz; yalnızca Blender'ın içindeki bpy/bmesh kullanılır.
Blender 3.6 – 5.x ile çalışacak şekilde yazıldı.

KULLANIM
--------
1) Blender açıkken: üstte "Scripting" sekmesi → "Open" → bu dosya → ▶ "Run Script". Üçünü birden kurar.
2) Komut satırı (pencere açmadan):
     blender -b -P agent_ofis_blender.py -- [seçenekler]
   Seçenekler:
     --maket / --agaclar / --kadro   yalnızca bunları kur (hiçbiri yoksa hepsi)
     --glb  cikti.glb                sahneyi .glb olarak kaydet (Blender, Unity, Unreal, web)
     --stl  maket.stl                maketi 3D baskıya uygun tek parça .stl olarak kaydet (çap ≈ 200 mm)
     --blend cikti.blend             .blend olarak kaydet
     --render onizleme.png           önizleme görüntüsü al (Cycles, CPU)
     --cap  200                      STL çapı (mm)
   Örnek:  blender -b -P agent_ofis_blender.py -- --maket --stl agent-ofis-maket.stl
           blender -b -P agent_ofis_blender.py -- --glb agent-ofis.glb --render onizleme.png

KOORDİNATLAR: ofiste x doğu, z güney, y yukarı (three.js). Blender'da x doğu, y kuzey, z yukarı.
Dönüşüm tek yerde yapılır (to_blender). 1 birim = 1 ofis hücresi ≈ 1 m.
"""
import bpy
import bmesh
import json
import math
import os
import random
import sys
from mathutils import Euler, Matrix, Vector

# --------------------------------------------------------------------------------------------
# komut satırı
# --------------------------------------------------------------------------------------------
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None):
    if name in ARGV:
        i = ARGV.index(name)
        if i + 1 < len(ARGV) and not ARGV[i + 1].startswith("--"):
            return ARGV[i + 1]
        return True
    return default


# three.js (y yukarı) → Blender (z yukarı): x→x, y→z, z→-y
C3 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
C4 = C3.to_4x4()


def to_blender(bm):
    bmesh.ops.transform(bm, matrix=C4, verts=bm.verts)


def loc(x, z, h=0.0):
    """ofis (x, z) + yükseklik → Blender konumu"""
    return Vector((x, -z, h))


# --------------------------------------------------------------------------------------------
# malzemeler
# --------------------------------------------------------------------------------------------
_MATS = {}


def srgb(hexstr):
    h = hexstr.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def mat(hexstr, rough=0.7, metal=0.0, emit=0.0, alpha=1.0):
    key = (hexstr, round(rough, 2), round(metal, 2), round(emit, 2), round(alpha, 2))
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new("AO " + hexstr + (" ışık" if emit else "") + (" cam" if alpha < 1 else ""))
    r, g, b = srgb(hexstr)
    m.diffuse_color = (r, g, b, alpha)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = getattr(m, "node_tree", None)
    bsdf = None
    if nt:
        bsdf = nt.nodes.get("Principled BSDF") or next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        def setin(names, value):
            for n in names:
                if n in bsdf.inputs:
                    bsdf.inputs[n].default_value = value
                    return True
            return False
        setin(["Base Color"], (r, g, b, 1))
        setin(["Roughness"], rough)
        setin(["Metallic"], metal)
        if emit:
            setin(["Emission Color", "Emission"], (r, g, b, 1))
            setin(["Emission Strength"], emit)
        if alpha < 1:
            setin(["Alpha"], alpha)
            for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
                try:
                    setattr(m, attr, val)
                    break
                except Exception:
                    pass
    _MATS[key] = m
    return m


# --------------------------------------------------------------------------------------------
# bmesh ile parça kurma (three.js uzayında; en sonda Blender'a çevrilir)
# --------------------------------------------------------------------------------------------
class Builder:
    """Parçaları tek bir meshte toplar; her parçaya malzeme yuvası verir."""

    def __init__(self, seed=1):
        self.bm = bmesh.new()
        self.mats = []
        self.rnd = random.Random(seed)

    def slot(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    @staticmethod
    def M(pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        # three.js Euler 'XYZ' = Rx·Ry·Rz  ==  Blender Euler(..., 'ZYX')
        return Matrix.Translation(Vector(pos)) @ Euler(rot, "ZYX").to_matrix().to_4x4() @ Matrix.Diagonal(Vector((*scale, 1)))

    def _finish(self, verts, m, wobble=0.0, center=None, smooth=True):
        idx = self.slot(m)
        faces = set()
        for v in verts:
            faces.update(v.link_faces)
        for f in faces:
            f.material_index = idx
            f.smooth = smooth
        if wobble:
            c = center if center is not None else sum((v.co for v in verts), Vector()) / max(1, len(verts))
            for v in verts:
                v.co = c + (v.co - c) * (1 + (self.rnd.random() - 0.5) * wobble)
        return verts

    def ico(self, r, m, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), sub=2, wobble=0.0):
        mx = self.M(pos, rot, scale)
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r, matrix=mx)
        return self._finish(res["verts"], m, wobble, mx.to_translation())

    def sphere(self, r, m, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), seg=16, ring=10):
        mx = self.M(pos, rot, scale)
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=ring, radius=r, matrix=mx)
        return self._finish(res["verts"], m)

    def cyl(self, r_top, r_bot, h, m, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), seg=12, caps=True, smooth=True):
        # three.js CylinderGeometry(radiusTop, radiusBottom, height) y ekseninde; bmesh konisi z ekseninde
        mx = self.M(pos, rot, scale) @ Matrix.Rotation(-math.pi / 2, 4, "X")
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r_bot, radius2=r_top, depth=h, matrix=mx)
        return self._finish(res["verts"], m, smooth=smooth)

    def box(self, w, h, d, m, pos=(0, 0, 0), rot=(0, 0, 0)):
        mx = self.M(pos, rot, (w, h, d))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mx)
        return self._finish(res["verts"], m, smooth=False)

    def lathe(self, pts, m, pos=(0, 0, 0), seg=16, wobble=0.0):
        """three.js LatheGeometry gibi: (yarıçap, y) profilini y ekseni etrafında döndürür."""
        mx = self.M(pos)
        rings = []
        for (r, y) in pts:
            if r < 1e-6:
                rings.append([self.bm.verts.new(mx @ Vector((0, y, 0)))])
            else:
                rings.append([self.bm.verts.new(mx @ Vector((math.sin(math.tau * i / seg) * r, y, math.cos(math.tau * i / seg) * r))) for i in range(seg)])
        for A, B in zip(rings, rings[1:]):
            for i in range(seg):
                i2 = (i + 1) % seg
                try:
                    if len(A) == 1 and len(B) == 1:
                        continue
                    if len(A) == 1:
                        self.bm.faces.new((A[0], B[i2], B[i]))
                    elif len(B) == 1:
                        self.bm.faces.new((A[i], A[i2], B[0]))
                    else:
                        self.bm.faces.new((A[i], A[i2], B[i2], B[i]))
                except ValueError:
                    pass
        verts = [v for ring in rings for v in ring]
        return self._finish(verts, m, wobble, mx.to_translation())

    def torus(self, R, r, m, pos=(0, 0, 0), rot=(0, 0, 0), seg=24, tube=8, arc=math.tau):
        # three.js TorusGeometry: xy düzleminde, z ekseni etrafında
        mx = self.M(pos, rot)
        closed = arc >= math.tau - 1e-6
        cols = seg if closed else seg + 1
        grid = []
        for i in range(cols):
            u = arc * i / seg
            ring = []
            for j in range(tube):
                v = math.tau * j / tube
                p = Vector(((R + r * math.cos(v)) * math.cos(u), (R + r * math.cos(v)) * math.sin(u), r * math.sin(v)))
                ring.append(self.bm.verts.new(mx @ p))
            grid.append(ring)
        for i in range(seg):
            for j in range(tube):
                a = grid[i][j]; b = grid[(i + 1) % cols][j]; c = grid[(i + 1) % cols][(j + 1) % tube]; d = grid[i][(j + 1) % tube]
                try:
                    self.bm.faces.new((a, b, c, d))
                except ValueError:
                    pass
        return self._finish([v for ring in grid for v in ring], m)

    def poly(self, pts2d, y, m, two_sided=False):
        """xz düzleminde dolu çokgen (y yüksekliğinde). Girintili şekiller için üçgenlenir."""
        vs = [self.bm.verts.new(Vector((x, y, z))) for (x, z) in pts2d]
        try:
            f = self.bm.faces.new(vs)
        except ValueError:
            return []
        bmesh.ops.triangulate(self.bm, faces=[f])
        return self._finish(vs, m, smooth=False)

    def strip(self, pts, idx, m, mx):
        vs = [self.bm.verts.new(mx @ Vector(p)) for p in pts]
        for tri in idx:
            try:
                self.bm.faces.new([vs[i] for i in tri])
            except ValueError:
                pass
        return self._finish(vs, m)

    def mesh(self, name):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        to_blender(self.bm)
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        return me


def collection(name, parent=None):
    """Aynı isimli koleksiyon varsa içini boşaltıp yeniden kullanır (betik tekrar çalıştırılabilir)."""
    col = bpy.data.collections.get(name)
    if col:
        for ob in list(col.objects):
            bpy.data.objects.remove(ob, do_unlink=True)
        for ch in list(col.children):
            for ob in list(ch.objects):
                bpy.data.objects.remove(ob, do_unlink=True)
            bpy.data.collections.remove(ch)
    else:
        col = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(col)
    return col


def place(me, name, col, at=(0, 0, 0), rot_z=0.0, scale=1.0):
    ob = bpy.data.objects.new(name, me)
    ob.location = at
    ob.rotation_euler = (0, 0, rot_z)
    s = scale if isinstance(scale, (tuple, list)) else (scale, scale, scale)
    ob.scale = s
    col.objects.link(ob)
    return ob


def text(body, col, at, size=0.5, color="#1f2937", flat=False, rot_z=0.0):
    cu = bpy.data.curves.new("yazı", type="FONT")
    cu.body = body
    cu.size = size
    cu.align_x = "CENTER"
    cu.extrude = 0.01
    ob = bpy.data.objects.new(body[:20], cu)
    ob.location = at
    ob.rotation_euler = (0 if flat else math.pi / 2, 0, rot_z)
    ob.data.materials.append(mat(color, 0.6))
    col.objects.link(ob)
    return ob


# --------------------------------------------------------------------------------------------
# AĞAÇLAR — 3D ofisteki (Nature.jsx) modellerin aynısı
# --------------------------------------------------------------------------------------------
def tree_mesh(kind):
    b = Builder(seed=sum(map(ord, kind)))
    bark = lambda c: mat(c, 0.95)
    leaf = lambda c: mat(c, 0.8)
    if kind == "round":
        b.cyl(0.12, 0.19, 1.8, bark("#6b4a2e"), pos=(0, 0.9, 0))
        b.cyl(0.05, 0.08, 0.8, bark("#6b4a2e"), pos=(0.28, 1.75, 0.05), rot=(0, 0, -0.7))
        b.ico(1.05, leaf("#4d9e4a"), pos=(0, 2.45, 0), wobble=0.16)
        b.ico(0.78, leaf("#62b35c"), pos=(0.6, 2.85, 0.2), sub=1, wobble=0.18)
        b.ico(0.72, leaf("#3f8a3d"), pos=(-0.55, 2.6, -0.3), sub=1, wobble=0.18)
        b.ico(0.6, leaf("#6fbf63"), pos=(0.05, 3.25, -0.15), sub=1, wobble=0.2)
    elif kind == "cypress":
        b.cyl(0.08, 0.12, 0.7, bark("#5a3f28"), pos=(0, 0.35, 0))
        b.lathe([(0, 0), (0.38, 0.15), (0.55, 0.8), (0.56, 1.7), (0.46, 2.7), (0.26, 3.6), (0.06, 4.15), (0, 4.25)], leaf("#2f5d3a"), pos=(0, 0.45, 0), seg=14, wobble=0.1)
        b.ico(0.32, leaf("#3a6e45"), pos=(0.22, 1.6, 0.25), sub=1, wobble=0.2)
        b.ico(0.28, leaf("#28503a"), pos=(-0.25, 2.4, -0.1), sub=1, wobble=0.2)
    elif kind == "olive":
        for p, r in (((0, 0.55, 0), (0, 0, 0.12)), ((-0.3, 1.35, 0.05), (0.1, 0, 0.55)), ((0.32, 1.35, -0.05), (-0.15, 0, -0.5))):
            b.cyl(0.07 if p[1] > 1 else 0.1, 0.11 if p[1] > 1 else 0.2, 1.0 if p[1] > 1 else 1.1, bark("#7a6650"), pos=p, rot=r)
        b.ico(0.8, leaf("#8fa67a"), pos=(-0.55, 1.95, 0.1), scale=(1.2, 0.6, 1.1), sub=1, wobble=0.22)
        b.ico(0.75, leaf("#9db08a"), pos=(0.6, 2.0, -0.1), scale=(1.2, 0.55, 1.1), sub=1, wobble=0.22)
        b.ico(0.7, leaf("#7f9a6c"), pos=(0, 2.35, 0.3), scale=(1.3, 0.55, 1.1), wobble=0.22)
        b.ico(0.55, leaf("#a7b894"), pos=(0.1, 2.15, -0.55), scale=(1.2, 0.6, 1.0), sub=1, wobble=0.22)
    elif kind == "pine":
        b.cyl(0.11, 0.2, 3.4, bark("#7b5236"), pos=(0, 1.7, 0), rot=(0, 0, 0.08))
        b.cyl(0.05, 0.08, 1.1, bark("#7b5236"), pos=(0.5, 3.2, 0), rot=(0, 0, -1.0))
        b.cyl(0.05, 0.08, 1.0, bark("#7b5236"), pos=(-0.35, 3.25, 0.2), rot=(0.3, 0, 0.9))
        b.ico(1.2, leaf("#4f7a3e"), pos=(0.15, 3.75, 0), scale=(1.55, 0.42, 1.45), wobble=0.2)
        b.ico(0.8, leaf("#5d8a47"), pos=(0.95, 3.55, 0.3), scale=(1.4, 0.4, 1.3), sub=1, wobble=0.22)
        b.ico(0.75, leaf("#466e37"), pos=(-0.75, 3.6, -0.35), scale=(1.4, 0.42, 1.3), sub=1, wobble=0.22)
    elif kind == "cherry":
        b.cyl(0.1, 0.17, 1.5, bark("#5b3a32"), pos=(0, 0.75, 0))
        b.cyl(0.05, 0.08, 0.9, bark("#5b3a32"), pos=(0.3, 1.6, 0), rot=(0, 0, -0.65))
        b.cyl(0.05, 0.08, 0.9, bark("#5b3a32"), pos=(-0.3, 1.6, 0.1), rot=(0.2, 0, 0.6))
        b.ico(0.85, leaf("#f4b6c8"), pos=(0.45, 2.2, 0), wobble=0.2)
        b.ico(0.8, leaf("#f7c9d6"), pos=(-0.45, 2.15, 0.15), sub=1, wobble=0.2)
        b.ico(0.7, leaf("#efa3bb"), pos=(0, 2.65, -0.2), sub=1, wobble=0.2)
        b.ico(0.5, leaf("#fbd9e3"), pos=(0.1, 2.3, 0.6), sub=1, wobble=0.22)
    elif kind == "palm":
        # kavisli gövde: eğri boyunca halkalar
        ctrl = [(0, 0, 0), (0.15, 1.2, 0), (0.45, 2.4, 0), (0.85, 3.4, 0)]

        def curve(t):
            # Catmull-Rom (dört nokta, uçlar tekrar)
            p = [ctrl[0]] + ctrl + [ctrl[-1]]
            seg = min(int(t * 3), 2)
            u = t * 3 - seg
            p0, p1, p2, p3 = p[seg], p[seg + 1], p[seg + 2], p[seg + 3]
            return tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u ** 3) for k in range(3))
        for i in range(9):
            a, c = curve(i / 9), curve((i + 1) / 9)
            mid = tuple((a[k] + c[k]) / 2 for k in range(3))
            tilt = math.atan2(c[0] - a[0], c[1] - a[1])
            b.cyl(0.125, 0.14, math.dist(a, c) + 0.02, bark("#8b6b4a"), pos=mid, rot=(0, 0, -tilt))
        top = curve(1.0)
        for k in range(8):
            n = 10
            pts, idx = [], []
            for i in range(n + 1):
                t = i / n
                x, y, w = t * 1.9, math.sin(t * math.pi * 0.85) * 0.55 - t * t * 0.9, math.sin(t * math.pi) * 0.28 + 0.02
                pts += [(x, y, -w), (x, y + 0.04, 0), (x, y, w)]
                if i < n:
                    a = i * 3
                    idx += [(a, a + 3, a + 1), (a + 1, a + 3, a + 4), (a + 1, a + 4, a + 2), (a + 2, a + 4, a + 5)]
            b.strip(pts, idx, mat("#4c8f3c" if k % 2 else "#5fa346", 0.75), Builder.M(top, (0, k / 8 * math.tau + 0.2, 0.1 * (k % 3))))
        for k in range(3):
            b.sphere(0.11, mat("#5b4127", 0.6), pos=(top[0] + math.cos(k * 2.1) * 0.16, top[1] - 0.15, math.sin(k * 2.1) * 0.16), seg=8, ring=6)
    return b.mesh("Ağaç " + kind)


def bush_mesh():
    b = Builder(seed=51)
    b.ico(0.42, mat("#4f8f45", 0.85), pos=(0, 0.3, 0), scale=(1, 0.8, 1), sub=1, wobble=0.25)
    b.ico(0.32, mat("#5ea352", 0.85), pos=(0.32, 0.25, 0.12), sub=1, wobble=0.25)
    b.ico(0.3, mat("#3f7d3a", 0.85), pos=(-0.28, 0.22, -0.1), sub=1, wobble=0.25)
    return b.mesh("Çalı")


TREE_NAMES = {"round": "Yuvarlak ağaç", "cypress": "Selvi", "olive": "Zeytin", "pine": "Fıstık çamı", "cherry": "Sakura", "palm": "Palmiye"}


def build_tree_set(origin=Vector((0, -120, 0))):
    col = collection("Paws in Control — Ağaçlar")
    for i, kind in enumerate(TREE_NAMES):
        me = tree_mesh(kind)
        x = origin.x + (i - 2.5) * 5
        place(me, TREE_NAMES[kind], col, at=(x, origin.y, 0))
        text(TREE_NAMES[kind], col, (x, origin.y - 2.5, 0.05), size=0.55, flat=True)
    return col


# --------------------------------------------------------------------------------------------
# MAKET — mandala ofis
# --------------------------------------------------------------------------------------------
def yin_yang_at(dx, dz, radius=70):
    """layout.js → yinYang(): ofis zemininin koyu/açık ayrımı (merkeze göre dx, dz)."""
    h = radius / 2
    d_top, d_bot = math.hypot(dx, dz + h), math.hypot(dx, dz - h)
    if d_top < radius / 8:
        return "light"
    if d_bot < radius / 8:
        return "dark"
    if d_top < h:
        return "dark"
    if d_bot < h:
        return "light"
    return "dark" if dx < 0 else "light"


def yin_yang_polys(R, steps=48):
    """Koyu bölge (batı + kuzey baş) ve iki nokta. 2B (x doğu, n kuzey)."""
    dark = []
    for i in range(steps + 1):  # büyük daire, batı yarısı: üstten alta
        a = math.pi / 2 + math.pi * i / steps
        dark.append((R * math.cos(a), R * math.sin(a)))
    for i in range(1, steps // 2 + 1):  # alttaki küçük daire, batıdan merkeze (aydınlık baş batıya taşar)
        a = -math.pi / 2 - math.pi * i / (steps // 2)
        dark.append((R / 2 * math.cos(a), -R / 2 + R / 2 * math.sin(a)))
    for i in range(1, steps // 2):  # üstteki küçük daire, doğudan yukarı (karanlık baş doğuya taşar)
        a = -math.pi / 2 + math.pi * i / (steps // 2)
        dark.append((R / 2 * math.cos(a), R / 2 + R / 2 * math.sin(a)))
    return dark


def build_maket(D, thick=False):
    col = collection("Paws in Control — Maket")
    R = D["R"]
    Rg = R + 1.4

    # zemin diski, yürüyüş halkası, yollar
    g = Builder(seed=2)
    g.cyl(Rg, Rg + 0.8, 0.6, mat("#9cc27a", 1.0), pos=(0, -0.3, 0), seg=96)
    g.cyl(0.865 * Rg, 0.865 * Rg, 0.02, mat("#f1e9d6", 0.9), pos=(0, 0.01, 0), seg=96)
    g.cyl(0.775 * Rg, 0.775 * Rg, 0.02, mat("#b8d895", 1.0), pos=(0, 0.02, 0), seg=96)
    for k in range(4):
        a = k * math.pi / 2
        L = Rg * 0.33
        cx, cz = math.cos(a) * (Rg - L / 2), math.sin(a) * (Rg - L / 2)
        g.box(L if k % 2 == 0 else 3.8, 0.03, 3.8 if k % 2 == 0 else L, mat("#eadcbf", 0.9), pos=(cx, 0.03, cz))
    place(g.mesh("Zemin"), "Zemin", col)

    # mandala tabanı (iç hücreler, sıra sıra)
    f = Builder(seed=3)
    light, dark = mat("#ece7dc", 0.6), mat("#3a3f48", 0.6)
    for (x0, x1, z) in D["inside"]:
        # 3D ofisteki yinYang() ile aynı ayrım: batı karanlık, doğu aydınlık, iki baş ve iki nokta
        start, cur = x0, None
        for x in range(int(x0), int(x1) + 2):
            k = yin_yang_at(x, z) if x <= x1 else None
            if cur is None:
                cur = k
            if k != cur:
                f.box(x - start, 0.08, 1, dark if cur == "dark" else light, pos=((start + x - 1) / 2, 0.04, z))
                start, cur = x, k
    place(f.mesh("Mandala tabanı"), "Mandala tabanı", col)

    # oda zeminleri ve oda adları
    rf = Builder(seed=4)
    labels = bpy.data.collections.new("Oda adları") if not thick else None
    if labels:
        col.children.link(labels)
    for r in D["rooms"]:
        x0, x1 = r["x"]
        z0, z1 = r["z"]
        rf.box(x1 - x0 + 1, 0.05, z1 - z0 + 1, mat(r["color"], 0.8), pos=((x0 + x1) / 2, 0.105, (z0 + z1) / 2))
        if labels and r["name"]:
            text(r["name"], labels, loc((x0 + x1) / 2, z1 - 0.2, 0.14), size=0.7, flat=True)
    place(rf.mesh("Oda zeminleri"), "Oda zeminleri", col)

    # yin-yang bahçe
    yy = Builder(seed=5)
    rad = 11
    yy.cyl(rad + 0.3, rad + 0.3, 0.06, mat("#b48a3c", 0.5, 0.3), pos=(0, 0.15, 0), seg=64)
    yy.cyl(rad, rad, 0.06, mat("#f4f1ea", 0.6), pos=(0, 0.17, 0), seg=64)
    yy.poly([(x, -n) for (x, n) in yin_yang_polys(rad)], 0.205, mat("#2b2f36", 0.6))
    yy.cyl(rad / 6, rad / 6, 0.05, mat("#f4f1ea", 0.6), pos=(0, 0.22, -rad / 2), seg=32)
    yy.cyl(rad / 6, rad / 6, 0.05, mat("#2b2f36", 0.6), pos=(0, 0.22, rad / 2), seg=32)
    yy.torus(15.9, 0.45, mat("#3f7d3a", 0.95), pos=(0, 0.45, 0), rot=(math.pi / 2, 0, 0), seg=96, tube=8)
    place(yy.mesh("Yin-yang bahçe"), "Yin-yang bahçe", col)

    # duvarlar
    wt = 0.8 if thick else 0.22
    hgt = {"outer": 2.6, "stone": 3.0, "glass": 1.3, "rail": 1.0}
    mats = {"outer": mat("#f4f1ea", 0.6), "outer_dark": mat("#2b2f36", 0.6), "stone": mat("#b8ad98", 0.95),
            "glass": mat("#cfe6f5", 0.05, alpha=0.35) if not thick else mat("#cfe6f5", 0.3), "rail": mat("#6b7280", 0.4, 0.5)}
    w = Builder(seed=6)
    for s in D["walls"]:
        k = s["k"]
        h = hgt[k]
        m = mats["outer_dark"] if (k == "outer" and s["dark"]) else mats[k]
        length = s["b"] - s["a"] + 1
        mid = (s["a"] + s["b"]) / 2
        if s["d"] == "h":
            w.box(length, h, wt, m, pos=(mid, h / 2, s["at"]))
        else:
            w.box(wt, h, length, m, pos=(s["at"], h / 2, mid))
    place(w.mesh("Duvarlar"), "Duvarlar", col)

    # masalar (+ sandalye)
    if not thick:
        dk = Builder(seed=7)
        for d in D["desks"]:
            mx = Builder.M((d["x"], 0, d["z"]), (0, d["rot"], 0))
            for (p, s, c) in (((0, 0.72, 0), (1.4, 0.06, 0.7), "#f2f2f0"), ((-0.62, 0.36, 0), (0.06, 0.72, 0.6), "#d6d3cc"), ((0.62, 0.36, 0), (0.06, 0.72, 0.6), "#d6d3cc"),
                              ((0, 0.95, -0.2), (0.6, 0.38, 0.04), "#1f2937"), ((0, 0.45, 0.75), (0.5, 0.08, 0.5), "#374151"), ((0, 0.75, 0.98), (0.5, 0.55, 0.06), "#374151")):
                v = dk.box(*s, mat(c, 0.6), pos=p)
                for vv in v:
                    vv.co = mx @ vv.co
        place(dk.mesh("Masalar"), "Masalar", col)

    # ağaçlar ve çalılar: her tür tek mesh, örnekler aynı veriyi paylaşır
    trees = bpy.data.collections.new("Ağaçlar (maket)")
    col.children.link(trees)
    meshes = {k: tree_mesh(k) for k in TREE_NAMES}
    for i, (kind, x, z, s, r) in enumerate(D["trees"]):
        place(meshes[kind], f"{TREE_NAMES[kind]} {i + 1}", trees, at=loc(x, z), rot_z=r, scale=s)
    if not thick:
        bm_ = bush_mesh()
        for i, (x, z, s) in enumerate(D["bushes"]):
            place(bm_, f"Çalı {i + 1}", trees, at=loc(x, z), rot_z=i * 1.3, scale=s)
        lamp = Builder(seed=8)
        lamp.cyl(0.05, 0.08, 3.0, mat("#23262c", 0.4, 0.5), pos=(0, 1.5, 0))
        lamp.sphere(0.2, mat("#fff3d6", 0.3, emit=3.0), pos=(0, 3.2, 0), seg=12, ring=8)
        lm = lamp.mesh("Fener")
        for i, (x, z) in enumerate(D["lamps"]):
            place(lm, f"Fener {i + 1}", trees, at=loc(x, z))
        bench = Builder(seed=9)
        bench.box(1.6, 0.07, 0.42, mat("#9b6b43", 0.7), pos=(0, 0.46, 0))
        bench.box(1.6, 0.32, 0.06, mat("#9b6b43", 0.7), pos=(0, 0.72, -0.2), rot=(-0.18, 0, 0))
        for x in (-0.68, 0.68):
            bench.box(0.06, 0.46, 0.4, mat("#2b2f36", 0.4, 0.5), pos=(x, 0.23, 0))
        bn = bench.mesh("Bank")
        for i, (x, z, r) in enumerate(D["benches"]):
            place(bn, f"Bank {i + 1}", trees, at=loc(x, z), rot_z=r)
    return col


# --------------------------------------------------------------------------------------------
# KADRO — karakter figürleri (3D ofisteki Person.jsx'in sade hali)
# --------------------------------------------------------------------------------------------
PROFILE = [(0, -0.09), (0.165, -0.088), (0.182, -0.04), (0.176, 0.06), (0.19, 0.18), (0.215, 0.3), (0.212, 0.37), (0.18, 0.425), (0.1, 0.46), (0, 0.465)]
JACKETS = {"suit", "blazer", "jacket", "tweed", "cardigan", "labcoat", "coat"}
LONG = JACKETS | {"hoodie", "turtleneck", "coach", "patchwork", "smock", "vest"}


def figure_mesh(c):
    b = Builder(seed=sum(map(ord, c["id"])))
    o = c.get("outfit", "tee")
    top = c.get("top", "#64748b")
    shirt = c.get("shirt", "#f4f4f4")
    skin = mat(c.get("skin", "#ecbd96"), 0.62)
    hair = mat(c.get("hair", "#3a2a20"), 0.85)
    pants = mat(c.get("pants", "#2f3542"), 0.85)
    shoes = mat(c.get("shoes", "#f2f2f2"), 0.5)
    topm = mat(top, 0.75)
    body_y = 0.78
    # gövde (ceketlilerde içte gömlek, dışta ceket)
    inner = mat(shirt if (o in JACKETS or o == "vest") else top, 0.8)
    b.lathe(PROFILE, inner, pos=(0, body_y, 0), seg=24)
    if o in JACKETS or o == "vest":
        b.lathe([(r + 0.014, y) for (r, y) in PROFILE[1:-1]], topm, pos=(0, body_y, 0), seg=24)
        b.box(0.11, 0.2, 0.02, inner, pos=(0, body_y + 0.3, 0.19))  # önde görünen gömlek
    if o in ("suit", "tweed", "shirtTie"):
        b.box(0.045, 0.24, 0.02, mat(c.get("tieColor", "#7f1d1d"), 0.45), pos=(0, body_y + 0.25, 0.2), rot=(-0.16, 0, 0))
    if o == "hoodie":
        b.sphere(0.13, topm, pos=(0, body_y + 0.47, -0.12), scale=(1.35, 0.75, 0.9), seg=12, ring=8)
    if o == "apron":
        b.box(0.28, 0.5, 0.012, mat(c.get("apron", "#3f6212"), 0.8), pos=(0, body_y + 0.08, 0.19))
    if o == "turtleneck":
        b.cyl(0.085, 0.095, 0.12, topm, pos=(0, body_y + 0.48, 0))
    # etekler: önlük, palto, cüppe, elbise
    skirts = {"labcoat": (0.188, 0.245, 0.46), "coat": (0.188, 0.26, 0.6), "robe": (0.186, 0.3, 0.66), "dress": (0.184, 0.29, 0.4), "smock": (0.186, 0.24, 0.26)}
    if o in skirts:
        r0, r1, h = skirts[o]
        b.cyl(r0, r1, h, topm, pos=(0, body_y - 0.075 - h / 2, 0), scale=(1, 1, 0.82), seg=24, caps=False)
    # boyun, baş
    b.cyl(0.065, 0.075, 0.1, skin, pos=(0, body_y + 0.47, 0))
    hy = body_y + 0.72
    b.sphere(0.25, skin, pos=(0, hy, 0), seg=24, ring=16)
    for x in (0.245, -0.245):
        b.sphere(0.055, skin, pos=(x, hy - 0.01, 0), scale=(0.5, 1, 0.75), seg=10, ring=8)
    for x in (0.088, -0.088):
        b.sphere(0.03, mat("#1a1716", 0.2), pos=(x, hy - 0.008, 0.23), scale=(0.8, 1.12, 0.5), seg=10, ring=8)
    b.sphere(0.022, skin, pos=(0, hy - 0.05, 0.25), seg=8, ring=6)
    # saç (başın üstünü saran kapak) ve stil eklentileri
    style = c.get("style", "short")
    if c.get("hat") != "beanie":
        b.sphere(0.266 if style != "buzz" else 0.258, hair, pos=(0, hy + 0.035, -0.03), scale=(1, 0.82, 1), seg=20, ring=12)
    if style in ("long",):
        b.sphere(0.2, hair, pos=(0, hy - 0.12, -0.11), scale=(1.18, 1.4, 0.6), seg=14, ring=10)
    if style == "bun":
        b.sphere(0.11, hair, pos=(0, hy + 0.24, -0.1), seg=12, ring=8)
    if style == "ponytail":
        b.sphere(0.08, hair, pos=(0, hy - 0.06, -0.3), scale=(1, 2.2, 1), seg=10, ring=8)
    if style == "curly":
        rnd = random.Random(7)
        for i in range(26):
            yv = 1 - i / 25 * 1.0
            rr = math.sqrt(max(0, 1 - yv * yv))
            a = i * 2.39996
            x, z = math.cos(a) * rr, math.sin(a) * rr
            if z > 0.55 and yv < 0.55:
                continue
            b.sphere(0.065, hair, pos=(x * 0.28, hy + yv * 0.28 + 0.02, z * 0.28 - 0.01), seg=8, ring=6)
    if c.get("beard"):
        b.sphere(0.24, hair, pos=(0, hy - 0.08, 0.03), scale=(1, 0.6, 0.9), seg=16, ring=10)
    if c.get("glasses"):
        for x in (0.088, -0.088):
            b.torus(0.055, 0.009, mat("#1b1c20", 0.3, 0.4), pos=(x, hy + 0.005, 0.262), seg=16, tube=6)
    # şapkalar
    hat = c.get("hat")
    hc = mat(c.get("hatColor", "#7f1d1d"), 0.8)
    if hat == "beret":
        b.sphere(0.24, hc, pos=(0.03, hy + 0.2, -0.01), scale=(1, 0.32, 1), rot=(0, 0, -0.25), seg=16, ring=10)
    elif hat == "visor":
        b.torus(0.245, 0.022, hc, pos=(0, hy + 0.12, 0), rot=(math.pi / 2, 0, 0), seg=24, tube=6)
        b.cyl(0.2, 0.2, 0.015, hc, pos=(0, hy + 0.11, 0.27), scale=(1, 1, 0.55), seg=16)
    elif hat == "straw":
        b.cyl(0.44, 0.44, 0.015, mat("#e3c77a", 0.8), pos=(0, hy + 0.15, 0), seg=24)
        b.cyl(0.2, 0.24, 0.16, mat("#d9b85f", 0.8), pos=(0, hy + 0.23, 0), seg=18)
    elif hat == "beanie":
        b.sphere(0.262, hc, pos=(0, hy + 0.04, 0), scale=(1, 0.9, 1), seg=18, ring=10)
    # kollar ve bacaklar
    sleeve = mat(shirt, 0.8) if o == "vest" else topm
    for x, side in ((0.255, "L"), (-0.255, "R")):
        sl = skin if (o == "robe" and side == "R") else sleeve
        fa = sleeve if (o in LONG and not (o == "robe")) else skin
        b.cyl(0.068, 0.068, 0.2, sl, pos=(x, body_y + 0.26, 0))
        b.cyl(0.06, 0.06, 0.26, fa, pos=(x, body_y + 0.08, 0))
        b.sphere(0.066, skin, pos=(x, body_y - 0.07, 0), seg=10, ring=8)
    for x in (0.1, -0.1):
        b.cyl(0.088, 0.088, 0.5, pants, pos=(x, body_y - 0.44, 0))
        b.sphere(0.1, shoes, pos=(x, body_y - 0.74, 0.05), scale=(0.95, 0.6, 1.55), seg=12, ring=8)
    # rozet
    b.cyl(0.022, 0.022, 0.01, mat("#e0b44a", 0.3, 0.8), pos=(0.1, body_y + 0.33, 0.185), rot=(math.pi / 2, 0, 0), seg=12)
    return b.mesh("Figür " + c.get("name", c["id"]))


def build_crew(D, origin=Vector((0, -150, 0))):
    col = collection("Paws in Control — Kadro")
    crew = D["crew"]
    per = math.ceil(len(crew) / 2)
    for i, c in enumerate(crew):
        row, k = divmod(i, per)
        x = origin.x + (k - (per - 1) / 2) * 1.3
        y = origin.y + row * 2.6
        place(figure_mesh(c), c.get("name", c["id"]), col, at=(x, y, 0))
        text(c.get("name", c["id"]), col, (x, y - 0.45, 2.05), size=0.13)
        text(c.get("role", ""), col, (x, y - 0.45, 1.88), size=0.09, color="#6b7280")
    return col


# --------------------------------------------------------------------------------------------
# dışa aktarma ve önizleme
# --------------------------------------------------------------------------------------------
def only(cols):
    """Yalnızca verilen koleksiyonları seç (dışa aktarma için)."""
    for ob in bpy.context.scene.objects:
        try:
            ob.select_set(False)
        except Exception:
            pass
    sel = []
    for col in cols:
        for ob in col.all_objects:
            try:
                ob.select_set(True)
                sel.append(ob)
            except Exception:
                pass
    return sel


def export_glb(path, cols):
    only(cols)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(path), export_format="GLB", use_selection=True)
    print("[Paws in Control] GLB kaydedildi:", path)


def export_stl(path, maket_col, cap_mm=200.0):
    """Maketi tek parça yapıp çapı cap_mm olacak şekilde STL'e yazar (baskı için)."""
    obs = [o for o in maket_col.all_objects if o.type == "MESH"]
    # örnekleri gerçek meshe çevirip birleştir
    for o in bpy.context.scene.objects:
        o.select_set(False)
    dup = []
    for o in obs:
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.scene.collection.objects.link(c)
        dup.append(c)
    bpy.context.view_layer.objects.active = dup[0]
    for o in dup:
        o.select_set(True)
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    s = cap_mm / (2 * (D_R + 1.4))
    joined.scale = (s, s, s)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    path = os.path.abspath(path)
    if hasattr(bpy.ops.wm, "stl_export"):
        bpy.ops.wm.stl_export(filepath=path, export_selected_objects=True)
    else:
        bpy.ops.export_mesh.stl(filepath=path, use_selection=True)
    bpy.data.objects.remove(joined, do_unlink=True)
    print("[Paws in Control] STL kaydedildi:", path, f"(çap ≈ {cap_mm:.0f} mm)")


def render_preview(path, target=(0, 0, 0), dist=190):
    sc = bpy.context.scene
    cam_data = bpy.data.cameras.new("Paws in Control kamera")
    cam_data.lens = 50
    cam = bpy.data.objects.new("Paws in Control kamera", cam_data)
    sc.collection.objects.link(cam)
    t = Vector(target)
    cam.location = t + Vector((dist * 0.35, -dist * 0.75, dist * 0.6))
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = cam
    sun_data = bpy.data.lights.new("Paws in Control güneş", type="SUN")
    sun_data.energy = 3.5
    sun = bpy.data.objects.new("Paws in Control güneş", sun_data)
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(35))
    sc.collection.objects.link(sun)
    if sc.world is None:
        sc.world = bpy.data.worlds.new("Dünya")
    sc.world.color = (0.62, 0.75, 0.92)
    try:
        sc.world.use_nodes = True
        bg = sc.world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs[0].default_value = (0.62, 0.75, 0.92, 1)
            bg.inputs[1].default_value = 0.8
    except Exception:
        pass
    sc.render.engine = "CYCLES"
    try:
        sc.cycles.samples = 48
        sc.cycles.use_denoising = False
        sc.cycles.device = "CPU"
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    sc.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)
    print("[Paws in Control] önizleme:", path)


# --------------------------------------------------------------------------------------------
# çalıştır
# --------------------------------------------------------------------------------------------
def main():
    global D_R
    D = DATA
    D_R = D["R"]
    want = {k for k in ("--maket", "--agaclar", "--kadro") if k in ARGV}
    if not want:
        want = {"--maket", "--agaclar", "--kadro"}
    # varsayılan başlangıç sahnesi (küp, ışık, kamera) ise temizle; kullanıcının kendi sahnesine dokunma
    names = sorted(o.name for o in bpy.data.objects)
    if names and set(names) <= {"Cube", "Light", "Camera"}:
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    stl = opt("--stl")
    made = []
    maket = None
    if "--maket" in want:
        maket = build_maket(D, thick=bool(stl))
        made.append(maket)
    if "--agaclar" in want:
        made.append(build_tree_set())
    if "--kadro" in want:
        made.append(build_crew(D))
    print("[Paws in Control] kuruldu:", ", ".join(c.name for c in made))
    if opt("--glb"):
        export_glb(opt("--glb"), made)
    if stl and maket:
        export_stl(stl, maket, float(opt("--cap", 200)))
    if opt("--blend"):
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt("--blend")))
    if opt("--render"):
        target = (0, 0, 0) if maket else ((0, -150, 1) if "--kadro" in want else (0, -120, 2))
        render_preview(opt("--render"), target=target, dist=190 if maket else 16)


D_R = 92.4


# --------------------------------------------------------------------------------------------
# OFİS VERİSİ — 3D ofisin yerleşiminden üretildi (odalar, duvarlar, masalar, ağaçlar, kadro)
# --------------------------------------------------------------------------------------------
DATA = json.loads(r"""{"W":140,"R":92.4,"rooms":[{"id":"cumhurbaskani","name":"Makam Odası","kind":"makam","x":[-4.5,4.5],"z":[-64.5,-55.5],"color":"#8b5a35"},{"id":"skill-1","name":"Skill aranıyor","kind":"skill","x":[-34.5,-25.5],"z":[-49.5,-40.5],"color":"#717272"},{"id":"proje","name":"Proje","kind":"project","x":[-19.5,-10.5],"z":[-49.5,-40.5],"color":"#596e6e"},{"id":"manager","name":"Yönetici","kind":"manager","x":[-4.5,4.5],"z":[-49.5,-40.5],"color":"#645d55"},{"id":"ik","name":"İK","kind":"hr","x":[10.5,19.5],"z":[-49.5,-40.5],"color":"#796d5c"},{"id":"skill-2","name":"Skill aranıyor","kind":"skill","x":[25.5,34.5],"z":[-49.5,-40.5],"color":"#717272"},{"id":"huzur-muhafizi","name":"Sunucu Odası","kind":"server","x":[-49.5,-40.5],"z":[-34.5,-25.5],"color":"#2b2f36"},{"id":"avukat","name":"Hukuk","kind":"law","x":[-34.5,-25.5],"z":[-34.5,-25.5],"color":"#8b5a35"},{"id":"sosyal-medya","name":"Sosyal Medya","kind":"social","x":[25.5,34.5],"z":[-34.5,-25.5],"color":"#7f6c78"},{"id":"yenileyici","name":"Aydınlanma Odası","kind":"light","x":[40.5,49.5],"z":[-34.5,-25.5],"color":"#e3d3a4"},{"id":"junior-it","name":"Head of IT (2. masa)","kind":"research","x":[-49.5,-40.5],"z":[-19.5,-10.5],"color":"#5f6670"},{"id":"it","name":"Head of IT","kind":"it","x":[-34.5,-25.5],"z":[-19.5,-10.5],"color":"#2b2f36"},{"id":"sanatci","name":"Atölye","kind":"art","x":[25.5,34.5],"z":[-19.5,-10.5],"color":"#e5e7eb"},{"id":"gamer","name":"Oyun odası","kind":"gamer","x":[40.5,49.5],"z":[-19.5,-10.5],"color":"#1e1b4b"},{"id":"crisis","name":"Kriz odası","kind":"crisis","x":[-64.5,-55.5],"z":[-4.5,4.5],"color":"#2b2f36"},{"id":"denetim","name":"Güvenlik Merkezi","kind":"audit","x":[-49.5,-40.5],"z":[-4.5,4.5],"color":"#1e293b"},{"id":"batman","name":"Güvenlik Merkezi","kind":"batman","x":[-34.5,-25.5],"z":[-4.5,4.5],"color":"#2b2f36"},{"id":"joker","name":"Kedi Köşesi","kind":"joker","x":[25.5,34.5],"z":[-4.5,4.5],"color":"#efe7f7"},{"id":"arge","name":"Garaj / Portal","kind":"garage","x":[40.5,49.5],"z":[-4.5,4.5],"color":"#9ca3af"},{"id":"arge-yardimci","name":"Garaj / Portal","kind":"portal","x":[55.5,64.5],"z":[-4.5,4.5],"color":"#9ca3af"},{"id":"muhasebe","name":"Muhasebe","kind":"accounting","x":[-49.5,-40.5],"z":[10.5,19.5],"color":"#565f68"},{"id":"guvenlik","name":"Arka Güvenlik","kind":"soc","x":[-34.5,-25.5],"z":[10.5,19.5],"color":"#1e293b"},{"id":"bahcivan","name":"Sera","kind":"greenhouse","x":[25.5,34.5],"z":[10.5,19.5],"color":"#6b4a32"},{"id":"egitmen","name":"Sınıf","kind":"classroom","x":[40.5,49.5],"z":[10.5,19.5],"color":"#b9d3e6"},{"id":"skill-3","name":"Skill aranıyor","kind":"skill","x":[-49.5,-40.5],"z":[25.5,34.5],"color":"#717272"},{"id":"kripto","name":"Kripto","kind":"trading","x":[-34.5,-25.5],"z":[25.5,34.5],"color":"#1f3b2d"},{"id":"terapist","name":"Terapi","kind":"therapy","x":[25.5,34.5],"z":[25.5,34.5],"color":"#e9c9b8"},{"id":"parti","name":"Parti Odası","kind":"party","x":[40.5,49.5],"z":[25.5,34.5],"color":"#5b21b6"},{"id":"balcony","name":"Balkon","kind":"balcony","x":[-34.5,-25.5],"z":[40.5,49.5],"color":"#9b6b43"},{"id":"kapi","name":"Lobi (kapı)","kind":"guard","x":[-19.5,-10.5],"z":[40.5,49.5],"color":"#cbd5e1"},{"id":"lobby","name":"Lobi","kind":"lobby","x":[-4.5,4.5],"z":[40.5,49.5],"color":"#ece7dc"},{"id":"psikanalist","name":"Divan Odası","kind":"divan","x":[10.5,19.5],"z":[40.5,49.5],"color":"#8b5a35"},{"id":"moral","name":"Moral Odası","kind":"morale","x":[25.5,34.5],"z":[40.5,49.5],"color":"#cfe3c6"},{"id":"arsivci","name":"Arşiv","kind":"archive","x":[-19.5,19.5],"z":[-34.5,-25.5],"color":"#cfc6b4"},{"id":"canteen","name":"Kantin","kind":"canteen","x":[-19.5,19.5],"z":[25.5,34.5],"color":"#e7e2d8"},{"id":"garden","name":"Yin-yang bahçesi","kind":"courtyard","x":[-19.5,19.5],"z":[-19.5,19.5],"color":"#7cb86a"},{"id":"foyer","name":"Giriş holü","kind":"foyer","x":[-4.5,4.5],"z":[55.5,64.5],"color":"#ece7dc"}],"walls":[{"d":"h","a":-9.5,"b":-0.5,"at":-69.5,"k":"outer","dark":true},{"d":"h","a":0.5,"b":9.5,"at":-69.5,"k":"outer","dark":true},{"d":"h","a":-5.5,"b":-0.5,"at":-65.5,"k":"glass","dark":true},{"d":"h","a":0.5,"b":5.5,"at":-65.5,"k":"glass","dark":true},{"d":"h","a":-39.5,"b":-9.5,"at":-54.5,"k":"outer","dark":true},{"d":"h","a":-5.5,"b":-1.5,"at":-54.5,"k":"glass","dark":true},{"d":"h","a":1.5,"b":5.5,"at":-54.5,"k":"glass","dark":true},{"d":"h","a":9.5,"b":39.5,"at":-54.5,"k":"outer","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":-50.5,"k":"glass","dark":true},{"d":"h","a":-20.5,"b":-9.5,"at":-50.5,"k":"glass","dark":true},{"d":"h","a":-5.5,"b":-0.5,"at":-50.5,"k":"glass","dark":true},{"d":"h","a":0.5,"b":5.5,"at":-50.5,"k":"glass","dark":true},{"d":"h","a":9.5,"b":20.5,"at":-50.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":35.5,"at":-50.5,"k":"glass","dark":true},{"d":"h","a":-54.5,"b":-39.5,"at":-39.5,"k":"outer","dark":true},{"d":"h","a":-35.5,"b":-31.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":-28.5,"b":-24.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":-20.5,"b":-16.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":-13.5,"b":-9.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":-5.5,"b":-1.5,"at":-39.5,"k":"glass","dark":false},{"d":"h","a":1.5,"b":5.5,"at":-39.5,"k":"glass","dark":false},{"d":"h","a":9.5,"b":13.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":16.5,"b":20.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":28.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":31.5,"b":35.5,"at":-39.5,"k":"glass","dark":true},{"d":"h","a":39.5,"b":54.5,"at":-39.5,"k":"outer","dark":false},{"d":"h","a":-50.5,"b":-39.5,"at":-35.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":-35.5,"k":"glass","dark":true},{"d":"h","a":-20.5,"b":-0.5,"at":-35.5,"k":"stone","dark":true},{"d":"h","a":0.5,"b":20.5,"at":-35.5,"k":"stone","dark":true},{"d":"h","a":24.5,"b":35.5,"at":-35.5,"k":"glass","dark":true},{"d":"h","a":39.5,"b":50.5,"at":-35.5,"k":"glass","dark":false},{"d":"h","a":-50.5,"b":-46.5,"at":-24.5,"k":"glass","dark":true},{"d":"h","a":-43.5,"b":-39.5,"at":-24.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-31.5,"at":-24.5,"k":"glass","dark":true},{"d":"h","a":-28.5,"b":-24.5,"at":-24.5,"k":"glass","dark":true},{"d":"h","a":-20.5,"b":-1.5,"at":-24.5,"k":"stone","dark":true},{"d":"h","a":1.5,"b":20.5,"at":-24.5,"k":"stone","dark":true},{"d":"h","a":24.5,"b":28.5,"at":-24.5,"k":"glass","dark":true},{"d":"h","a":31.5,"b":35.5,"at":-24.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":43.5,"at":-24.5,"k":"glass","dark":false},{"d":"h","a":46.5,"b":50.5,"at":-24.5,"k":"glass","dark":false},{"d":"h","a":-50.5,"b":-39.5,"at":-20.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":-20.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":35.5,"at":-20.5,"k":"glass","dark":true},{"d":"h","a":39.5,"b":50.5,"at":-20.5,"k":"glass","dark":false},{"d":"h","a":-69.5,"b":-54.5,"at":-9.5,"k":"outer","dark":true},{"d":"h","a":-50.5,"b":-46.5,"at":-9.5,"k":"glass","dark":true},{"d":"h","a":-43.5,"b":-39.5,"at":-9.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-31.5,"at":-9.5,"k":"glass","dark":true},{"d":"h","a":-28.5,"b":-24.5,"at":-9.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":28.5,"at":-9.5,"k":"glass","dark":false},{"d":"h","a":31.5,"b":35.5,"at":-9.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":43.5,"at":-9.5,"k":"glass","dark":false},{"d":"h","a":46.5,"b":50.5,"at":-9.5,"k":"glass","dark":false},{"d":"h","a":54.5,"b":69.5,"at":-9.5,"k":"outer","dark":false},{"d":"h","a":-65.5,"b":-54.5,"at":-5.5,"k":"glass","dark":true},{"d":"h","a":-50.5,"b":-39.5,"at":-5.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":-5.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":35.5,"at":-5.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":50.5,"at":-5.5,"k":"glass","dark":false},{"d":"h","a":54.5,"b":65.5,"at":-5.5,"k":"glass","dark":false},{"d":"h","a":-65.5,"b":-61.5,"at":5.5,"k":"glass","dark":true},{"d":"h","a":-58.5,"b":-54.5,"at":5.5,"k":"glass","dark":true},{"d":"h","a":-50.5,"b":-46.5,"at":5.5,"k":"glass","dark":true},{"d":"h","a":-43.5,"b":-39.5,"at":5.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":5.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":35.5,"at":5.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":43.5,"at":5.5,"k":"glass","dark":false},{"d":"h","a":46.5,"b":50.5,"at":5.5,"k":"glass","dark":false},{"d":"h","a":54.5,"b":58.5,"at":5.5,"k":"glass","dark":false},{"d":"h","a":61.5,"b":65.5,"at":5.5,"k":"glass","dark":false},{"d":"h","a":-69.5,"b":-54.5,"at":9.5,"k":"outer","dark":true},{"d":"h","a":-50.5,"b":-39.5,"at":9.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":9.5,"k":"glass","dark":true},{"d":"h","a":24.5,"b":35.5,"at":9.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":50.5,"at":9.5,"k":"glass","dark":false},{"d":"h","a":54.5,"b":69.5,"at":9.5,"k":"outer","dark":false},{"d":"h","a":-50.5,"b":-46.5,"at":20.5,"k":"glass","dark":true},{"d":"h","a":-43.5,"b":-39.5,"at":20.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-31.5,"at":20.5,"k":"glass","dark":true},{"d":"h","a":-28.5,"b":-24.5,"at":20.5,"k":"glass","dark":false},{"d":"h","a":24.5,"b":28.5,"at":20.5,"k":"glass","dark":false},{"d":"h","a":31.5,"b":35.5,"at":20.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":43.5,"at":20.5,"k":"glass","dark":false},{"d":"h","a":46.5,"b":50.5,"at":20.5,"k":"glass","dark":false},{"d":"h","a":-50.5,"b":-39.5,"at":24.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-24.5,"at":24.5,"k":"glass","dark":false},{"d":"h","a":-20.5,"b":-1.5,"at":24.5,"k":"glass","dark":false},{"d":"h","a":1.5,"b":20.5,"at":24.5,"k":"glass","dark":false},{"d":"h","a":24.5,"b":35.5,"at":24.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":50.5,"at":24.5,"k":"glass","dark":false},{"d":"h","a":-50.5,"b":-46.5,"at":35.5,"k":"glass","dark":true},{"d":"h","a":-43.5,"b":-39.5,"at":35.5,"k":"glass","dark":true},{"d":"h","a":-35.5,"b":-31.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":-28.5,"b":-24.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":-20.5,"b":-1.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":1.5,"b":20.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":24.5,"b":28.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":31.5,"b":35.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":43.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":46.5,"b":50.5,"at":35.5,"k":"glass","dark":false},{"d":"h","a":-54.5,"b":-40.5,"at":39.5,"k":"outer","dark":true},{"d":"h","a":-20.5,"b":-9.5,"at":39.5,"k":"glass","dark":false},{"d":"h","a":-5.5,"b":-0.5,"at":39.5,"k":"glass","dark":true},{"d":"h","a":0.5,"b":5.5,"at":39.5,"k":"glass","dark":true},{"d":"h","a":9.5,"b":20.5,"at":39.5,"k":"glass","dark":false},{"d":"h","a":24.5,"b":35.5,"at":39.5,"k":"glass","dark":false},{"d":"h","a":39.5,"b":54.5,"at":39.5,"k":"outer","dark":false},{"d":"h","a":-20.5,"b":-16.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":-13.5,"b":-9.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":-5.5,"b":-1.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":1.5,"b":5.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":9.5,"b":13.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":16.5,"b":20.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":24.5,"b":28.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":31.5,"b":35.5,"at":50.5,"k":"glass","dark":false},{"d":"h","a":-39.5,"b":-20.5,"at":54.5,"k":"rail","dark":true},{"d":"h","a":-19.5,"b":-9.5,"at":54.5,"k":"outer","dark":false},{"d":"h","a":9.5,"b":39.5,"at":54.5,"k":"outer","dark":false},{"d":"h","a":-9.5,"b":-1.5,"at":69.5,"k":"outer","dark":false},{"d":"h","a":1.5,"b":9.5,"at":69.5,"k":"outer","dark":false},{"d":"v","a":-9.5,"b":-0.5,"at":-69.5,"k":"outer","dark":true},{"d":"v","a":0.5,"b":9.5,"at":-69.5,"k":"outer","dark":true},{"d":"v","a":-5.5,"b":-0.5,"at":-65.5,"k":"glass","dark":true},{"d":"v","a":0.5,"b":5.5,"at":-65.5,"k":"glass","dark":true},{"d":"v","a":-39.5,"b":-9.5,"at":-54.5,"k":"outer","dark":true},{"d":"v","a":-5.5,"b":-0.5,"at":-54.5,"k":"glass","dark":true},{"d":"v","a":0.5,"b":5.5,"at":-54.5,"k":"glass","dark":true},{"d":"v","a":9.5,"b":39.5,"at":-54.5,"k":"outer","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":-50.5,"k":"glass","dark":true},{"d":"v","a":-20.5,"b":-9.5,"at":-50.5,"k":"glass","dark":true},{"d":"v","a":-5.5,"b":-0.5,"at":-50.5,"k":"glass","dark":true},{"d":"v","a":0.5,"b":5.5,"at":-50.5,"k":"glass","dark":true},{"d":"v","a":9.5,"b":20.5,"at":-50.5,"k":"glass","dark":true},{"d":"v","a":24.5,"b":35.5,"at":-50.5,"k":"glass","dark":true},{"d":"v","a":-54.5,"b":-39.5,"at":-39.5,"k":"outer","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":-39.5,"k":"glass","dark":true},{"d":"v","a":-20.5,"b":-9.5,"at":-39.5,"k":"glass","dark":true},{"d":"v","a":-5.5,"b":-0.5,"at":-39.5,"k":"glass","dark":true},{"d":"v","a":0.5,"b":5.5,"at":-39.5,"k":"glass","dark":true},{"d":"v","a":9.5,"b":20.5,"at":-39.5,"k":"glass","dark":true},{"d":"v","a":24.5,"b":35.5,"at":-39.5,"k":"glass","dark":true},{"d":"v","a":39.5,"b":54.5,"at":-39.5,"k":"rail","dark":true},{"d":"v","a":-50.5,"b":-39.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":-20.5,"b":-9.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":-5.5,"b":-0.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":0.5,"b":5.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":9.5,"b":20.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":24.5,"b":35.5,"at":-35.5,"k":"glass","dark":true},{"d":"v","a":-50.5,"b":-39.5,"at":-24.5,"k":"glass","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":-24.5,"k":"glass","dark":true},{"d":"v","a":-20.5,"b":-9.5,"at":-24.5,"k":"glass","dark":true},{"d":"v","a":-5.5,"b":-1.5,"at":-24.5,"k":"glass","dark":true},{"d":"v","a":1.5,"b":5.5,"at":-24.5,"k":"glass","dark":true},{"d":"v","a":9.5,"b":20.5,"at":-24.5,"k":"glass","dark":false},{"d":"v","a":24.5,"b":35.5,"at":-24.5,"k":"glass","dark":false},{"d":"v","a":-50.5,"b":-39.5,"at":-20.5,"k":"glass","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":-20.5,"k":"stone","dark":true},{"d":"v","a":24.5,"b":35.5,"at":-20.5,"k":"glass","dark":false},{"d":"v","a":39.5,"b":50.5,"at":-20.5,"k":"glass","dark":false},{"d":"v","a":-69.5,"b":-54.5,"at":-9.5,"k":"outer","dark":true},{"d":"v","a":-50.5,"b":-39.5,"at":-9.5,"k":"glass","dark":true},{"d":"v","a":39.5,"b":50.5,"at":-9.5,"k":"glass","dark":false},{"d":"v","a":54.5,"b":69.5,"at":-9.5,"k":"outer","dark":false},{"d":"v","a":-65.5,"b":-54.5,"at":-5.5,"k":"glass","dark":true},{"d":"v","a":-50.5,"b":-39.5,"at":-5.5,"k":"glass","dark":true},{"d":"v","a":39.5,"b":50.5,"at":-5.5,"k":"glass","dark":false},{"d":"v","a":-65.5,"b":-54.5,"at":5.5,"k":"glass","dark":true},{"d":"v","a":-50.5,"b":-39.5,"at":5.5,"k":"glass","dark":true},{"d":"v","a":39.5,"b":50.5,"at":5.5,"k":"glass","dark":false},{"d":"v","a":-69.5,"b":-54.5,"at":9.5,"k":"outer","dark":true},{"d":"v","a":-50.5,"b":-39.5,"at":9.5,"k":"glass","dark":true},{"d":"v","a":39.5,"b":50.5,"at":9.5,"k":"glass","dark":false},{"d":"v","a":54.5,"b":69.5,"at":9.5,"k":"outer","dark":false},{"d":"v","a":-50.5,"b":-39.5,"at":20.5,"k":"glass","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":20.5,"k":"stone","dark":true},{"d":"v","a":24.5,"b":35.5,"at":20.5,"k":"glass","dark":false},{"d":"v","a":39.5,"b":50.5,"at":20.5,"k":"glass","dark":false},{"d":"v","a":-50.5,"b":-39.5,"at":24.5,"k":"glass","dark":true},{"d":"v","a":-35.5,"b":-24.5,"at":24.5,"k":"glass","dark":true},{"d":"v","a":-20.5,"b":-9.5,"at":24.5,"k":"glass","dark":true},{"d":"v","a":-5.5,"b":-1.5,"at":24.5,"k":"glass","dark":false},{"d":"v","a":1.5,"b":5.5,"at":24.5,"k":"glass","dark":false},{"d":"v","a":9.5,"b":20.5,"at":24.5,"k":"glass","dark":false},{"d":"v","a":24.5,"b":35.5,"at":24.5,"k":"glass","dark":false},{"d":"v","a":39.5,"b":50.5,"at":24.5,"k":"glass","dark":false},{"d":"v","a":-50.5,"b":-39.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":-35.5,"b":-24.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":-20.5,"b":-9.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":-5.5,"b":-0.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":0.5,"b":5.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":9.5,"b":20.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":24.5,"b":35.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":39.5,"b":50.5,"at":35.5,"k":"glass","dark":false},{"d":"v","a":-54.5,"b":-39.5,"at":39.5,"k":"outer","dark":false},{"d":"v","a":-35.5,"b":-24.5,"at":39.5,"k":"glass","dark":false},{"d":"v","a":-20.5,"b":-9.5,"at":39.5,"k":"glass","dark":false},{"d":"v","a":-5.5,"b":-0.5,"at":39.5,"k":"glass","dark":false},{"d":"v","a":0.5,"b":5.5,"at":39.5,"k":"glass","dark":false},{"d":"v","a":9.5,"b":20.5,"at":39.5,"k":"glass","dark":false},{"d":"v","a":24.5,"b":35.5,"at":39.5,"k":"glass","dark":false},{"d":"v","a":39.5,"b":54.5,"at":39.5,"k":"outer","dark":false},{"d":"v","a":-35.5,"b":-24.5,"at":50.5,"k":"glass","dark":false},{"d":"v","a":-20.5,"b":-9.5,"at":50.5,"k":"glass","dark":false},{"d":"v","a":-5.5,"b":-0.5,"at":50.5,"k":"glass","dark":false},{"d":"v","a":0.5,"b":5.5,"at":50.5,"k":"glass","dark":false},{"d":"v","a":9.5,"b":20.5,"at":50.5,"k":"glass","dark":false},{"d":"v","a":24.5,"b":35.5,"at":50.5,"k":"glass","dark":false},{"d":"v","a":-39.5,"b":-9.5,"at":54.5,"k":"outer","dark":false},{"d":"v","a":-5.5,"b":-0.5,"at":54.5,"k":"glass","dark":false},{"d":"v","a":0.5,"b":5.5,"at":54.5,"k":"glass","dark":false},{"d":"v","a":9.5,"b":39.5,"at":54.5,"k":"outer","dark":false},{"d":"v","a":-5.5,"b":-0.5,"at":65.5,"k":"glass","dark":false},{"d":"v","a":0.5,"b":5.5,"at":65.5,"k":"glass","dark":false},{"d":"v","a":-9.5,"b":-0.5,"at":69.5,"k":"outer","dark":false},{"d":"v","a":0.5,"b":9.5,"at":69.5,"k":"outer","dark":false}],"desks":[{"id":"cumhurbaskani","x":-0.5,"z":-60.5,"rot":3.14},{"id":"proje","x":-17.5,"z":-46.5,"rot":0},{"id":"manager","x":-0.5,"z":-46.5,"rot":0},{"id":"ik","x":12.5,"z":-47.5,"rot":0},{"id":"huzur-muhafizi","x":-47.5,"z":-28.5,"rot":0},{"id":"avukat","x":-31.5,"z":-31.5,"rot":0},{"id":"sosyal-medya","x":27.5,"z":-31.5,"rot":0},{"id":"yenileyici","x":44.5,"z":-31.5,"rot":0},{"id":"junior-it","x":-46.5,"z":-16.5,"rot":0},{"id":"it","x":-29.5,"z":-15.5,"rot":0},{"id":"sanatci","x":27.5,"z":-15.5,"rot":0},{"id":"gamer","x":42.5,"z":-17.5,"rot":0},{"id":"denetim","x":-45.5,"z":-0.5,"rot":0},{"id":"batman","x":-30.5,"z":-0.5,"rot":0},{"id":"joker","x":30.5,"z":-1.5,"rot":0},{"id":"arge","x":42.5,"z":-1.5,"rot":0},{"id":"arge-yardimci","x":57.5,"z":-1.5,"rot":0},{"id":"muhasebe","x":-47.5,"z":13.5,"rot":0},{"id":"guvenlik","x":-30.5,"z":13.5,"rot":0},{"id":"bahcivan","x":27.5,"z":12.5,"rot":0},{"id":"egitmen","x":44.5,"z":12.5,"rot":3.14},{"id":"kripto","x":-30.5,"z":29.5,"rot":0},{"id":"terapist","x":27.5,"z":29.5,"rot":-1.57},{"id":"parti","x":42.5,"z":28.5,"rot":0},{"id":"kapi","x":-15.5,"z":44.5,"rot":0},{"id":"psikanalist","x":13.5,"z":44.5,"rot":-1.57},{"id":"moral","x":29.5,"z":43.5,"rot":0},{"id":"sekreter","x":-0.5,"z":44.5,"rot":3.14},{"id":"arsivci","x":-0.5,"z":-31.5,"rot":3.14}],"inside":[[-8.5,8.5,-68.5],[-8.5,8.5,-67.5],[-8.5,8.5,-66.5],[-8.5,8.5,-65.5],[-8.5,8.5,-64.5],[-8.5,8.5,-63.5],[-8.5,8.5,-62.5],[-8.5,8.5,-61.5],[-8.5,8.5,-60.5],[-8.5,8.5,-59.5],[-8.5,8.5,-58.5],[-8.5,8.5,-57.5],[-8.5,8.5,-56.5],[-8.5,8.5,-55.5],[-8.5,8.5,-54.5],[-38.5,38.5,-53.5],[-38.5,38.5,-52.5],[-38.5,38.5,-51.5],[-38.5,38.5,-50.5],[-38.5,38.5,-49.5],[-38.5,38.5,-48.5],[-38.5,38.5,-47.5],[-38.5,38.5,-46.5],[-38.5,38.5,-45.5],[-38.5,38.5,-44.5],[-38.5,38.5,-43.5],[-38.5,38.5,-42.5],[-38.5,38.5,-41.5],[-38.5,38.5,-40.5],[-38.5,38.5,-39.5],[-53.5,53.5,-38.5],[-53.5,53.5,-37.5],[-53.5,53.5,-36.5],[-53.5,53.5,-35.5],[-53.5,53.5,-34.5],[-53.5,53.5,-33.5],[-53.5,53.5,-32.5],[-53.5,53.5,-31.5],[-53.5,53.5,-30.5],[-53.5,53.5,-29.5],[-53.5,53.5,-28.5],[-53.5,53.5,-27.5],[-53.5,53.5,-26.5],[-53.5,53.5,-25.5],[-53.5,53.5,-24.5],[-53.5,53.5,-23.5],[-53.5,53.5,-22.5],[-53.5,53.5,-21.5],[-53.5,53.5,-20.5],[-53.5,53.5,-19.5],[-53.5,53.5,-18.5],[-53.5,53.5,-17.5],[-53.5,53.5,-16.5],[-53.5,53.5,-15.5],[-53.5,53.5,-14.5],[-53.5,53.5,-13.5],[-53.5,53.5,-12.5],[-53.5,53.5,-11.5],[-53.5,53.5,-10.5],[-53.5,53.5,-9.5],[-68.5,68.5,-8.5],[-68.5,68.5,-7.5],[-68.5,68.5,-6.5],[-68.5,68.5,-5.5],[-68.5,68.5,-4.5],[-68.5,68.5,-3.5],[-68.5,68.5,-2.5],[-68.5,68.5,-1.5],[-68.5,68.5,-0.5],[-68.5,68.5,0.5],[-68.5,68.5,1.5],[-68.5,68.5,2.5],[-68.5,68.5,3.5],[-68.5,68.5,4.5],[-68.5,68.5,5.5],[-68.5,68.5,6.5],[-68.5,68.5,7.5],[-68.5,68.5,8.5],[-53.5,53.5,9.5],[-53.5,53.5,10.5],[-53.5,53.5,11.5],[-53.5,53.5,12.5],[-53.5,53.5,13.5],[-53.5,53.5,14.5],[-53.5,53.5,15.5],[-53.5,53.5,16.5],[-53.5,53.5,17.5],[-53.5,53.5,18.5],[-53.5,53.5,19.5],[-53.5,53.5,20.5],[-53.5,53.5,21.5],[-53.5,53.5,22.5],[-53.5,53.5,23.5],[-53.5,53.5,24.5],[-53.5,53.5,25.5],[-53.5,53.5,26.5],[-53.5,53.5,27.5],[-53.5,53.5,28.5],[-53.5,53.5,29.5],[-53.5,53.5,30.5],[-53.5,53.5,31.5],[-53.5,53.5,32.5],[-53.5,53.5,33.5],[-53.5,53.5,34.5],[-53.5,53.5,35.5],[-53.5,53.5,36.5],[-53.5,53.5,37.5],[-53.5,53.5,38.5],[-38.5,38.5,39.5],[-38.5,38.5,40.5],[-38.5,38.5,41.5],[-38.5,38.5,42.5],[-38.5,38.5,43.5],[-38.5,38.5,44.5],[-38.5,38.5,45.5],[-38.5,38.5,46.5],[-38.5,38.5,47.5],[-38.5,38.5,48.5],[-38.5,38.5,49.5],[-38.5,38.5,50.5],[-38.5,38.5,51.5],[-38.5,38.5,52.5],[-38.5,38.5,53.5],[-8.5,8.5,54.5],[-8.5,8.5,55.5],[-8.5,8.5,56.5],[-8.5,8.5,57.5],[-8.5,8.5,58.5],[-8.5,8.5,59.5],[-8.5,8.5,60.5],[-8.5,8.5,61.5],[-8.5,8.5,62.5],[-8.5,8.5,63.5],[-8.5,8.5,64.5],[-8.5,8.5,65.5],[-8.5,8.5,66.5],[-8.5,8.5,67.5],[-8.5,8.5,68.5]],"trees":[["cherry",60.45,34.91,0.95,2.49],["pine",-58.36,26.25,1.06,1.34],["pine",-62.96,-32.74,1.48,4.14],["olive",45.6,-46.11,0.92,2.33],["cherry",43.11,-55.77,0.77,5.12],["cypress",-64.26,21.69,1.01,5.69],["cherry",-31.8,-63.37,0.8,2.52],["cherry",45.68,-53.31,0.79,4.57],["palm",-13.33,69.67,0.84,3.96],["cypress",58.07,-36.76,0.77,4.34],["cypress",33.4,-62.15,0.82,2.73],["pine",25.63,-63.32,1.48,2.95],["palm",-61.7,21.81,0.9,6.12],["cherry",55.84,-42.48,0.81,5.12],["olive",69.96,12.72,0.88,2.8],["cypress",17.3,-59.26,0.93,1.05],["olive",-58.32,32.32,1.1,5.14],["olive",28.39,59.98,1.05,3.86],["olive",-25.94,64.65,1.27,5.43],["cypress",-55.64,42.86,1.06,5.46],["cherry",12.08,-59.17,1.03,3.18],["olive",-60.26,-22.09,0.95,3.94],["cherry",-13.89,-61.51,1.09,2.18],["cherry",50.22,-48.07,0.81,0.33],["olive",-47.19,50.03,1.12,2.58],["round",59.89,27.48,0.95,0.93],["olive",67.45,-21.32,1.29,3.5],["palm",42.24,42.51,0.92,0.68],["cypress",-53.68,44.83,0.83,1.71],["olive",-43.06,-52.62,0.97,0.44],["olive",-63.86,24.98,1.14,3.95],["olive",-19.73,-66.88,0.96,3.36],["olive",61.7,-31.81,1.17,5.48],["palm",57.79,22.88,0.72,4.68],["palm",-29.32,61.06,1,3.01],["pine",22.01,65.89,1.1,3.55],["cypress",-70.43,-7.23,0.81,6.09],["cypress",-16.43,-63.67,1.02,2.74],["olive",26.05,58.19,0.96,4.18],["olive",64.66,18,1.17,5],["olive",42.71,52.32,1.16,1.43],["olive",12.11,-66.77,1.02,1.97],["olive",15.34,69.51,0.89,3.87],["olive",-35.48,-59.68,1.28,3.5],["pine",57.65,31.2,1.47,1.78],["olive",15.33,61.35,0.93,4.17],["cypress",19.94,-60.21,1.05,0.15],["olive",62.12,22.89,1.16,1.02],["round",-26.71,-59.42,0.99,4.71],["pine",42.22,-44.43,1.07,1.82],["olive",-13.88,-67.09,0.91,0.89],["round",61.91,14.26,1.07,2.79],["palm",-20.05,68.03,1.03,3.43],["pine",64.19,-19.07,1.49,0.16],["cypress",-59.64,-19.54,1.1,0.64],["olive",-58.89,-17.07,0.93,2.89],["round",-60.71,-27.59,0.89,3.07],["pine",63.2,-12.93,1.55,1.41],["olive",-67.5,12.41,1.21,0.5],["olive",17.56,57.84,0.97,3.92],["cypress",-66.79,-20.01,1.01,1.18],["olive",-45.81,53.04,0.97,1.42],["cypress",58.53,12.62,0.77,3.35],["cypress",14.59,-64.09,0.98,0.78],["pine",-44.84,-47.37,1.18,1.92],["cherry",-29.08,-57.64,0.97,1.23],["pine",42.71,-49.45,1.53,6.25],["olive",-43.27,56.41,1.23,1.23],["olive",-60.09,-12.03,1.09,4.5],["olive",12.97,59.05,1.16,1.69],["cherry",-65.85,15.44,1.03,4.85],["olive",-42.07,-42.09,1.22,1.51],["palm",-50.11,48.17,0.88,4.64],["round",27.06,64.98,1.05,3.03],["olive",-47.2,43.18,1.02,1.25],["cypress",59.16,14.82,0.96,5.15],["olive",15.53,65.7,1.06,1.85],["olive",15.37,-67.54,0.92,5.13],["round",-63.14,31.37,1.02,4.74],["cypress",57.47,37.06,0.83,2.27],["olive",-13.75,-57.21,1.27,6.05],["olive",-35.42,58.26,1.23,2.91],["olive",32.37,57.54,0.89,4.31],["cherry",61.33,-23.8,0.95,2.15],["olive",-40.13,58.52,1.07,6.03],["palm",-15.54,62.83,1.04,2.81],["cherry",57.42,-17.31,0.97,0.76],["cypress",-58.75,-34.94,1.08,0.46],["palm",-19.44,63.42,0.94,3.44],["round",-45.37,46.46,0.92,4.78],["cypress",-52.76,47.65,0.84,4.43],["olive",-48.96,-43.74,1.13,5.73],["round",67.81,18.14,1.08,1.91],["cherry",57.75,-24.77,1.06,6.05],["olive",42.52,55.68,1.13,0.71],["cypress",68.2,-14.58,0.82,3.66],["round",19.08,64.35,1.02,0.58],["cypress",-57.75,-24.27,1.06,1.91],["olive",-65.91,-25.68,0.87,5.73],["round",57.59,18.65,0.99,3.13],["cypress",-20.58,-63.49,1.05,3.9],["olive",-21.51,-59.93,0.99,2.02],["round",37.7,-59.69,1.21,4.24],["pine",-29.68,64.77,1.37,5.49],["pine",63.04,-28.1,1.45,0.82],["cypress",59.17,-15.32,0.89,3.58],["cherry",65.45,13.16,0.91,5.35],["round",49.03,-51.07,1.04,3.07],["cypress",-16.79,-65.92,1.01,3.13],["cypress",-66.42,-12.78,0.96,0.15],["cherry",66.69,-24.74,0.98,3.03],["cypress",-50.75,42.64,0.78,1.32],["olive",-19.91,58.24,1.18,4.75],["palm",-58.87,12.79,1.1,4.27],["cypress",-59.2,-30.09,1.06,6.1],["cypress",-19.13,-61.67,0.96,5.72],["round",49.94,44.66,1.03,2.26],["cypress",-62.72,-22.29,0.96,2.65],["olive",-45.1,-44.12,0.93,4.24],["cypress",23.21,57.27,0.97,1.51],["palm",60.12,-19.26,0.99,2.72],["cypress",-57.84,41.37,0.8,1.33],["round",-52.69,-46.79,1.15,1.73],["olive",21.66,-65.86,1.15,0.85],["palm",65.27,25.72,1.02,0.9],["round",-53.7,-42.7,1.2,3.24],["cherry",46.81,-43.17,1.08,3.43],["palm",-63.03,16.67,0.86,3.69],["cypress",-70.26,10.86,0.96,0.86],["olive",52.15,-43.29,0.91,2.86],["pine",-12.61,63.16,1.02,0.08],["cypress",-58.86,40.13,0.83,2.9],["cypress",65.74,22.3,1.17,1.18],["round",62.06,30.53,1.28,1.57],["round",-23.94,-63.92,0.96,5.7],["cherry",-26.08,57.16,1.06,0.62],["olive",25.55,-57.2,1.09,2.17],["cherry",-43.4,50.71,1.09,0.66],["olive",29.68,57.27,0.91,0.01],["pine",32.39,-59.11,1.16,2.39],["olive",-22.36,66.59,0.86,5.57],["pine",57.65,-32.94,1.3,4.2],["olive",-15.22,68.12,0.86,2.19],["round",-11.41,-70.24,1.11,2.46],["olive",-61.3,27.42,1.07,5.5],["cypress",-28.8,58.47,1.12,0.71],["round",-58.89,16.68,1.11,1.21],["olive",-63.17,-13.02,0.92,3.54],["cypress",-60.46,-36.17,0.93,2.33],["cypress",-59.34,37.3,0.93,4.84],["cypress",-16.16,58.77,1.12,0.32],["round",-33.07,-57.02,0.93,4.81],["cypress",-65.13,-20.45,0.86,4.88],["olive",-68.17,16.79,0.94,4.73],["cypress",-57.85,-37.25,0.81,4.06],["cherry",-68.98,-17.14,1.08,4.04],["cherry",-18.97,-59.11,0.91,5.32],["cypress",-70.03,-10.26,0.84,3.07],["cypress",-39.24,-57.83,1.16,0.84],["pine",43.83,46.05,1.48,3.33],["cypress",-62.09,-16.47,0.79,5.47],["round",54.96,45.09,0.89,1.36],["cypress",-49.71,-48.96,0.95,5.91],["round",33.64,61.61,1.13,1.77],["palm",-31.51,57.58,1.04,5.46],["cypress",-67.11,23.58,1.07,6.06],["cherry",-25.32,60.15,1.16,4.55],["round",-33.17,60.7,0.94,1.75],["cherry",-48.21,-51.27,1,1.01],["round",18.38,67.53,1.04,3.98],["cherry",-57.28,-21.62,0.94,3.21],["palm",-61.69,14.62,0.75,5.48],["cypress",17.75,-68.99,0.8,1.39],["cypress",-65.2,-27.86,1.07,4.92],["cypress",-57.03,-39.02,0.98,4.7],["cypress",-52.54,42.8,0.86,1.91],["cypress",-48.63,-47.73,0.93,0.49],["pine",18.72,-63.41,1.02,5.42],["cypress",59.35,-22.3,1.1,0.05],["olive",36.39,58.28,1.01,0.53],["round",59.14,38.83,0.87,4.22],["round",-13.14,58.58,1.07,5.36],["cypress",-64.43,19.97,0.92,0.77],["cypress",66.96,-16.23,0.88,2.67],["olive",49.52,-42.41,0.95,5.88],["round",57.33,-28.37,1.22,5.51],["cypress",-68.28,-12.68,0.8,1.55],["cypress",-58.18,22.44,0.89,0.81],["cypress",-58.12,29.34,1.11,1.39],["round",29.35,-61.96,1.14,2.81],["palm",-41.31,-57.27,0.78,3.45],["cherry",48.52,47.57,0.79,1.6],["cherry",9.83,-70.09,1.01,4.48],["palm",23.55,60.87,0.77,3.02],["olive",-22.77,62.59,1.1,2.14],["round",60.36,19.17,0.91,0.97],["cypress",-65.14,-22.95,0.84,2.19],["cherry",69.94,-12.16,0.79,3.95],["cypress",-66.78,19.8,1.12,5.3],["olive",-26.16,-62.41,0.86,2.63],["olive",-16.21,-69.27,0.92,5.39],["cypress",-23.52,-66.4,1.06,4.49],["olive",-27.62,-65.65,1.05,3.93],["olive",40.69,-57.69,1.17,0.15],["cypress",-60.19,-37.69,0.86,2.61],["palm",-43.02,45.89,0.9,5.63],["olive",20.15,57.2,0.86,1.3],["palm",-60.38,30.3,0.74,3.54],["cypress",12,-62.44,1.03,0.03],["cypress",29.52,63.34,1.15,0.46],["cherry",51,42.2,0.99,3.54],["round",22.45,-58.23,0.85,5.27],["olive",70.36,7.34,0.91,1.17],["olive",-61.36,34.37,1.29,1.39],["cypress",-62.99,-20.37,1.03,1.83],["cypress",-57.44,37.85,0.96,3.51],["cypress",57.26,35.46,0.91,1.55],["pine",47.04,52.45,1.08,1.77],["palm",12.16,64.73,0.86,5.16],["cypress",-65.24,-16.21,1.17,4.1],["cypress",-57.1,39.53,0.91,3.24],["cypress",68.13,15.1,0.86,0.37],["cypress",-62.91,-28.54,0.89,3.15],["olive",53.72,-45.63,1.02,3.36],["olive",21.15,59.78,0.86,0.68],["palm",21.45,62.94,0.78,2.07],["cypress",-57.44,20.14,0.83,1.99],["cypress",-63.61,-23.8,0.8,4.69],["cypress",-63.23,-18.63,0.91,0.31],["pine",-7.47,-70.31,1.3,3.29],["round",-76.13,-48.39,1.06,1.2],["cypress",-32.35,83.15,0.94,5.77],["cypress",-67.55,-48.37,1.21,1.1],["cypress",-85.9,-20.09,1.23,3.27],["olive",-71.28,53.08,1.37,4.6],["cypress",-54.1,67.35,1.06,4.28],["cherry",36.38,81.12,0.91,2.07],["palm",-16.37,85.19,1.22,2.91],["cypress",-34.3,79.57,1.1,5.68],["pine",-83.55,19.77,1.39,3.37],["cherry",83.25,-20.12,1.03,0.87],["pine",-32.55,76.24,1.3,1.02],["round",73.58,46.75,0.98,0.18],["olive",71.54,43.13,1.3,3.19],["pine",-72.84,48.59,1.19,0.82],["round",24.59,80.61,1.08,4.84],["cypress",60.22,61.92,1.04,0.34],["round",-26.4,80.06,1.39,5.32],["olive",-44.49,-78.64,1.02,0.66],["cypress",14.7,84.78,1.23,3.25],["cypress",-65.19,-62.11,1.15,1.01],["round",-82.26,29.65,1.44,2.61],["round",-59.95,-62.66,1.18,0.88],["pine",30.04,-77.76,1.16,3.71],["cypress",61.29,-65.89,1.3,3.4],["palm",72.56,-40.94,0.94,2.7],["olive",-48.27,-75.31,1.25,3.6],["palm",-54.34,72.19,1.11,0.07],["cypress",-49.88,-69.11,0.9,3.45],["palm",-56.65,61.29,1.17,5.86],["cypress",-38.18,-76.54,1.03,5.08],["cypress",35.75,-84.23,1.29,4.26],["round",29.87,-83.77,1.04,1.27],["cypress",-62.37,-56.15,1.27,4.32],["pine",27.66,77.84,1.37,0.84],["cypress",-86.08,-7.09,0.97,0.57],["cypress",-70.65,-51.38,1.01,5.2],["cypress",85.33,-12.88,1.06,0.21],["pine",54.78,-73.38,1.67,4.93],["olive",26.7,85.99,1.32,1.31],["olive",-86.98,28.32,1.14,5.5],["cypress",-38.54,-73.59,1.23,5.78],["pine",-47.48,71.4,1.65,0.36],["pine",46.17,-71.57,1.57,4.51],["cypress",-63.7,53.95,0.96,2.9],["round",83.92,9.56,0.99,1.21],["cypress",21.88,-85.99,1.24,2.68],["round",83.24,-24.12,1.1,3.47],["cypress",-62.31,55.21,1.07,2.46],["olive",44.27,72.22,1.3,2.6],["pine",68.04,-60.11,1.59,3.95],["olive",87.04,-7.26,1.01,2.28],["palm",-13.02,85.47,0.96,3.46],["cypress",4.53,89.53,1.18,1.65],["pine",78.69,36.39,1.43,5.55],["cypress",-17.18,88.6,1.14,4.93],["cypress",77.32,40.35,0.86,3.04],["cherry",80.91,-41.73,1.08,1.18],["cypress",-81.39,-17.61,1,3.37],["pine",51.07,64.99,1.41,1.84],["round",27.31,-83.57,1.05,3.93],["cypress",-80.09,21.13,1.1,4.83],["round",-62.64,-59.95,1.03,1.12],["cypress",-87.98,6.71,0.88,2.65],["cherry",-67.15,-51.61,1.18,1.31],["round",77.28,44.23,1.07,4.55],["pine",-80.42,-40.75,1.53,6.27],["pine",89.83,-18.91,1.74,5.56],["cypress",-88.7,-21.61,1.17,1.95],["cypress",-64.48,59.71,1.14,3.93],["cypress",17.15,-84.9,1.18,3.64],["olive",7.6,87.73,1.19,4.28],["round",85.86,22.29,1.03,1.76],["cypress",-84.23,-27.99,1.19,3.52],["round",56.08,-63.3,1.03,2.68],["palm",-58.25,69.53,0.95,3.75],["round",20.57,87.73,1.36,4.39],["cypress",89.43,20.17,0.91,5.71],["pine",39.69,81.35,1.21,4.17],["pine",-60.25,65.05,1.67,3.79],["pine",72.28,-45.93,1.33,2.57],["round",-72.38,40.84,1.22,0.12],["cypress",-37.71,-81.21,1.06,2.07],["round",44.67,-77.18,1.41,0.38],["round",9.18,-91.01,0.97,2.7],["round",76.54,49.14,1.26,2.73],["cypress",82.77,-34.62,0.86,1.17],["cypress",-75.73,-44.46,1.07,4.36],["olive",-27,-84.61,1.03,0.82],["round",83.8,18.11,1.08,3.37],["olive",-56.15,-61.22,1.04,0.6],["round",-91.67,-4.83,1.03,4.98],["cypress",-71.69,56.62,1.13,4.53],["cypress",-53.87,63.83,1.02,2.47],["palm",-45.42,75.46,1.04,1.07],["cypress",8.25,91.14,0.98,5.05],["cypress",-83.6,-22.99,1.29,4.59],["round",-30.88,-76.59,1.23,0.29],["cypress",-15.62,-82.18,1.29,3.11],["cherry",63.56,66.23,1.01,4.43],["olive",-90.61,5,1.06,0.95],["cypress",67.79,56.21,1.29,3.93],["cypress",-36.73,-79.51,0.98,3.21],["pine",-81.17,14.43,1.43,5.22],["cypress",11.81,-87.57,1.26,1.81],["cherry",-13.04,-85.02,1,3.75],["cypress",-87.69,11.26,1.03,5.11],["cherry",82.39,-9.01,1.06,1.45],["round",64.08,-60,1.02,4.08],["pine",84.1,4.61,1.4,3.07],["pine",6.62,-88.07,1.55,1.14],["olive",45.9,77.72,1.09,1.85],["palm",-37.54,78.74,1.01,3.37],["cypress",-77.39,-38.59,0.89,0.53],["cypress",18.25,84.3,1.12,5.28],["cypress",-84.7,25.43,1.3,0.27],["cypress",-18.69,-80.42,1,5.24],["cypress",-56.15,-66.62,0.9,1.12],["cypress",-90.46,-15.77,0.91,4.15],["cypress",-75.62,47.32,0.92,5.58],["cypress",-84.17,-3.67,1.14,5.4],["cypress",87.66,-24.8,1.23,0.2],["pine",57.4,-59.54,1.22,0.52],["round",57.22,65.41,1.21,3.19],["cypress",-21.01,81.83,0.99,3.94],["cypress",72.3,51.85,0.96,4.25],["pine",86.24,-30.18,1.39,0.56],["pine",4.36,83.42,1.31,0.43],["cherry",23.47,-88.69,1.3,4.34],["cypress",-77.64,-27.79,1.28,5.42],["olive",90.97,-5.19,1.07,2.16],["olive",81.44,38.7,1.18,4.96],["pine",-67.22,49.02,1.58,5.95],["olive",-7.95,87.51,0.97,5.07],["olive",68.16,-51.09,1.18,3.97],["pine",69.98,48.31,1.29,4.79],["round",-76.48,40.68,1.06,5.34],["round",-79.76,36.53,1.1,3.07],["palm",-45.38,78.01,0.9,3.95],["cypress",-69.43,-56.99,1.28,5.29],["cypress",-85.2,8.75,1,0.87],["cypress",50.37,70.34,1.14,1.89],["palm",67.55,52.9,1,2.37],["cherry",80.92,-17.44,1.17,1.52],["round",81.43,42.55,1.33,2.29],["pine",-83.84,-10.26,1.2,0.87],["pine",83.44,34.82,1.6,2.04],["cypress",-25.99,83.63,1.19,0.38],["cypress",-90.93,-12.64,1.23,2.42],["cypress",-72.19,-57.08,1.22,1.22],["pine",65.25,-52.22,1.26,4.73],["pine",20.29,-81.72,1.59,5.97],["cypress",-86.81,-24.34,1.2,0.08],["cypress",-89.92,-9.31,0.94,0.61],["pine",81.06,21.31,1.54,1.02],["cypress",-68.33,-46.12,1.19,5.3],["cypress",38.3,76.59,0.89,0.81],["cherry",76.72,-35.12,1.16,4.7],["pine",-50.96,-72.73,1.25,2.88],["pine",-61.67,58.45,1.27,2.59],["cypress",-72.95,-39.45,1.16,1.46],["cypress",37.34,-76.63,1.21,5.52],["cypress",-78.31,28.76,0.86,1.16],["cypress",-83.06,-37.33,0.87,1.19],["olive",-68.88,56.8,1.09,2.92],["pine",40.18,-79.6,1.17,0.93],["pine",77.75,-48.1,1.45,1.58],["cypress",64.91,55.41,1.29,1.71],["palm",86.45,27.92,1.17,3.66],["olive",-71.72,-42.6,1,6.2],["cypress",64,52.06,0.98,3.25],["cypress",89.74,-11.71,1.09,4.85],["olive",-60.66,-68.29,1.13,1.14],["cypress",79.94,-26.2,1.04,3.07],["olive",58.26,58.46,1.02,1.82],["round",70.79,58.17,1.23,0.51],["round",-5.82,-85.47,1.3,4.77],["olive",-4.5,88.85,0.97,0.42],["round",-84.7,-34.75,0.98,4.75],["pine",59.25,-70.3,1.38,2.59],["cypress",-81.38,-24.52,1.21,5.96],["cypress",61.62,-58.52,1.04,3.3],["round",31.49,79.77,1.12,2.69],["cypress",-81.75,39.84,1.16,0.92],["pine",53.38,72.54,1.17,6],["cypress",-32.49,-86.01,1.27,4.56],["pine",9.87,-84.19,1.31,0.41],["cypress",34.99,-74.77,0.93,2.68],["palm",-35.78,76.39,0.95,4.34],["olive",-21.57,-80.32,1.18,4.35],["round",-6.41,-89.02,1.07,1.38],["cypress",-3.74,86.05,0.94,1.21],["olive",88.48,13.04,0.99,5.56],["cypress",84.9,12.19,1.11,5.56],["olive",-5.36,-82.31,1.24,1.98],["cypress",-88.74,-14.96,1.1,0.11],["round",-78.86,-46.96,1.02,4.98],["cypress",-88.97,20.43,0.96,0.16],["pine",81.43,14.41,1.28,2.97],["cypress",-84.97,10.66,1.12,2.75],["round",-76.71,35.75,1.06,0.4],["cypress",-27.94,84.29,1.16,3.71],["cypress",-73.79,-44.86,0.94,1.14],["cypress",-63.93,56.21,0.97,3.91],["olive",-28.49,-80.2,1.08,2.55],["cypress",-83.91,-13.3,1.17,1.52],["cypress",-88.56,-10.86,1.04,1.78],["cypress",-78.9,39.88,1.03,4.77],["olive",72.32,-51.39,1.18,0.09],["round",32.87,-85.25,1.22,2.32],["cypress",-35.35,83.95,1.29,1.82],["cypress",-77.42,45.09,1.11,1.91],["cypress",48.54,76.02,0.98,3.44],["round",-3.91,-90.28,0.97,5.84],["olive",52.48,-66.47,1.13,5.14],["olive",-24,-84.23,1,3.25],["cypress",-17.39,-88.07,0.88,2.25],["cherry",-19.13,-85.53,1.13,0.69],["cypress",-15.48,81.87,1.15,3.74],["cypress",-86.1,3.58,1.19,4.1],["round",-9.23,-85.51,1.23,5.47],["cypress",-66.33,-55.12,1.16,2.24],["cherry",-4.41,83.04,0.86,1.63],["olive",-41.23,-82.07,1.42,5.84],["round",-82.56,9.31,1.03,6.2],["pine",17.59,-88.9,1.51,2.7],["round",88.99,23.66,1.11,0.25],["cypress",6.69,91.16,0.97,0.54],["cypress",-80.5,41.25,0.97,1.56],["cypress",-70.75,-48.7,1.3,2.41],["cypress",74.59,35.08,0.96,5.7],["pine",26.52,-78.49,1.14,3.92],["olive",41.29,78.37,1.31,2.05],["olive",-32.55,-81.23,1.23,0.12],["cherry",74.17,-36.99,0.91,3.81],["cherry",-23.5,86.47,1.18,5.65],["pine",49.63,-69.67,1.56,5.48],["cypress",-73.91,37.41,1.02,4.61],["olive",46.72,69.31,1.26,0.14],["cypress",-82.16,-31.99,1.16,5.38],["pine",64.99,60.3,1.19,3.03],["olive",83.27,30.86,1.33,0.88],["olive",80.18,29.32,1.04,6.19],["cypress",76,-41.75,0.96,4.99],["round",57.15,68.46,0.97,5.6],["cypress",-48.43,66.98,0.91,3.17],["round",66.8,48.88,0.98,1.73],["olive",3.43,-90.07,1.44,0.83],["cypress",11.87,-90.61,0.98,1.43],["cypress",-66.76,61.52,1.26,0.57],["cypress",70.29,53.91,1.27,3.37],["cypress",-56.59,-69.27,0.96,0.21],["cypress",-80.02,-21.48,0.93,5.76],["cherry",12.04,90.13,1.11,0.97],["cypress",54.95,67.3,1.17,4.14],["cypress",-20.98,-88.74,1.3,1.17],["cherry",-51.39,75.12,1.23,5.79],["cherry",84.93,-16.35,1.19,3.09],["olive",61.5,57.77,1.28,0.79],["cypress",-38.55,76.47,1.06,5.9],["cypress",14.58,88.58,1.24,1.04],["cherry",-12.52,90.51,0.91,4.26],["cypress",-30.57,82.3,1.01,3.93],["cypress",-41.66,-75.33,1.18,3.86],["cypress",24.73,-83.58,1.03,1.07],["pine",90.06,5.45,1.65,5.58],["cypress",14.32,-83.93,0.91,2.23],["pine",33.6,-78.03,1.26,4.11],["cypress",-89.79,17.37,1.29,6.26],["olive",-58.94,-59.05,1.33,3.78],["cypress",-26.55,-87.16,0.98,2.78],["pine",-53.62,-64.39,1.27,3.88],["round",35.22,75.89,0.98,1.66],["cypress",-66.38,58.17,1.24,3.99],["cypress",-65.1,-58.94,0.87,3.85],["cypress",-83.94,12.36,0.93,0.2],["olive",48.01,72.65,1.09,3.42],["olive",-11.4,-82.4,0.98,2.92],["olive",-43.55,-73.2,1.18,3.1],["cypress",79.1,-38.47,1.01,1.62],["cypress",-75.79,-39.05,0.96,2.39],["round",9.41,84.73,1.13,0.76],["cypress",-84.8,-15.35,1.1,0.96],["olive",-51.56,-75.88,1.32,4.06],["round",88.29,16.3,1.23,3.31],["cherry",63.6,-63.38,1.14,1.38],["round",74.05,39.12,1.05,3.94],["round",21.23,80.37,1.25,4.17],["cherry",-20.95,89.43,1.25,4.08],["cypress",-33.92,-75.14,1.21,3.93],["pine",37.86,-73.26,1.14,4.26],["round",-85.53,16.05,1.43,5.54],["pine",78.33,-29.42,1.29,4.02],["cypress",-62.67,-64.66,1.12,4.79],["cypress",61.89,63.21,0.97,0.92],["cypress",-82.23,-28.77,1.15,2.73],["cypress",63.65,-56.68,0.92,5.14],["cypress",67.64,61.84,0.86,0.34],["round",89.07,-14.19,1.03,5.17],["cypress",-84.3,33.6,1.1,2.32],["round",-90.99,13.61,1.21,3.95],["palm",-28.74,77.25,1.2,3.34],["cypress",-71.83,-46.3,0.9,2.28],["cypress",-78.65,32.56,1.14,0.98],["round",12.4,82.72,1.07,1.64],["olive",67.96,-55.89,1.22,6.25],["cherry",42.91,-80.71,1.12,2.9],["cypress",79.55,-34.11,1,1.08],["cypress",61.36,67.64,1.28,4.23],["round",-48.37,75.72,1.23,1.32],["cypress",-87.11,23.16,0.96,2.66],["palm",66.12,63.78,1.01,1.84],["cypress",77.53,27.81,0.88,4.01],["round",56.51,-68.33,1.24,5.26],["cherry",51.07,74.7,0.94,3.06],["olive",82.09,-30.22,1.12,2.86],["cherry",-7.31,83.78,1.15,5.61],["olive",17.08,81.52,0.98,5.82],["cypress",-80.63,-19.58,1.22,4.96],["olive",4.29,-83.51,1.43,5.6],["cypress",-71.6,-53.31,1.07,4.14],["cypress",-39.27,81.53,1.16,2.62],["pine",-68.56,-60.8,1.16,4.72],["olive",17.3,90.39,1.31,0.4],["cypress",-79.6,-29.27,1.2,4.22],["cypress",83,-12.65,0.99,1.6],["round",-11.57,-88.26,0.96,1.41],["round",31.24,83.76,1.4,4.53],["cypress",-83.19,4.08,1.02,5.31],["cypress",80.63,-23.09,1.2,2.85],["cypress",-63.87,62.39,1.02,3.49],["cypress",-35.05,-79.63,1.09,5.98],["pine",40.17,72.02,1.62,4.15],["round",-78.2,-35.11,1.43,3.7],["cherry",71.73,-56.35,0.99,5.63],["cypress",48.04,-74.87,0.92,5.42],["cypress",4.14,87.18,1.15,0.87],["olive",-50.88,-65.77,1.22,0.97],["cypress",-45.49,-70.68,1.12,1.35],["cypress",77.84,30.75,1.01,3.47],["cypress",-41.12,75.06,0.91,3.33],["palm",-55.92,69.85,0.83,0.19],["round",33.58,-81.37,1.06,1.29],["cypress",-78,47.54,1.07,4.66],["cypress",82.7,-6.16,1.06,0.16],["cypress",-83.43,-16.92,1.08,5.3],["cypress",-79.35,46.03,1.2,3.55],["pine",-88.12,-3.88,1.25,4.77],["cypress",-86.8,-9.88,1.17,5.48],["cypress",-19.53,86.26,0.9,3.62],["olive",-77.19,-30.63,1.12,0.82],["olive",-80.49,24.37,1.04,3.79],["cypress",-88.77,-16.83,0.92,0.32],["cypress",-86.49,-26.39,1.04,0.25],["cypress",-90.28,8.95,1.02,3.31],["cypress",-42.85,72.86,0.97,3.11],["cypress",76.13,-38.63,1.05,5.08],["cypress",-81.16,-15.61,1.12,3.89],["cypress",-55.41,-72.93,0.99,4.03],["cypress",-55.82,66.93,1.05,2.88],["cypress",-86.07,6.12,1.13,6.14],["cypress",22.99,85.36,1.03,5.88],["cherry",-4.89,91.94,1.27,3.53],["cypress",-87.72,-12.85,1.11,4.09],["cypress",-87.31,-28.34,1.19,5.87],["cypress",-83.45,35.43,1.1,0.02],["cypress",-54.3,-67.37,1.04,2.71],["cypress",-42.58,76.87,1.07,5.35],["cypress",-74.99,52.75,1.07,4.77],["olive",-74.07,-51.1,0.99,4.18],["palm",39.21,-75.69,0.87,2.58],["cypress",-73.06,-47.76,0.92,3.51],["cypress",-85.6,31.91,1.01,2.09],["round",-7.62,90.32,1,5.39],["cypress",-38.89,73.68,1.1,5.8],["cypress",-18.58,-82.36,0.87,6.11],["palm",-41.77,81.29,0.88,0.56],["cypress",89.51,10.05,1.07,0.15],["cypress",87.55,20.45,1.25,2.39],["cypress",-30.23,-86.3,1.24,1.31],["cypress",-57.3,-64.04,1.13,1.22],["cypress",-71.54,44.96,1.23,1.71],["olive",10.58,87.32,0.95,5.01],["cypress",26.23,-87.03,0.97,1.32],["cypress",80.87,-39.11,1.09,0.16],["cypress",-30.35,84.89,1.15,4.11],["pine",-53.27,-70.71,1.16,5.72],["cypress",-83.72,23.7,1.23,4.77],["cypress",-89.15,10.18,0.87,3.69],["cypress",-66.98,54.22,1.08,4.56],["pine",-11.15,81.98,1.37,2.44],["cypress",28.54,-86.26,1.28,2.16],["cypress",59.94,-62.8,0.98,5.75],["cypress",-73.23,-54.27,0.99,2.11],["cypress",54.9,69.42,0.87,1.51],["cypress",37.35,-79.84,1.02,4.89],["pine",75.79,-52.21,1.19,3.91],["cypress",13.03,-82.07,1.15,1.63],["cypress",-32.07,79.98,1.05,6.22],["cypress",79.38,25.86,1.19,0.34],["cypress",82.87,-4.29,0.98,5.98],["cypress",-64.63,-64.26,1.12,1.59],["cypress",-83.2,-14.91,0.87,2.99],["cherry",68.85,-47.61,1.01,5.94],["cypress",-87.04,21.27,0.93,1.84],["cypress",-83.64,-30.19,1.3,5.8],["cypress",-76.91,31.04,1.01,5.26],["cypress",-74.22,-41.09,1.12,2.25],["cypress",-75.37,-42.73,0.97,0.5],["pine",82.73,26.46,1.38,4.86]],"bushes":[[10.87,-64.25,0.85],[-83.27,-6.92,1.29],[77.78,-44.34,1.19],[-85.93,-31.41,1.07],[-75.62,45.26,1.19],[48.34,-40.23,1.06],[-73.8,-36.09,1.14],[-55.52,19.11,0.78],[-91.29,10.4,1.27],[46.37,75.02,1.13],[68.65,44.4,0.98],[59.92,-57.5,1.31],[2.47,90.08,1.09],[-10.3,-59.67,1.02],[85.96,-9.85,0.72],[83.87,-2.7,0.91],[-81.52,-6.4,1.23],[85.88,-3.37,1.11],[81.28,-12.84,1.22],[-44,80.25,1.26],[-27.16,-77.58,0.77],[29.31,-57.39,0.95],[-55.11,-18.68,1.17],[-91.92,-9.28,1.43],[14.41,-55.73,1.2],[-53,69.61,0.84],[-40.74,79.03,1.33],[34.49,-56.07,1.26],[-51.76,66.41,1.02],[14.89,-86.15,1.21],[20.35,-55.72,0.89],[86.52,-21.88,1.48],[21.81,-61.86,0.9],[-65.34,53.9,0.85],[-55.15,30.46,1.17],[-55.75,11.09,1.22],[74.53,53.69,0.99],[60.08,10.58,1.39],[-16.82,-83.9,1.28],[-10.83,65.35,1.02],[49.13,-77.34,0.76],[-21.58,55.56,1.3],[15.42,-81.42,1],[68.43,-17.38,1.31],[61.67,10.03,1.13],[86.8,11.01,1.23],[-65.28,63.85,1.26],[-11.26,-90.62,1.11],[37.53,-83.25,0.83],[57.54,41.93,0.86],[66.27,-48.09,1.21],[-70.41,-4.39,1.41],[17.47,-55.79,0.9],[79.27,47.27,0.85],[55.01,-10.63,0.89],[40.2,49.48,0.94],[55.7,13.55,0.99],[12.84,68.81,0.8],[-68.13,-54.9,1.02],[-39.28,-71.73,1.15],[60.64,65.16,0.82],[-54.3,46.2,0.94],[55.01,-30.54,0.85],[85.88,-35.94,1.1],[-40.51,-48.47,1.3],[-56.43,-10.88,0.97],[74.62,-42.85,1.37],[85.62,-10.53,0.95],[68.6,10.04,1.07],[91.66,14.89,1.15],[37.58,-85.02,0.71],[-6.97,70.23,1.23],[44.11,80.65,1.15],[-70.37,60.87,1.12],[-48.62,-68.49,0.85],[-55.41,-34.45,0.83],[64.23,-66.72,0.98],[81.08,-37.41,1.16],[-79.26,48.63,1.31],[-31.55,-59.57,1.12],[84.2,-33.82,1.09],[-80.93,-26.54,0.98],[-81.36,-13.27,0.9],[89.37,-3,0.83],[28.83,81.16,0.71],[91.3,-10.34,1.01],[82.65,-2.73,1.1],[60.47,-34.83,0.77],[-9.65,92.1,0.73],[-57.06,-13.36,0.81],[-14.22,55.36,1.36],[-80.92,-45.15,1.2],[-86.24,12.63,1.02],[32.58,-63.22,0.84],[41.22,-73.97,0.76],[-89.89,-17.94,1.19],[-35.34,73.93,1.21],[37.42,84.61,1.1],[-23.78,-86.81,0.89],[-82.19,-34.74,1.38],[-86.46,24.59,1.27],[-43.1,70.67,1.22],[58.23,62.17,1.3],[-61.26,69.54,1],[39.51,56.45,1.26],[-3.07,-88,0.9],[-88.66,-26.69,1.28],[8.63,92.63,1.49],[-79.66,-26.5,1.41],[86.88,2.62,0.97],[30.63,87.55,1.33],[50.04,-74.15,0.9],[88.83,-3.71,0.88],[-55.64,-15.14,0.75],[36.79,-56.3,0.99],[-39.49,-75.37,1.47],[-2.78,-87.26,0.85],[-3.69,-92.82,0.94],[-12.39,67.57,1.27],[56.78,-14.02,0.77],[55.19,-14.94,1.31],[-25.68,-78.75,1.43],[-69.91,-13.27,0.9],[-88.65,22.31,0.98],[-60.66,70.3,0.99],[48.49,-78.12,0.79],[16.45,85.96,0.83],[-56.53,-26.85,1.49],[-29.9,-83.03,0.74],[57.86,-39.92,0.93],[-34.36,-77.84,1.4],[57.94,71.89,1.15],[8.97,70.49,1.35],[24.63,-85.27,1.32],[-75.02,-53.57,1.3],[60.27,-55.62,1.02],[46.55,41.74,1.37],[-46.65,-68.73,0.81],[-85.96,-29.6,0.98],[-87.7,-7.8,1.08],[52.22,47.43,1.19],[-43.87,42.07,0.94],[-28.2,-88.66,1.19],[-5.49,86.59,1.18],[-40.03,72.22,1.31],[-73.7,45.29,0.81],[80.84,-21,1.34],[-50.73,-50.09,0.97],[36.17,85.48,0.76],[-35.67,-85.66,0.85],[87.58,-11.04,0.73],[-81.41,43.54,0.95],[21.11,84.28,1.42],[-35.01,85.99,1.35],[-18.89,-55.66,1.48],[-87.38,9.05,1.2],[-29.58,-84.26,0.9],[-91.11,-7.74,1.19],[-28.95,85.91,1.4],[-81.74,5.95,0.72],[-63.64,-25.65,1.36],[32.87,76.47,1.01],[49.45,-45.43,0.89],[77.69,-40.99,1.09],[-56.38,-29.71,0.85],[-84.56,-38.18,0.7],[-27.61,88.64,1.08],[-51.12,67.63,1.25],[-29.54,-62,1.21],[-77.26,-51.08,0.74],[-78.39,-23.85,1.23],[-56.53,22.29,1.37],[-88.03,13.19,0.88],[22.67,55.27,0.9],[-81.51,34.16,1.13],[40.47,-40.25,0.86],[-55.42,44.63,1.31],[-36.02,-56.38,0.93],[-92.57,-7.84,0.95],[77.57,-43.16,1.47],[-84.79,-25.07,0.71],[-65.35,-56.6,1.3],[-55.38,-31.92,1.15],[-55.42,12.58,1.38],[-63.93,-51.2,1.3],[-56.59,-30.62,1.21],[75.34,41.97,1.1],[74.63,-39.35,1.32],[-92.02,2.64,0.9],[-7.51,-91.59,1.4],[-65.81,-10.79,1.04],[84.59,-4.07,1.15],[-15,-91.77,1.05],[56.02,-12.07,1.5],[-24.29,-57.13,1.25],[-55.35,74.83,1.02],[-74.72,54.7,1.29],[-18.77,-89.55,1.23],[-7.95,70.65,1.11],[40.25,48.39,0.85],[-23.12,-57.87,1.45],[-68.69,61.85,0.76],[73.64,-54.83,1.1],[55.93,62.49,1.42],[-40.71,-73.79,1.37],[4.92,92.7,0.85],[-55.96,24.52,0.86],[73.62,52.78,1],[70.17,-6.95,1.47],[91.06,13.78,1.35],[-15.09,88.05,1.16],[79.08,-44.57,0.83],[-64.23,51.47,1.09],[36.98,60.91,1.11],[-43.56,-70.3,0.9],[4.27,91.4,0.79],[23.9,-79.56,0.71],[-34.64,-83.66,1.2],[-55.03,35.77,0.93],[-55.69,13.62,1.28],[36.06,-55.46,1.13],[60.72,-60.74,1.26],[-80.91,-12.6,1.03],[-87.95,5.28,0.97],[84.07,-11.04,1.21],[-30.54,86.8,1.26],[24.93,-81.08,0.96],[-21.21,-83.44,1.49],[48.79,-79.17,1.42],[-63.95,-66.84,0.72],[-54.01,65.51,1.02],[-50.51,45.86,0.94],[40.12,57.43,0.76],[52.39,-62.83,1],[-63.37,-54.21,0.77],[-36.03,-73.79,1.1],[-10.62,-92.37,1.18],[-40.91,40.23,0.85],[84.17,-27.21,0.8],[-49.94,66.33,1.15],[89.19,-26.32,0.94],[79.83,45.45,1.14],[-85.42,35.11,1.47],[-36.83,-77.55,1.19],[-54.06,40.94,1.12],[-74.99,43.64,0.79],[56.69,11.63,0.85],[61.82,-53.92,0.75],[63.08,-68.33,0.99],[50.88,77.77,0.94],[81.35,9.47,0.82],[-15.94,-85.57,1.15],[38.37,56.01,1.1],[16.39,-62,0.93],[53.46,-63.15,0.99],[-50.27,65.35,1.37],[11.37,-92.4,0.84],[-41.04,73.09,1.09],[-80.85,44.89,0.85],[-84.57,36.78,1.22],[-67.23,64.12,0.9],[-17.83,-91.26,0.76],[47.88,42.76,1.35],[33.2,55.31,1.14],[-62.45,10.81,1.43],[-31.02,-60.55,1.29],[30.46,-81.21,1.08],[-79.02,-25.3,1.17],[-27.75,86.47,1.11],[-40.82,48.28,0.93],[86.28,-11.5,0.83],[61.2,-55.28,0.95],[19.21,-68.42,1.4],[-55.44,65.21,1.05],[40.45,-71.65,0.79],[74.91,33.12,1.44],[-48.58,79.12,0.92],[-10.86,92.47,1.32],[-35.95,-84.97,0.83],[-39.62,55.03,0.85],[-18.88,-88.23,1.06],[88.3,-10.29,0.82],[-9.93,85.74,1.21],[-19.72,84.6,0.77],[55.91,-20.67,0.72],[-40.65,77.04,0.88],[-21.84,-56.01,1.46],[-43.26,-55.86,1.34],[-29.84,88.09,1.17],[-15.33,-86.92,0.97],[49.79,-65.36,1.23],[-59.6,60.77,1.01],[-36.18,-82.86,0.71],[58.79,-11.02,0.96],[-58.15,-40.49,0.94],[-58.44,58.88,1.1],[-34.52,81.55,0.99],[76.44,29.61,0.89],[68.84,61.06,1.43],[-62.04,18.93,0.91],[-41.53,70.47,1.07],[-35.94,-75.47,1.49],[58.95,-13.39,0.78],[82.4,-14.98,1.07],[75.91,-44.66,1.21],[-56.49,35.39,1.08],[-46.47,-41.24,1.13],[-59.18,-70.58,1.41],[31.55,76.61,0.89],[55.36,39.07,1.42],[29.86,-56.14,1.14],[24.81,83.35,0.91],[55.55,-36.48,1.26],[36.03,83.61,0.81],[16.39,-80.23,0.92],[42.16,-41.47,1.01],[72.8,49.75,1.23],[-41.21,71.95,1.34],[-69.72,43.33,0.83],[9.96,91.83,1.33],[92.08,-13.7,0.87],[-13.65,-91.35,1.15],[-51.93,40.3,0.93],[-48.44,-69.66,1.08],[-66.39,64.52,1.17],[57.1,10.46,0.92],[56.34,60.32,1.46],[-55.34,26.29,1.06],[-13.84,-80.88,1.2],[-18.6,82.59,1.14],[61.11,-16.66,1.25],[51.28,47.39,0.96],[64,-23.43,1.44],[60.72,70.09,0.98],[82.46,-27.05,1.1],[-77.92,27.14,1.16],[-11.68,-64.99,0.78],[-47.17,-70.91,1],[62.8,-54.55,0.88],[-39.05,-78.13,0.72],[38.19,-82.6,0.79],[-10.6,70.39,1.33],[18.72,-57.78,1.21],[-16.66,-80.2,1.3],[66.84,-64.61,1.2],[-23.85,82.94,1.35],[-63.59,-27.11,1.49],[-82.4,33.12,1.18],[73.39,53.81,1.22],[-64.32,-54.03,0.72],[-56.78,-72.34,1.21],[-81.71,-7.93,0.87],[13.27,-85.9,0.9],[-92.53,9.46,1.23],[86.32,8.71,0.81],[86.68,-33.52,0.84],[70.67,-8.89,0.76],[51.13,-75.81,1.37],[74.62,36.54,0.79],[-62.41,52.99,1.47]],"lamps":[[77.99,15.51],[66.12,44.18],[44.18,66.12],[15.51,77.99],[-15.51,77.99],[-44.18,66.12],[-66.12,44.18],[-77.99,15.51],[-77.99,-15.51],[-66.12,-44.18],[-44.18,-66.12],[-15.51,-77.99],[15.51,-77.99],[44.18,-66.12],[66.12,-44.18],[77.99,-15.51]],"benches":[[65.95,44.07,0.98],[15.47,77.79,0.2],[-44.07,65.95,5.69],[-77.79,15.47,4.91],[-65.95,-44.07,4.12],[-15.47,-77.79,3.34],[44.07,-65.95,2.55],[77.79,-15.47,1.77]],"crew":[{"id":"manager","role":"Yönetici","name":"John Wick","skin":"#ecbd96","hair":"#3a2a20","style":"short","pants":"#1b1d22","shoes":"#0b0b0c","outfit":"suit","top":"#15171c","shirt":"#1b1d22","tieColor":"#0b0b0c"},{"id":"proje","role":"Proje Yöneticisi","name":"Leslie Knope","skin":"#ecbd96","hair":"#6b4a32","style":"ponytail","pants":"#353c52","shoes":"#f2f2f2","outfit":"blazer","top":"#2563eb","shirt":"#f8fafc","prop":"clipboard"},{"id":"ik","role":"İnsan Kaynakları","name":"Toby Flenderson","skin":"#d6a07a","hair":"#6b4a32","style":"short","pants":"#3a3346","shoes":"#efe7f2","outfit":"cardigan","top":"#a8a29e","shirt":"#e2e8f0","prop":"notebook"},{"id":"avukat","role":"Avukat","name":"Harvey Specter","skin":"#f6cfae","hair":"#3a2a20","style":"side","pants":"#24272e","shoes":"#1c1c20","outfit":"suit","top":"#1e293b","shirt":"#f8fafc","tieColor":"#7f1d1d","prop":"briefcase"},{"id":"sosyal-medya","role":"Sosyal Medya","name":"Kelly Kapoor","skin":"#ecbd96","hair":"#d8b46a","style":"ponytail","pants":"#3b3f46","shoes":"#f2f2f2","outfit":"dress","top":"#ec4899","prop":"phone"},{"id":"junior-it","role":"Junior IT","name":"Dinesh","skin":"#f6cfae","hair":"#6b4a32","style":"short","pants":"#34405a","shoes":"#f2f2f2","outfit":"polo","top":"#0ea5e9","prop":"laptop"},{"id":"it","role":"Head of IT","name":"Gilfoyle","skin":"#ecbd96","hair":"#1d1a1a","style":"side","pants":"#111214","shoes":"#0b0b0c","outfit":"jacket","top":"#111113","shirt":"#3f3f46","beard":true,"prop":"mug"},{"id":"sanatci","role":"Sanatçı","name":"Salvador Dalí","skin":"#d6a07a","hair":"#1d1a1a","style":"side","pants":"#3c4436","shoes":"#f2f2f2","outfit":"smock","top":"#f5efe0","hat":"beret","hatColor":"#7f1d1d","mustache":true,"prop":"brush"},{"id":"gamer","role":"Gamer","name":"Scott Pilgrim","skin":"#d6a07a","hair":"#1d1a1a","style":"curly","pants":"#1f1d2b","shoes":"#f2f2f2","outfit":"tee","top":"#dc2626","prop":"controller"},{"id":"batman","role":"Güvenlik Başı","name":"Batman","skin":"#ecbd96","hair":"#1d1a1a","style":"short","pants":"#16181d","shoes":"#0b0b0c","outfit":"turtleneck","top":"#111318"},{"id":"joker","role":"Joker","name":"Joker","skin":"#f6cfae","hair":"#6b4a32","style":"curly","pants":"#3b2f4a","shoes":"#e9e4dc","outfit":"patchwork","top":"#7c3aed","prop":"card"},{"id":"muhasebe","role":"Muhasebe","name":"Oscar Martinez","skin":"#c8956b","hair":"#1d1a1a","style":"side","pants":"#2f3542","shoes":"#1c1c20","outfit":"vest","top":"#475569","shirt":"#e0f2fe","glasses":true,"beard":true,"prop":"book"},{"id":"guvenlik","role":"Arka Güvenlik","name":"The Watcher","skin":"#c8956b","hair":"#1d1a1a","style":"buzz","pants":"#1f2329","shoes":"#1c1c20","outfit":"coat","top":"#334155","shirt":"#1e293b","beard":true,"prop":"tablet"},{"id":"bahcivan","role":"Bahçıvan","name":"Samwise Gamgee","skin":"#d6a07a","hair":"#9a9aa0","style":"short","pants":"#4b5320","shoes":"#3a2a20","outfit":"apron","top":"#e7d8b8","hat":"straw","beard":true,"apron":"#3f6212","prop":"trowel"},{"id":"egitmen","role":"Eğitmen","name":"Ms. Frizzle","skin":"#f6cfae","hair":"#6b4a32","style":"bun","pants":"#1e3a5f","shoes":"#e9e4dc","outfit":"dress","top":"#7c3aed","glasses":true,"prop":"pointer","pattern":"planets"},{"id":"kripto","role":"Kripto","name":"Gordon Gekko","skin":"#ecbd96","hair":"#d8b46a","style":"curly","pants":"#2c2f38","shoes":"#f2f2f2","outfit":"suit","top":"#334155","shirt":"#dbeafe","tieColor":"#ca8a04","prop":"phone"},{"id":"terapist","role":"Terapist","name":"Molly Weasley","skin":"#ecbd96","hair":"#9a9aa0","style":"bun","pants":"#7a4b5a","shoes":"#3a2a20","outfit":"cardigan","top":"#9f1239","shirt":"#fde68a","glasses":true,"prop":"mug"},{"id":"kapi","role":"Gateway (Kapı)","name":"Dwight Schrute","skin":"#a56d4a","hair":"#1d1a1a","style":"buzz","pants":"#1f2329","shoes":"#1c1c20","outfit":"shirtTie","top":"#bfdbfe","tieColor":"#1e3a8a","glasses":true,"prop":"walkie"},{"id":"sekreter","role":"Sekreter","name":"Pam Beesly","skin":"#c8956b","hair":"#3a2a20","style":"long","pants":"#3a3346","shoes":"#1c1c20","outfit":"cardigan","top":"#f9a8d4","shirt":"#ffffff"},{"id":"arsivci","role":"Kütüphaneci","name":"Rupert Giles","skin":"#f6cfae","hair":"#9a9aa0","style":"side","pants":"#40392f","shoes":"#3a2a20","outfit":"tweed","top":"#7c5a3a","shirt":"#f1f5f9","tieColor":"#14532d","glasses":true,"beard":true,"prop":"book"},{"id":"cumhurbaskani","role":"Cumhurbaşkanı","name":"Atatürk","skin":"#f6cfae","hair":"#9a9aa0","style":"side","pants":"#252a33","shoes":"#0b0b0c","outfit":"suit","top":"#2b2f3a","shirt":"#f4f4f4","tieColor":"#1f2937"},{"id":"psikanalist","role":"Psikanalist","name":"Sigmund Freud","skin":"#f6cfae","hair":"#9a9aa0","style":"short","pants":"#3a3128","shoes":"#2a1f17","outfit":"suit","top":"#4a3b2c","shirt":"#f4efe6","tieColor":"#2a1f17","glasses":true,"beard":true,"prop":"notebook"},{"id":"denetim","role":"Denetim / Log","name":"Lucius Fox","skin":"#7a4b33","hair":"#9a9aa0","style":"buzz","pants":"#2b3040","shoes":"#1c1c20","outfit":"suit","top":"#475569","shirt":"#f8fafc","tieColor":"#0f766e","glasses":true,"beard":true,"prop":"tablet"},{"id":"huzur-muhafizi","role":"Huzur Muhafızı","name":"Mr. Robot","skin":"#ecbd96","hair":"#1d1a1a","style":"short","pants":"#111214","shoes":"#0b0b0c","outfit":"hoodie","top":"#1c1c1f"},{"id":"yenileyici","role":"Yenileyici (Işık)","name":"Buddha","skin":"#d6a07a","hair":"#1d1a1a","style":"buzz","pants":"#c2410c","shoes":"#7c5a3a","outfit":"robe","top":"#ea7a1c"},{"id":"arge","role":"Ar-Ge","name":"Rick Sanchez","skin":"#f6cfae","hair":"#9a9aa0","style":"side","pants":"#5b6170","shoes":"#3a2a20","outfit":"labcoat","top":"#f8fafc","shirt":"#9ca3af","prop":"flask"},{"id":"arge-yardimci","role":"Ar-Ge","name":"Morty Smith","skin":"#f6cfae","hair":"#6b4a32","style":"short","pants":"#2f4a7a","shoes":"#f2f2f2","outfit":"tee","top":"#0d9488","backpack":"#f59e0b"},{"id":"moral","role":"Ofis Neşesi (Moral)","name":"Ted Lasso","skin":"#f6cfae","hair":"#6b4a32","style":"side","pants":"#1e3a8a","shoes":"#f2f2f2","outfit":"coach","top":"#1e3a8a","hat":"visor","hatColor":"#1e3a8a"},{"id":"parti","role":"Ofis Neşesi (Parti)","name":"Randy Marsh","skin":"#ecbd96","hair":"#3a2a20","style":"short","pants":"#4b5563","shoes":"#1c1c20","outfit":"hawaiian","top":"#f97316","glasses":true,"prop":"horn"}]}""")

if __name__ == "__main__":
    main()
