#!/usr/bin/env python3
"""构建 Digua UI 单文件发行版与完整源码 ZIP。"""
from __future__ import annotations

import base64
from pathlib import Path
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
VERSION = "1.9.0"
SOURCE_FILES = [
    "index.html",
    "README.md",
    "CHANGELOG.md",
    "LICENSE",
    "AFTERGLOW-LICENSE.txt",
    "CONTRIBUTING.md",
    "CODE_OF_CONDUCT.md",
    "SECURITY.md",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "tsup.config.ts",
    "vitest.config.ts",
    "llms.txt",
    "ai-manifest.json",
    ".gitignore",
    ".gitattributes",
    ".editorconfig",
    "requirements-dev.txt",
    "assets/d-robotics-official.jpg",
    "assets/d-robotics-official-transparent.png",
    "assets/d-robotics-official-transparent-white.png",
    "assets/d-robotics-mark-transparent.png",
    "assets/d-robotics-mark-transparent-white.png",
    "tokens/tokens.css",
    "tokens/tokens.json",
    "theme/diguaTheme.ts",
    "styles/base.css",
    "styles/components.css",
    "styles/3d.css",
    "styles/motion.css",
    "styles/extended.css",
    "styles/advanced.css",
    "styles/premium.css",
    "styles/catalog.css",
    "styles/kinetic.css",
    "styles/afterglow.css",
    "scripts/main.js",
    "scripts/afterglow.js",
    "scripts/premium.js",
    "scripts/afterglow-gallery.js",
    "scripts/kinetic.js",
    "scripts/catalog.js",
    "scripts/build.py",
    "scripts/test_e2e.py",
    "scripts/review_portal.py",
    "scripts/verify-package.mjs",
    "scripts/test-compatibility.mjs",
]
SOURCE_DIRS = ["src", "tests", "docs", ".github"]


def build() -> None:
    if not DIST.exists():
        DIST.mkdir()
    subprocess.run(["npm", "run", "build"], cwd=ROOT, check=True)
    subprocess.run(
        ["npm", "pack", "--pack-destination", str(DIST)],
        cwd=ROOT,
        check=True,
        stdout=subprocess.PIPE,
        text=True,
    )
    npm_archive = DIST / f"digua-ui-{VERSION}.tgz"
    if not npm_archive.is_file():
        raise FileNotFoundError(npm_archive)
    archive = DIST / f"digua-ui-v{VERSION}.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
        for relative in SOURCE_FILES:
            path = ROOT / relative
            if not path.is_file():
                raise FileNotFoundError(path)
            bundle.write(path, arcname=f"digua-ui/{relative}")
        for directory in SOURCE_DIRS:
            for path in sorted((ROOT / directory).rglob("*")):
                if path.is_file():
                    relative = path.relative_to(ROOT).as_posix()
                    bundle.write(path, arcname=f"digua-ui/{relative}")
        bundle.write(npm_archive, arcname=f"digua-ui/release/{npm_archive.name}")

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for relative in re.findall(r'<link rel="stylesheet" href="([^"]+)">', html):
        if not relative.startswith("./"):
            continue
        css = (ROOT / relative.removeprefix("./")).read_text(encoding="utf-8")
        html = html.replace(
            f'<link rel="stylesheet" href="{relative}">',
            f"<style>\n/* {relative} */\n{css}\n</style>",
        )
    html = html.replace(
        '<script src="./scripts/main.js"></script>',
        "<script>\n"
        + (ROOT / "scripts/main.js").read_text(encoding="utf-8")
        + "\n</script>",
    )
    html = html.replace(
        '<script src="./scripts/afterglow.js"></script>',
        "<script>\n"
        + (ROOT / "scripts/afterglow.js").read_text(encoding="utf-8")
        + "\n</script>",
    )
    html = html.replace(
        '<script src="./scripts/premium.js"></script>',
        "<script>\n"
        + (ROOT / "scripts/premium.js").read_text(encoding="utf-8")
        + "\n</script>",
    )
    html = html.replace(
        '<script src="./scripts/afterglow-gallery.js"></script>',
        "<script>\n"
        + (ROOT / "scripts/afterglow-gallery.js").read_text(encoding="utf-8")
        + "\n</script>",
    )
    html = html.replace(
        '<script src="./scripts/kinetic.js"></script>',
        "<script>\n"
        + (ROOT / "scripts/kinetic.js").read_text(encoding="utf-8")
        + "\n</script>",
    )
    html = html.replace(
        '<script src="./scripts/catalog.js"></script>',
        "<script>\n"
        + (ROOT / "scripts/catalog.js").read_text(encoding="utf-8")
        + "\n</script>",
    )
    # 官方品牌位图随单文件内嵌；权属与使用边界见页尾声明。
    for relative, mime in (
        ("assets/d-robotics-official-transparent.png", "image/png"),
        ("assets/d-robotics-official-transparent-white.png", "image/png"),
        ("assets/d-robotics-mark-transparent.png", "image/png"),
        ("assets/d-robotics-mark-transparent-white.png", "image/png"),
    ):
        asset_data = base64.b64encode((ROOT / relative).read_bytes()).decode("ascii")
        html = html.replace(f'src="./{relative}"', f'src="data:{mime};base64,{asset_data}"')
    output = DIST / "digua-ui.html"
    output.write_text(html, encoding="utf-8")
    print(f"Built {output} ({output.stat().st_size:,} bytes)")
    print(f"Built {archive} ({archive.stat().st_size:,} bytes)")


if __name__ == "__main__":
    build()
