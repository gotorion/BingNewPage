"""准备 Microsoft Edge 加载项提交所需的素材与上传包。

用法（在仓库根目录，安装 Pillow 后）：
    python scripts/prepare-store-assets.py

生成：
    store/logo-300.png                    商店扩展徽标（300 × 300）
    store/screenshots/*.png               商店截图（1280 × 800，最多 6 张）
    release/BingNewPage-<version>.zip     可直接上传的扩展包（manifest.json 位于压缩包根目录）
"""

from __future__ import annotations

import importlib.util
import json
import zipfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
STORE_DIR = ROOT / "store"
SCREENSHOT_DIR = STORE_DIR / "screenshots"
RELEASE_DIR = ROOT / "release"
DIST_DIR = ROOT / "dist"

# 与 Microsoft Edge 加载项商店要求一致：截图必须为 640×480 或 1280×800。
STORE_SCREENSHOT_SIZE = (1280, 800)

# 源截图（1440×900）到商店截图的映射；顺序就是提交时的推荐顺序。
SCREENSHOTS = [
    ("home-shortcuts.png", "01-home-with-shortcuts.png"),
    ("panel-background.png", "02-customize-panel.png"),
    ("home-bing-daily.png", "03-bing-daily-wallpaper.png"),
    ("home-custom.png", "04-custom-background.png"),
    ("home-gradient.png", "05-gradient-background.png"),
    ("home-dark.png", "06-dark-theme.png"),
]


def load_icon_builder():
    script_path = ROOT / "scripts" / "generate-icons.py"
    spec = importlib.util.spec_from_file_location("bingnewpage_icons", script_path)
    if spec is None or spec.loader is None:
        raise SystemExit("无法加载图标生成脚本")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.build_icon


def make_logo() -> None:
    icon = load_icon_builder()()
    icon.resize((300, 300), Image.Resampling.LANCZOS).save(STORE_DIR / "logo-300.png", optimize=True)
    print("store logo   -> store/logo-300.png (300×300)")


def make_screenshots() -> None:
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    for source_name, target_name in SCREENSHOTS:
        source = ROOT / "docs" / "screenshots" / source_name
        if not source.exists():
            raise SystemExit(f"缺少源截图：{source}")
        with Image.open(source) as image:
            if image.width * 10 != image.height * 16:
                raise SystemExit(f"截图不是 16:10，无法直接缩放到商店尺寸：{source}")
            resized = image.convert("RGB").resize(STORE_SCREENSHOT_SIZE, Image.Resampling.LANCZOS)
        resized.save(SCREENSHOT_DIR / target_name, optimize=True)
        print(f"store screenshot -> store/screenshots/{target_name} (1280×800)")


def make_zip() -> None:
    manifest_path = DIST_DIR / "manifest.json"
    if not manifest_path.exists():
        raise SystemExit("没有找到 dist/manifest.json，请先运行 pnpm build")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    version = manifest["version"]
    RELEASE_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = RELEASE_DIR / f"BingNewPage-{version}.zip"
    files = sorted(path for path in DIST_DIR.rglob("*") if path.is_file())
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for file_path in files:
            archive.write(file_path, file_path.relative_to(DIST_DIR).as_posix())
    # 上传前检查：manifest.json 必须在压缩包根目录，且不能把 dist 这一层打进去。
    with zipfile.ZipFile(zip_path) as archive:
        names = set(archive.namelist())
        if "manifest.json" not in names:
            raise SystemExit("打包检查失败：manifest.json 不在压缩包根目录")
    size_kb = zip_path.stat().st_size / 1024
    print(f"upload package -> release/{zip_path.name} ({size_kb:.1f} KB, {len(files)} files)")


def main() -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    make_logo()
    make_screenshots()
    make_zip()
    print("\n完成。把 release/*.zip、store/logo-300.png 和 store/screenshots/*.png 上传到 Partner Center。")


if __name__ == "__main__":
    main()
