# Edit local OpenUSD materials

Use the selected asset ID and revision or the user's local USD file. Preserve the source package, attribution and license. For a catalog model, follow the [download guide](download.md) when the user requests a download or local copy. If only a remote preview exists, confirm the download before fetching files. Describe local edits separately from the online preview. For a license with an ND condition, flag the restriction on sharing adaptations.

## Inspect and edit

Use a Python environment with OpenUSD bindings (`python -c "from pxr import Usd, UsdShade"`). If needed and available, use `uv run --with usd-core python` for these commands. Resolve the script relative to this skill's directory. Run it on the package entry point with just the input path to list mesh paths, bound materials and input values.

```sh
python "$SKILL_DIR/scripts/edit_materials.py" "$INPUT"
```

Match the user's description to the listed parts. Include matching trim and separate faces as appropriate. Keep lettering, indicators, glass, and interior finishes readable. Use the exact mesh paths from inspection. Group parts by finish and specify only the inputs that change. Values are in [0, 1], with color in linear RGB. A silver finish uses high metallic and moderate roughness. Directional brushing requires additional shader or texture work.

For example, on the dual-dial microwave, give the shell a satin finish while keeping the panel silver even though both originally use Ivory.

```sh
python "$SKILL_DIR/scripts/edit_materials.py" "$INPUT" "$OUT/BlackSilver.usda" <<'JSON'
[
  {"parts":["/Microwave/Case/Wrap","/Microwave/Case/Back","/Microwave/Door/DoorFrame","/Microwave/Button/Plunger"],"color":[0.013,0.014,0.016],"metallic":0.18,"roughness":0.33},
  {"parts":["/Microwave/Case/Fascia","/Microwave/Door/Pull","/Microwave/Power/Face","/Microwave/Timer/Face"],"color":[0.67,0.68,0.70],"metallic":0.84,"roughness":0.29},
  {"parts":["/Microwave/Power/Body","/Microwave/Timer/Body","/Microwave/Power/Knurl","/Microwave/Timer/Knurl","/Microwave/Power/Index","/Microwave/Timer/Index"],"color":[0.008,0.008,0.009]}
]
JSON
```

Choose a fresh output filename beside the package. Each output layer depends on its input. For another pass, inspect the latest output and use it as the next input. The script targets meshes with whole-mesh bindings and constant material inputs named color, metallic and roughness. For textured surfaces, per-face assignments or custom shaders, inspect the graph and explain any unsupported edits.

## Verify and deliver

Reopen the new layer and inspect the bindings again. Check selected parts and at least one untouched part that shared a material. Check the default prim, scale, and hierarchy. Render or inspect the edited file in a local viewer when available. If the user asks to open Blender, import the edited layer into a separate empty scene, frame the object in Material Preview and preserve open work. Report any unverified details. A visual check alone establishes appearance only.

Link the edited entry point and its folder, identify dependencies, and include the source and license. For another format, follow the [conversion guide](convert.md) with the edited layer as input. Keep the source layers together when moving the result.
