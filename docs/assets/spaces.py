"""Depuis la racine, après les autres studios :
blender -b --factory-startup -P docs/assets/spaces.py -- /tmp 3200 24 parvis veil
blender -b --factory-startup -P docs/assets/spaces.py -- /tmp 3200 32 arcade nocturne
blender -b --factory-startup -P docs/assets/spaces.py -- /tmp 3200 26 atelier steps rift
blender -b --factory-startup -P docs/assets/spaces.py -- /tmp 3200 18 prism
blender -b --factory-startup -P docs/assets/spaces.py -- /tmp 3200 28 duet tandem
blender -b --factory-startup -P docs/assets/spaces.py -- /tmp 3200 28 patio signal canopy
pnpm exec node docs/assets/sets.ts /tmp 3200 parvis veil arcade nocturne rift prism atelier steps duet tandem patio signal canopy

Z vertical, Y vers le fond. Le tirage / l'écran regarde vers -Y.
"""
import json
from math import cos, radians, sin
from pathlib import Path
import sys
import bpy
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from sets import box, cylinder, dest, light, mat, names, setup, sets, sunlight
from architecture import aggregate
from notebook import notebook
import pairs
import trios
from handheld import phone, tablet, pencil


def aim(scene, target, azimuth, elevation):
    az, el = radians(azimuth), radians(elevation)
    offset = Vector((sin(az) * cos(el), -cos(az) * cos(el), sin(el)))
    scene.camera.location = Vector(target) + 15 * offset
    scene.camera.rotation_euler = offset.to_track_quat('Z', 'Y').to_euler()


def measure(scene, surface, w, h):
    """Exprimer les deux axes tangents et le centre du visuel dans le repère
    du cadre 4:3. Les longueurs locales restent celles du modèle en mètres."""
    bpy.context.view_layer.update()
    span = scene.camera.data.ortho_scale

    def project(x, y):
        p = surface @ Vector((x, 0, -y))
        q = world_to_camera_view(scene, scene.camera, p)
        return Vector(((q.x - .5) * span, (.5 - q.y) * span * .75))

    center = project(0, 0)
    axes = (*(project(1, 0) - center), *(project(0, 1) - center), *center)
    return [w, h, [round(v, 6) if abs(v) > .000001 else 0 for v in axes]]


def wall(location, dims, material, bevel=.006, angle=0):
    return box(location, dims, material, bevel, angle)


def glow(name, color, strength):
    material = mat(name, color)
    shader = material.node_tree.nodes['Principled BSDF']
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = strength
    return material


def screen(location, width, height, angle, material):
    """La face visible est à l'origine du repère, le papier derrière."""
    surface = Matrix.Translation(location) @ Matrix.Rotation(radians(angle), 4, 'Z')
    wall(surface @ Vector((0, .003, 0)), (width, .006, height), material, .001, angle)
    return surface


def shade(position, dims, tilt=0):
    baffle = wall(position, dims, mat('Cutter', (.012, .012, .012)), 0)
    baffle.rotation_euler.y = radians(tilt)
    baffle.visible_camera = False
    baffle.visible_glossy = False


def parvis(scene):
    aim(scene, (.05, 0, 2.02), 21, 9)
    red = aggregate('Red stucco', (.526, .086, .028), 100, .9)
    rose = aggregate('Earth', (.51, .248, .139), 84, 1.17)
    stone = aggregate('Sandstone', (.73, .602, .468), 82, .91)
    alloy = mat('Champagne', (.67, .612, .55), .32, .91)
    black = mat('Graphite', (.019, .016, .014), .48, .71)
    white = mat('Cotton ink', (.95, .95, .95), .82, grain=.5, size=173)
    sky = glow('Azure', (.18, .46, .74), .76)
    wall((1, 13, 0), (50, .1, 33), sky)
    wall((0, 1, -.32), (40, 35, .59), rose)
    for i in range(-4, 5):
        for j in range(-3, 3):
            wall((i * 1.84, j * 1.18, -.03), (1.836, 1.176, .06), stone, .002)
    for i in range(13):
        wall((1.58 + .285*i, 3.3, .103*i), (.284, 5, .206*(i+1)), rose, .003)
    cylinder((-4.32, 4.35, 2.19), 3.8, 8.86, red, .015)
    wall((-2.75, 4.35, 1.14), (9.5, 1.28, 2.65), red)
    wall((2.4, 5.85, 1.9), (3.4, .58, 4.77), stone)
    wall((3.39, 2.14, 4.62), (2.43, 7.66, .34), red)
    for x in (2.25, 2.75, 3.25):
        wall((x, 1.54, 2.23), (.163, 1.09, 4.49), red)
    # Totem de signalétique, deux peaux d'alu sur un noyau sombre.
    wall((0, .095, .032), (2.334, .64, .064), black, .014)
    wall((0, .094, .066), (2.28, .602, .035), alloy)
    wall((0, .114, 1.893), (2.228, .166, 3.63), black, .013)
    for y in (.018, .211):
        wall((0, y, 1.894), (2.25, .028, 3.663), alloy, .007)
    wall((0, .001, 2.081), (2.186, .006, 3.246), black, .002)
    for x in (-1.044, 1.044):
        for z in (.145, .379):
            cylinder((x, .003, z), .012, .013, black, .001, 90)
            cylinder((x, -.004, z), .009, .004, alloy, .001, 90)
    sunlight((-6, -6.5, 8), 6.35, 1.4)
    shade((-4.48, -3.2, 5.62), (2, .06, 14), 29)
    shade((-7.63, -3.2, 5.62), (1.85, .06, 14), 29)
    light((2, -3, 4), 5, 4, 135, (.79, .88, 1))
    return screen((0, -.003, 2.081), 2.14, 3.21, 0, white), 2.14, 3.21


def veil(scene):
    aim(scene, (0, 0, .04), -19, 6)
    steel = mat('Extruded rail', (.63, .67, .72), .235, .91)
    dark = mat('Rail insert', (.035, .043, .048), .34, .81)
    paper = mat('White stock', (.97, .97, .97), .68, grain=.47, size=195)
    milk = mat('Frosted acrylic', (.39, .475, .48), .245, .4)
    cobalt = mat('Ultramarine', (.009, .035, .53), .32, .28)
    wall((0, 3.85, 0), (30, .3, 13), glow('Courtyard', (.64, .82, 1), 1.2))
    wall((-.95, 1.66, 0), (10.4, .12, 12), milk)
    for i in range(82):
        cylinder((-5.1 + .111*i, 1.59, 0), .0554, 11, milk)
    for x in (-3.29, -1.61, .09, 1.76, 3.44):
        wall((x, 1.41, 0), (.04, .43, 10), steel)
    for z in (-1.8, 1.84):
        wall((-.4, 1.365, z), (8.85, .3, .035), steel)
    wall((-3.9, .93, 0), (1.23, .79, 10), cobalt)
    wall((3.14, 1.03, 0), (1.94, .64, 10), cobalt)
    # Deux pinces à profil creux et embouts, câbles sous tension.
    for sign in (-1, 1):
        for x in (-1.48, 1.48):
            cylinder((x, .014, sign * 2.5), .006, 2.94, steel)
            cylinder((x, .014, sign * 1.284), .021, .126, steel, .004)
            cylinder((x, .014, sign * 1.311), .024, .012, dark, .001)
        wall((0, .011, sign * 1.181), (3.73, .068, .068), steel, .011)
        wall((0, -.024, sign * 1.162), (3.71, .003, .005), dark, .001)
        wall((0, .01, sign * 1.18), (3.736, .059, .056), dark, .007)
    sunlight((-5, -6, 6), 5.73, 1.68)
    for i in range(3):
        shade((-2.16 + .72*i, -3, 3), (.258, .045, 12), 33)
    light((-4, -.4, 3), .61, 6, 360, (.82, .9, 1))
    light((3, -1, 1.62), 1.82, 4, 152, (1, .95, .82))
    return screen((0, 0, 0), 3.68, 2.3, 0, paper), 3.68, 2.3


def arcade(scene):
    aim(scene, (0, .47, 1.135), -26, 19)
    chalk = aggregate('Travertine', (.635, .525, .415), 95, 1.3, .64, stretch=(.35, 1, 3.2))
    lime = aggregate('Plaster', (.795, .724, .618), 107, .62)
    brass = mat('Brass', (.49, .274, .096), .27, .88)
    wall((0, .22, -.207), (9.6, 4.23, .414), chalk, .016)
    wall((0, .22, -.45), (9.1, 4.07, .073), brass)
    wall((.77, .22, -1.32), (5.74, 3.91, 1.67), lime)
    wall((0, 9.79, 2), (36, .12, 21), glow('Sky', (.105, .325, .663), .89))
    wall((0, 6.71, -5.2), (25, 3, 3.5), lime)
    wall((-2.54, 4.41, 2.67), (9.92, .58, 11), lime)
    # Ouvrir un oculus dans le voile de béton.
    backdrop = bpy.context.object
    opening = cylinder((-.13, 4.4, 2.53), 1.57, 2, lime, tilt=90)
    cut = backdrop.modifiers.new('Oculus', 'BOOLEAN')
    cut.operation = 'DIFFERENCE'
    cut.object = opening
    opening.hide_render = True
    for i in range(4):
        wall((-4.33 + i*.63, 3.1, 3), (.218, 1.96, 11), chalk)
    for x in (2.91, 3.61, 4.31):
        cylinder((x, 4.31, 2), .21, 12, lime)
    wall((0, 4.16, 5.86), (18, 5.7, .52), lime)
    sunlight((-5, -5.3, 5.8), 7.3, 1.15)
    shade((-3.15, -2.13, 4.17), (1.43, .17, 15), 29)
    shade((-2.11, -2.13, 4.17), (.115, .17, 15), 29)
    light((-3, -1.5, 4.5), 3.1, 5, 110, (.91, .94, 1))
    light((2.61, 2.91, 4.14), 2.24, 4, 136)
    light((1.53, -4.1, 1.82), .91, 4.84, 41)
    return notebook(opening=13)


def nocturne(scene):
    aim(scene, (.03, .34, 1.18), 17, 10)
    scene.world.color = (.034, .038, .064)
    gun = aggregate('Steel', (.126, .151, .20), 125, .134, .305, .93, (.12, 5, 2))
    charcoal = mat('Obsidian', (.011, .012, .018), .41, .68)
    aluminium = mat('Pearl', (.38, .427, .52), .36, .82)
    strip = glow('Cove', (.25, .48, 1), 10)
    wall((0, .3, -.086), (15, 5.11, .172), gun, .023)
    wall((0, .3, -.67), (15, 4.94, .996), charcoal)
    wall((0, 6.61, 2), (28, .31, 13), charcoal)
    for i in range(23):
        wall((.48 + i*.243, 4.1, 2), (.092, 1.32, 12), aluminium, .019, -29)
    for z in (.47, 2.59, 4.71):
        wall((-3.83, 4.81, z), (8.5, .53, 2.1), gun)
    wall((-3.81, 4.058, 2.556), (8.52, .941, .084), charcoal)
    wall((-3.82, 4.101, 2.5), (8.52, .76, .029), strip)
    wall((-3.82, 4.101, 2.442), (8.52, .76, .061), charcoal)
    light((-1.4, 4.11, 2.4), 5.1, .41, 450, (.14, .32, 1))
    light((-3.13, -2.8, 3.34), 1, 3.4, 133, (.82, .91, 1))
    light((4, -.21, 3), 1.26, 5.4, 430, (.7, .86, 1))
    light((1.64, 3.04, 4.49), 1.31, 1.58, 354, (.72, .66, 1))
    light((-.87, -.47, 4.51), 5, 1.41, 151)
    light((2.3, 5.69, .86), 2.82, 2.66, 595, (.139, .321, 1))
    light((.12, -3.2, 1.6), 3.2, .5, 34, (.92, .91, 1))
    bpy.context.object.visible_glossy = False
    return notebook(True, 7)


def rift(scene):
    aim(scene, (0, 0, 1.54), -27, 11)
    scene.world.color = (.047, .039, .05)
    basalt = aggregate('Basalt', (.044, .04, .035), 108, 1.58, .69)
    black = aggregate('Brushed bronze', (.21, .134, .081), 85, .114, .31, .87, (7, 1, .17))
    copper = mat('Copper reveal', (.773, .281, .105), .24, .93)
    wall((0, .04, -.272), (8, 2.11, .544), basalt, .009)
    wall((0, .05, -.555), (8, 2.04, .021), copper)
    wall((0, 0, -1.11), (8, 2, 1), black)
    wall((0, 2.36, 1.8), (14, .21, 12), basalt)
    for i in range(10):
        wall((-3.44 + i*.247, 1.17, 1.1), (.134, 1.18, 8), black, .014, -28)
    wall((1.3, 1.36, 2.77), (4.28, .38, 6), basalt, .006)
    wall((-1.4, 1.91, 1), (.106, .179, 9), glow('Amber', (1, .256, .044), 5))
    wall((1.81, 1.09, 2.49), (.058, .07, 6), copper, .004)
    wall((1.78, 1.04, 2.49), (.023, .018, 6), glow('Line', (1, .449, .17), 3), .002)
    wall((2.96, .71, 2.41), (2.18, .94, 6), black)
    # Rainure d'appui, l'écran passe au-dessus du profil de maintien.
    wall((0, .229, .147), (1.17, .124, .294), black, .012)
    wall((0, .105, .009), (1.29, .306, .018), copper, .009)
    light((-1.15, .81, 2.08), .22, 4, 182, (1, .313, .075))
    light((2.2, -.78, 4.12), .79, 5, 210, (1, .692, .406))
    light((-3.47, -.66, 3.78), .82, 5, 282, (.81, .89, 1))
    light((1.12, -3.72, 2.76), .96, 2.87, 43, (1, .885, .791))
    return phone(0, 0, .018, 0, 83, (.248, .232, .227))


def prism(scene):
    aim(scene, (0, 0, .123), 0, 61)
    stone = aggregate('Celadon', (.42, .62, .554), 74, .82)
    mint = mat('Reeded glass', (.43, .76, .741), .094)
    shader = mint.node_tree.nodes['Principled BSDF']
    shader.inputs['Transmission Weight'].default_value = .83
    shader.inputs['IOR'].default_value = 1.475
    scene.cycles.transmission_bounces = 5
    scene.cycles.max_bounces = 6
    scene.cycles.caustics_refractive = False
    scene.cycles.caustics_reflective = False
    wall((0, 0, -1.34), (22, 24, .21), stone)
    for i, x in enumerate((-2.64, 2.42)):
        cylinder((x, .11-i*.46, -.7), 1.59, 1.078, stone, .019)
    # Pont de verre cannelé. La face supérieure reste plane.
    wall((0, 0, -.048), (5.24, 3.75, .096), mint, .021, -23)
    for i in range(-21, 22):
        v = i*.117
        reed = cylinder((v*cos(radians(23)), -v*sin(radians(23)), -.114), .057, 3.72, mint, .005, 90)
        reed.rotation_euler.z = radians(-23)
    light((3.21, 1.57, 4.34), 1.1, 4.75, 235, (.84, .93, 1))
    light((-3.3, -1.47, 2.65), .58, 4, 125)
    sunlight((-5, 4, 7), 5.34, 2.3)
    shade((-4.215, 2.69, 4), (2.68, 8, .019), 0)
    bpy.context.object.rotation_euler.z = radians(28)
    light((1.24, 2.35, 3.5), .95, 4.5, 41)
    return phone(0, 0, 0, 31, 0, (.77, .764, .725))


def atelier(scene):
    aim(scene, (0, 0, 1.71), 25, 16)
    wood = aggregate('Walnut', (.165, .043, .016), 53, .42, .385, 0, (.069, 3.24, 4))
    oak = aggregate('Oak', (.225, .096, .039), 48, .62, .43, 0, (5, 2, .066))
    clay = aggregate('Limewash', (.716, .624, .502), 96, .72)
    bronze = mat('Bronze', (.264, .124, .074), .28, .9)
    steel = mat('Silver', (.56, .57, .61), .36, .86)
    grip = mat('Rubber', (.018, .016, .011), .77)
    wall((0, .24, -.224), (13, 4.12, .448), wood, .017)
    wall((0, 5.3, 2.44), (19, .45, 12), clay)
    wall((-2.64, 3.44, 2.12), (4.72, .76, 11), oak)
    for i in range(13):
        wall((-.32 - i*.249, 2.88, 2), (.092, .62, 12), oak, .007)
    for z in (.97, 3.34):
        wall((1.75, 4, z), (4.37, 1.87, .076), bronze)
    cylinder((2.44, 3.2, 1), .46, 10, clay)
    # Pied magnétique et pivot en métal satiné.
    wall((0, .246, .016), (1.317, 1.442, .032), grip, .011)
    wall((0, .246, .063), (1.352, 1.488, .077), steel, .027)
    wall((0, .566, .937), (.811, .102, 1.814), steel, .019)
    cylinder((0, .445, 1.756), .136, .826, steel, .008).rotation_euler.y = radians(90)
    wall((0, .197, 1.756), (.59, .528, .121), steel, .008)
    mount = wall((0, .131, 2.131), (1.422, .117, 1.266), steel, .023)
    mount.rotation_euler.x = radians(-25)
    pencil(.095, -.978, 0, -82)
    sunlight((5.64, -4.5, 6), 6.34, 2)
    shade((2.91, -1.6, 4.63), (2.28, .11, 12), -35)
    shade((1.42, -1.6, 4.63), (.179, .11, 12), -35)
    light((4, -2, 3), 1.36, 3.7, 180)
    light((-3, 1.76, 4.5), 1.64, 4.28, 380, (1, .874, .706))
    light((-.27, -4.14, 3.05), .668, 3.63, 33, (.814, .91, 1))
    return tablet(0, 0, .71, 0, 65, (.712, .704, .69), wide=True)


def steps(scene):
    aim(scene, (0, -.05, .014), 0, 61)
    red = aggregate('Cinnabar', (.435, .036, .007), 117, .37, .55)
    tar = mat('Lacquered graphite', (.014, .014, .015), .213, .33)
    vermilion = aggregate('Ceramic', (.669, .04, .004), 225, .132, .42)
    wall((0, 0, -1.58), (20, 20, .217), tar)
    # Un emmarchement en céramique passe sous le plan de lecture.
    angle = radians(31)
    for i in range(-4, 6):
        x = i*.895
        wall((x*cos(angle), x*sin(angle), -.947+i*.091), (.891, 14, .72), red, .013, 31)
    wall((-.13, .021, -.13), (4.68, 5.42, .26), vermilion, .017, -4)
    pencil(1.727, -.486, 0, -14)
    sunlight((-6, 4.34, 5), 5.68, 1.76)
    shade((-5.38, 2.54, 3.29), (2.24, 14, .02))
    bpy.context.object.rotation_euler.z = radians(38)
    light((3.91, 2, 3.64), 1.31, 4.77, 324, (.791, .885, 1))
    light((-2.67, -2, 2.1), .56, 4.78, 176)
    light((-1.64, 2.32, 3.33), 1.27, 4.21, 39)
    return tablet(-.2, 0, 0, -14, 0, (.147, .163, .189))


def render(name, span):
    scene = setup(name, (span, 0))
    if sys.platform == 'darwin':
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.refresh_devices()
        if any(d.use and d.type == 'METAL' for d in prefs.devices):
            scene.cycles.device = 'GPU'
    scene.cycles.sample_clamp_indirect = 4
    if name in CAMERAS:
        aim(scene, *CAMERAS[name])
        module = trios if hasattr(trios, name) else pairs
        primary, *others = getattr(module, name)()
        sets[name] = [span, *measure(scene, *primary), *(measure(scene, *item) for item in others)]
    else:
        sets[name] = [span, *measure(scene, *globals()[name](scene))]
    bpy.ops.render.render(write_still=True)


CAMERAS = {
    'duet': ((.03, .17, 1.22), 0, 15), 'tandem': ((.152, 0, 0), 0, 61),
    'patio': ((0, 0, 1.676), 0, 13),
    'signal': ((0, 0, 1.073), 0, 30),
    'canopy': ((0, 0, 1.635), 0, 18),
}


if __name__ == '__main__':
    spans = {'parvis': 6.36, 'veil': 5.64, 'arcade': 6.33, 'nocturne': 5.99,
             'rift': 5.13, 'prism': 4.67, 'atelier': 6.52, 'steps': 6.51,
             'duet': 6.88, 'tandem': 8.18, 'patio': 8.25, 'signal': 9.57, 'canopy': 9.41}
    for name in names:
        render(name, spans[name])
    path = Path(dest, 'spaces.json')
    previous = json.loads(path.read_text()) if path.exists() else {}
    path.write_text(json.dumps(previous | {name: sets[name] for name in names}))
