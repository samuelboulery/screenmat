"""Scènes originales pour les tirages et le téléphone.
blender -b --factory-startup -P docs/assets/sets.py -- /tmp 3200 20 folio cards vinyl podium
Le plan d'impression est toujours à z=0. La projection orthographique est
reportée par le script dans le catalogue du moteur.
"""
from pathlib import Path
from math import sin, cos, radians, tau, pi
import json
import sys
import bpy
from mathutils import Vector

dest, width, samples, *names = sys.argv[sys.argv.index('--') + 1:]
# Largeur du champ, angle de visée depuis la verticale, rotation de l'objet,
# largeur et hauteur utiles, décalage horizontal dans le repère du produit.
sets = {
    'folio': (5.36, 35, 18, 2.20, 3.04, 0),
    'cards': (5.58, 42, -22, 3.15, 2.00, 0),
    'vinyl': (6.28, 22, 12, 3.00, 3.00, -.62),
    'podium': (4.38, 42, -26, 1.38, 2.99, 0),
    'portico': (7.4, -7, 0, 3.92, 2.45, -.23),
    'console': (6.2, -9, 0, 3.52, 1.98, 0),
}


def mat(name, rgb, rough=.54, metal=0, grain=0, size=165):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    shader = nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if grain:
        coord = nodes.new('ShaderNodeTexCoord')
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = size
        noise.inputs['Detail'].default_value = 4.5
        noise.inputs['Roughness'].default_value = .73
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = grain
        bump.inputs['Distance'].default_value = 1 / size
        link(coord.outputs['Object'], noise.inputs['Vector'])
        link(noise.outputs['Fac'], bump.inputs['Height'])
        link(bump.outputs['Normal'], shader.inputs['Normal'])
    return material


def finish(obj, material, bevel=0):
    obj.data.materials.append(material)
    if bevel:
        fillet = obj.modifiers.new('Fillet', 'BEVEL')
        fillet.width = bevel
        fillet.segments = 6
        fillet.harden_normals = True
        obj.modifiers.new('Normals', 'WEIGHTED_NORMAL')
    return obj


def box(location, dims, material, bevel=0, turn=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = radians(turn)
    return finish(obj, material, bevel)


def cylinder(location, radius, depth, material, bevel=0, tilt=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    obj.rotation_euler.x = radians(tilt)
    return finish(obj, material, bevel)


def light(pos, size, height, power, rgb=(1, 1, 1)):
    bpy.ops.object.light_add(type='AREA', location=pos)
    lamp = bpy.context.object
    lamp.rotation_euler = Vector(pos).to_track_quat('Z', 'Y').to_euler()
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size = size
    lamp.data.size_y = height
    lamp.data.energy = power
    lamp.data.color = rgb


def sunlight(direction, power, angle=6):
    bpy.ops.object.light_add(type='SUN')
    sun = bpy.context.object
    sun.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
    sun.data.energy = power
    sun.data.angle = radians(angle)
    sun.data.color = (1, .9, .8)


def flag(x, y, z, width, turn):
    # Volet placé hors champ, éclairage solaire filtré.
    flat = mat('Flag', (.02, .02, .02))
    obj = box((x, y, z), (width, 12, .02), flat, 0, turn)
    obj.visible_camera = False
    obj.visible_glossy = False


def setup(name, camera=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = int(samples)
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_x = int(width)
    scene.render.resolution_y = int(width) * 3 // 4
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(Path(dest) / (name + '-' + width + '.png'))
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.color = (.105, .122, .16)
    scene.view_settings.look = 'AgX - Medium High Contrast'
    span, angle = camera or sets[name][:2]
    pitch = radians(angle)
    bpy.ops.object.camera_add(location=(0, -sin(pitch)*9, cos(pitch)*9), rotation=(pitch, 0, 0))
    scene.camera = bpy.context.object
    scene.camera.data.type = 'ORTHO'
    scene.camera.data.ortho_scale = span
    return scene


def folio():
    linen = mat('Bookcloth', (.94, .94, .94), .64, grain=.68, size=240)
    leaves = mat('Ivory', (.78, .737, .66), .8)
    tea = mat('Shadows', (.44, .388, .31), .6)
    red = mat('Vermilion', (.86, .033, .002), .5, grain=.56)
    blue = mat('Ultramarine', (.014, .027, .46), .72, grain=1.6, size=65)
    box((0, 0, -.77), (40, 40, .1), blue)
    # Deuxième volume sous le premier.
    for sign in [1, -1]:
        box((-.18, .10, -.54 + sign*.158), (2.24, 3.06, .044), red, .012, -24)
    box((-.18, .10, -.54), (2.18, 3, .272), leaves, .004, -24)
    for i in range(20):
        box((-.18, .10, -.67+i*.013), (2.182, 3.002, .0023), tea, 0, -24)
    spine = box((0, 0, -.54), (.12, 3.06, .352), red, .025, -24)
    spine.location.xy = (-.18 - 1.06*cos(radians(24)), .1 + 1.06*sin(radians(24)))
    # Bloc cousu avec plusieurs cahiers et signet en satin.
    box((-.03, 0, -.18), (2.18, 2.986, .277), leaves, .005)
    for i in range(28):
        box((-.029, 0, -.309 + i*.0096), (2.182, 2.988, .002 if i % 4 else .003), tea)
    box((.52, -1.587, -.21), (.119, .39, .006), red, .002, 9)
    box((0, 0, -.339), (2.20, 3.04, .042), linen, .01)
    box((-1.083, 0, -.18), (.094, 3.04, .355), linen, .026)
    box((0, 0, -.021), (2.20, 3.04, .042), linen, .009)
    # Gorge de charnière en creux.
    for i in range(4):
        box((-1.002+i*.009, 0, .0003), (.008, 3.028, .003), [leaves, tea, leaves, linen][i], .001)
    flag(-4.3, .75, 2.8, 1.65, -44)
    sunlight((-5, 2, 6), 4.3, 5)
    light((1, -5, .45), 3, 1.8, 86)
    light((-3, -2, 6), 4, 5, 190)
    light((4, -1, 4), 2, 4, 60, (.73, .81, 1))


def cards():
    cream = mat('Cotton', (.95, .95, .95), .75, grain=.91, size=195)
    edge = mat('Edge', (.87, .125, .015), .6)
    gold = mat('Copper', (.82, .31, .092), .34, .78, grain=.23)
    basalt = mat('Basalt', (.061, .055, .052), .76, grain=2.2, size=39)
    graphite = mat('Stone', (.017, .017, .016), .82, grain=1, size=94)
    box((0, 0, -1.21), (30, 30, .1), graphite)
    box((-.27, .16, -.78), (4.50, 3.45, .76), basalt, .011, 8)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.89, segments=128, ring_count=64, location=(2.84, 1.55, -.27))
    bpy.ops.object.shade_smooth()
    finish(bpy.context.object, gold)
    flag(-4.3, .5, 3, 2.1, 21)
    for i in range(40):
        shift = sin(i*1.6)*.002
        box((shift if i<39 else 0, .001*cos(i) if i<39 else 0, -.395+i*.01), (3.15, 2, .0098), edge if i < 39 else cream, .0016, shift*29 if i<39 else 0)
    light((-3, 4, 5), 3.5, 4.5, 370, (1, .96, .9))
    light((5, 2, 2), 1.3, 7, 85)
    sunlight((-4, 1, 6), 3.9, 3.9)
    light((.12, -3, .6), 3, .95, 31)


def vinyl():
    sleeve = mat('Uncoated', (.94, .94, .94), .54, grain=.51, size=190)
    poly = mat('Vinyl', (.004, .004, .0045), .18, .49)
    label = mat('Signal', (.996, .049, .001), .49)
    silver = mat('Brushed', (.44, .357, .23), .53, .59, grain=.48, size=130)
    box((0, 0, -.133), (50, 50, .1), silver)
    # Micro-sillons concentriques et trois plages non gravées.
    x = 1.12
    cylinder((x, 0, -.052), 1.47, .033, poly, .009)
    for i in range(210):
        if i in (38, 39, 93, 94, 95, 140, 141):
            continue
        bpy.ops.mesh.primitive_torus_add(major_radius=.552+i*.00423, minor_radius=.00125,
                                       major_segments=192, minor_segments=5, location=(x, 0, -.0358))
        finish(bpy.context.object, poly)
    cylinder((x, 0, -.035), .474, .002, label)
    cylinder((x, 0, -.033), .038, .002, poly)
    cylinder((x, 0, -.031), .026, .002, silver)
    box((-.62, 0, -.076), (3, 3, .012), sleeve, .004)
    box((-.62, 0, -.013), (3, 3, .026), sleeve, .006)
    box((-2.109, 0, -.041), (.022, 3, .082), sleeve, .01)
    light((2.5, 4, 5), 1.7, 4, 380)
    light((-3.9, 1.8, 3), 3.7, 4, 210)
    light((4, -2, 2), .75, 4, 120, (1, .85, .7))
    flag(-4.25, 1.1, 3.35, 1.9, 42)
    flag(-3.04, 1.1, 3.35, .11, 42)
    sunlight((-4, 2, 5), 4.2, 3.5)


def rounded(name, w, h, radius, z, depth, material, bevel):
    coords = []
    for j in range(4):
        cx = (w / 2 - radius) * (1 if j in (0, 3) else -1)
        cy = (h / 2 - radius) * (1 if j in (0, 1) else -1)
        for i in range(33):
            a = (j + i / 32) * tau / 4
            coords.append((cx + radius*cos(a), cy + radius*sin(a)))
    n = len(coords)
    verts = [(x, y, t) for t in (z - depth, z) for x, y in coords]
    faces = [list(reversed(range(n))), list(range(n, 2*n))]
    faces.extend((i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj, material, bevel)


def podium():
    titanium = mat('Titanium', (.57, .558, .534), .285, .95, grain=.075, size=290)
    steel = mat('Chrome', (.78, .79, .84), .13, 1)
    black = mat('Gasket', (.004, .004, .004), .51)
    glass = mat('Glass', (.0018, .0019, .0025), .21, .29)
    amber = mat('Anodized', (.80, .095, .011), .45, .54, grain=.46, size=165)
    chalk = mat('Raw concrete', (.48, .445, .404), .75, grain=2.5, size=59)
    box((0, 0, -.72), (24, 24, .12), chalk)
    cylinder((-.078, -.048, -.421), 2.00, .478, amber, .009)
    cylinder((-.078, -.048, -.217), 2.002, .028, amber, .006)
    cylinder((-3.08, -.4, -.24), .85, .84, steel, .014)
    cylinder((2.48, .98, -.12), .66, 1.08, chalk, .012)
    rounded('Frame', 1.49, 3.10, .252, -.009, .173, titanium, .021)
    rounded('Bezel', 1.454, 3.064, .234, -.003, .017, black, .006)
    rounded('Screen', 1.448, 3.058, .231, 0, .009, glass, .0035)
    for sign in (-1, 1):
        for i in range(6):
            cylinder((sign*(.181+i*.041), -1.5498, -.092), .0136, .003, black, .001, 90)
        cylinder((sign*.135, -1.5501, -.092), .012, .002, steel, .0006, 90)
        cylinder((sign*.135, -1.5514, -.092), .007, .001, black, 0, 90)
        for y in (-1.20, 1.20):
            box((.745*sign, y, -.096), (.001, .016, .155), black)
        box((sign*.452, -1.5501, -.096), (.016, .001, .155), black)
    box((0, -1.5504, -.092), (.182, .002, .051), black, .001)
    for sign in (-1, 1):
        cylinder((sign*.088, -1.5504, -.092), .025, .002, black, .0004, 90)
    box((0, -1.5516, -.092), (.136, .002, .008), titanium)
    for x, y, length in [(-.748, .92, .13),(-.748, .65, .225),(-.748, .35, .225),(.748, .55, .38)]:
        box((x, y, -.096), (.024, length, .044), titanium, .011)
    light((-3, -2, 4), 1.1, 4, 270)
    light((4, 3, 2.3), .84, 6, 240)
    light((2.3, 5, 3.7), .48, 4, 40)
    flag(-4.1, .6, 3.5, 1.8, 44)
    sunlight((-4, 1, 5), 3.4)


def bake(name, generate, camera=None):
    scene = setup(name, camera)
    generate()
    if not camera:
        rig = bpy.data.objects.new('Stage', None)
        scene.collection.objects.link(rig)
        for obj in scene.objects:
            if obj.type == 'MESH':
                obj.parent = rig
        rig.rotation_euler.z = radians(sets[name][2])
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    for name in names:
        bake(name, globals()[name])
    Path(dest, 'sets.json').write_text(json.dumps(sets))
