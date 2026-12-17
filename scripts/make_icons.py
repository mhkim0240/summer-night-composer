"""Draw the twilight app icon and the Android launcher sizes."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "android" / "app" / "src" / "main" / "res"

BG = (12, 18, 36, 255)
AMBER = (243, 201, 138, 255)
MOON = (232, 238, 255, 255)
INDIGO = (20, 28, 58, 255)


def draw_icon(size: int, padding: float) -> Image.Image:
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    inset = int(size * padding)
    radius = int(size * 0.22)
    draw.rounded_rectangle((inset, inset, size - inset, size - inset), radius=radius, fill=BG)

    cx = size * 0.46
    cy = size * 0.48
    moon = size * 0.24
    draw.ellipse((cx - moon, cy - moon, cx + moon, cy + moon), fill=AMBER)
    cut = size * 0.2
    draw.ellipse((cx - cut + size * 0.1, cy - cut - size * 0.04, cx + cut + size * 0.1, cy + cut - size * 0.04), fill=INDIGO)

    def star(x: float, y: float, r: float) -> None:
        draw.ellipse((x - r, y - r, x + r, y + r), fill=MOON)

    star(size * 0.72, size * 0.28, size * 0.018)
    star(size * 0.78, size * 0.38, size * 0.012)
    star(size * 0.66, size * 0.22, size * 0.01)
    return image


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "PNG")


def main() -> None:
    public = draw_icon(512, 0.0)
    save_png(public, ROOT / "public" / "icon-512.png")

    legacy = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    foreground = {
        "mipmap-mdpi": 108,
        "mipmap-hdpi": 162,
        "mipmap-xhdpi": 216,
        "mipmap-xxhdpi": 324,
        "mipmap-xxxhdpi": 432,
    }
    if not RES.exists():
        print("android res not found, wrote public icon only")
        return

    for path in RES.rglob("splash.png"):
        splash = Image.new("RGBA", Image.open(path).size, BG)
        moon = draw_icon(min(splash.size), 0.08).resize((int(min(splash.size) * 0.42),) * 2, Image.Resampling.LANCZOS)
        splash.paste(moon, ((splash.width - moon.width) // 2, (splash.height - moon.height) // 2), moon)
        save_png(splash, path)

    for folder, size in legacy.items():
        icon = draw_icon(size, 0.0)
        save_png(icon, RES / folder / "ic_launcher.png")
        save_png(icon, RES / folder / "ic_launcher_round.png")
    for folder, size in foreground.items():
        # Adaptive icons are clipped to a circle; keep the moon inside the safe zone.
        icon = draw_icon(size, 0.18)
        save_png(icon, RES / folder / "ic_launcher_foreground.png")
    print("icons written")


if __name__ == "__main__":
    main()
