"""5.13 : extrait les aptitudes de classe et de sous-classe du SRD 5.2.1 anglais ou espagnol
vers data/<langue>/aptitudes.json.

Usage : python3 scripts/extraire_aptitudes_langue.py en chemin/SRD_CC_v5.2.1.pdf
        python3 scripts/extraire_aptitudes_langue.py es chemin/ES_SRD_CC_v5.2.1.pdf
(nécessite PyMuPDF et wordfreq : pip install pymupdf wordfreq)

C'est une surcouche de data/aptitudes.json : pour chaque classe (même identifiant), son nom et, dans le même
ordre, chaque aptitude de classe puis de sous-classe (nom et paragraphes) dans l'autre langue. Les colonnes
chiffrées (Rages, dé bardique…) restent celles du français : le moteur ne lit que celles-là.
Le livre suit la même mise en page dans les trois langues : on lit les mêmes polices qu'en français
(scripts/extraire_aptitudes.py), seuls les intitulés changent.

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
        "classes": {"Barbarian": "barbare", "Bard": "barde", "Cleric": "clerc", "Druid": "druide", "Fighter": "guerrier",
                    "Monk": "moine", "Paladin": "paladin", "Ranger": "rodeur", "Rogue": "roublard", "Sorcerer": "ensorceleur",
                    "Warlock": "occultiste", "Wizard": "magicien"},
        "debut": "Classes",
        "fin": "Character Origins",
        "aptitudes": lambda t: t.endswith("Class Features"),
        "sous": lambda t: "Subclass:" in t,
        "liste": lambda t: "Spell List" in t,
        "options": lambda t: t.endswith("Options"),
        "metamagie": "metamagic",
        "niveau": r"Level\s*(\d+)\s*:\s*(.*)",
    },
    "es": {
        "classes": {"Bárbaro": "barbare", "Bardo": "barde", "Clérigo": "clerc", "Druida": "druide", "Guerrero": "guerrier",
                    "Monje": "moine", "Paladín": "paladin", "Explorador": "rodeur", "Pícaro": "roublard", "Hechicero": "ensorceleur",
                    "Brujo": "occultiste", "Mago": "magicien"},
        "debut": "Clases",
        "fin": "Orígenes",
        "aptitudes": lambda t: t.startswith("Rasgos de clase"),
        "sous": lambda t: t.startswith("Subclase de"),
        "liste": lambda t: t.startswith("Lista de"),
        "options": lambda t: t.startswith("Opciones de"),
        "metamagie": "metamagia",
        "niveau": r"Nivel\s*(\d+)\s*:\s*(.*)",
    },
}


def titre_partie(doc, mot, depuis=0):
    """La page dont un titre de 26 pt commence par `mot` (« Classes », « Character Origins »)."""
    for p in range(depuis, len(doc)):
        for b in doc[p].get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                for s in l["spans"]:
                    if s["font"] == "GillSans-SemiBold" and round(s["size"]) == 26 and s["text"].strip().startswith(mot):
                        return p
    raise ValueError(mot)


def lignes(doc, L):
    debut = titre_partie(doc, L["debut"], 20)
    for pno in range(debut, titre_partie(doc, L["fin"], debut + 1)):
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
                tab = "".join(x["text"] for x in l["spans"]).startswith("\t")
                lst.append((col, round(spans[0]["origin"][1], 1), x0, spans, tab))
        lst.sort(key=lambda x: (x[0], x[1], x[2]))
        for col, y, x, spans, tab in lst:
            # Le livre anglais marque le retrait d'un paragraphe par une tabulation, sans décaler la ligne.
            yield spans, x - (63 if col == 0 else 313), tab


def coupe(spans):
    brut = "".join(s["text"] for s in spans).rstrip()
    return brut.endswith(TIRET_DOUX) or bool(re.search(r"[a-záéíóúñü]-$", brut))


def extraire(pdf, L, langue):
    doc = pymupdf.open(pdf)
    MOTS_DU_LIVRE.update(m.lower() for p in doc for m in re.findall(r"[A-Za-zÀ-ÿ]{4,}", p.get_text()))
    j = lambda a, b, k: joindre(a, b, k, langue)
    classes, cls, mode, courant = {}, None, None, None
    italique, cp = False, False
    for spans, rel, tab in lignes(doc, L):
        f, taille = spans[0]["font"], round(spans[0]["size"], 1)
        t = propre("".join(s["text"] for s in spans)).strip()
        k = coupe(spans)
        if f == "GillSans-SemiBold" and taille == 18 and t in L["classes"]:
            cls = classes.setdefault(L["classes"][t], {"nom": t, "aptitudes": [], "sousClasse": {"nom": "", "aptitudes": []}})
            mode = None
            continue
        if cls is None:
            continue
        if f == "GillSans-SemiBold" and taille == 14:
            if courant is not None and courant.get("options") and not courant["texte"]:
                courant["nom"] = j(courant["nom"], t, cp)  # « Opciones de invocación » / « sobrenatural »
                continue
            courant = None
            if L["aptitudes"](t):
                mode = "classe"
            elif L["sous"](t):
                mode = "sous"
                cls["sousClasse"]["nom"] = t.split(":", 1)[1].strip()
            elif mode == "sous" and not cls["sousClasse"]["aptitudes"] and not L["liste"](t) and not L["options"](t):
                cls["sousClasse"]["nom"] = j(cls["sousClasse"]["nom"], t, False).strip()
            elif L["options"](t):
                mode = "classe"
                courant = {"niveau": 2 if L["metamagie"] in t.lower() else 1, "nom": t, "texte": [], "options": True}
                cls["aptitudes"].append(courant)
            else:
                mode = None
            cp = False
            continue
        if mode is None:
            continue
        cible = cls["aptitudes"] if mode == "classe" else cls["sousClasse"]["aptitudes"]
        if f == "GillSans-SemiBold" and taille == 12:
            m = re.match(L["niveau"], t)
            if m:
                courant = {"niveau": int(m.group(1)), "nom": m.group(2).strip(), "texte": []}
                cible.append(courant)
            elif courant is not None and not courant["texte"] and not L["options"](courant["nom"]):
                courant["nom"] = j(courant["nom"], t, cp)  # un nom d'aptitude sur deux lignes
            elif courant is not None:
                # une option (Métamagie, Manifestation) : un intitulé en gras, suivi de son texte
                if courant["texte"] and courant["texte"][-1].startswith("§") and courant["texte"][-1].count("§") == 1:
                    courant["texte"][-1] = j(courant["texte"][-1], t, cp)  # intitulé sur deux lignes
                else:
                    courant["texte"].append("§" + t)
                if not k:
                    courant["texte"][-1] += "§"
            cp = k
            continue
        if courant is None or not f.startswith("Cambria"):
            continue  # tables, encadrés
        ital = f == "Cambria-Italic" and taille == 10
        if courant["texte"] and courant["texte"][-1].startswith("§") and (courant["texte"][-1].endswith("§") or italique):
            # l'option : intitulé, puis son coût ou ses prérequis en italique, puis son texte
            dernier = courant["texte"][-1]
            if ital:
                courant["texte"][-1] = (dernier + " _" + t) if dernier.endswith("§") else j(dernier, t, cp)
            elif italique:
                courant["texte"][-1] = dernier.rstrip(" .") + "_ " + t
            else:
                courant["texte"][-1] = dernier + " " + t
            italique, cp = ital, k
            continue
        italique = False
        fin_phrase = courant["texte"] and re.search(r"[.:!?»)”]\s*$", courant["texte"][-1])
        debut = (((4 < rel < 11) or tab) and fin_phrase) or t.startswith("•") \
            or f in ("Cambria-BoldItalic", "Cambria-Bold")
        if (debut and not cp) or not courant["texte"]:
            courant["texte"].append(t)
        else:
            courant["texte"][-1] = j(courant["texte"][-1], t, cp)
        cp = k
    for c in classes.values():
        for a in c["aptitudes"] + c["sousClasse"]["aptitudes"]:
            a.pop("options", None)
            a["texte"] = [
                ("**" + p[1:].split("§", 1)[0].strip() + ".** " + p.split("§", 2)[2].strip()).strip() if p.startswith("§") and p.count("§") >= 2 else p
                for p in a["texte"]
                if p.strip()
            ]
            if langue == "en":  # un tiret cadratin en fin de ligne : l'anglais ne l'entoure pas d'espaces
                a["texte"] = [re.sub(r"(?<=\w)— (?=\w)", "—", p) for p in a["texte"]]
    return classes


def empreinte(a):
    t = " ".join(a["texte"])
    return {
        "des": sorted(re.findall(r"\d+d\d+", t)),
        "nombres": sorted(re.findall(r"(?<![\d,.])\d+(?![\d,.])", re.sub(r"\d+d\d+", "", t))),
        "long": len(t),
        "paras": len(a["texte"]),
        "options": sum(p.startswith("**") for p in a["texte"]),
    }


def ressemblance(fr, x):
    a, b = empreinte(fr), empreinte(x)
    score = 3 * len(set(a["des"]) & set(b["des"])) - abs(len(a["des"]) - len(b["des"]))
    na, nb = a["nombres"], b["nombres"]
    score += 2 * sum(min(na.count(n), nb.count(n)) for n in set(na)) - 0.5 * abs(len(na) - len(nb))
    score -= 6 * abs(a["long"] - b["long"]) / max(a["long"], b["long"], 1)
    score -= abs(a["paras"] - b["paras"]) + 2 * abs(a["options"] - b["options"])
    return score


def ranger(fr, x):
    """Les aptitudes traduites dans l'ordre des françaises : à niveau égal, l'espagnol ne suit pas toujours
    le même ordre (« Defensa sin armadura » avant « Furia »). Dans chaque niveau, les paires les plus ressemblantes
    d'abord."""
    if [a["niveau"] for a in fr] != [b["niveau"] for b in x]:
        return x
    out = list(x)
    for niveau in sorted({a["niveau"] for a in fr}):
        i_fr = [i for i, a in enumerate(fr) if a["niveau"] == niveau]
        if len(i_fr) < 2:
            continue
        paires = sorted(((ressemblance(fr[i], x[j]), i, j) for i in i_fr for j in i_fr), reverse=True)
        pris_i, pris_j = set(), set()
        for sc, i, j in paires:
            if i not in pris_i and j not in pris_j:
                out[i] = x[j]
                pris_i.add(i), pris_j.add(j)
    return out


def corriger(fr, x, corrections):
    """Les paires relues à la main (scripts/apparier_corrections.json, « aptitudes ») : à niveau égal,
    l'aptitude française prend la traduction nommée, et cède la sienne à qui l'avait."""
    for i, a in enumerate(fr):
        voulu = corrections.get(a["nom"])
        j = next((j for j, b in enumerate(x) if b["nom"] == voulu and fr[j]["niveau"] == a["niveau"]), None)
        if j is not None and j != i:
            x[i], x[j] = x[j], x[i]
    return x


def main():
    langue, pdf = sys.argv[1], sys.argv[2]
    L = LANGUES[langue]
    classes = extraire(pdf, L, langue)
    fr = json.loads((RACINE / "data" / "aptitudes.json").read_text(encoding="utf-8"))["classes"]
    f = Path(__file__).with_name("apparier_corrections.json")
    corrections = json.loads(f.read_text(encoding="utf-8")).get("aptitudes", {}).get(langue, {}) if f.exists() else {}
    ecarts = 0
    for cle, c in fr.items():
        x = classes.get(cle)
        if x:
            x["aptitudes"] = ranger(c["aptitudes"], x["aptitudes"])
            x["sousClasse"]["aptitudes"] = ranger(c["sousClasse"]["aptitudes"], x["sousClasse"]["aptitudes"])
            x["aptitudes"] = corriger(c["aptitudes"], x["aptitudes"], corrections)
            x["sousClasse"]["aptitudes"] = corriger(c["sousClasse"]["aptitudes"], x["sousClasse"]["aptitudes"], corrections)
        for partie, a, b in (("classe", c["aptitudes"], x["aptitudes"] if x else []),
                             ("sous-classe", c["sousClasse"]["aptitudes"], x["sousClasse"]["aptitudes"] if x else [])):
            na, nb = [p["niveau"] for p in a], [p["niveau"] for p in b]
            if na != nb:
                ecarts += 1
                print(f"⚠ {cle} {partie} : niveaux {na} ≠ {nb}")
    sortie = {
        "_attribution": LB[langue]["attribution"],
        "classes": {
            cle: {"nom": c["nom"], "aptitudes": c["aptitudes"], "sousClasse": c["sousClasse"]}
            for cle, c in sorted(classes.items())
        },
    }
    dossier = Path(sys.argv[3]) if len(sys.argv) > 3 else RACINE / "data" / langue
    dossier.mkdir(exist_ok=True, parents=True)
    (dossier / "aptitudes.json").write_text(json.dumps(sortie, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for cle, c in sorted(classes.items()):
        print(cle, c["nom"], len(c["aptitudes"]), "|", c["sousClasse"]["nom"], len(c["sousClasse"]["aptitudes"]))
    print("écarts de niveaux :", ecarts)


if __name__ == "__main__":
    main()
