"""Extrait les profils de créatures du SRD 5.2.1 en français (PDF officiel de Wizards of the Coast)
vers data/bestiaire.json.

Usage : python3 scripts/extraire_bestiaire.py chemin/FR_SRD_CC_v5.2.1.pdf
(nécessite PyMuPDF : pip install pymupdf)

Le SRD 5.2.1 est publié sous licence Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import pymupdf

PREMIERE_PAGE = 272  # « Monstres de A à Z »
SORTIE = Path(__file__).resolve().parent.parent / "data" / "bestiaire.json"

CHAMPS = {
    "CA": "ca", "Initiative": "initiative", "Pv": "pv", "Vitesse": "vitesse",
    "Compétences": "competences", "Résistances": "resistances", "Vulnérabilités": "vulnerabilites",
    "Immunités": "immunites", "Sens": "sens", "Langues": "langues", "FP": "fp", "Équipement": "equipement",
}
SECTIONS = {"Traits", "Actions", "Actions Bonus", "Réactions", "Actions Légendaires"}
CARACS = {"For": "for", "Dex": "dex", "Con": "con", "Int": "int", "Sag": "sag", "Cha": "cha"}


def propre(t: str) -> str:
    t = t.replace("\t", " ").replace("­", "")
    t = re.sub(r"[  ]+", lambda m: " " if " " in m.group() else " ", t)
    return t


GARDE_TRAIT = {"même", "mêmes", "ci", "là", "dessus", "dessous", "il", "elle", "ils", "elles", "on", "t"}


def joindre(a: str, b: str) -> str:
    """Recolle deux lignes ; une coupure de mot en fin de ligne (« créa- ture ») est réparée."""
    a, b = a.rstrip(), b.strip()
    if not a:
        return b
    if re.match(r"(À volonté|\d+/jour)", b):
        return a + "\n" + b  # listes de sorts : une ligne par fréquence
    if re.search(r"\w-$", a) and b[:1].isalpha():
        mot = re.match(r"[\w’']+", b).group(0)
        return a + b if mot.lower() in GARDE_TRAIT else a[:-1] + b
    return a + " " + b


def nombre(t: str) -> int:
    return int(t.replace("−", "-").replace("–", "-").replace(" ", "").replace(" ", ""))


def slug(nom: str) -> str:
    s = unicodedata.normalize("NFD", nom)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def lignes(doc):
    """Toutes les lignes des pages de monstres, colonne gauche puis droite, avec leurs fragments (police, taille)."""
    for pno in range(PREMIERE_PAGE - 1, len(doc)):
        page = doc[pno]
        milieu = page.rect.width / 2
        lst = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                spans = [s for s in l["spans"] if s["text"].strip()]
                if not spans:
                    continue
                x0, y0 = l["bbox"][0], l["bbox"][1]
                lst.append((0 if x0 < milieu else 1, round(y0, 1), x0, spans, pno + 1))
        lst.sort(key=lambda x: (x[0], x[1], x[2]))
        for col, y, x, spans, p in lst:
            yield spans, (p, col)


def genre(spans):
    s = spans[0]
    f, z = s["font"], round(s["size"], 1)
    texte = "".join(x["text"] for x in spans).strip()
    if f.startswith("GillSans") and z == 11.0:
        return "pied"  # en-tête ou numéro de page
    if f == "GillSans-SemiBold" and z == 26.0:
        return "partie"
    if f == "GillSans-SemiBold" and z == 18.0:
        return "groupe"
    if f == "GillSans-SemiBold" and z == 14.8:
        return "nom"
    if f == "GillSans" and z == 12.0 and texte in SECTIONS:
        return "section"
    if f.startswith("GillSans") and z < 11:
        return "carac"
    if f == "Optima-Bold" and z == 9.0 and texte.split()[0] in CHAMPS:
        return "champ"
    if f == "Optima-Italic" and z == 9.0:
        return "type"
    if f == "Optima-BoldItalic":
        return "entree"
    return "texte"


def extraire(pdf: str):
    doc = pymupdf.open(pdf)
    creatures, partie, groupe = [], "monstre", None
    c = None
    zone = None  # 'entete' | nom de section
    champ = None

    def fin():
        if c:
            creatures.append(c)

    for spans, (page, col) in lignes(doc):
        g = genre(spans)
        texte = propre(re.sub(r":(?=[^\s\u00a0])", ": ", "".join(s["text"] for s in spans))).strip()
        if g == "pied":
            continue
        if g == "partie":
            partie = "animal" if texte == "Animaux" else "monstre"
            groupe = None
            continue
        if g == "groupe":
            groupe = texte
            continue
        if g == "nom":
            fin()
            c = {"nom": texte, "partie": partie, "page": page, "entete": {}, "caracSpans": [], "sections": []}
            if groupe and groupe != texte:
                c["groupe"] = groupe
            zone, champ = "entete", None
            continue
        if c is None:
            continue
        if g == "type" and zone == "entete" and not c["entete"]:
            c["typeLigne"] = (c.get("typeLigne", "") + " " + texte).strip()
            continue
        if g == "section":
            zone = texte
            c["sections"].append({"titre": texte, "intro": "", "entrees": []})
            continue
        if zone == "entete":
            if g == "carac":
                for sp in spans:
                    c["caracSpans"].append((page, col, sp["bbox"][1], sp["bbox"][0], sp["bbox"][2], sp["text"]))
                continue
            if g == "champ":
                label = spans[0]["text"].strip().split()[0]
                champ = CHAMPS[label]
                c["entete"][champ] = texte[len(label):].strip()
                continue
            if champ:
                c["entete"][champ] = joindre(c["entete"][champ], texte)
            continue
        # Corps d'une section
        sec = c["sections"][-1]
        if g == "entree":
            nom_entree = propre("".join(s["text"] for s in spans if s["font"] == "Optima-BoldItalic")).strip()
            reste = texte[len(nom_entree):].strip() if texte.startswith(nom_entree) else texte
            prec = sec["entrees"][-1] if sec["entrees"] else None
            if prec and not prec["texte"] and not prec["nom"].endswith("."):
                # Nom d'entrée coupé sur deux lignes : « Résistance légendaire (3/jour, ou 4/jour dans son » + « antre). »
                prec["nom"] = joindre(prec["nom"], nom_entree)
                prec["texte"] = reste
            else:
                sec["entrees"].append({"nom": nom_entree, "texte": reste})
        elif sec["entrees"]:
            e = sec["entrees"][-1]
            e["texte"] = joindre(e["texte"], texte)
        else:
            sec["intro"] = joindre(sec["intro"], texte)
    fin()
    return creatures


FP_RE = re.compile(r"^(\d+(?:/\d+)?)\s*\((.*)\)$")


def structurer(c):
    e = c.pop("entete")
    out = {"id": slug(c["nom"]), "nom": c["nom"]}
    if "groupe" in c:
        out["groupe"] = c["groupe"]
    out["partie"] = c["partie"]
    nuee = re.match(r"^Nuée\s+de\s+taille\s+(\S+)\s+de\s+(.+?)\s+de\s+taille\s+(\S+),\s*(.+)$", c.get("typeLigne", ""))
    if nuee:
        out["type"] = f"Nuée de {nuee.group(2)} ({nuee.group(3)})"
        out["taille"], out["alignement"] = nuee.group(1), nuee.group(4)
    m = nuee or re.match(r"^(.*?)\s+de\s+taille\s+(.+?),\s*(.+)$", c.get("typeLigne", ""))
    if not m:
        raise ValueError(f"type illisible : {c['nom']} : {c.get('typeLigne')}")
    if not nuee:
        out["type"], out["taille"], out["alignement"] = m.group(1), m.group(2), m.group(3)
    out["ca"] = e["ca"].strip()
    mi = re.match(r"^([+−–-]\s*\d+)\s*\((\d+)\)", e["initiative"])
    out["initiative"] = {"mod": nombre(mi.group(1)), "score": int(mi.group(2))}
    mp = re.match(r"^(\d[\d  ]*)\s*(?:\((.+)\))?", e["pv"])
    out["pv"] = {"moyenne": nombre(mp.group(1))}
    if mp.group(2):
        out["pv"]["formule"] = mp.group(2).strip()
    out["vitesse"] = e["vitesse"].strip()
    # Le tableau des caractéristiques : on recompose chaque rangée à partir de la position des fragments.
    rangees = []
    for sp in sorted(c["caracSpans"], key=lambda x: (x[0], x[1], x[2], x[3])):
        r = rangees[-1] if rangees else None
        if r and r["cle"][:2] == sp[:2] and abs(r["y"] - sp[2]) < 4:
            r["spans"].append(sp)
        else:
            rangees.append({"cle": sp[:2], "y": sp[2], "spans": [sp]})
    lignes_carac = []
    for r in rangees:
        t, fin_x = "", None
        for sp in sorted(r["spans"], key=lambda x: x[3]):
            t += ("" if fin_x is not None and sp[3] - fin_x < 1.5 else " ") + sp[5]
            fin_x = sp[4]
        lignes_carac.append(propre(t))
    texte_carac = " ".join(lignes_carac)
    carac = {}
    for k, val, mod, js in re.findall(
        r"\b(For|Dex|Con|Int|Sag|Cha)\s*(\d+)\s*([+−–-]?\s*\d+)\s*([+−–-]?\s*\d+)", texte_carac
    ):
        carac[CARACS[k]] = {"valeur": int(val), "mod": nombre(mod), "js": nombre(js)}
    if len(carac) != 6:
        raise ValueError(f"caractéristiques incomplètes : {c['nom']} : {texte_carac}")
    out["carac"] = carac
    for k in ("competences", "resistances", "vulnerabilites", "immunites", "sens", "langues", "equipement"):
        if k in e:
            out[k] = e[k].strip()
    mf = FP_RE.match(e["fp"].strip())
    if not mf:
        raise ValueError(f"FP illisible : {c['nom']} : {e['fp']}")
    out["fp"] = mf.group(1)
    details = mf.group(2)
    xp = re.match(r"^(?:PX\s*)?([\d\u00a0 ]+?)\s*(?:ou\s*([\d\u00a0 ]+?)\s*)?(?:PX|,|;|$)", details)
    if not xp:
        raise ValueError(f"PX illisibles : {c['nom']} : {details!r}")
    out["xp"] = nombre((xp.group(2) or xp.group(1)) if out["fp"] == "0" else xp.group(1))
    antre = re.search(r"ou\s*([\d  ]+)\s*dans son antre", details)
    if antre:
        out["xpAntre"] = nombre(antre.group(1))
    bm = re.search(r"BM\s*([+−–-]\s*\d+)", details)
    out["bm"] = nombre(bm.group(1)) if bm else 2
    out["fpTexte"] = e["fp"].strip()
    out["sections"] = [s for s in c["sections"] if s["entrees"] or s["intro"]]
    for s in out["sections"]:
        if not s["intro"]:
            del s["intro"]
        for e in s["entrees"]:
            e["nom"] = e["nom"].rstrip(" .")
    out["page"] = c["page"]
    return out


def typographie(x):
    """Espaces avant « ; » et après « : » partout (texte composé en plusieurs fragments)."""
    if isinstance(x, str):
        x = re.sub(r"(?<=[^\s\u00a0]);", "\u00a0;", x)
        return re.sub(r";(?=[^\s\u00a0])", "; ", x)
    if isinstance(x, list):
        return [typographie(v) for v in x]
    if isinstance(x, dict):
        return {k: typographie(v) for k, v in x.items()}
    return x


def main():
    brutes = extraire(sys.argv[1])
    creatures, ids = [], set()
    for b in brutes:
        s = typographie(structurer(b))
        while s["id"] in ids:  # homonymes éventuels
            s["id"] += "-2"
        ids.add(s["id"])
        creatures.append(s)
    donnees = {
        "_attribution": (
            "Ce travail comprend des documents tirés du Document de Référence du Système 5.2.1 "
            "(« SRD 5.2.1 ») par Wizards of the Coast LLC, disponible à l'adresse "
            "https://www.dndbeyond.com/srd. Le SRD 5.2.1 est distribué sous la licence Creative Commons "
            "Attribution 4.0 International, disponible à l'adresse https://creativecommons.org/licenses/by/4.0/legalcode."
        ),
        "creatures": creatures,
    }
    SORTIE.write_text(json.dumps(donnees, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(creatures)} créatures écrites dans {SORTIE}")


if __name__ == "__main__":
    main()
