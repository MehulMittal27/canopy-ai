"""Writes openapi.json and web/types.ts from the models. Run it after every change in api/models.py."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT))
from api.main import app  # noqa: E402

spec = app.openapi()
(ROOT / "openapi.json").write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", "utf-8")


def ts(s: dict) -> str:
    if "$ref" in s:
        return s["$ref"].split("/")[-1]
    if "const" in s:
        return json.dumps(s["const"])
    if "enum" in s:
        return " | ".join(json.dumps(v) for v in s["enum"])
    if "anyOf" in s:
        return " | ".join(dict.fromkeys(ts(x) for x in s["anyOf"]))
    if s.get("type") == "array":
        inner = ts(s["items"])
        return f"({inner})[]" if "|" in inner else f"{inner}[]"
    return {"string": "string", "integer": "number", "number": "number", "boolean": "boolean", "null": "null"}.get(s.get("type"), "unknown")


out = ["/* Made by scripts/export.py from api/models.py. Do not edit by hand. */", ""]
for name, s in sorted(spec["components"]["schemas"].items()):
    if name in ("HTTPValidationError", "ValidationError"):
        continue
    if s.get("description"):
        out.append(f"/** {' '.join(s['description'].split())} */")
    out.append(f"export interface {name} {{")
    for key, p in s.get("properties", {}).items():
        if p.get("description"):
            out.append(f"  /** {p['description']} */")
        out.append(f"  {key}{'' if key in s.get('required', []) else '?'}: {ts(p)};")
    out += ["}", ""]
(ROOT / "web" / "types.ts").write_text("\n".join(out), "utf-8")
print(len(spec["paths"]), "addresses,", len(spec["components"]["schemas"]), "types")
