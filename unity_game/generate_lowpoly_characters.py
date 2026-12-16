"""Generate flat-shaded low-poly 3D humanoid OBJ meshes for CAPER player & enemies.

All meshes are grounded with feet at y = 0.0 and face +Z.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
from pathlib import Path


@dataclass
class MeshBuilder:
    vertices: list[tuple[float, float, float]]
    faces: list[tuple[int, int, int]]

    def __init__(self) -> None:
        self.vertices = []
        self.faces = []

    def add_box(
        self,
        cx: float,
        cy: float,
        cz: float,
        sx: float,
        sy: float,
        sz: float,
        taper_top: float = 1.0,
        rot_x_deg: float = 0.0,
        rot_z_deg: float = 0.0,
    ) -> None:
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        tx, tz = hx * taper_top, hz * taper_top
        local = [
            (-hx, -hy, -hz),  # 0 back-bottom-left
            (hx, -hy, -hz),   # 1 back-bottom-right
            (tx, hy, -tz),    # 2 back-top-right
            (-tx, hy, -tz),   # 3 back-top-left
            (-hx, -hy, hz),   # 4 front-bottom-left
            (hx, -hy, hz),    # 5 front-bottom-right
            (tx, hy, tz),     # 6 front-top-right
            (-tx, hy, tz),    # 7 front-top-left
        ]
        rx = math.radians(rot_x_deg)
        rz = math.radians(rot_z_deg)
        crx, srx = math.cos(rx), math.sin(rx)
        crz, srz = math.cos(rz), math.sin(rz)

        base = len(self.vertices)
        for x, y, z in local:
            # Rotate around Z then X, then translate
            x1 = x * crz - y * srz
            y1 = x * srz + y * crz
            y2 = y1 * crx - z * srx
            z2 = y1 * srx + z * crx
            self.vertices.append((cx + x1, cy + y2, cz + z2))

        quads = [
            (0, 3, 2, 1),  # back
            (4, 5, 6, 7),  # front
            (0, 4, 7, 3),  # left
            (1, 2, 6, 5),  # right
            (3, 7, 6, 2),  # top
            (0, 1, 5, 4),  # bottom
        ]
        for a, b, c, d in quads:
            self.faces.append((base + a, base + b, base + c))
            self.faces.append((base + a, base + c, base + d))

    def add_octa_head(self, cx: float, cy: float, cz: float, rx: float, ry: float, rz: float) -> None:
        """Add a low-poly faceted octagonal prism/dome head."""
        rings = [
            (-ry, 0.55),
            (-ry * 0.35, 1.0),
            (ry * 0.45, 0.96),
            (ry, 0.48),
        ]
        sides = 8
        base = len(self.vertices)
        for y_off, rad in rings:
            for s in range(sides):
                ang = (2.0 * math.pi * s) / sides + (math.pi / sides)
                self.vertices.append((
                    cx + math.cos(ang) * rx * rad,
                    cy + y_off,
                    cz + math.sin(ang) * rz * rad,
                ))

        for r in range(len(rings) - 1):
            r0 = base + r * sides
            r1 = base + (r + 1) * sides
            for s in range(sides):
                sn = (s + 1) % sides
                self.faces.append((r0 + s, r1 + s, r1 + sn))
                self.faces.append((r0 + s, r1 + sn, r0 + sn))

        # Bottom & top caps
        bot_center = len(self.vertices)
        self.vertices.append((cx, cy - ry, cz))
        top_center = len(self.vertices)
        self.vertices.append((cx, cy + ry, cz))
        for s in range(sides):
            sn = (s + 1) % sides
            self.faces.append((bot_center, base + sn, base + s))
            top_ring = base + (len(rings) - 1) * sides
            self.faces.append((top_center, top_ring + s, top_ring + sn))

    def export_obj(self, path: Path, name: str) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        lines = [f"# Low-poly CAPER character mesh: {name}", f"o {name}"]
        for vx, vy, vz in self.vertices:
            lines.append(f"v {vx:.5f} {vy:.5f} {vz:.5f}")

        # Flat per-face normals
        normals: list[tuple[float, float, float]] = []
        for a, b, c in self.faces:
            va, vb, vc = self.vertices[a], self.vertices[b], self.vertices[c]
            ux, uy, uz = vb[0] - va[0], vb[1] - va[1], vb[2] - va[2]
            vx, vy, vz = vc[0] - va[0], vc[1] - va[1], vc[2] - va[2]
            nx = uy * vz - uz * vy
            ny = uz * vx - ux * vz
            nz = ux * vy - uy * vx
            length = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
            normals.append((nx / length, ny / length, nz / length))

        for nx, ny, nz in normals:
            lines.append(f"vn {nx:.5f} {ny:.5f} {nz:.5f}")

        for idx, (a, b, c) in enumerate(self.faces, start=1):
            lines.append(f"f {a + 1}//{idx} {b + 1}//{idx} {c + 1}//{idx}")

        path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def _build_base_humanoid(
    scale_x: float = 1.0,
    scale_y: float = 1.0,
    shoulder_width: float = 0.56,
    torso_width: float = 0.42,
    head_radius: float = 0.17,
) -> MeshBuilder:
    m = MeshBuilder()
    # Boots & Legs (feet grounded at y = 0.0)
    for side in (-1.0, 1.0):
        lx = side * 0.12 * scale_x
        m.add_box(lx, 0.07 * scale_y, 0.04, 0.13 * scale_x, 0.14 * scale_y, 0.22)  # boot
        m.add_box(lx, 0.34 * scale_y, 0.0, 0.13 * scale_x, 0.42 * scale_y, 0.14, taper_top=1.12)  # shin
        m.add_box(lx, 0.68 * scale_y, 0.0, 0.16 * scale_x, 0.34 * scale_y, 0.16, taper_top=1.15)  # thigh

    # Pelvis & Belt
    m.add_box(0.0, 0.88 * scale_y, 0.0, torso_width * 0.92 * scale_x, 0.16 * scale_y, 0.24)
    # Torso / Chestplate
    m.add_box(0.0, 1.18 * scale_y, 0.0, torso_width * scale_x, 0.46 * scale_y, 0.27, taper_top=1.22)
    # Neck & Faceted Head
    m.add_box(0.0, 1.45 * scale_y, 0.0, 0.12 * scale_x, 0.10 * scale_y, 0.12)
    m.add_octa_head(0.0, 1.63 * scale_y, 0.01, head_radius * scale_x, head_radius * 1.15 * scale_y, head_radius * 1.05)

    # Arms + Hands
    arm_x = (shoulder_width * 0.5 + 0.04) * scale_x
    for side in (-1.0, 1.0):
        m.add_box(side * arm_x, 1.25 * scale_y, 0.0, 0.14 * scale_x, 0.26 * scale_y, 0.14, rot_z_deg=-side * 8.0)
        m.add_box(side * (arm_x + 0.03 * scale_x), 1.00 * scale_y, 0.06, 0.12 * scale_x, 0.26 * scale_y, 0.12, rot_x_deg=-18.0)
    return m


def build_player() -> MeshBuilder:
    m = _build_base_humanoid(scale_x=1.0, scale_y=1.02, shoulder_width=0.58, torso_width=0.44)
    # Visor & Crest
    m.add_box(0.0, 1.66 * 1.02, 0.14, 0.24, 0.07, 0.10)
    m.add_box(0.0, 1.82 * 1.02, -0.02, 0.07, 0.10, 0.24, taper_top=0.5)
    # Shoulder Pauldrons
    for side in (-1.0, 1.0):
        m.add_box(side * 0.31, 1.40 * 1.02, 0.0, 0.20, 0.14, 0.24, taper_top=0.7, rot_z_deg=-side * 16.0)
    # Cloak
    m.add_box(0.0, 1.02, -0.17, 0.44, 0.72, 0.05, taper_top=0.78, rot_x_deg=8.0)
    # Sword in right hand + Buckler on left arm
    m.add_box(0.36, 1.02, 0.34, 0.04, 0.06, 0.72, rot_x_deg=-20.0)
    m.add_box(0.36, 0.94, 0.14, 0.16, 0.05, 0.05)
    m.add_box(-0.39, 1.03, 0.14, 0.06, 0.38, 0.38, rot_z_deg=8.0)
    return m


def build_scout() -> MeshBuilder:
    m = _build_base_humanoid(scale_x=0.90, scale_y=0.94, shoulder_width=0.48, torso_width=0.36)
    # Pointed Hood + Scarf
    m.add_box(0.0, 1.66 * 0.94, -0.04, 0.32, 0.24, 0.32, taper_top=0.55)
    m.add_box(0.0, 1.44 * 0.94, 0.02, 0.28, 0.10, 0.24)
    # Back Pack / Quiver
    m.add_box(0.0, 1.15 * 0.94, -0.16, 0.22, 0.34, 0.14, rot_z_deg=15.0)
    # Twin Daggers
    for side in (-1.0, 1.0):
        m.add_box(side * 0.31, 0.92 * 0.94, 0.24, 0.035, 0.05, 0.44, rot_x_deg=-28.0)
    return m


def build_guard() -> MeshBuilder:
    m = _build_base_humanoid(scale_x=1.08, scale_y=1.04, shoulder_width=0.64, torso_width=0.48)
    # Crested Helm
    m.add_box(0.0, 1.68 * 1.04, 0.0, 0.34, 0.24, 0.32, taper_top=0.85)
    m.add_box(0.0, 1.84 * 1.04, 0.0, 0.08, 0.14, 0.28, taper_top=0.6)
    # Heavy Pauldrons
    for side in (-1.0, 1.0):
        m.add_box(side * 0.36, 1.42 * 1.04, 0.0, 0.22, 0.18, 0.28, taper_top=0.75)
    # Tower Shield (left) + Halberd/Spear (right)
    m.add_box(-0.44, 1.02, 0.22, 0.08, 0.84, 0.50, taper_top=0.90)
    m.add_box(0.41, 1.18, 0.18, 0.045, 1.55, 0.045, rot_x_deg=12.0)
    m.add_box(0.41, 1.94, 0.34, 0.06, 0.28, 0.14, taper_top=0.2, rot_x_deg=12.0)
    return m


def build_elite() -> MeshBuilder:
    m = _build_base_humanoid(scale_x=1.22, scale_y=1.15, shoulder_width=0.76, torso_width=0.56)
    # Horned Juggernaut Helm
    m.add_box(0.0, 1.66 * 1.15, 0.0, 0.38, 0.26, 0.36, taper_top=0.82)
    for side in (-1.0, 1.0):
        m.add_box(side * 0.24, 1.80 * 1.15, 0.04, 0.08, 0.26, 0.08, taper_top=0.25, rot_z_deg=-side * 28.0)
        # Massive Spiked Pauldrons
        m.add_box(side * 0.45, 1.42 * 1.15, 0.0, 0.30, 0.24, 0.34, taper_top=0.65, rot_z_deg=-side * 12.0)
    # Greatsword
    m.add_box(0.50, 1.18, 0.46, 0.06, 0.11, 1.18, taper_top=0.45, rot_x_deg=-26.0)
    m.add_box(0.50, 1.00, 0.14, 0.26, 0.06, 0.06)
    return m


def build_commander() -> MeshBuilder:
    m = _build_base_humanoid(scale_x=1.26, scale_y=1.22, shoulder_width=0.80, torso_width=0.58)
    # Crowned Warlord Helm
    m.add_box(0.0, 1.66 * 1.22, 0.0, 0.38, 0.28, 0.36, taper_top=0.85)
    for side in (-1.0, 0.0, 1.0):
        h = 0.28 if side == 0.0 else 0.22
        m.add_box(side * 0.14, 1.85 * 1.22, 0.06, 0.06, h, 0.06, taper_top=0.2)
    # Winged Pauldrons + Regal Cape
    for side in (-1.0, 1.0):
        m.add_box(side * 0.48, 1.44 * 1.22, 0.0, 0.34, 0.24, 0.34, taper_top=0.55, rot_z_deg=-side * 20.0)
    m.add_box(0.0, 1.12, -0.22, 0.66, 1.15, 0.06, taper_top=0.72, rot_x_deg=10.0)
    # War-Banner Staff (left) + Heavy Blade (right)
    m.add_box(-0.52, 1.35, 0.08, 0.05, 2.25, 0.05)
    m.add_box(-0.52, 2.25, -0.08, 0.04, 0.45, 0.32, taper_top=0.75)
    m.add_box(0.54, 1.24, 0.48, 0.06, 0.12, 1.24, taper_top=0.45, rot_x_deg=-22.0)
    return m


def main() -> None:
    out_dir = Path(r"e:\CAPER\unity_game\CAPERGame\Assets\Models")
    specs = {
        "Player_Adventurer": build_player(),
        "Enemy_Scout": build_scout(),
        "Enemy_Guard": build_guard(),
        "Enemy_Elite": build_elite(),
        "Enemy_Commander": build_commander(),
    }
    for name, builder in specs.items():
        target = out_dir / f"{name}.obj"
        builder.export_obj(target, name)
        ys = [v[1] for v in builder.vertices]
        print(
            f"{name}: verts={len(builder.vertices)}, tris={len(builder.faces)}, "
            f"y_range=[{min(ys):.2f}, {max(ys):.2f}] -> {target}"
        )


if __name__ == "__main__":
    main()
