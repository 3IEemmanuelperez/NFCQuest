"""5.10 : extrait les sorts du SRD 5.2.1 anglais ou espagnol vers data/<langue>/sorts.json.

Usage : python3 scripts/extraire_sorts_langue.py en chemin/SRD_CC_v5.2.1.pdf
        python3 scripts/extraire_sorts_langue.py es chemin/ES_SRD_CC_v5.2.1.pdf
(nécessite PyMuPDF et wordfreq : pip install pymupdf wordfreq)

Comme pour le bestiaire, c'est une surcouche : pour chaque sort du fichier français (même identifiant),
ses textes dans l'autre langue. Chaque sort est retrouvé par sa signature : niveau, classes, rituel,
concentration, composantes (V, S, M) et la suite des dés de son texte.

Le SRD 5.2.1 est publié sous licence Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

from extraire_bestiaire_langue import LANGUES as LB, MOTS_DU_LIVRE, TIRET_DOUX, joindre, propre

RACINE = Path(__file__).resolve().parent.parent

LANGUES = {
    "en": {
        "debut": "Spell Descriptions",
        "fin": "Rules Glossary",
        "champs": {"Casting Time": "incantation", "Range": "portee", "Components": "composantes", "Component": "composantes", "Duration": "duree"},
        "classes": {"Bard": "barde", "Cleric": "clerc", "Druid": "druide", "Sorcerer": "ensorceleur", "Wizard": "magicien",
                    "Warlock": "occultiste", "Paladin": "paladin", "Ranger": "rodeur"},
        "superieur": r"(Using a Higher-Level Spell Slot|Cantrip Upgrade)\.",
        "niveau": r"Level\s*(\d)",
        "mineur": r"\bCantrip\b",
        "rituel": r"\britual\b",
        "concentration": r"^Concentration",
    },
    "es": {
        "debut": "Descripciones de conjuros",
        "fin": "Glosario de reglas",
        "champs": {"Tiempo de lanzamiento": "incantation", "Alcance": "portee", "Componentes": "composantes", "Componente": "composantes", "Duración": "duree"},
        "classes": {"Bardo": "barde", "Clérigo": "clerc", "Druida": "druide", "Hechicero": "ensorceleur", "Mago": "magicien",
                    "Brujo": "occultiste", "Paladín": "paladin", "Explorador": "rodeur"},
        "superieur": r"(Con un espacio de conjuro de nivel superior|Mejora de truco)\.",
        "niveau": r"de nivel\s*(\d)",
        "mineur": r"^Truco\b",
        "rituel": r"\britual\b",
        "concentration": r"^Concentración",
    },
}


def pages(doc, L):
    debut = next(p for p in range(60, len(doc)) if L["debut"] in doc[p].get_text())
    fin = next(p for p in range(debut + 1, len(doc)) if L["fin"] in doc[p].get_text()[:400])
    return range(debut, fin)


def lignes(doc, L):
    for pno in pages(doc, L):
        page = doc[pno]
        milieu = page.rect.width / 2
        lst = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                spans = [s for s in l["spans"] if s["text"].strip()]
                if not spans or (spans[0]["font"].startswith("GillSans") and round(spans[0]["size"]) == 11):
                    continue  # en-tête et numéro de page
                x0 = l["bbox"][0]
                col = 0 if x0 < milieu else 1
                lst.append((col, round(spans[0]["origin"][1], 1), x0, spans, 63 if col == 0 else 313))
        lst.sort(key=lambda x: (x[0], x[1], x[2]))
        for col, y, x, spans, gauche in lst:
            yield spans, x - gauche


def texte(spans):
    return propre("".join(s["text"] for s in spans))


def coupe(spans):
    brut = "".join(s["text"] for s in spans).rstrip()
    return brut.endswith(TIRET_DOUX) or bool(re.search(r"[a-záéíóúñü]-$", brut))


def est_nom(spans):
    return spans[0]["font"].startswith("GillSans-SemiBold") and round(spans[0]["size"]) == 12


def est_ecole(spans):
    return spans[0]["font"] == "Cambria-Italic" and round(spans[0]["size"]) == 10


def extraire(pdf, L, langue):
    doc = pymupdf.open(pdf)
    MOTS_DU_LIVRE.update(m.lower() for p in doc for m in re.findall(r"[A-Za-zÀ-ÿ]{4,}", p.get_text()))
    toutes = list(lignes(doc, L))
    sorts, c, i, cp = [], None, 0, False
    j = lambda a, b, k: joindre(a, b, k, langue)
    while i < len(toutes):
        spans, x = toutes[i]
        suivant = toutes[i + 1][0] if i + 1 < len(toutes) else None
        if est_nom(spans) and suivant and est_ecole(suivant):
            c = {"nom": texte(spans).strip(), "ecole": "", "champs": {}, "paras": [], "dernier": None}
            sorts.append(c)
            i += 1
            while i < len(toutes) and est_ecole(toutes[i][0]):
                c["ecole"] = j(c["ecole"], texte(toutes[i][0]), cp)
                cp = coupe(toutes[i][0])
                i += 1
            cp = False
            continue
        if c is None:
            i += 1
            continue
        t = texte(spans)
        f = spans[0]["font"]
        if not c["paras"]:
            # Les champs (« Range: Touch »), quelle que soit leur police, tant que le texte n'a pas commencé.
            m = re.match(r"\s*([^:]+?)\s*:\s*(.*)", t)
            if m and m.group(1) in L["champs"]:
                k = L["champs"][m.group(1)]
                c["champs"][k], c["dernier"] = m.group(2), k
                cp = coupe(spans)
                i += 1
                continue
        if f.startswith("GillSans") and c["dernier"] and not c["paras"]:
            c["champs"][c["dernier"]] = j(c["champs"][c["dernier"]], t, cp)
            cp = coupe(spans)
            i += 1
            continue
        # Une ligne coupée par une césure continue toujours le même paragraphe.
        debut = ((4 < x < 11) and c["paras"] and re.search(r"[.:!?»)]\s*$", c["paras"][-1])) or t.startswith("•") or f == "Cambria-BoldItalic"
        nouveau = (not cp and debut) or not c["paras"]
        if nouveau:
            c["paras"].append(t.strip())
        else:
            c["paras"][-1] = j(c["paras"][-1], t, cp)
        cp = coupe(spans)
        c["dernier"] = None
        i += 1
    return sorts


def des(textes):
    return tuple(re.findall(r"\d+d\d+", " ".join(textes)))


def surcouche(s, L):
    ligne = s["ecole"]
    noms = {k.lower(): v for k, v in L["classes"].items()}
    classes = sorted({noms[k.lower()] for k in re.findall(r"[A-Za-zÁ-úñ]+", ligne.split("(")[-1]) if k.lower() in noms})
    n = re.search(L["niveau"], ligne)
    niveau = 0 if re.search(L["mineur"], ligne) else int(n.group(1)) if n else -1
    paras = [p for p in s["paras"] if p.strip()]
    sup = [p for p in paras if re.match(L["superieur"], p)]
    corps = [p for p in paras if p not in sup]
    ch = s["champs"]
    comp = "".join(k for k in "VSM" if re.search(rf"\b{k}\b", ch.get("composantes", "")))
    sig = (niveau, tuple(classes), bool(re.search(L["concentration"], ch.get("duree", ""))), comp, des(corps), des(sup))
    out = {"nom": s["nom"], "ecole": ligne, "incantation": ch.get("incantation", ""), "portee": ch.get("portee", ""),
           "composantes": ch.get("composantes", ""), "duree": ch.get("duree", ""), "texte": corps}
    if sup:
        out["superieur"] = sup[0]
    return sig, out


def signature_fr(s):
    comp = "".join(k for k in "VSM" if re.search(rf"\b{k}\b", s["composantes"]))
    return (s["niveau"], tuple(sorted(s["classes"])), s["concentration"], comp, des(s["texte"]), des([s.get("superieur", "")]))


def nombres(t):
    return [int(x) for x in re.findall(r"\d+", t.replace(",", "").replace("\u00a0", "").replace(" 000", "000"))]


def metres(t):
    """« 120 feet » → 36 ; « 36 m » → 36 : pour comparer les portées d'une langue à l'autre."""
    n = nombres(t)
    if not n:
        return None
    return round(n[0] * 0.3) if re.search(r"feet|foot|ft\b|mile", t) else n[0]


def proximite(fr, x):
    """Plus c'est haut, plus le sort français `fr` ressemble au sort traduit `x` (même niveau et mêmes classes)."""
    sx, ox = x
    score = 0.0
    score += 3 * (signature_fr(fr)[2] == sx[2])  # concentration
    score += 3 * (signature_fr(fr)[3] == sx[3])  # composantes V, S, M
    a, b = list(signature_fr(fr)[4]) + list(signature_fr(fr)[5]), list(sx[4]) + list(sx[5])
    score += 4 * (a == b) + 2 * len(set(a) & set(b)) - abs(len(a) - len(b))
    score += 3 * (sorted(nombres(fr["composantes"])) == sorted(nombres(ox["composantes"])))
    score += 2 * (metres(fr["portee"]) == metres(ox["portee"]))
    score += 1 * (len(fr["texte"]) == len(ox["texte"]))
    score += 1 * (sorted(nombres(fr["duree"])) == sorted(nombres(ox["duree"])))
    score -= abs(len(" ".join(fr["texte"])) - len(" ".join(ox["texte"]))) / 2000
    return score


def main():
    langue, pdf = sys.argv[1], sys.argv[2]
    L = LANGUES[langue]
    fr = json.loads((RACINE / "data" / "sorts.json").read_text(encoding="utf-8"))["sorts"]
    # Appariement : dans chaque groupe (niveau, classes), les paires les plus proches d'abord.
    autres = [surcouche(x, L) for x in extraire(pdf, L, langue)]
    groupes = {}
    for s in fr:
        groupes.setdefault((s["niveau"], tuple(sorted(s["classes"]))), ([], []))[0].append(s)
    orphelins = []
    for x in autres:
        g = groupes.get(x[0][:2])
        if g is None:
            orphelins.append((x[1]["nom"], x[0][:2]))
        else:
            g[1].append(x)
    sortie = {}
    for (frs, xs) in groupes.values():
        paires = sorted(((proximite(f, x), i, k) for i, f in enumerate(frs) for k, x in enumerate(xs)), reverse=True)
        pris_f, pris_x = set(), set()
        for sc, i, k in paires:
            if i in pris_f or k in pris_x:
                continue
            pris_f.add(i), pris_x.add(k)
            sortie[frs[i]["id"]] = xs[k][1]
        orphelins += [(xs[k][1]["nom"], "en trop") for k in range(len(xs)) if k not in pris_x]
    manquants = [s["nom"] for s in fr if s["id"] not in sortie]
    print(f"{len(sortie)} appariés ; {len(orphelins)} orphelins ; {len(manquants)} sans traduction")
    if "--paires" in sys.argv:
        for s in fr:
            if s["id"] in sortie:
                print(f"  {s['nom'][:34]:34} | {sortie[s['id']]['nom']}")
    for o in orphelins:
        print("  orphelin", o)
    for m in manquants:
        print("  manque", m)
    dossier = RACINE / "data" / langue
    dossier.mkdir(exist_ok=True)
    (dossier / "sorts.json").write_text(json.dumps({"_attribution": LB[langue]["attribution"], "sorts": sortie}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
