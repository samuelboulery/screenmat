"""Accessoires et appareils de spaces.py. La face de la vitre est à Z = 0
dans le repère du produit, y compris au moment de calibrer la caméra."""
from math import cos, sin, radians, pi
import bpy
from mathutils import Matrix, Vector
from sets import box, cylinder, finish, mat, rounded


def pose(x, y, z, angle, tilt, height, depth):
    slope = radians(tilt)
    rise = .5 * height * sin(slope) + depth * cos(slope)
    return (Matrix.Translation((x, y, z + rise))
            @ Matrix.Rotation(radians(angle), 4, 'Z') @ Matrix.Rotation(slope, 4, 'X'))


def place(objects, transform):
    bpy.context.view_layer.update()
    for obj in objects:
        obj.matrix_world = transform @ obj.matrix_world
    return transform @ Matrix.Rotation(-pi / 2, 4, 'X')


def materials(tone):
    alloy = mat('Titanium', tone, .315, .92, grain=.068, size=242)
    rim = mat('Diamond cut', (.75, .77, .79), .172, .98)
    joint = mat('Gasket', (.002, .002, .0025), .55)
    glass = mat('Screen glass', (.0013, .0014, .0017), .23, .4)
    return alloy, rim, joint, glass


def socket(y, z, tablet, rim, joint, alloy):
    """Prise ovale à fond noir et languette métallique en retrait."""
    scale = .69 if tablet else 1
    for i, material in enumerate((rim, joint, alloy)):
        width = (.241, .228, .159)[i] * scale
        h = (.078, .067, .009)[i] * scale
        item = rounded('USB', width, h, h*.49, .001*(i+1), .004, material, .0005)
        item.rotation_euler.x = pi / 2
        item.location.yz = (y, z)
    for sign in (-1, 1):
        for i in range(13 if tablet else 6):
            offset = .416+i*.034 if tablet else .206+i*.045
            r = .0098 if tablet else .0142
            cylinder((sign*offset, y, z), r, .002, rim, .0006, 90)
            cylinder((sign*offset, y-.001, z), r*.89, .002, joint, .0006, 90)
        if not tablet:
            cylinder((sign*.153, y-.001, z), .012, .003, rim, .0006, 90)
            cylinder((sign*.153, y-.003, z), .006, .001, joint, 0, 90)


def button(x, y, z, length, width, material):
    key = rounded('Button', width, length, width*.49, .011, .018, material, .004)
    key.location = (x, y, z)
    key.rotation_euler.y = pi/2 if x > 0 else -pi/2


def phone(x, y, z, angle, tilt, tone):
    previous = set(bpy.context.scene.objects)
    alloy, rim, joint, glass = materials(tone)
    separator = mat('Antenna', tuple(v*.44 for v in tone), .54)
    rounded('Titanium frame', 1.49, 3.10, .258, -.009, .163, alloy, .023)
    rounded('Bevel', 1.465, 3.075, .245, -.009, .014, rim, .006)
    rounded('Seal', 1.458, 3.068, .242, -.004, .014, joint, .005)
    rounded('Ceramic', 1.448, 3.058, .237, 0, .011, glass, .005)
    for side in (-1, 1):
        for v in (-1.196, 1.196):
            box((.745*side, v, -.091), (.0015, .018, .125), separator)
            box((.458*side, 1.55*(v/1.196), -.091), (.018, .0015, .125), separator)
    for u, v, length in [(-.745, .902, .138), (-.745, .62, .225), (-.745, .323, .225),
                          (.745, .507, .381), (.745, -.828, .306)]:
        button(u, v, -.087, length, .051, alloy)
    socket(-1.55, -.09, False, rim, joint, alloy)
    box((0, 1.517, .0006), (.362, .009, .002), joint, .001)
    plane = place(set(bpy.context.scene.objects)-previous, pose(x, y, z, angle, tilt, 3.1, .172))
    return plane, 1.38, 2.99


def tablet(x, y, z, angle, tilt, tone, wide=False):
    previous = set(bpy.context.scene.objects)
    alloy, rim, joint, glass = materials(tone)
    # Cadre symétrique et caméra centrée sur le grand côté.
    rounded('Body', 3.06, 3.98, .212, -.006, .076, alloy, .011)
    rounded('Lip', 3.047, 3.967, .206, -.005, .012, rim, .003)
    rounded('Seal', 3.038, 3.958, .202, -.003, .01, joint, .003)
    rounded('Glass', 3.029, 3.949, .198, 0, .007, glass, .003)
    socket(-1.99, -.042, True, rim, joint, alloy)
    lens = mat('Lens', (.02, .036, .081), .12, .48)
    cylinder((1.454, 0, .001), .032, .002, joint)
    cylinder((1.454, 0, .002), .019, .002, lens)
    cylinder((1.454, .106, .001), .009, .002, joint)
    for v in (1.66, 1.44):
        button(1.53, v, -.044, .172, .034, alloy)
    box((1.214, 1.994, -.043), (.23, .01, .04), alloy, .004)
    for sign in (-1, 1):
        for i in range(13):
            cylinder((sign*(.416+i*.034), 1.99, -.042), .0096, .002, joint, 0, 90)
    transform = pose(x, y, z, angle, tilt, 3.06 if wide else 3.98, .082)
    if wide:
        rotation = Matrix.Rotation(pi/2, 4, 'Z')
        place(set(bpy.context.scene.objects)-previous, transform @ rotation)
        return transform @ Matrix.Rotation(-pi/2, 4, 'X'), 3.68, 2.76
    plane = place(set(bpy.context.scene.objects)-previous, transform)
    return plane, 2.76, 3.68


def pencil(x, y, z, angle):
    previous = set(bpy.context.scene.objects)
    ivory = mat('Porcelain', (.87, .88, .872), .385)
    grey = mat('Seam', (.27, .262, .246), .32)
    cylinder((0, 0, .096), .065, 2.058, ivory, .016)
    cylinder((0, 0, -.933), .061, .003, grey)
    bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=.013, radius2=.064, depth=.195, location=(0, 0, -1.032))
    finish(bpy.context.object, ivory, .006)
    cylinder((0, 0, -1.139), .012, .024, ivory, .011)
    cylinder((0, 0, -.989), .05, .003, grey)
    axis = Matrix.Rotation(radians(angle), 4, 'Z') @ Matrix.Rotation(-pi/2, 4, 'X')
    place(set(bpy.context.scene.objects)-previous, Matrix.Translation(Vector((x, y, z + .065))) @ axis)
