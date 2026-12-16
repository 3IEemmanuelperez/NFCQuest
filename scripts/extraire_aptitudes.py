"""Extrait du SRD 5.2.1 (français) les aptitudes de classe et de sous-classe, niveau par niveau,
et les colonnes utiles des tables de classe (Rages, dé bardique, Conduit divin…), vers data/aptitudes.json.

Usage : python3 scripts/extraire_aptitudes.py chemin/FR_SRD_CC_v5.2.1.pdf
Licence du SRD 5.2.1 : Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

from extraire_bestiaire import joindre, propre, typographie

SORTIE = Path(__file__).resolve().parent.parent / "data" / "aptitudes.json"
PAGES = range(28, 86)
CLASSES = {
    "Barbare": "barbare", "Barde": "barde", "Clerc": "clerc", "Druide": "druide", "Ensorceleur": "ensorceleur",
    "Guerrier": "guerrier", "Magicien": "magicien", "Moine": "moine", "Occultiste": "occultiste",
    "Paladin": "paladin", "Rôdeur": "rodeur", "Roublard": "roublard",
}
# titre de la table, nombre de colonnes chiffrées en fin de ligne, colonnes gardées (nom -> position)
TABLES = {
    "barbare": ("Aptitudes du Barbare", 3, {"rages": 0, "degatsRage": 1}),
    "barde": ("Aptitudes du Barde", 12, {"deBardique": 0}),
    "clerc": ("Aptitudes du Clerc", 12, {"conduitDivin": 0}),
    "druide": ("Aptitudes du Druide", 12, {"formeSauvage": 0}),
    "ensorceleur": ("Aptitudes de l’Ensorceleur", 12, {"pointsSorcellerie": 0}),
    "guerrier": ("Aptitudes du Guerrier", 2, {"secondSouffle": 0}),
    "moine": ("Aptitudes du Moine", 3, {"artsMartiaux": 0, "pointsCredo": 1, "deplacement": 2}),
    "occultiste": ("Aptitudes de l’Occultiste", 5, {"manifestations": 0}),
    "paladin": ("Aptitudes du Paladin", 7, {"conduitDivin": 0}),
    "rodeur": ("Aptitudes du Rôdeur", 7, {"ennemiJure": 0}),
    "roublard": ("Aptitudes du Roublard", 1, {"attaqueSournoise": 0}),
}


def colonnes(texte, titre, k, garder):
    debut = texte.index("\n" + titre + "\n")
    tok = [t.strip() for t in texte[debut:debut + 7000].split("\n") if t.strip()]
    i = 0
    while not (tok[i] == "1" and tok[i + 1] == "+2"):
        i += 1
    lignes = []
    for niveau in range(1, 21):
        fin = i + 2
        # début de la ligne suivante : le niveau, le bonus de maîtrise, puis du texte (les aptitudes)
        while fin < len(tok) and not (
            tok[fin] == str(niveau + 1) and fin + 2 < len(tok) and tok[fin + 1].startswith("+") and not re.fullmatch(r"[+\d]+", tok[fin + 2])
        ):
            fin += 1
        ligne = tok[i + 2:fin]
        if niveau == 20:
            # dernière ligne : les k valeurs qui suivent le texte des aptitudes
            debut_val = next(n for n, t in enumerate(ligne) if n > 0 and not re.search(r"[A-Za-zé]{3}", t) and t != "—" or (n > 0 and t == "—" and re.search(r"[A-Za-zé]{3}", ligne[n - 1])))
            ligne = ligne[debut_val:debut_val + k]
        lignes.append(ligne[-k:])
        i = fin
    return {nom: [l[pos].replace("\xa0", " ") for l in lignes] for nom, pos in garder.items()}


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
                x0 = l["bbox"][0]
                col = 0 if x0 < milieu else 1
                # la ligne de base, plus fiable que la boîte pour l'ordre de lecture
                lst.append((col, round(spans[0]["origin"][1], 1), x0, spans))
        lst.sort(key=lambda x: (x[0], x[1], x[2]))
        for col, y, x, spans in lst:
            yield spans, x - (63 if col == 0 else 313)


def extraire(pdf):
    doc = pymupdf.open(pdf)
    classes = {}
    cls = None
    mode = None  # 'classe', 'sous', None
    titre_sous = ""
    courant = None
    etat = {"italique": False}
    for spans, rel in lignes(doc):
        f, taille = spans[0]["font"], round(spans[0]["size"], 1)
        t = propre("".join(s["text"] for s in spans)).strip()
        if f == "GillSans-SemiBold" and taille == 18 and t in CLASSES:
            cls = classes.setdefault(CLASSES[t], {"aptitudes": [], "sousClasse": {"nom": "", "aptitudes": []}})
            mode = None
            continue
        if cls is None:
            continue
        if f == "GillSans-SemiBold" and taille == 14:
            courant = None
            if t.startswith("Aptitudes de classe"):
                mode = "classe"
            elif t.startswith("Sous-classe"):
                mode = "sous"
                titre_sous = t.split(":", 1)[1].strip() if ":" in t else ""
                cls["sousClasse"]["nom"] = titre_sous
            elif mode == "sous" and not cls["sousClasse"]["aptitudes"] and not t.startswith(("Liste", "Options")):
                cls["sousClasse"]["nom"] = joindre(cls["sousClasse"]["nom"], t).strip()
            elif t.startswith("Options de"):
                mode = "classe"
                courant = {"niveau": 2 if "Métamagie" in t else 1, "nom": t, "texte": []}
                cls["aptitudes"].append(courant)
            else:
                mode = None
            continue
        if mode is None:
            continue
        cible = cls["aptitudes"] if mode == "classe" else cls["sousClasse"]["aptitudes"]
        if f == "GillSans-SemiBold" and taille == 12:
            m = re.match(r"Niveau\s*(\d+)\s*:\s*(.*)", t)
            if m:
                courant = {"niveau": int(m.group(1)), "nom": m.group(2).strip(), "texte": []}
                cible.append(courant)
            elif courant is not None and not courant["texte"] and not courant["nom"].startswith("Options"):
                courant["nom"] = joindre(courant["nom"], t)  # « Niveau 11 : Double attaque » / « supplémentaire »
            elif courant is not None:
                # une option (Métamagie, Manifestation) : un intitulé en gras, suivi de son texte
                courant["texte"].append("§" + t + "§")
            continue
        if courant is None or not f.startswith("Cambria"):
            continue  # tables, encadrés
        italique = f == "Cambria-Italic" and taille == 10
        if courant["texte"] and courant["texte"][-1].startswith("§") and (courant["texte"][-1].endswith("§") or etat["italique"]):
            # l'option : intitulé, puis son coût ou ses prérequis en italique, puis son texte
            dernier = courant["texte"][-1]
            if italique:
                courant["texte"][-1] = (dernier + " _" + t) if dernier.endswith("§") else joindre(dernier, t)
            elif etat["italique"]:
                courant["texte"][-1] = dernier.rstrip(" .") + "_ " + t
            else:
                courant["texte"][-1] = dernier + " " + t
            etat["italique"] = italique
            continue
        etat["italique"] = False
        nouveau = ((4 < rel < 11) and courant["texte"] and re.search(r"[.:!?»)]\s*$", courant["texte"][-1])) or t.startswith("•") or f == "Cambria-BoldItalic" or not courant["texte"]
        if nouveau:
            courant["texte"].append(t)
        else:
            courant["texte"][-1] = joindre(courant["texte"][-1], t)
    for c in classes.values():
        for a in c["aptitudes"] + c["sousClasse"]["aptitudes"]:
            a["nom"] = typographie(a["nom"])
            a["texte"] = [
                ("**" + typographie(p[1:].split("§", 1)[0]) + ".** " + typographie(p.split("§", 2)[2].strip())).strip()
                if p.startswith("§")
                else typographie(p)
                for p in a["texte"]
                if p.strip()
            ]
        c["sousClasse"]["nom"] = typographie(c["sousClasse"]["nom"])
    return classes


def main():
    doc = pymupdf.open(sys.argv[1])
    texte = "".join(p.get_text() for p in doc)
    classes = extraire(sys.argv[1])
    for cle, (titre, k, garder) in TABLES.items():
        classes[cle]["colonnes"] = colonnes(texte, titre, k, garder)
    sortie = {"_attribution": "Aptitudes de classe tirées du SRD 5.2.1 de Wizards of the Coast LLC (CC-BY-4.0).", "classes": classes}
    SORTIE.write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for cle, c in classes.items():
        print(cle, len(c["aptitudes"]), "|", c["sousClasse"]["nom"], len(c["sousClasse"]["aptitudes"]), "|", {k: v[:5] for k, v in c.get("colonnes", {}).items()})


if __name__ == "__main__":
    main()
