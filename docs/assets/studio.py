"""Depuis la racine : blender -b --factory-startup -P docs/assets/studio.py -- /tmp/studio.png
Photographier une bille de titane dans six boîtes à lumière. Le moteur lit la
luminance du métal selon sa normale, sans embarquer de moteur 3D ni de HDRI.
"""
import base64
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

output = Path(sys.argv[-1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.filepath = str(output)
scene.world = bpy.data.worlds.new("Cyclorama")
scene.world.color = (0.055, 0.055, 0.055)

bpy.ops.object.camera_add(location=(0, 0, 6))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 2.01

bpy.ops.mesh.primitive_uv_sphere_add(segments=256, ring_count=128)
sphere = bpy.context.object
bpy.ops.object.shade_smooth()
metal = bpy.data.materials.new('Titanium')
metal.use_nodes = True
shader = metal.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value = (.61, .61, .61, 1)
shader.inputs['Metallic'].default_value = .97
shader.inputs['Roughness'].default_value = .235
sphere.data.materials.append(metal)


def softbox(position, width, height, watts):
    bpy.ops.object.light_add(type='AREA', location=position)
    lamp = bpy.context.object
    lamp.rotation_euler = Vector(position).to_track_quat('Z', 'Y').to_euler()
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size = width
    lamp.data.size_y = height
    lamp.data.energy = watts


softbox((-4, 3, 3), 2.3, 7, 620)
softbox((5, 1, 0), 3.5, 8, 460)
softbox((0, 4, -3), 6, 1.4, 300)
softbox((-3, -1, -3), 1.1, 6, 265)
softbox((0, -5, 1), 6, 3.8, 208)
softbox((1, -1, -5), 3.8, 3.8, 126)
bpy.ops.render.render(write_still=True)

# Échantillonnage polaire de l'hémisphère, du centre vers le bord.
samples = bpy.data.images.load(str(output)).pixels[:]
values = bytearray()
for ring in range(41):
    radius = min(253, 256 / 1.005 * math.sin(ring * math.pi / 80))
    row = bytearray()
    for col in range(128):
        angle = col * math.tau / 128
        x = int(256 + radius * math.cos(angle))
        y = int(256 - radius * math.sin(angle))
        value = samples[(y * 512 + x) * 4]
        row.append(round(255 * value))
    values.extend(row)

data = base64.b64encode(values).decode()
lines = ["  '" + data[i:i+100] + "'" for i in range(0, len(data), 100)]
Path('src/lib/mockups/studio.ts').write_text(
    '// Généré par docs/assets/studio.py avec Blender Cycles. 41 latitudes × 128 azimuts.\n'
    'export const STUDIO = atob(\n' + ' +\n'.join(lines) + '\n)\n')
