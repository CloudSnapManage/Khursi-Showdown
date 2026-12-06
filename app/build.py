#!/usr/bin/env python3
"""Copy the dependency-free site into dist/ for static hosting."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "dist"
SKIP = {"dist", "__pycache__", ".git", "tests", "build.py", "package.json"}

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()

for item in sorted(ROOT.iterdir()):
    if item.name in SKIP or item.name.startswith("."):
        continue
    dest = OUT / item.name
    if item.is_dir():
        shutil.copytree(item, dest)
    else:
        shutil.copy2(item, dest)

# A tiny build stamp makes it obvious the static output is current.
(OUT / "BUILD.txt").write_text("Sansad Showdown: Nepal — static build\n", encoding="utf-8")
print(f"built {OUT}")
