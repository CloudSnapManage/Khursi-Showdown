#!/usr/bin/env python3
"""Export the Godot game and package complete, upload-ready itch.io builds."""

import argparse
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "game"
BUILDS = ROOT / "builds"
DEFAULT_TARGETS = ("web", "windows", "macos")
# The editor needs a file extension to choose its exporter. The macOS exporter
# creates the ZIP itself and records executable permissions inside the app.
EXPORTS = {
    "web": ("Web", "index.html"),
    "windows": ("Windows Desktop", "KhursiShowdown.exe"),
    "macos": ("macOS", "KhursiShowdown.zip"),
    "android": ("Android", "KhursiShowdown.apk"),
}


def find_godot(requested):
    candidates = [requested] if requested else ["godot4", "godot", "/Applications/Godot.app/Contents/MacOS/Godot"]
    for candidate in candidates:
        executable = shutil.which(os.path.expanduser(candidate))
        if executable:
            return executable
    raise RuntimeError("Set GODOT_BIN or pass --godot with the path to the standard Godot editor.")


def zip_export(folder, archive):
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as package:
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                package.write(path, path.relative_to(folder))


def export(engine, target, android_release):
    preset, filename = EXPORTS[target]
    mode = "debug" if target == "android" and not android_release else "release"
    suffix = f"android-{mode}.apk" if target == "android" else f"{target}.zip"
    destination = BUILDS / f"khursi-showdown-{suffix}"
    with tempfile.TemporaryDirectory(prefix=f".{target}-", dir=BUILDS) as temp:
        stage = Path(temp) / "export"
        stage.mkdir()
        exported = stage / filename
        subprocess.run([engine, "--headless", "--path", str(GAME),
                        f"--export-{mode}", preset, str(exported)], check=True)
        if not exported.is_file() or exported.stat().st_size == 0:
            raise RuntimeError(f"Godot did not produce the expected {filename} for {preset}.")
        if target == "web" and not (any(stage.glob("*.wasm")) and any(stage.glob("*.pck"))):
            raise RuntimeError("The Web export is missing its engine (.wasm) or game data (.pck).")
        if target in ("web", "windows"):
            packaged = Path(temp) / destination.name
            zip_export(stage, packaged)
        else:
            packaged = exported
        # ZIP and APK both have ZIP containers. Check the package before replacing
        # an earlier good build, including when exporting several targets in one run.
        with zipfile.ZipFile(packaged) as archive:
            bad_member = archive.testzip()
            if bad_member:
                raise RuntimeError(f"Corrupt member in {preset} export: {bad_member}")
        os.replace(packaged, destination)
    print(f"Ready: {destination}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("targets", nargs="*", metavar="TARGET",
                        help="web, windows, macos or android. Defaults to web, windows, macos.")
    parser.add_argument("--godot", default=os.environ.get("GODOT_BIN"),
                        help="Godot editor executable (or set GODOT_BIN)")
    parser.add_argument("--android-release", action="store_true",
                        help="Export the Android APK in release mode using your signing credentials")
    args = parser.parse_args()
    targets = list(dict.fromkeys(args.targets or DEFAULT_TARGETS))
    unknown = [name for name in targets if name not in EXPORTS]
    if unknown:
        parser.error(f"unknown target(s): {', '.join(unknown)}. Choose from {', '.join(EXPORTS)}.")
    if args.android_release and "android" not in targets:
        parser.error("--android-release requires the android target")
    if not (GAME / "export_presets.cfg").is_file():
        parser.error(f"Godot export presets are missing from {GAME}")

    engine = find_godot(args.godot)
    BUILDS.mkdir(exist_ok=True)
    subprocess.run([engine, "--headless", "--path", str(GAME), "--import"], check=True)
    for target in targets:
        export(engine, target, args.android_release)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        print(f"Build failed: {error}", file=sys.stderr)
        sys.exit(1)
