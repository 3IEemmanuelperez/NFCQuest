"""Extrait des tables de classe du SRD 5.2.1 (français) le nombre de sorts mineurs et de sorts préparés
par niveau, pour les huit classes de lanceurs de sorts, vers data/classes.json.

Usage : python3 scripts/extraire_tables_classes.py chemin/FR_SRD_CC_v5.2.1.pdf
Licence du SRD 5.2.1 : Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

SORTIE = Path(__file__).resolve().parent.parent / "data" / "classes.json"
# titre de la table, nombre de colonnes chiffrées en fin de ligne, position des sorts mineurs (-1 : aucun) et préparés
TABLES = {
    "barde": ("Aptitudes du Barde", 12, 1, 2),
    "clerc": ("Aptitudes du Clerc", 12, 1, 2),
    "druide": ("Aptitudes du Druide", 12, 1, 2),
    "ensorceleur": ("Aptitudes de l’Ensorceleur", 12, 1, 2),
    "magicien": ("Aptitudes du Magicien", 11, 0, 1),
    "occultiste": ("Aptitudes de l’Occultiste", 5, 1, 2),
    "paladin": ("Aptitudes du Paladin", 7, -1, 1),
    "rodeur": ("Aptitudes du Rôdeur", 7, -1, 1),
}


def jetons(texte, titre):
    debut = texte.index("\n" + titre + "\n")
    morceau = texte[debut:debut + 6000].split("\n")
    return [t.strip() for t in morceau if t.strip()]


def table(tok, k, ic, ip):
    lignes = {}
    i = 0
    # début : le « 1 » suivi de « +2 »
    while not (tok[i] == "1" and tok[i + 1] == "+2"):
        i += 1
    niveau = 1
    while niveau <= 20:
        j = i + 2
        fin = j
        while fin < len(tok) and not (tok[fin] == str(niveau + 1) and fin + 1 < len(tok) and tok[fin + 1].startswith("+")):
            fin += 1
        ligne = tok[j:fin]
        if niveau == 20:
            # dernière ligne : elle s'arrête au pied de page
            ligne = ligne[: next(n for n, t in enumerate(ligne) if t.startswith("Document de"))]
        cols = [c for c in ligne][-k:]
        val = lambda n: 0 if n < 0 else int(re.sub(r"\D", "", cols[n]) or 0)
        lignes[niveau] = {"mineurs": val(ic), "prepares": val(ip)}
        i = fin
        niveau += 1
    return [lignes[n] for n in range(1, 21)]


def main():
    doc = pymupdf.open(sys.argv[1])
    texte = "".join(p.get_text() for p in doc)
    sortie = {"_attribution": "Tables de classe du SRD 5.2.1 (CC-BY-4.0).", "classes": {}}
    for cle, (titre, k, ic, ip) in TABLES.items():
        sortie["classes"][cle] = table(jetons(texte, titre), k, ic, ip)
    SORTIE.write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    for cle, t in sortie["classes"].items():
        print(cle, [x["mineurs"] for x in t], [x["prepares"] for x in t])


if __name__ == "__main__":
    main()
