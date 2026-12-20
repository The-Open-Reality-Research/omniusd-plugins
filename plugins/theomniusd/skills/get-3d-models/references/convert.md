# Convert an OpenUSD model to the requested format

Start with `<destination>/<entrypoint>` inside the complete model directory. If the user supplied a local file, use the specified entry point directly. Preserve the relative paths between the source layers, materials, and textures. Write to a separate output directory. Never overwrite existing files or pass off a renamed extension as a conversion.

## Choose an output format

Use the format the user requested. If they described only the intended use, suggest a format from the table below. Check the available local tools and the formats supported by the target application. If a tool is missing, explain what is needed and how to proceed. If the user only wants the converted file and the environment cannot export it, tell them before downloading the source.

| Intended use | Suggested format | What to deliver or verify |
| --- | --- | --- |
| Web or real-time 3D viewing | GLB or glTF | GLB is convenient for single-file delivery. For separate glTF files, include the generated binary buffers and textures. |
| Further editing in a modeling tool or game engine | FBX | Check units, axes, hierarchy, materials, and any required animation. |
| Static mesh | OBJ | Include the MTL file and referenced textures when materials are present. |
| 3D printing | STL | STL stores triangle geometry only. Match the slicer's units, verify dimensions, and check that the mesh is watertight. |
| Reading or editing USD as text | USDA | Convert the root layer and include its dependencies. |
| Packaging USD with dependencies | USDZ | Check that references resolve and open the package in the target viewer. |

Keep the original OpenUSD package when the user needs working doors, detachable parts, or robot simulation. Mesh or animation exports can lose physics joints, colliders, drives, or simulation behavior. Do not promise a working URDF or MJCF model from a format conversion alone.

## Export GLB, glTF, FBX, OBJ, or STL with Blender

Start with an empty scene. Open the main file through **File → Import → Universal Scene Description**, check the model and textures, then choose the target format under **File → Export**. For GLB and glTF, use the glTF 2.0 exporter and select binary or separate output respectively.

For command-line use, save the example below as `convert.py` in a temporary directory. It uses the Blender 4.5 Python API. Run it only in a fresh background process. The second argument specifies the output file in a new directory. Its extension selects the exporter. Use a new directory for each conversion to avoid overwriting textures with the same name.

```python
import sys
from pathlib import Path
import bpy

src, dst = map(Path, sys.argv[sys.argv.index("--") + 1:])
src = src.resolve(strict=True)
dst = dst.absolute()
exports = {
    ".glb": (bpy.ops.export_scene.gltf, {"export_format": "GLB"}),
    ".gltf": (bpy.ops.export_scene.gltf, {"export_format": "GLTF_SEPARATE"}),
    ".fbx": (bpy.ops.export_scene.fbx, {"path_mode": "COPY", "embed_textures": True}),
    ".obj": (bpy.ops.wm.obj_export, {"export_materials": True, "path_mode": "COPY"}),
    ".stl": (bpy.ops.wm.stl_export, {}),
}
export, options = exports[dst.suffix.lower()]
bpy.ops.wm.read_factory_settings(use_empty=True)
if "FINISHED" not in bpy.ops.wm.usd_import(filepath=str(src)):
    raise RuntimeError("USD import failed")
if not any(o.type == "MESH" and o.data.polygons for o in bpy.context.scene.objects):
    raise RuntimeError("No mesh faces to export. Check the entry point and its dependencies.")
dst.parent.mkdir(parents=True, exist_ok=False)
if "FINISHED" not in export(filepath=str(dst), **options) or not dst.stat().st_size:
    raise RuntimeError("Export failed")
print(dst)
```

Replace the sample paths with the actual paths. If the user specified an existing directory, first export to a new temporary directory. Check filenames and references before moving the complete set of files to the destination.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python "/tmp/convert.py" -- "/path/to/content/model.usdc" "/path/to/export-glb/model.glb"
```

If an existing Python environment has Blender's `bpy` module installed, you can run the same script with that environment's interpreter.

```sh
python3 "/tmp/convert.py" -- "/path/to/content/model.usdc" "/path/to/export-glb/model.glb"
```

If material nodes are incompatible or textures are missing, inspect the import warnings and file paths. Bake materials or reconnect textures as needed, then export again. See the Blender 4.5 API for [USD import and mesh export](https://docs.blender.org/api/4.5/bpy.ops.wm.html) and [glTF and FBX export](https://docs.blender.org/api/4.5/bpy.ops.export_scene.html).

## Convert layers or create a package with OpenUSD tools

Copy the complete model directory to a new location and change to the directory containing the copied entry point. Choose the relevant command pair below. Replace `model.usdc` with the actual entry filename and check that the output filename is available.

```sh
# Convert the binary root layer to readable text.
usdcat model.usdc -o model.usda
usdchecker model.usda

# Write a binary .usd file.
usdcat model.usdc -o model.usd --usdFormat usdc
usdchecker model.usd

# Collect resolvable dependencies and create a USDZ package.
usdzip model.usdz -a model.usdc
usdchecker model.usdz
```

`usdcat` preserves layer references by default. Include dependent files and directories when delivering USDA or USD. Avoid using `--flatten` to bundle textures. It changes the composition structure and can still leave external texture references. See the [OpenUSD tool documentation](https://openusd.org/release/toolset.html#usdcat) for other options.

## Verify and deliver

1. Check the exit status, import and export warnings, and output file sizes. Copy the deliverables and supporting resources into an isolated directory. Reopen the result in an empty scene or the target application and check for absolute paths back to the source directory.
2. Compare geometry, orientation, dimensions, materials, and textures with the original model. Verify any requested animation, joints, or simulation behavior separately. State what was lost or remains unverified.
3. Lead with the output file path, supporting resource locations, and verification results. Include the source and license when known. If only the download or export succeeded, explain what remains incomplete and keep the available source files.
