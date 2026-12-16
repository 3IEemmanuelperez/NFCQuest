"""5.11 : extrait les règles, le glossaire et les objets magiques du SRD 5.2.1 anglais ou espagnol,
avec la même chaîne que le français (extraire_regles.py), vers data/<langue>/regles.json et glossaire.json.

Usage : python3 scripts/extraire_regles_langue.py en chemin/SRD_CC_v5.2.1.pdf
        python3 scripts/extraire_regles_langue.py es chemin/ES_SRD_CC_v5.2.1.pdf
(nécessite PyMuPDF et wordfreq : pip install pymupdf wordfreq)

Les trois livres ont la même mise en page : seuls les numéros de pages et quelques titres changent.
Le résultat est mis en regard du français, bloc par bloc ; les identifiants restent ceux du français.

Le SRD 5.2.1 est publié sous licence Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import wordfreq

import extraire_regles as R
from extraire_bestiaire_langue import LANGUES as LB, MOTS_DU_LIVRE

RACINE = Path(__file__).resolve().parent.parent

LANGUES = {
    "en": {
        "chapitres": [(5, 18), (19, 27), (83, 86), (87, 88), (89, 103), (104, 107), (176, 191), (192, 203), (204, 253)],
        "sauter": {"Weapons", "Armor", "Spell Descriptions"},
        "objets": "Magic Items A",
    },
    "es": {
        "chapitres": [(5, 20), (21, 31), (89, 93), (94, 96), (97, 113), (114, 118), (194, 210), (211, 222), (223, 277)],
        "sauter": {"Armas", "Armaduras", "Descripciones de conjuros"},
        "objets": "Objetos mágicos de la A",
    },
}


def regler(langue):
    L = LANGUES[langue]
    R.CHAPITRES = L["chapitres"]
    R.SAUTER = L["sauter"]
    propre_fr = R.propre

    def propre(t):
        # Le tiret de césure « doux » (espagnol) en fin de ligne devient un vrai tiret, que joindre() efface.
        return propre_fr(re.sub("­(\\s*)$", "-\\1", t))

    def joindre(a, b):
        a, b = a.rstrip(), b.strip()
        if not a:
            return b
        if re.search(r"\w-$", a) and b[:1].isalpha():
            avant = re.search(r"([A-Za-zÀ-ÿ]+)-$", a)
            apres = re.match(r"[A-Za-zÀ-ÿ]+", b)
            colle = (avant.group(1) + apres.group(0)).lower() if avant and apres else ""
            # « 5-foot- » + « wide » : un mot composé garde son tiret ; « suc- » + « ceed » se recolle.
            if colle and colle not in MOTS_DU_LIVRE and wordfreq.zipf_frequency(colle, langue) < 2.0:
                return a + b
            return a[:-1] + b
        return a + " " + b

    R.propre = propre
    R.joindre = joindre
    # Le repère des objets magiques de A à Z, dans la langue du livre.
    nouvelle_section = R.Extracteur.nouvelle_section

    def nouvelle(self, titre, niveau):
        nouvelle_section(self, titre, niveau)
        # Le titre peut tenir sur deux lignes (« Objetos mágicos de la A » / « a la Z ») : on lit le titre entier.
        if niveau == 2 and not self.saute and self.section is not None and self.section["niveau"] == 2:
            self.mode_objets = self.section["titre"].startswith(L["objets"])
    R.Extracteur.nouvelle_section = nouvelle


def structure(chapitres):
    """La charpente d'un livre : pour comparer les langues."""
    return [[(s["niveau"], [b["t"] for b in s["blocs"]]) for s in c["sections"]] for c in chapitres]


def extraire(langue, pdf):
    import pymupdf
    MOTS_DU_LIVRE.update(m.lower() for p in pymupdf.open(pdf) for m in re.findall(r"[A-Za-zÀ-ÿ]{4,}", p.get_text()))
    regler(langue)
    ex = R.extraire(pdf)
    chapitres = []
    for c in ex.chapitres:
        c["intro"] = R.nettoyer(c["intro"])
        c["sections"] = [dict(s, blocs=R.nettoyer(s["blocs"])) for s in c["sections"]]
        R.remonter_tableaux(c)
        R.rapatrier_tableaux(c)
        c["sections"] = [s for s in c["sections"] if s["blocs"] or s["niveau"] < 4]
        chapitres.append(c)
    objets = [dict(o, blocs=R.nettoyer(o["blocs"])) for o in ex.objets]
    return chapitres, objets


def suite(precedente, rangee):
    """Une rangée de tableau qui n'est que la suite de la précédente (cellules sur deux lignes dans le PDF) :
    une cellule de la précédente finit sur une césure, ou toutes ses cellules remplies commencent en minuscule."""
    if len(rangee) != len(precedente) or re.match(r"^\d", rangee[0]):
        return False
    pleines = [c for c in rangee if c]
    if not pleines:
        return False
    cesure = any(a.endswith(("-", "‑")) and b for a, b in zip(precedente, rangee))
    return cesure or all(c[0].islower() or c[0] in "(“" for c in pleines)


def recoller_tableaux(chapitres, objets, journal=None):
    secs = [s for c in chapitres for s in c["sections"]] + objets
    for s in secs:
        for b in s["blocs"]:
            if b["t"] != "tab":
                continue
            l = b["l"]
            k = 1
            while k < len(l):
                if suite(l[k - 1], l[k]):
                    if journal is not None:
                        journal.append((s.get("titre") or s.get("nom"), l[k - 1], l[k]))
                    l[k - 1] = [R.joindre(a, c) if a and c else a or c for a, c in zip(l[k - 1], l[k])]
                    del l[k]
                else:
                    k += 1


def bagatelles_es(pdf):
    """Le tableau « Bagatelas » (1d100) espagnol, relu colonne par colonne : ses cellules sur plusieurs lignes
    se mélangent quand on lit la page entière."""
    import pdfplumber

    lignes = []
    with pdfplumber.open(pdf) as doc:
        for page in doc.pages[25:32]:
            moitie = page.width / 2
            for col in (page.crop((0, 0, moitie, page.height)), page.crop((moitie, 0, page.width, page.height))):
                t = col.extract_text() or ""
                if "1d100 Bagatela" in t:
                    lignes += t.split("1d100 Bagatela", 1)[1].splitlines()
    rangs = []
    for l in lignes:
        l = R.propre(l)
        m = re.match(r"^(\d\d) (.+)$", l)
        if re.match(r"^\d+ Documento de referencia", l):
            continue
        if m:
            rangs.append([m[1], m[2]])
        elif rangs and l:
            rangs[-1][1] = R.joindre(rangs[-1][1], l)
    return rangs


def reparer_es(chapitres, pdf):
    """Page 208 du SRD espagnol : le tableau des types de créatures (« Tipo de criatura ») avale la colonne voisine,
    qui porte la fin de « Tirada de salvación » et toute l'entrée « Tirada de salvación contra muerte ».
    On rend chaque morceau à sa place."""
    g = next(c for c in chapitres if c["id"] == "glosario-de-reglas")
    S = g["sections"]
    tipo = next(s for s in S if s["titre"] == "Tipo de criatura")
    tab = next(b for b in tipo["blocs"] if b["t"] == "tab")
    if len(tab["l"][0]) == 4 and tab["l"][3][3].startswith("Tirada de salvación contra muerte"):
        reparer_tipo(S, g, tab)
    reparer_bagatelas(chapitres, pdf)


def reparer_tipo(S, g, tab):
    tab["l"] = [ligne[:3] for ligne in tab["l"]]
    k, ts = next((k, s) for k, s in enumerate(S) if s["titre"] == "Tirada de salvación")
    bloc = ts["blocs"][0]
    coupe = "carece de la puntuación de "
    avant, apres = bloc["x"].split(coupe, 1)
    bloc["x"] = avant + coupe + "característica empleada en ella, la fallará automáticamente. _Consulta también_ el capítulo “Cómo jugar” (“Las pruebas con d20”)."
    titre = "Tirada de salvación contra muerte"
    S.insert(k + 1, {"id": g["id"] + "--" + R.slug(titre), "titre": titre, "niveau": ts["niveau"],
                     "blocs": [{"t": "p", "x": "Si un personaje jugador comienza su turno con " + apres}]})


def reparer_bagatelas(chapitres, pdf):
    bag = next(s for c in chapitres for s in c["sections"] if s["titre"] == "Bagatelas")
    rangs = bagatelles_es(pdf)
    if [r[0] for r in rangs] == [f"{i:02d}" for i in range(1, 100)] + ["00"]:
        intro = [b for b in bag["blocs"] if b["t"] == "p"][:1]
        bag["blocs"] = intro + [{"t": "h", "x": "Bagatelas"}, {"t": "tab", "l": [["1d100", "Bagatela"]] + rangs}]


if __name__ == "__main__":
    langue, pdf = sys.argv[1], sys.argv[2]
    chapitres, objets = extraire(langue, pdf)
    if langue == "es":
        reparer_es(chapitres, pdf)
    recoller_tableaux(chapitres, objets)
    dossier = Path(sys.argv[3]) if len(sys.argv) > 3 else RACINE / "data" / langue
    dossier.mkdir(exist_ok=True, parents=True)
    (dossier / "regles-brut.json").write_text(json.dumps({"chapitres": chapitres, "objets": objets}, ensure_ascii=False), encoding="utf-8")
    print(len(chapitres), "chapitres,", sum(len(c["sections"]) for c in chapitres), "sections,", len(objets), "objets")
