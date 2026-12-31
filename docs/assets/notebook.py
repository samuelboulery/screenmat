"""Portable pour les décors de spaces.py. Le centre de la charnière pivote
indépendamment du châssis, en gardant la dalle dans le repère du produit."""
import bpy
from math import pi, radians
from mathutils import Matrix, Vector
from sets import cylinder, mat, rounded


def slab(name, x, y, top, width, length, radius, height, material, bevel=.002):
    obj = rounded(name, width, length, radius, top, height, material, bevel)
    obj.location.xy = (x, y)
    return obj


def label(text, x, y, ink):
    shape = bpy.data.curves.new('Legend', type='FONT')
    shape.body = text
    shape.align_x = 'CENTER'
    shape.align_y = 'CENTER'
    shape.size = .038 if len(text) > 1 else .051
    shape.materials.append(ink)
    obj = bpy.data.objects.new('Legend', shape)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (x, y, .1584)


def keyboard(rubber):
    cap = mat('PBT', (.017, .017, .019), .45)
    ink = mat('Key print', (.72, .73, .75), .62)
    slab('Inset', 0, .468, .144, 3.32, 1.36, .053, .012, rubber)
    rows = [
        ('esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 @', [1.32] + [1]*13),
        ('~ 1 2 3 4 5 6 7 8 9 0 - = delete', [1]*13 + [1.5]),
        ('tab Q W E R T Y U I O P [ ] \\', [1.5] + [1]*13),
        ('caps A S D F G H J K L : " return', [1.69] + [1]*11 + [1.81]),
        ('shift Z X C V B N M , . / shift', [2.16] + [1]*10 + [2.34]),
        ('fn ctrl opt cmd _ cmd opt < ^ >', [1, 1, 1, 1.25, 4.93, 1.25, 1, 1, 1, 1]),
    ]
    for row, (text, widths) in enumerate(rows):
        x = -1.641
        for key, width in zip(text.split(), widths, strict=True):
            step = 3.282 * width / sum(widths)
            u, v = x + step/2, 1.016 - row*.219
            x += step
            h = .096 if row == 5 and key in '<^>' else .202
            if h == .096:
                v -= .054
            slab('Key', u, v, .158, step-.016, h, .023, .017, cap, .006)
            if key == '@':
                cylinder((u, v, .1583), .079, .001, rubber)
                cylinder((u, v, .1591), .069, .001, cap)
            elif key == '^':
                slab('Arrow', u, v+.108, .158, step-.016, h, .023, .017, cap, .006)
                label('^', u, v+.101, ink)
                label('v', u, v, ink)
            elif key != '_':
                label(key, u, v, ink)


def speakers(rubber):
    """Les deux grilles sont un maillage unique à fleur de métal."""
    verts, faces = [], []
    for side in (-1, 1):
        for i in range(16):
            for j in range(129):
                x = side * (1.701 + .0098*i)
                y = -.164 + .0098*j
                n = len(verts)
                verts.extend([(x + u, y + v, .14325) for u, v in
                              ((-.0027, 0), (0, -.0027), (.0027, 0), (0, .0027))])
                faces.append((n, n+1, n+2, n+3))
    mesh = bpy.data.meshes.new('Microperforations')
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(rubber)
    bpy.context.collection.objects.link(bpy.data.objects.new('Grilles', mesh))


def connectors(rubber, edge):
    for side in (-1, 1):
        ports = [(.969, .149), (.695, .107), (.481, .107), (.28, .043)] if side < 0 else [
            (.976, .17), (.666, .107), (.298, .326)]
        for y, length in ports:
            h = .027 if length > .3 else .045
            for depth, delta, paint in [(1.8952, .009, edge), (1.896, 0, rubber)]:
                slot = slab('Socket', 0, y, .002, h+delta, length+delta, h*.49, .003, paint, .0006)
                slot.rotation_euler.y = side*pi/2
                slot.location.xz = (side * depth, .092)
            if length == .107:
                tongue = slab('USB', 0, y, .003, .009, .081, .004, .003, edge, .0006)
                tongue.rotation_euler.y = side*pi/2
                tongue.location.xz = (side * 1.896, .092)


def palmrest(alloy, rubber, edge):
    for x in (-1.52, 1.52):
        for y in (-1.06, 1.06):
            cylinder((x, y, .011), .131, .022, rubber, .006)
    slab('Bottom', 0, 0, .114, 3.788, 2.67, .147, .093, alloy, .046)
    slab('Deck', 0, 0, .143, 3.79, 2.672, .147, .064, alloy, .005)
    slab('Hinge', 0, 1.246, .147, 3.33, .122, .036, .038, rubber)
    slab('Trackpad rim', 0, -.766, .1434, 1.636, .952, .041, .005, edge)
    slab('Trackpad', 0, -.766, .1438, 1.619, .935, .037, .004, alloy, .001)
    # Prise de doigt biseautée dans la face avant.
    grip = slab('Grip', 0, 0, .001, .606, .033, .016, .004, edge, .0009)
    grip.rotation_euler.x = pi/2
    grip.location = (0, -1.336, .126)
    speakers(rubber)
    connectors(rubber, edge)
    keyboard(rubber)


def notebook(dark=False, opening=12):
    rubber = mat('Seal', (.0032, .0032, .0038), .54)
    body = (.134, .143, .166) if dark else (.68, .69, .71)
    alloy = mat('Satin aluminium', body, .41, .81, .085, 210)
    edge = mat('Anodised lip', tuple(.18*c for c in body), .27, .87)
    glass = mat('Display glass', (.0013, .00145, .00165), .23, .42)
    palmrest(alloy, rubber, edge)
    # Z local du couvercle vers la caméra quand le portable est droit.
    hinge = Matrix.Translation((0, 1.25, .143)) @ Matrix.Rotation(radians(90-opening), 4, 'X')
    for name, w, h, r, face, depth, material, bevel in [
            ('Shell', 3.79, 2.46, .078, -.011, .041, alloy, .012),
            ('Gasket', 3.776, 2.446, .071, -.005, .012, rubber, .003),
            ('Glass', 3.765, 2.435, .065, 0, .008, glass, .002)]:
        obj = rounded(name, w, h, r, face, depth, material, bevel)
        obj.matrix_world = hinge @ Matrix.Translation((0, 1.217, 0))
    strip = rounded('Chin', 3.706, .048, .014, .001, .003, rubber, .001)
    strip.matrix_world = hinge @ Matrix.Translation((0, .054, 0))
    surface = hinge @ Matrix.Translation((0, 1.242, 0)) @ Matrix.Rotation(-pi/2, 4, 'X')
    return surface, 3.68, 2.3
