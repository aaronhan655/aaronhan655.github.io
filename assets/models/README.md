# 3D models for term.html

Drop `.glb` files here, then set `src: /assets/models/<file>.glb` (and optionally `poster: /assets/models/<file>.jpg`)
on the matching slot in `_data/term_studies.yml`. The slot turns into a live viewer: drag to orbit, auto-rotate.

Export from Blender: File > Export > glTF 2.0 (.glb), Apply Modifiers on, Compression (Draco) on, Y-up.
Keep each file under about 20 MB, textures 2048 px or smaller, one clean scene per file, origin at the centre of the model.
Unreal: export the static meshes to FBX, bring them into Blender, then export as above.
