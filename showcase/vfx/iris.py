"""Build a miniature compact camera from scratch. Run with Blender's bpy 4.5."""
import argparse
import json
from math import cos, pi, radians, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
tokens = json.loads((ROOT / "references/tokens.json").read_text())["iris"]
board = json.loads((ROOT / "iris.json").read_text())
parser = argparse.ArgumentParser()
parser.add_argument("out", type=Path)
parser.add_argument("--frames", type=int, nargs="+")
parser.add_argument("--size", type=int, default=board["width"])
parser.add_argument("--samples", type=int, default=64, help="Maximum adaptive Cycles samples")
parser.add_argument("--export", action="store_true")
parser.add_argument("--pass-name", choices=["clay", "key", "small", "data", "final"], default="final")
opts = parser.parse_args()
if opts.samples < 1 or opts.size < 1:
    parser.error("Size and sample count must be positive.")
if opts.pass_name == "data" and not opts.frames:
    parser.error("Select frames explicitly for the large multilayer EXR files.")
if opts.export and opts.pass_name != "final":
    parser.error("Export the fully lit scene separately from its diagnostic passes.")
opts.out.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = opts.samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 2
scene.cycles.caustics_reflective = False
scene.cycles.caustics_refractive = False
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 6
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = .022 if opts.samples >= 48 else .045
scene.cycles.adaptive_min_samples = min(12 if opts.samples >= 48 else 5, opts.samples)
scene.cycles.sample_clamp_indirect = 2.0
scene.render.use_persistent_data = True
scene.render.use_motion_blur = True
scene.render.motion_blur_shutter = .5
scene.render.resolution_x = scene.render.resolution_y = opts.size
scene.render.resolution_percentage = 100
scene.render.fps = board["fps"]
scene.frame_start, scene.frame_end = 0, board["durationInFrames"] - 1
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 15
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -0.10
scene.world = bpy.data.worlds.new("Soft bounce")
scene.world.color = (.155, .142, .21)
link = scene.collection.objects.link


def color(value):
    def channel(v):
        return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return [channel(v / 255) for v in bytes.fromhex(tokens.get(value, value)[1:])]


def material(name, value, rough=.34, metal=0, coat=0, transmission=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*color(value), 1)
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Coat Weight'].default_value = coat
    shader.inputs['Coat Roughness'].default_value = .16
    shader.inputs['Transmission Weight'].default_value = transmission
    shader.inputs['Emission Color'].default_value = mat.diffuse_color
    shader.inputs['Emission Strength'].default_value = emission
    return mat


shell = material('Lilac enamel', 'body', .3, .08, .4)
trim = material('Periwinkle', 'trim', .26, .23, .35)
grip = material('Soft touch rubber', 'grip', .55)
black = material('Black anodized metal', 'black', .32, .6)
blade = material('Iris blades', '#231D31', .37, .58)
metal = material('Satin aluminium', 'rim', .24, .97)
polish = material('Bright chrome', '#E3DFF9', .095, 1)
paper = material('Ivory ink', 'ink', .48)
lemon = material('Saffron', 'accent', .24, .07, .45)
glass = material('Coated glass', '#9CBAED', .003, 0, 0., 1.)
ar = material('Inner glass', '#475289', .0, 0, 0., 1.)
ar.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.29
dark = material('Iris opening', '#070611', .52)
dark.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .04
blue = material('Optical coating', '#3852A2', .055, .76, .82)
smoke = material('Smoked glass', '#10142A', .065, .67, .71)
pearl = material('Flash diffuser', '#FAF4EC', .29, .3, .3)
led = material('Status lamp', '#FF550D', .22, .25, .32, emission=.5)
plum = material('Lens collar', '#514262', .31, .68)
floor = material('Seamless sweep', 'floor', .63)
clay = material('Clay pass', '#CECAD0', .56)
front = (pi / 2, 0, 0)
zero = (0, 0, 0)


def object3d(name, data, pos, parent=None, rot=zero, mat=None, bevel=0):
    obj = bpy.data.objects.new(name, data)
    link(obj)
    obj.parent = parent
    obj.location = pos
    obj.rotation_euler = rot
    if mat:
        data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Milled edge", 'BEVEL')
        mod.width = bevel
        mod.segments = 5
        mod.harden_normals = True
        obj.modifiers.new("Surface normals", 'WEIGHTED_NORMAL')
    return obj


body = object3d('Pico 35', None, zero)
tube = object3d('Extension', None, (.235, -.50, .922), body)
ring = object3d('Focus', None, zero, tube)
button = object3d('Shutter release', None, (-1.14, -.11, 2.0), body)


def mesh(name, verts, faces):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(verts, [], faces)
    geo.update()
    return geo


def box(name, pos, dims, mat, bevel=.01, parent=body, rot=zero):
    x, y, z = (v / 2 for v in dims)
    geo = mesh(name, [(i*x, j*y, k*z) for k in [-1, 1] for j in [-1, 1] for i in [-1, 1]],
               [(0,2,3,1), (4,5,7,6), (0,1,5,4), (1,3,7,5), (3,2,6,7), (2,0,4,6)])
    return object3d(name, geo, pos, parent, rot, mat, bevel)


def dial(name, pos, r, height, mat, bevel=.005, parent=body, rot=front, inner=0, teeth=0):
    """Turn a solid disk, hollow ring or knurled barrel around its local Z axis."""
    n = teeth * 4 if teeth else (128 if r > .25 else 48)
    verts, faces = [], []
    for radius in [r, inner] if inner else [r]:
        for h in [-height/2, height/2]:
            for i in range(n):
                f = radius + (.009 if teeth and radius == r and i % 4 < 2 else 0)
                a = tau*i/n
                verts.append((f*cos(a), f*sin(a), h))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i,j,j+n,i+n))
        if inner:
            faces.extend([(i+2*n,i+3*n,j+3*n,j+2*n), (i+n,j+n,j+3*n,i+3*n), (i,i+2*n,j+2*n,j)])
    if not inner:
        faces.extend([tuple(reversed(range(n))), tuple(range(n,2*n))])
    geo = mesh(name, verts, faces)
    for poly in geo.polygons:
        if (not teeth and abs(poly.normal.z) < .01):
            poly.use_smooth = True
    return object3d(name, geo, pos, parent, rot, mat, bevel)


def label(text, pos, size, mat=paper, parent=body, angle=0, bold=False):
    data = bpy.data.curves.new(text, type='FONT')
    data.body = text
    data.size = size
    data.align_x = 'CENTER'
    data.align_y = 'CENTER'
    data.extrude = .0015
    data.bevel_depth = .003 if bold else .00035
    data.bevel_resolution = 2
    data.space_character = .93 if bold else 1.08
    return object3d(text, data, pos, parent, (pi/2, -angle, 0), mat)


# Rounded housing with a separate grip, viewfinder, flash and recessed details.
box('Main shell', (0,0,.9845), tokens['bodySize'], shell, .19)
box('Base', (0,.004,.061), (3.23,.86,.105), grip, .047)
box('Foot', (0,.004,.012), (3.04,.73,.024), black, .009)
box('Top lid', (0,0,1.887), (3.248,.894,.174), trim, .085)
box('Grip', (-1.273,-.466,.802), (.83,.31,1.355), grip, .143)
for i in range(11):
    box('Moulded rib', (-1.543+.054*i,-.620,.80), (.030,.033,1.109), plum, .014)
box('Flash recess', (-1.215,-.492,1.69), (.762,.109,.341), metal, .047)
box('Diffuser', (-1.215,-.544,1.69), (.673,.048,.258), pearl, .022)
for i in range(22):
    box('Prism', (-1.517+i*.0288,-.570,1.69), (.012,.008,.217), trim if i%3 else metal, .003)
for d in (-1,1):
    box('Strap fitting', (1.721*d,.032,1.498), (.075,.216,.24), metal, .033)
    dial('Strap eye', (1.77*d,.032,1.495), .091,.086,polish,.012,inner=.044)
box('Finder trim', (1.224,-.486,1.612), (.637,.12,.413), trim,.054)
box('Finder bevel', (1.224,-.542,1.612), (.572,.09,.353), black,.044)
box('Finder glass', (1.224,-.585,1.612), (.488,.046,.269), smoke,.022)
box('Finder optic', (1.224,-.605,1.612), (.299,.026,.175), smoke,.012)
box('Finder cover', (1.224,-.621,1.612), (.476,.013,.252), glass,.006)
for x,z,r,mat in [(1.434,1.17,.072,led),(1.245,1.17,.055,smoke),(-.732,.964,.065,lemon)]:
    dial('Socket',(x,-.509,z),r+.021,.031,black)
    dial('Indicator',(x,-.526,z),r,.026,mat,.012)
for i in range(4):
    for j in range(2):
        dial('Speaker vent', (1.312+.058*i,-.50,.42+j*.058), .016,.011,grip,.003)
label('pico',(-.518,-.506,1.70),.225,grip,bold=True)
label('35', (1.373,-.504,.77),.235,grip,bold=True)
box('Signal', (1.373,-.508,.64), (.235,.018,.031), lemon,.008)

# A hot shoe and two milled dials with a real recess below the release.
box('Accessory mount', (.024,.032,1.994), (.57,.473,.054),black)
for d in (-1,1):
    box('Cold shoe', (.025+d*.206,.032,2.037), (.139,.495,.058),metal,.013)
for x,r in [(-1.14,.303), (1.118,.366)]:
    dial('Dial seat',(x,-.11,1.97),r,.046,black,.008,rot=zero)
    dial('Milled dial',(x,-.11,2.05),r-.022,.137,metal,.004,rot=zero,teeth=64)
    dial('Cap',(x,-.11,2.122),r-.035,.024,black,.006,rot=zero)
dial('Release', (0,0,.146), .19,.097,lemon,.031,button,zero)
dial('Dial face',(1.118,-.11,2.142),.299,.024,trim,.008,rot=zero)
for i in range(20):
    a = tau*i/20
    box('Detent',(1.118+.245*cos(a),-.11+.245*sin(a),2.156),
        (.065 if i%5==0 else .034,.012,.005), black if i else lemon,.001,rot=(0,0,a))

# Fixed bayonet, telescoping sleeve and rotating outer ring.
for radius,y,h,m in [(.856,-.523,.128,plum),(.827,-.588,.05,metal),(.801,-.631,.067,black),
                     (.769,-.692,.084,polish),(.742,-.78,.132,black)]:
    dial('Mount',(.235,y,.922),radius,h,m,.014,inner=.691)
dial('Sleeve',(0,-.245,0),.686,.615,plum,.011,tube,inner=.514)
for y in (-.19,-.29,-.39,-.49):
    dial('Tracking ring',(0,y,0),.688,.024,metal,.003,tube,inner=.65)
for radius,y,h,m,inner,teeth in [
    (.718,-.55,.064,metal,.5,0),(.743,-.612,.075,black,.5,0),
    (.75,-.751,.236,black,.51,128),(.745,-.889,.042,plum,.51,0),
    (.73,-.93,.04,polish,.50,0),(.717,-.958,.043,black,.497,0),
    (.698,-.979,.012,metal,.688,0),(.546,-.978,.018,plum,.497,0),
    (.532,-.989,.009,lemon,.522,0),(.509,-.977,.03,black,.491,0)]:
    dial('Focus barrel',(0,y,0),radius,h,m,.002 if teeth else .004,ring,inner=inner,teeth=teeth)
for i in range(36):
    a = tau*i/36
    box('Distance scale',(.728*cos(a),-.616,.728*sin(a)), (.036,.049 if i%5==0 else .026,.012),
        lemon if i==9 else paper,.001,ring,(0,-a,0))
for word,base,step in [('P I C O   O P T I C S',pi/2,-.091),('1 : 2 . 0     /     3 5  m m',-pi/2,.081)]:
    for i,c in enumerate(word):
        if c == ' ':
            continue
        a = base + (i-(len(word)-1)/2)*step
        label(c,(.616*cos(a),-.982,.616*sin(a)),.102,paper,ring,a-base)
for a in (0,pi):
    dial('Index',(.619*cos(a),-.983,.619*sin(a)),.023,.009,lemon,.002,ring)
for i in range(14):
    dial('Light baffle',(0,-.95+.024*i,0),.5,.027,black,.003,tube,inner=.483-.009*i)
dial('Inner edging',(0,-.83,0),.437,.02,plum,.003,tube,inner=.422)
dial('Optical housing',(0,-.455,0),.506,.24,smoke,.015,tube)
dial('Coated reflector',(0,-.602,0),.409,.024,blue,.003,tube,inner=.334)
dial('Lens well',(0,-.587,0),.35,.038,black,.006,tube,inner=.31)
for i in range(10):
    a = tau*i/10
    verts = [(r*cos(a+b),-.583,r*sin(a+b)) for r,b in [(.149,0),(.323,.55),(.323,1.172),(.149,pi/5-.012)]]
    object3d('Aperture',mesh('Iris leaf',verts,[(0,1,2,3)]),zero,tube,mat=blade if i%2 else black)
dial('Pupil',(0,-.571,0),.168,.02,dark,.001,tube)


def optic(radius, y, sag, mat):
    # A plano-convex element, with separate air gaps on either side.
    n, rows = 128, 32
    vertices, faces = [(0,y-sag,0)], []
    for j in range(1,rows+2):
        t = min(j/rows, 1)
        height = y-sag*(1-t*t) if j <= rows else y-.0+.014
        for i in range(n):
            a = i*tau/n
            vertices.append((radius*t*cos(a),height,radius*t*sin(a)))
    for i in range(n):
        k = (i+1)%n
        faces.append((0,i+1,k+1))
        for j in range(rows):
            p = j*n + 1
            faces.append((p+i,p+i+n,p+k+n,p+k))
    faces.append(tuple(reversed(range(n*rows+1,n*(rows+1)+1))))
    geo = mesh('Convex glass',vertices,faces)
    for face in geo.polygons:
        face.use_smooth = len(face.vertices) < 10 and abs(face.normal.y) > .01
    object3d('Optical element',geo,zero,tube,mat=mat)


optic(.330,-.639,.074,ar)
optic(.418,-.782,.148,glass)
# Physical light sources shape the finish. No baked highlights on the housing.
# Curve the paper sweep upward to keep the horizon out of the shot at lens height.
profile = [(-16,0)] + [(3.5+3*sin(i*pi/96),3-3*cos(i*pi/96)) for i in range(49)] + [(6.5,19)]
sweep = mesh('Seamless', [(x,y,z) for y,z in profile for x in (-18,18)],
              [(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(profile)-1)])
for face in sweep.polygons:
    face.use_smooth = True
object3d('Cyclorama',sweep,zero,mat=floor)


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def softbox(name, pos, power, size, tint, target=(0,0,1)):
    data = bpy.data.lights.new(name, type='AREA')
    data.energy, data.shape, data.size, data.size_y = power, 'RECTANGLE', *size
    data.color = color(tint)
    o = object3d(name, data, pos)
    aim(o, target)
    return o


key = softbox('Warm key',(-3.6,-4.6,6.3),610,(3.4,4.2),'#FFF3E3')
fill = softbox('Bounce',(4.6,-1.6,3.4),250,(3.5,3.5),'#D7DEFF')
rim = softbox('Edge',(1.6,3,4.6),460,(4.8,1.3),'#FFF0F8')
strip = softbox('Moving strip',(-2.2,-4,2.9),32,(.34,2.28),'#FAF8FF')
# Narrow off-axis sources pass in and out of the curved front element.
eyelight = softbox('Blue reflector', (3.1,-5.2,2.45),24,(1.68,.47),'#89ECFF')
bounce = softbox('Violet reflector', (-3.4,-6.5,1.95),66,(1.16,1.23),'#AB9BFF')
for source in [eyelight,bounce]:
    source.data.diffuse_factor = 0
    source.visible_camera = False
cam = object3d('Product camera', bpy.data.cameras.new('Portrait'), (0,-9.2,3.97))
cam.data.lens = 74
scene.camera = cam
# Pose cards. Each tuple records yaw, extension, ring, distance, elevation and strip x.
poses = {
    0:   (-47, -.315, -51, 9.35, 5.0, -3.5),
    56:  (-22, -.51, -30, 8.86, 3.62, -1.9),
    106: ( -3, -.792,  4,  8.88, 1.86,  0.4),
    152: ( 16, -.74,  18,  8.97, 2.8,   2.7),
    190: ( 29, -.59,   7,  9.2, 4.61,   4.2),
    239: ( 17, -.675,  0,  9.0, 3.55,   5.8),
}


def pose(values):
    yaw, tube_y, focus, d, h, strip_x = values
    body.rotation_euler.z = radians(yaw)
    tube.location.y = tube_y
    ring.rotation_euler.y = radians(focus)
    cam.location = (0,-d,h)
    aim(cam, (0,-.24,1.003))
    strip.location.x = strip_x
    strip.location.z = 3.48
    aim(strip,(0,-1,1))
    strip.rotation_euler.rotate_axis("Z",.41)


if opts.pass_name == "clay":
    scene.view_layers[0].material_override = clay
elif opts.pass_name in ("key", "small"):
    for lamp in (fill, strip, rim, eyelight, bounce):
        lamp.hide_render = True
    # Hold energy, placement, set, materials, world and exposure fixed.
    if opts.pass_name == "small":
        key.data.size *= .1
        key.data.size_y *= .1
elif opts.pass_name == "data":
    # A raw scene-linear inspection frame. Keep geometric data outside the
    # display transform. Passes have distinct meanings and are not all additive.
    image = scene.render.image_settings
    image.file_format = 'OPEN_EXR_MULTILAYER'
    image.color_mode = 'RGBA'
    image.color_depth = '32'
    image.exr_codec = 'ZIP'
    layer = scene.view_layers[0]
    layer.use_pass_z = layer.use_pass_normal = layer.use_pass_emit = True
    for lobe in ['diffuse', 'glossy', 'transmission']:
        for component in ['color', 'direct', 'indirect']:
            setattr(layer, f'use_pass_{lobe}_{component}', True)

# Bake the individual actions into one editable animation. Clamped automatic
# handles keep the barrel in the sleeve at the two direction changes.
for frame, values in poses.items():
    pose(values)
    for obj, channel in [(body,'rotation_euler'), (tube,'location'), (ring,'rotation_euler'),
                         (cam,'location'), (cam,'rotation_euler'),
                         (strip,'location'), (strip,'rotation_euler')]:
        obj.keyframe_insert(data_path=channel,frame=frame)
for frame, amount in [(0,0), (93,0), (102,.048), (110,.048), (116,0), (239,0)]:
    button.location.z = 2-amount
    button.keyframe_insert(data_path='location',frame=frame)

if opts.export:
    scene.frame_set(0)
    scene.render.filepath = "//iris/"
    bpy.ops.wm.save_as_mainfile(filepath=str((opts.out / "Iris.blend").resolve()),compress=True)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in [body, *body.children_recursive]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.export_scene.gltf(filepath=str((opts.out / "Iris.glb").resolve()),
                              export_format="GLB", use_selection=True,
                              export_apply=True, export_frame_range=True,
                              export_animation_mode='SCENE', export_anim_scene_split_object=False,
                              export_texcoords=False, export_nla_strips_merged_animation_name="Iris",
                              export_animations=True, export_force_sampling=True)

for frame in opts.frames or ([] if opts.export else range(board["durationInFrames"])):
    if not scene.frame_start <= frame <= scene.frame_end:
        raise ValueError(f"Frame outside storyboard: {frame}")
    scene.frame_set(frame)
    suffix = scene.render.file_extension
    scene.render.filepath = str((opts.out / f"{frame:04d}{suffix}").resolve())
    bpy.ops.render.render(write_still=True)
