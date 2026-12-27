"""Athanor app icon — a character head avatar in a rounded-square tile.

头像来源：DiceBear「Jonna」角色头像（CC0 1.0，可自由使用，无需署名）
https://api.dicebear.com/11.x/jonna/png?seed=Athanor&gender=female&size=256
下载保存在 tmp_icon/jonna_256.png，本脚本把它做成 512 的圆角方块图标并导出多尺寸 ICO。
用法：python app/make_icon.py   （写入 app/ui/icon.png 与 pkg/build/icon.ico / icon.png）
"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                       # E:\Athanor
UI = os.path.join(HERE, "ui")
PKGB = os.path.join(ROOT, "pkg", "build")
SRC = os.path.join(ROOT, "tmp_icon", "jonna_256.png")
os.makedirs(UI, exist_ok=True)
os.makedirs(PKGB, exist_ok=True)

S = 1024
PAD = 44
RAD = 208
TILE = S - PAD * 2

av = Image.open(SRC).convert("RGBA").resize((TILE, TILE), Image.LANCZOS)

# 圆角方块蒙板（与头像同尺寸，paste 要求 source 与 mask 尺寸相同）
mask = Image.new("L", (TILE, TILE), 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, TILE, TILE), radius=RAD, fill=255)

out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
out.paste(av, (PAD, PAD), mask)

# 内缘高光 + 外沿浅影（浅色主题的柔和边）
dd = ImageDraw.Draw(out)
dd.rounded_rectangle((PAD + 4, PAD + 4, S - PAD - 4, S - PAD - 4), radius=RAD - 4, outline=(255, 255, 255, 70), width=4)

# ---- 导出 ----
final = out.resize((512, 512), Image.LANCZOS)
final.save(os.path.join(UI, "icon.png"), optimize=True)
final.resize((256, 256), Image.LANCZOS).save(os.path.join(PKGB, "icon.png"), optimize=True)
final.save(
    os.path.join(PKGB, "icon.ico"),
    format="ICO",
    sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)
print("wrote icon:", os.path.join(UI, "icon.png"), os.path.join(PKGB, "icon.ico"))
