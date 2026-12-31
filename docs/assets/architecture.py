"""Architectures originales et décors amovibles, à rendre avec Cycles.
blender -b --factory-startup -P docs/assets/architecture.py -- /tmp 3200 18 portico console
blender -b --factory-startup -P docs/assets/architecture.py -- /tmp 2400 16 desk loft slate stone
"""
import sys
import json
from pathlib import Path
from math import radians, pi, sin, cos
import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from sets import bake, box, cylinder, dest, flag, light, mat, names, rounded, sets, sunlight


def aggregate(name, color, size=48, strength=1.5, rough=.79, metal=0, stretch=(1, 1, 1)):
    """Deux tailles de pores, veinage indépendant du relief."""
    material = mat(name, color, rough, metal, strength, size)
    nodes = material.node_tree.nodes
    link = material.node_tree.links.new
    shader = nodes['Principled BSDF']
    coord = nodes['Texture Coordinate']
    scale = nodes.new('ShaderNodeVectorMath')
    scale.operation = 'MULTIPLY'
    scale.inputs[1].default_value = stretch
    link(coord.outputs['Object'], scale.inputs[0])
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = size * .13
    noise.inputs['Detail'].default_value = 7
    noise.inputs['Roughness'].default_value = .72
    noise.inputs['Distortion'].default_value = .19
    link(scale.outputs[0], noise.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    for el, fac, v in zip(ramp.color_ramp.elements, (.32, .64), (.735, 1.12)):
        el.position = fac
        el.color = (*(i*v for i in color), 1)
    link(noise.outputs['Fac'], ramp.inputs['Fac'])
    link(ramp.outputs[0], shader.inputs['Base Color'])
    return material


def portico():
    stone = aggregate('Cast limestone', (.62, .55, .46), 93, 1.55)
    stairs = aggregate('Stairs', (.43, .40, .37), 97, 1.05)
    dark = mat('Expansion gap', (.032, .027, .021))
    silver = mat('Aluminium', (.58, .62, .66), .32, .85)
    print = mat('Poster', (.96, .96, .96), .72, grain=.68, size=145)
    blue = mat('Sky', (.22, .49, .85))
    shader = blue.node_tree.nodes['Principled BSDF']
    shader.inputs['Emission Color'].default_value = (.20, .43, .77, 1)
    shader.inputs['Emission Strength'].default_value = .71
    box((0, 0, -10), (40, 35, .1), blue)
    box((-.85, .3, -.56), (6.95, 4.74, .66), dark)
    for i in range(-2, 3):
        for j in range(3):
            x, y = -.85 + i*1.39, -1.2 + j*1.59
            box((x, y, -.21), (1.384, 1.584, .21), stone, .003)
            for u in (-.57, .57):
                for v in (-.65, .65):
                    cylinder((x+u, y+v, -.105), .014, .001, dark)
                    cylinder((x+u, y+v, -.104), .011, .0014, stairs)
    for i in range(6):
        box((0, -2.02 - i*.15, -.86 + i*.35), (22, .146, 3.36), stairs, .006)
    for x in (-3.67, -3.08, 2.91, 3.51):
        box((x, .55, .62), (.208, 5, .82), stone, .009)
    box((0, 2.63, -.32), (22, .52, 3.7), stone, .006)
    box((-.23, 0, -.063), (4.017, 2.55, .084), dark, .005)
    box((-.23, 0, -.035), (3.99, 2.52, .06), silver, .007)
    box((-.23, 0, -.019), (3.946, 2.474, .033), dark, .003)
    box((-.23, 0, -.007), (3.92, 2.45, .014), print, .002)
    sunlight((-6, 5.3, 7), 5.3, 1.4)
    light((2, 3, 6), 7, 5, 245, (.78, .87, 1))
    flag(-5.3, 3.1, 3.5, 2.4, 33)


def console():
    chrome = mat('Polished edge', (.68, .69, .74), .16, 1)
    alloy = mat('Aluminium', (.63, .64, .68), .31, .88, grain=.16)
    gasket = mat('Silicone', (.003, .003, .004))
    glass = mat('Glass', (.0018, .0019, .0025), .18, .35)
    lens = mat('Optics', (.014, .017, .024), .15, .55)
    rounded('Chassis', 3.702, 2.162, .064, -.013, .174, alloy, .017)
    rounded('Bezel', 3.687, 2.147, .057, -.006, .041, gasket, .007)
    rounded('Panel', 3.677, 2.137, .052, 0, .016, glass, .005)
    cylinder((0, 1.029, .001), .018, .003, gasket)
    cylinder((0, 1.029, .003), .012, .003, lens)
    box((0, -.84, -.316), (.69, 1.939, .082), alloy, .014)
    cylinder((0, -.29, -.208), .102, .66, alloy, .005).rotation_euler.y = pi/2
    box((0, -1.822, .085), (.69, .047, .883), alloy, .012)
    box((0, -1.85, .085), (.654, .016, .86), gasket, .006)
    desk = aggregate('Satin steel', (.38, .36, .34), 111, .14, .31, .84, (.15, 5, 2))
    panel = aggregate('Clay', (.53, .054, .009), 127, .46)
    slate = aggregate('Lava', (.042, .037, .033), 60, 2)
    box((0, -1.957, 1.11), (12, .198, 5.3), desk, .009)
    box((0, 0, -3.14), (18, 12, .12), slate)
    for i in range(7):
        box((.94 + i*.94, 0, -1.77), (.935, 12, .5), panel, .006)
    for i in range(16):
        box((-2.06 - i*.102, 0, -2.65), (.056, 12, .45), alloy, .005)
    for y in (.17, 1.68):
        box((-.84, y, -2.41), (2.61, .034, 1.24), chrome, .003)
    light((-4, 2, 2), 1.6, 6, 330, (.885, .92, 1))
    light((3.5, -.11, 3.8), 1, 6, 75)
    light((.2, 4, -.35), 4, .75, 170)
    sunlight((-6, 7, 4), 5.1, 3)
    flag(-5.77, 4, 2.1, 2.4, 26)


def desk():
    plaster = aggregate('Plaster', (.72, .67, .58), 140, .54)
    stone = aggregate('Chalk', (.61, .548, .46), 162, .86)
    bronze = mat('Bronze', (.25, .138, .064), .32, .91, grain=.13)
    # Le plan horizontal traverse le cadre, sans objets parasites.
    box((0, -1.44, 1.25), (14, .26, 6.62), stone, .011)
    box((0, 0, -5.8), (24, 21, .5), plaster)
    box((-1.48, .25, -2.52), (6.1, 13, .73), plaster, .009)
    box((-2.88, 0, -1.19), (1.13, 12, 1.79), stone, .007)
    for x in (2.27, 2.64, 3.01):
        box((x, .11, -2.41), (.146, 12, 1.12), plaster, .008)
    box((1.555, 0, -2.114), (.028, 12, .028), bronze, .002)
    sunlight((5, 5, 6), 5.05, 2.5)
    flag(6.68, 5.23, 6, 1.2, -39)
    flag(5.59, 5.23, 6, .084, -39)
    light((-3, 3, 3), 5, 6, 126, (.88, .91, 1))
    light((2.02, 2, -3.1), 1.2, 5, 115)


def loft():
    wood = aggregate('Walnut', (.182, .065, .024), 53, .34, .41, 0, (6, .055, 1))
    umber = aggregate('Smoked oak', (.058, .026, .016), 73, .37, .44, 0, (.054, 1, 5))
    wine = aggregate('Wine lacquer', (.123, .012, .008), 143, .24, .39)
    bronze = mat('Bronze', (.33, .189, .091), .27, .96)
    box((0, -1.44, 1.31), (14, .305, 6.92), umber, .008)
    box((0, 0, -3.72), (24, 12, .5), wine)
    for i in range(7):
        box((-2.84 + .46*i, 0, -2.58), (.453, 12, .8), wood, .008)
    for i in range(13):
        box((2.11 + .089*i, 0, -2.61), (.051, 12, .82), wood, .006)
    for y in (.16, 1.83):
        box((1.12, y, -2.85), (1.99, .029, 1.5), bronze, .004)
    light((4, 2, 3), 1.4, 6, 211)
    light((-3, .2, 4), 2, 3, 65, (.84, .93, 1))
    light((1.65, 3.17, -2.46), 1.17, 1.82, 61, (1, .6, .31))
    sunlight((-6, 3, 4), 4.6, 3.1)
    flag(-11.43, 5, 6, 1.94, 29)
    flag(-9.65, 5, 6, .093, 29)


def stone():
    clay = aggregate('Sand', (.41, .278, .21), 81, 1.47)
    chalk = aggregate('Travertine', (.73, .658, .546), 95, 1.64, .69, 0, (1.17, 2.4, 1))
    umber = aggregate('Oxide red', (.475, .063, .011), 77, 1.2)
    box((0, 0, -.7), (15, 15, .12), clay)
    box((-2.36, 1.04, -.485), (2.36, 5.2, .31), umber, .011, -32)
    cylinder((.55, -.34, -.063), 2.674, .525, chalk, .016)
    flag(6.1, 2, 3.3, 2.7, -38)
    flag(4.14, 2, 3.3, .13, -38)
    sunlight((4, 3, 5), 4.6, 4)
    light((-3, 1, 4), 4.8, 4, 120, (.83, .91, 1))


def slate():
    alloy = aggregate('Etched aluminium', (.147, .171, .228), 132, .18, .38, .91, (5, .091, 1))
    graphite = aggregate('Gunmetal', (.038, .046, .066), 145, .26, .45, .73, (.29, 5, 1))
    dark = mat('Recess', (.008, .01, .014), .71)
    box((0, 0, -.58), (15, 15, .13), dark)
    for i in range(84):
        x = i*.113 - 4.69
        box((x*cos(.42), x*sin(.42), -.381), (.106, 13, .263), alloy, .041, 24)
    box((0, 0, -.092), (4.56, 8, .306), graphite, .014, -16)
    light((2.51, 1.14, 4), 2.32, 5, 232, (.855, .911, 1))
    light((-3.83, .42, 3), .66, 4, 131)
    light((-.4, -4, 2), 5.3, .6, 201)
    flag(-5.46, 2, 3, 2.87, 47)
    sunlight((-5, 3, 6), 4.64, 5)


cameras = {'desk': (6, -12), 'loft': (6, -12), 'stone': (6, 0), 'slate': (6, 0)}
if __name__ == '__main__':
    for name in names:
        bake(name, globals()[name], cameras.get(name))
    Path(dest, 'sets.json').write_text(json.dumps(sets))
