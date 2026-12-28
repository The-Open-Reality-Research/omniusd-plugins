"""Inspect USD mesh bindings or write part-specific material overrides from stdin."""

import argparse
import json
import os
import sys
from pathlib import Path

from pxr import Sdf, Usd, UsdGeom, UsdShade

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("source", type=Path)
parser.add_argument("output", nargs="?", type=Path, help="new .usda layer")
args = parser.parse_args()
source = args.source.resolve(strict=True)
stage = Usd.Stage.CreateInMemory()
layer = stage.GetRootLayer()
layer.subLayerPaths = [str(source)]
root = Usd.Stage.Open(str(source))
if root.GetDefaultPrim():
    layer.defaultPrim = root.GetDefaultPrim().GetName()
UsdGeom.SetStageMetersPerUnit(stage, UsdGeom.GetStageMetersPerUnit(root))
UsdGeom.SetStageUpAxis(stage, UsdGeom.GetStageUpAxis(root))

bindings = {}
for prim in stage.Traverse():
    if not prim.IsA(UsdGeom.Mesh):
        continue
    material = UsdShade.MaterialBindingAPI(prim).ComputeBoundMaterial()[0]
    if material:
        bindings[str(prim.GetPath())] = material
        if not args.output:
            values = {i.GetBaseName(): str(i.Get()) for i in material.GetInputs()}
            print(prim.GetPath(), material.GetPath(), json.dumps(values))

if not args.output:
    sys.exit()
if args.output.suffix != ".usda":
    parser.error("Choose a new .usda file")
edits = json.load(sys.stdin)
if not isinstance(edits, list) or not edits:
    parser.error("Supply a JSON array of material edits")
used = set()
for edit in edits:
    if not isinstance(edit, dict) or "parts" not in edit:
        parser.error("Each edit needs a parts array")
    parts = edit.pop("parts")
    if not isinstance(parts, list) or not parts or not edit:
        parser.error("Each edit needs mesh paths and at least one material input")
    for key, value in edit.items():
        if key == "color":
            if not isinstance(value, list) or len(value) != 3:
                parser.error("Use three linear RGB components")
        elif key not in ("metallic", "roughness"):
            parser.error(f"Unknown material input: {key}")
        for n in value if key == "color" else [value]:
            if type(n) not in (int, float) or not 0 <= n <= 1:
                parser.error(f"{key} requires values between 0 and 1")

    variants = {}
    for path in parts:
        if path not in bindings or path in used:
            parser.error(f"Expected a unique mesh path from inspection: {path}")
        used.add(path)
        original = bindings[path]
        mesh = stage.GetPrimAtPath(path)
        binding = UsdShade.MaterialBindingAPI.Apply(mesh)
        if binding.GetMaterialBindSubsets():
            parser.error(f"Per-face materials require a separate edit: {path}")
        if original.GetPath() not in variants:
            parent = original.GetPath().GetParentPath()
            name = original.GetPrim().GetName() + "_Edit"
            dest = parent.AppendChild(name)
            suffix = 2
            while stage.GetPrimAtPath(dest):
                dest = parent.AppendChild(f"{name}{suffix}")
                suffix += 1
            variant = UsdShade.Material.Define(stage, dest)
            variant.GetPrim().GetReferences().AddInternalReference(original.GetPath())
            for key, value in edit.items():
                slot = variant.GetInput(key)
                if not slot or slot.HasConnectedSource():
                    parser.error(f"Expected a constant {key} input on {original.GetPath()}")
                slot.Set(tuple(value) if key == "color" else value)
            variants[original.GetPath()] = variant
        variant = variants[original.GetPath()]
        binding.Bind(variant)
        if binding.ComputeBoundMaterial()[0].GetPath() != variant.GetPath():
            parser.error(f"Stronger binding on {path}")
        if "color" in edit:
            UsdGeom.Mesh(mesh).CreateDisplayColorAttr().Set([tuple(edit["color"])])

result = Sdf.Layer.CreateAnonymous(".usda")
result.TransferContent(layer)
relative = os.path.relpath(source, args.output.resolve().parent)
result.subLayerPaths = [Path(relative).as_posix()]
with args.output.open("x", encoding="utf-8") as output:
    output.write(result.ExportToString())
print(args.output.resolve())
