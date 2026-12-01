import bpy, sys
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
p=bpy.data.objects['Plane.007']
print('PLANE vcol', [c.name for c in p.data.color_attributes], 'mats', [s.material.name if s.material else None for s in p.material_slots], 'verts', len(p.data.vertices))
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'):
        print('drop', o.name, len(o.data.vertices)); bpy.data.objects.remove(o)
for act in list(bpy.data.actions): bpy.data.actions.remove(act)
for o in bpy.data.objects:
    if o.animation_data: o.animation_data_clear()
kw=dict(filepath=a[1], export_format='GLB', export_animations=False, export_morph=False)
try: bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE')
except TypeError: bpy.ops.export_scene.gltf(**kw, export_colors=True)
