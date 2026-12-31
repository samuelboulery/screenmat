"""Deux appareils à l'échelle dans un même décor. Les coordonnées du téléphone
restent celles de son modèle, la transformation inclut le changement d'unité."""
from math import radians
import bpy
from mathutils import Matrix

from architecture import aggregate
from handheld import phone, tablet, pencil
from notebook import notebook
from sets import box, cylinder, flag, light, mat, sunlight


def instance(build, position, angle=0, scale=1):
    previous = set(bpy.context.scene.objects)
    surface, w, h = build()
    bpy.context.view_layer.update()
    transform = (Matrix.Translation(position) @ Matrix.Rotation(radians(angle), 4, 'Z')
                 @ Matrix.Scale(scale, 4))
    for obj in set(bpy.context.scene.objects) - previous:
        obj.matrix_world = transform @ obj.matrix_world
    return transform @ surface, w, h


def duet():
    limestone = aggregate('Honed stone', (.76, .642, .512), 86, .86, .55)
    plaster = aggregate('Chalk', (.81, .704, .566), 150, .49)
    red = aggregate('Oxblood', (.208, .019, .011), 71, .63, .478)
    brass = mat('Brushed brass', (.412, .237, .099), .34, .86, .11)
    # Banc monolithe et fût cerclé de laiton sur lequel repose le téléphone.
    box((0, .13, -1.08), (16, 4.85, 2.16), limestone, .018)
    box((0, -2.302, -.134), (16, .01, .014), brass, .002)
    cylinder((2.15, -.48, .248), .741, .496, red, .012)
    cylinder((2.15, -.48, .512), .715, .032, brass, .006)
    cylinder((2.15, -.48, .562), .741, .068, red, .01)
    cylinder((2.15, -.297, .95), .104, .708, brass, .019)
    box((0, 5.82, 2), (23, .42, 14), plaster)
    box((3.66, 4.9, 2), (5.18, 1.17, 13), red)
    for i in range(10):
        cylinder((1.28 + i*.462, 4.28, 2.5), .228, 11, red)
    box((-3.44, 3.42, 3.1), (2, 2, 12), limestone)
    sunlight((-6, -4.5, 6), 6.24, 2)
    flag(-4.37, -2.6, 5.16, 1.67, -42)
    flag(-5.84, -2.6, 5.16, .126, -42)
    light((4, 1, 4.61), 1.24, 4.8, 308, (1, .779, .585))
    light((-3.93, -3.2, 4.91), 3, 5, 158, (.81, .896, 1))
    light((2.3, -4, 1.4), .417, 3.51, 26)
    mac = instance(lambda: notebook(False, 11), (-.76, .13, 0), 11)
    mobile = instance(lambda: phone(0, 0, 0, -12, 81, (.59, .505, .411)),
                      (2.15, -.48, .596), scale=.61)
    return mac, mobile


def tandem():
    silver = mat('Reeded aluminium', (.43, .49, .584), .355, .81, .09)
    blue = aggregate('Ultramarine', (.002, .012, .253), 106, .59, .47)
    ink = mat('Anodised metal', (.014, .048, .185), .26, .83)
    porcelain = aggregate('Celadon', (.515, .685, .681), 119, .34, .43)
    box((0, 0, -.827), (14, 14, .22), ink)
    for i in range(-39, 39):
        reed = cylinder((0, i*.145, -.593), .0715, 15, silver)
        reed.rotation_euler.y = radians(90)
    box((-1.42, .6, -.35), (4.61, 8, .70), porcelain, .024, 13)
    cylinder((2.58, -.24, -.167), 1.345, 1.074, blue, .022)
    cylinder((2.58, -.24, .38), 1.319, .02, ink, .007)
    cylinder((2.58, -.24, .405), 1.345, .03, blue, .009)
    pencil(-1.465, -1.834, 0, -77)
    sunlight((-5.7, 3.4, 5.45), 5.48, 1.24)
    flag(-5.36, 1.96, 3.56, 1.55, 33)
    flag(-3.99, 1.96, 3.56, .123, 33)
    light((4.9, 1.84, 3.29), 1.06, 4.5, 382, (.735, .834, 1))
    light((-3.9, -1.12, 2.8), .86, 4.8, 209)
    light((.08, 3.8, 4), 2.14, 4.78, 35)
    pad = tablet(-1.265, .21, 0, 13, 0, (.187, .229, .268), wide=True)
    mobile = instance(lambda: phone(0, 0, 0, -12, 0, (.678, .738, .826)),
                      (2.58, -.24, .42), scale=.717)
    return pad, mobile
