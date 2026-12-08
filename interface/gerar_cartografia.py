"""Empacota os mosaicos JPEG originais de um checkout local de rolux/gtadb.org."""
import base64
import json
from pathlib import Path
import shutil
import subprocess
import sys


def compact(value):
    return json.dumps(value, separators=(",", ":"))


def build(checkout):
    root = Path(__file__).resolve().parent / "cartografia" / "hd"
    root.mkdir(exist_ok=True)
    source = checkout / "maps" / "tiles" / "6" / "day"
    commit = subprocess.check_output(["git", "-C", str(checkout), "rev-parse", "HEAD"], text=True).strip()
    manifest = {"commit": commit, "blocks": [], "inline": {}, "levels": []}
    for z in range(7):
        blocks = {}
        files = list((source / str(z)).glob("*.jpg"))
        if not files:
            raise ValueError(f"Nível {z} sem mosaicos")
        for f in files:
            level, y, x = map(int, f.stem.split(","))
            assert level == z
            key = f"{z}-{x // 8}-{y // 8}"
            block = blocks.setdefault(key, {})
            block[(y % 8) * 8 + x % 8] = base64.b64encode(f.read_bytes()).decode("ascii")
        for key, block in sorted(blocks.items()):
            manifest["blocks"].append(key)
            if z <= 3:
                manifest["inline"][key] = block
            else:
                (root / (key + ".js")).write_text("unpackAtlasTiles(" + compact(key) + "," + compact(block) + ");", encoding="ascii")
        manifest["levels"].append(len(files))
    shutil.copyfile(checkout / "LICENSE-DATA", root / "LICENSE-DATA.txt")
    (root / "indice.json").write_text(compact(manifest), encoding="ascii")
    print(f"{sum(manifest['levels'])} mosaicos, {len(manifest['blocks'])} blocos, {commit}")


if __name__ == "__main__":
    build(Path(sys.argv[1]).resolve())
