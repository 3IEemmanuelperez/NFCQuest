"""Extrait les sorts du SRD 5.2.1 en français (PDF officiel de Wizards of the Coast) vers data/sorts.json.

Usage : python3 scripts/extraire_sorts.py chemin/FR_SRD_CC_v5.2.1.pdf
(nécessite PyMuPDF : pip install pymupdf)

Le SRD 5.2.1 est publié sous licence Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

from extraire_bestiaire import joindre, propre, slug, typographie

PAGES = range(112, 186)  # « Descriptions des sorts » (index 0)
SORTIE = Path(__file__).resolve().parent.parent / "data" / "sorts.json"
CHAMPS = {"Temps d’incantation": "incantation", "Portée": "portee", "Composantes": "composantes", "Durée": "duree"}
CLASSES = {
    "Barde": "barde", "Clerc": "clerc", "Druide": "druide", "Ensorceleur": "ensorceleur", "Magicien": "magicien",
    "Occultiste": "occultiste", "Paladin": "paladin", "Rôdeur": "rodeur",
}


def lignes(doc):
    for pno in PAGES:
        page = doc[pno]
        milieu = page.rect.width / 2
        lst = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                spans = [s for s in l["spans"] if s["text"].strip()]
                if not spans:
                    continue
                if spans[0]["font"] == "GillSans" and round(spans[0]["size"]) == 11:
                    continue  # en-tête de page
                if spans[0]["font"] == "GillSans-SemiBold" and round(spans[0]["size"]) == 11:
                    continue  # numéro de page
                x0, y0 = l["bbox"][0], l["bbox"][1]
                col = 0 if x0 < milieu else 1
                lst.append((col, round(spans[0]["origin"][1], 1), x0, spans, 63 if col == 0 else 313))
        lst.sort(key=lambda x: (x[0], x[1], x[2]))
        for col, y, x, spans, gauche in lst:
            yield spans, x - gauche


def texte(spans):
    return propre("".join(s["text"] for s in spans))


def est_nom(spans):
    s = spans[0]
    return s["font"] == "GillSans-SemiBold" and round(s["size"]) == 12


def est_ecole(spans):
    return spans[0]["font"] == "Cambria-Italic" and round(spans[0]["size"]) == 10


def extraire(pdf):
    doc = pymupdf.open(pdf)
    toutes = list(lignes(doc))
    sorts = []
    courant = None
    i = 0
    while i < len(toutes):
        spans, x = toutes[i]
        suivant = toutes[i + 1][0] if i + 1 < len(toutes) else None
        if est_nom(spans) and suivant and est_ecole(suivant):
            courant = {"nom": texte(spans).strip(), "ecole_ligne": "", "champs": {}, "paras": [], "dernier": None}
            sorts.append(courant)
            i += 1
            # la ligne d'école peut tenir sur deux lignes
            while i < len(toutes) and est_ecole(toutes[i][0]):
                courant["ecole_ligne"] = joindre(courant["ecole_ligne"], texte(toutes[i][0]))
                i += 1
            continue
        if courant is None:
            i += 1
            continue
        t = texte(spans)
        f = spans[0]["font"]
        if f == "GillSans-SemiBold" and round(spans[0]["size"], 1) == 9.5:
            m = re.match(r"\s*([^:]+?)\s*:\s*(.*)", t)
            if m and m.group(1) in CHAMPS:
                courant["champs"][CHAMPS[m.group(1)]] = m.group(2)
                courant["dernier"] = CHAMPS[m.group(1)]
                i += 1
                continue
        if f == "GillSans" and courant["dernier"] and not courant["paras"]:
            cle = courant["dernier"]
            courant["champs"][cle] = joindre(courant["champs"][cle], t)
            i += 1
            continue
        # Le corps : un retrait marque un nouveau paragraphe, comme un intitulé en gras italique.
        nouveau = ((4 < x < 11) and courant["paras"] and re.search(r"[.:!?»)]\s*$", courant["paras"][-1])) or t.startswith("•") or f == "Cambria-BoldItalic" or not courant["paras"]
        if nouveau:
            courant["paras"].append(t.strip())
        else:
            courant["paras"][-1] = joindre(courant["paras"][-1], t)
        courant["dernier"] = None
        i += 1
    return [structurer(s) for s in sorts]


def structurer(s):
    ligne = typographie(s["ecole_ligne"])
    classes = []
    m = re.search(r"\(([^)]*)\)\s*$", ligne)
    if m:
        classes = [CLASSES[c.strip()] for c in m.group(1).split(",") if c.strip() in CLASSES]
    if re.search(r"\bmineure?\b", ligne):
        niveau = 0  # tour de magie : « Évocation mineure (Ensorceleur, Magicien) »
        ecole = re.sub(r"\s*mineure?\b.*", "", ligne).strip()
    else:
        n = re.search(r"du (\d)\s*(?:er|e)\s*niveau", ligne)
        niveau = int(n.group(1)) if n else -1
        ecole = ligne.split(" du ")[0].strip()
    champs = {k: typographie(v.strip()) for k, v in s["champs"].items()}
    duree = champs.get("duree", "")
    inc = champs.get("incantation", "")
    paras = [typographie(p) for p in s["paras"] if p.strip()]
    sup = [p for p in paras if re.match(r"(Emplacement de niveau supérieur|Amélioration de sort mineur)\.", p)]
    corps = [p for p in paras if p not in sup]
    return {
        "id": slug(s["nom"]),
        "nom": typographie(s["nom"]),
        "niveau": niveau,
        "ecole": ecole[:1].upper() + ecole[1:],
        "classes": classes,
        "incantation": inc,
        "rituel": "rituel" in inc.lower() or "rituel" in ligne.lower(),
        "portee": champs.get("portee", ""),
        "composantes": champs.get("composantes", ""),
        "duree": duree,
        "concentration": duree.lower().startswith("concentration"),
        "texte": corps,
        **({"superieur": sup[0]} if sup else {}),
    }


def main():
    sorts = extraire(sys.argv[1])
    sorts.sort(key=lambda s: s["nom"])
    sortie = {
        "_attribution": "Sorts tirés du Document de référence du système 5.2.1 (SRD 5.2.1) de Wizards of the Coast LLC, "
        "disponible sous licence Creative Commons Attribution 4.0 International (CC-BY-4.0).",
        "sorts": sorts,
    }
    SORTIE.write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(len(sorts), "sorts ->", SORTIE)


if __name__ == "__main__":
    main()
