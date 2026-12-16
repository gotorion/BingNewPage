"""生成 BingNewPage 的扩展图标（圆角蓝底 + 白色 b）。"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "icons"
OUT_DIR.mkdir(parents=True, exist_ok=True)

BASE = 512
GRADIENT_FROM = (42, 116, 238)   # 亮蓝
GRADIENT_TO = (23, 74, 228)      # Bing 蓝
FONT_CANDIDATES = [
    Path(r"C:\Windows\Fonts\segoeuib.ttf"),
    Path(r"C:\Windows\Fonts\seguisb.ttf"),
    Path(r"C:\Windows\Fonts\arialbd.ttf"),
]


def build_icon() -> Image.Image:
    # 背景：斜向蓝色渐变，圆角矩形，超采样后缩小。
    scale = 2
    size = BASE * scale
    bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pixels = bg.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            r = round(GRADIENT_FROM[0] * (1 - t) + GRADIENT_TO[0] * t)
            g = round(GRADIENT_FROM[1] * (1 - t) + GRADIENT_TO[1] * t)
            b = round(GRADIENT_FROM[2] * (1 - t) + GRADIENT_TO[2] * t)
            pixels[x, y] = (r, g, b, 255)

    mask = Image.new("L", (size, size), 0)
    draw_mask = ImageDraw.Draw(mask)
    radius = int(size * 0.23)
    draw_mask.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    bg.putalpha(mask)

    # 白色小写 b：粗体、靠中偏下，略微倾斜的动感来自字形本身。
    font_path = next((p for p in FONT_CANDIDATES if p.exists()), None)
    if font_path is None:
        raise SystemExit("找不到可用的系统粗体字体")
    font = ImageFont.truetype(str(font_path), int(size * 0.70))
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    # 让 b 的视觉中心大致落在画布中心。
    left, top, right, bottom = draw.textbbox((0, 0), "b", font=font)
    text_w, text_h = right - left, bottom - top
    x = (size - text_w) / 2 - left
    y = (size - text_h) / 2 - top - int(size * 0.015)
    draw.text((x, y), "b", font=font, fill=(255, 255, 255, 255))
    bg.alpha_composite(layer)

    return bg.resize((BASE, BASE), Image.Resampling.LANCZOS)


def main() -> None:
    icon = build_icon()
    for size in (16, 32, 48, 128):
        icon.resize((size, size), Image.Resampling.LANCZOS).save(
            OUT_DIR / f"icon{size}.png", optimize=True
        )
    print("icons written to", OUT_DIR)


if __name__ == "__main__":
    main()
