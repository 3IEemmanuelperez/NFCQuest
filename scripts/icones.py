"""Génère les icônes provisoires de l'app (soleil levant sur fond sombre).

Usage : python3 scripts/icones.py   (nécessite Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw

FOND = (20, 18, 26)
AUBE = (232, 135, 58)
SORTIE = Path(__file__).resolve().parent.parent / "public"


def icone(taille: int) -> Image.Image:
    img = Image.new("RGB", (taille, taille), FOND)
    d = ImageDraw.Draw(img)
    cx, horizon, r = taille / 2, taille * 0.62, taille * 0.24
    d.pieslice([cx - r, horizon - r, cx + r, horizon + r], 180, 360, fill=AUBE)
    epaisseur = max(2, taille // 40)
    d.rectangle([taille * 0.18, horizon, taille * 0.82, horizon + epaisseur], fill=AUBE)
    return img


SORTIE.mkdir(exist_ok=True)
for nom, taille in [("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)]:
    icone(taille).save(SORTIE / nom)
    print("écrit", nom)
