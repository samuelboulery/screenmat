"""Scènes à trois surfaces, dans l'ordre Mac, iPad, iPhone.
L'unité commune est celle du portable. Les appareils debout sont posés sur
leur tranche et maintenus par une béquille derrière la vitre."""
from math import cos, radians, sin
import bpy
from architecture import aggregate
from handheld import pencil, phone, tablet
from notebook import notebook
from pairs import instance
from sets import box, cylinder, flag, light, mat, sunlight

SILVER = (.66, .685, .72)
DARK = (.138, .164, .206)


def portable(x, y, z, angle, tilt, tablet_mode=False, wide=False, tone=SILVER):
    size = .78 if tablet_mode else .616
    if 0 < tilt < 45:
        # Deux pieds de lecture soutiennent le haut de la tablette inclinée.
        for offset in (-.87, .87):
            h = (.5*3.06*size + .79)*sin(radians(tilt))
            y0 = .79*cos(radians(tilt)) + .082*size*sin(radians(tilt))
            a = radians(angle)
            pos = x + offset*cos(a) - y0*sin(a), y + offset*sin(a) + y0*cos(a), z + h/2
            box(pos, (.254, .119, h), mat('Feet', DARK, .51), .022, angle)
    elif tilt:
        # Un pied incliné se glisse sous la partie arrière du boîtier.
        h = (1.14 if tablet_mode else .765)
        alloy = mat('Support', tone, .335, .81)
        height = (3.06 if wide else 3.98) if tablet_mode else 3.1
        depth = .082 if tablet_mode else .172
        y0 = size * (depth*sin(radians(tilt)) - .5*height*cos(radians(tilt)))
        back = y0 + h / 2 * cos(radians(tilt)) / sin(radians(tilt)) + .065
        prop = box((0, 0, z + h / 2), (.56 if tablet_mode else .21, .132, h), alloy, .023, angle)
        prop.location.xy = (x - back*sin(radians(angle)), y + back*cos(radians(angle)))
        prop.rotation_euler.x = radians(tilt-90)
    def build():
        if tablet_mode:
            return tablet(0, 0, 0, 0, tilt, tone, wide)
        return phone(0, 0, 0, 0, tilt, tone)
    return instance(build, (x, y, z), angle, size)


def luminous(name, color, strength):
    material = mat(name, color)
    shader = material.node_tree.nodes['Principled BSDF']
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = strength
    return material


def loggia(stucco):
    # Des arcs en plein cintre creusés dans un voile épais.
    wall = box((0, 4.93, 1.65), (19, .89, 11), stucco)
    for x in (-4.89, -1.04, 2.81, 6.66):
        opening = cylinder((x, 4.93, 1.903), 1.426, 2.3, stucco, tilt=90)
        base = box((x, 4.93, -1.104), (2.852, 2.37, 6.02), stucco)
        for obj in [opening, base]:
            mod = wall.modifiers.new('Void', 'BOOLEAN')
            mod.operation = 'DIFFERENCE'
            mod.object = obj
            obj.hide_render = True
    edge = wall.modifiers.new('Soft edge', 'BEVEL')
    edge.width = .012
    edge.segments = 4
    box((0, 13, 1), (32, .2, 20), luminous('Sky', (.16, .43, .73), 1.38))
    box((0, 10.1, -2.95), (24, 1, 4.8), stucco)
    for x in (-4.2, 1.8, 6.2):
        cylinder((x, 8.33, 1.61), .49, 12, stucco)


def patio():
    sand = aggregate('Limestone', (.792, .689, .528), 82, .94, .68, stretch=(.28, 1, 4))
    tuff = aggregate('Tuff', (.472, .139, .051), 117, .68)
    clay = aggregate('Pink stucco', (.665, .376, .208), 111, .55)
    loggia(clay)
    box((0, -.57, -1.03), (17, 4.69, 2.06), sand, .019)
    box((-3.05, 1.121, .281), (7.72, 4.06, .562), tuff, .012)
    box((-3.05, 1.121, .61), (7.72, 4.06, .096), sand, .008)
    for i in range(31):
        cylinder((-3.67 + .119*i, -.903, .282), .0588, .56, tuff, .003)
    sunlight((-6, -4.23, 6.8), 6.58, 1.6)
    flag(-5.65, -2.2, 5.38, 1.73, -37)
    flag(-4.3, -2.2, 5.38, .093, -37)
    light((4.8, -1, 3.99), 1.16, 5.4, 288, (1, .84, .683))
    light((-3.68, 3.8, 6.4), 2.83, 4.84, 357, (.73, .858, 1))
    light((-1.86, -5.9, 2.64), 1.1, 5, 39)
    return (instance(lambda: notebook(False, 10), (-1.557, .806, .658), 12),
            portable(2.363, -.46, 0, -19, 76, True),
            portable(.573, -1.635, 0, 7, 81, tone=(.614, .446, .272)))


def signal():
    bpy.context.scene.world.color = (.042, .047, .066)
    metal = aggregate('Titanium', (.181, .205, .271), 145, .17, .299, .85, (.092, 2, 1))
    black = mat('Graphite', (.018, .022, .029), .37, .57, .2, 180)
    rubber = mat('Felt', (.022, .023, .028), .77, 0, .56)
    copper = mat('Copper', (.62, .18, .043), .34, .82)
    amber = luminous('Amber', (1, .124, .006), 11)
    box((0, 0, -.83), (28, 26, 1), black)
    # Passerelles en acier brossé et bandeaux lumineux en retrait.
    for i in range(-9, 10):
        box((i*1.272, 0, -.18), (1.259, 21, .36), metal, .014)
    for side in (-1, 1):
        for i in range(16):
            box((side*(3.28+.125*i), 0, .155), (.076, 20, .31), black, .008)
        box((side*3.141, 0, .105), (.147, 20, .21), copper, .012)
        box((side*3.154, 0, .214), (.092, 20, .012), amber, .005)
        light((side*3.24, .12, .48), .12, 6.4, 135, (1, .136, .021))
    box((0, 1.72, .127), (6.09, 6.08, .254), black, .033)
    box((0, 1.72, .265), (6.04, 6.04, .023), copper, .004)
    box((0, 1.72, .318), (6.14, 6.12, .083), metal, .012)
    box((0, -3.353, .108), (6.14, 3.67, .216), rubber, .032)
    pencil(-1.833, -3.27, .216, -10)
    cylinder((2.025, 1.619, .715), .91, .711, black, .018)
    cylinder((2.025, 1.619, 1.082), .883, .024, amber, .005)
    cylinder((2.025, 1.619, 1.126), .91, .064, metal, .01)
    light((-5.1, 3, 5.24), 1.46, 4.21, 674, (.548, .723, 1))
    light((3.83, -3.2, 4.65), .596, 5.31, 354, (.98, .882, .74))
    light((2.3, 4.51, 2.6), 2.92, .257, 172, (.749, .86, 1))
    light((4.8, -5.21, .99), .228, 2.92, 63, (.76, .86, 1))
    light((-1.4, -4.88, 2.3), .61, 4.28, 58, (.674, .806, 1))
    return (instance(lambda: notebook(True, 22), (-.784, .476, .3595), 6),
            portable(.645, -3.431, .216, -9, 15, True, True, DARK),
            portable(2.025, 1.619, 1.158, -16, 62))


def canopy():
    lime = aggregate('Mint concrete', (.475, .627, .546), 95, .63, .62)
    cedar = aggregate('Cedar', (.35, .168, .083), 68, .47, .471, 0, (.05, 2, 2))
    jade = aggregate('Glazed tile', (.021, .126, .078), 91, .126, .23)
    bone = mat('Eggshell', (.69, .702, .59), .475, .23)
    nickel = mat('Satin nickel', (.42, .491, .468), .264, .86)
    box((0, 6.11, 3.1), (21, .44, 13), lime)
    cylinder((-3.03, 4.26, 2), 1.48, 10, jade, .012)
    for i in range(18):
        box((.935+i*.247, 3.41, 1.15), (.092, 1.17, 11.6), bone, .009, 29)
    box((0, 0, -.19), (14, 6.08, .38), cedar, .026)
    box((0, 0, -.43), (14, 5.89, .109), nickel, .017)
    box((0, -.36, -1.36), (14, 4.41, 1.84), jade)
    # Dais circulaire en faïence, joints radiaux.
    cylinder((-2.03, .441, .506), 1.836, 1.012, jade, .021)
    for i in range(75):
        angle = radians(4.8*i)
        box((-2.03 + 1.834*sin(angle), .441 - 1.834*cos(angle), .511),
            (.148, .041, 1.008), jade, .007, 4.8*i)
    cylinder((-2.03, .441, 1.036), 1.846, .06, nickel, .008)
    cylinder((-2.03, .441, 1.15), 1.851, .168, lime, .019)
    sunlight((5.19, -4.61, 7.2), 7.61, 1.34)
    for i in range(5):
        flag(1.05 + i*1.356, -2.64, 5.08, .507, 24)
    light((-4.03, 1.22, 4.63), 2.13, 5.12, 368, (.774, .95, .92))
    light((5.33, 1.84, 2.43), 1.78, 4.15, 265, (1, .812, .614))
    light((-2.7, -4.68, 2.43), 1.12, 5.27, 38)
    return (instance(lambda: notebook(False, 14), (1.985, -.17, 0), -11),
            portable(-2.034, .288, 1.234, 21, 67, True, True),
            portable(-.722, -2.265, 0, -13, 78, tone=DARK))
