"""5.11 : met en regard les règles extraites d'une autre langue (extraire_regles_langue.py) et les règles
françaises (data/regles.json), section par section, et écrit data/<langue>/regles.json.

Usage : python3 scripts/apparier_regles.py en chemin/regles-brut.json [--paires]

Les sections forment un arbre (niveau 2, 3, 4). On aligne les enfants de deux sections déjà appariées :
- dans l'ordre du livre, quand le français les range ainsi (les chapitres de règles) ;
- par leur contenu, quand le français les range par ordre alphabétique (glossaire, dons, outils, objets).
Pour reconnaître qu'une section française et une section traduite disent la même chose, on se sert d'un
petit dictionnaire tiré des sorts et des créatures déjà appariés (data/<langue>/sorts.json, bestiaire.json),
des prix (« 10 po » = « 10 GP »), des dés, des tableaux et de la catégorie entre crochets.
Une section sans équivalent (rare) est laissée de côté ; l'app montre alors le français.
"""
import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

from extraire_bestiaire_langue import LANGUES as _LB

RACINE = Path(__file__).resolve().parent.parent
LB_ATTRIBUTION = {k: v["attribution"] for k, v in _LB.items()}

CATEGORIES = {
    "état": "c", "condition": "c", "estado": "c",
    "action": "a", "acción": "a",
    "danger": "h", "hazard": "h", "peligro": "h",
    "zone d’effet": "z", "area of effect": "z", "área de efecto": "z",
    "attitude": "t", "actitud": "t",
}
MONNAIES = {"po": "or", "gp": "or", "pa": "ar", "sp": "ar", "pp": "ar", "pc": "cu", "cp": "cu", "pe": "el", "ep": "el", "ppt": "pt", "pt": "pt"}


def sans_accents(t):
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


def mots(t):
    return [m for m in re.findall(r"[a-zñ]{3,}", sans_accents(t))]


def texte(blocs):
    out = []
    for b in blocs:
        if "x" in b:
            out.append(b["x"])
        if b.get("l"):
            out += [" ".join(r) for r in b["l"]]
    return " ".join(out)


# ------------------------------------------------------------------ le petit dictionnaire


def dictionnaire(langue, en_plus=()):
    """FR → l'autre langue, mot à mot, appris sur les sorts et les créatures déjà appariés (coefficient de Dice),
    et sur les paires sûres d'une première passe (en_plus : couples de textes)."""
    docs = [(set(mots(a)), set(mots(b))) for a, b in en_plus]
    fr_s = {s["id"]: s for s in json.loads((RACINE / "data" / "sorts.json").read_text())["sorts"]}
    for k, s in json.loads((RACINE / "data" / langue / "sorts.json").read_text())["sorts"].items():
        f = fr_s[k]
        docs.append((set(mots(" ".join([f["nom"], *f["texte"], f.get("superieur", "")]))), set(mots(" ".join([s["nom"], *s["texte"], s.get("superieur", "")])))))
    fr_b = {c["id"]: c for c in json.loads((RACINE / "data" / "bestiaire.json").read_text())["creatures"]}
    for k, c in json.loads((RACINE / "data" / langue / "bestiaire.json").read_text())["creatures"].items():
        f = fr_b[k]
        tf = " ".join([f["nom"], *[e["nom"] + " " + e["texte"] for s in f["sections"] for e in s["entrees"]]])
        tx = " ".join([c["nom"], *[e["nom"] + " " + e["texte"] for s in c["sections"] for e in s["entrees"]]])
        docs.append((set(mots(tf)), set(mots(tx))))
    df_a, df_b, co = Counter(), Counter(), Counter()
    for a, b in docs:
        df_a.update(a)
        df_b.update(b)
        for w in a:
            if df_a[w] < 400:
                for v in b:
                    co[(w, v)] += 1
    meilleurs = defaultdict(list)
    for (w, v), n in co.items():
        if n >= 2:
            d = 2 * n / (df_a[w] + df_b[v])
            if d >= 0.45:
                meilleurs[w].append((d, v))
    return {w: {v for _, v in sorted(l, reverse=True)[:3]} for w, l in meilleurs.items()}


# ------------------------------------------------------------------ ressemblance


class Comparateur:
    def __init__(self, dico, idf):
        self.dico, self.idf = dico, idf

    def empreinte(self, titre, blocs, sous_titre=""):
        t = texte(blocs)
        prix = [(n.replace(" ", "").replace(" ", "").replace(",", ""), MONNAIES.get(u.lower(), u)) for n, u in re.findall(r"(\d[\d  ,]*)\s*(po|pa|pc|pe|pp|gp|sp|cp|ep|pt)\b", titre, re.I)]
        cat = re.search(r"\[([^\]]+)\]", titre)
        return {
            "mots": set(mots(t + " " + sous_titre)),
            "mots_titre": set(mots(re.sub(r"\[.*?\]", "", titre))),
            "titre": sans_accents(re.sub(r"\[.*?\]|\(.*?\)", "", titre)).strip(),
            "prix": prix,
            "nombres_titre": re.findall(r"\d+", re.sub(r"\(.*?\)", "", titre)),
            "des": re.findall(r"\d+d\d+", t),
            "tableaux": [(len(b["l"]), len(b["l"][0])) for b in blocs if b.get("t") == "tab" and b.get("l")],
            "cat": CATEGORIES.get(cat.group(1).strip().lower(), "?") if cat else "",
            "longueur": len(t),
        }

    def recouvrement(self, a, b):
        """La part (pondérée par la rareté) des mots français dont une traduction est dans l'autre texte."""
        tot = got = 0.0
        for w in a:
            tr = self.dico.get(w)
            if not tr:
                continue
            p = self.idf.get(w, 1.0)
            tot += p
            if tr & b:
                got += p
        return got / tot if tot else 0.0

    def score(self, a, b, ordre=None):
        s = 6 * self.recouvrement(a["mots"], b["mots"]) + 3 * self.recouvrement(a["mots_titre"], b["mots_titre"])
        if a["prix"] or b["prix"]:
            s += 4 if a["prix"] == b["prix"] else -4
        if a["nombres_titre"] or b["nombres_titre"]:
            s += 1.5 if a["nombres_titre"] == b["nombres_titre"] else -1.5
        s += 3 * (a["cat"] == b["cat"]) - 3 * (a["cat"] != b["cat"])
        if a["des"] or b["des"]:
            s += 2 * len(set(a["des"]) & set(b["des"])) / max(len(set(a["des"]) | set(b["des"])), 1)
        s += 1.5 * (a["tableaux"] == b["tableaux"]) - 1.5 * (bool(a["tableaux"]) != bool(b["tableaux"]))
        # une parenté d'écriture (« Alignement » / « Alignment ») compte un peu
        import difflib
        s += 1.5 * difflib.SequenceMatcher(None, a["titre"], b["titre"]).ratio()
        r = (b["longueur"] + 80) / (a["longueur"] + 80)
        s += 1.0 * max(0.0, 1 - abs(math.log(r)))
        if ordre is not None:
            s += 5 * (1 - min(1.0, abs(ordre)))
        return s


def alphabetique(titres):
    cles = [sans_accents(t) for t in titres]
    if len(cles) < 4:
        return False
    bons = sum(1 for a, b in zip(cles, cles[1:]) if a <= b)
    return bons / (len(cles) - 1) >= 0.8


def apparier(comp, fr_items, x_items, dans_l_ordre):
    """Listes de (clé, empreinte) ; renvoie {clé française: clé traduite}. Les paires les plus sûres d'abord."""
    na, nb = len(fr_items), len(x_items)
    paires = []
    for i, (_, a) in enumerate(fr_items):
        for j, (_, b) in enumerate(x_items):
            ordre = (i / max(1, na - 1) - j / max(1, nb - 1)) * 4 if dans_l_ordre else None
            paires.append((comp.score(a, b, ordre), i, j))
    paires.sort(reverse=True)
    pris_a, pris_b, out = set(), set(), {}
    for sc, i, j in paires:
        if i in pris_a or j in pris_b:
            continue
        pris_a.add(i), pris_b.add(j)
        out[fr_items[i][0]] = (x_items[j][0], sc)
    return out


def arbre(sections):
    """Les enfants de chaque section (et de la racine, -1)."""
    enfants, pile = defaultdict(list), []
    for k, s in enumerate(sections):
        while pile and sections[pile[-1]]["niveau"] >= s["niveau"]:
            pile.pop()
        enfants[pile[-1] if pile else -1].append(k)
        pile.append(k)
    return enfants


def corriger(paires, corrections, titre_fr, titre_x, x_items):
    """Applique les corrections relues à la main (titre français → titre traduit) dans une fratrie :
    la section visée est prise à qui l'avait, et l'ancienne cible de la section corrigée lui revient."""
    par_titre = {titre_x(k): k for k in x_items}
    for ka in list(paires):
        voulu = corrections.get(titre_fr(ka))
        if voulu is None or voulu not in par_titre:
            continue
        kb = par_titre[voulu]
        ancien = paires[ka][0]
        for autre, (cible, sc) in list(paires.items()):
            if cible == kb and autre != ka:
                paires[autre] = (ancien, sc)
        paires[ka] = (kb, 99)
    return paires


def passe(fr, x, comp, corrections):
    sortie_chap, vues, doutes, sures = {}, [], [], []
    for c_fr, c_x in zip(fr["chapitres"], x["chapitres"]):
        S_fr, S_x = c_fr["sections"], c_x["sections"]
        e_fr, e_x = arbre(S_fr), arbre(S_x)
        lien = {-1: -1}
        file = [-1]
        while file:
            p = file.pop(0)
            kids_fr = e_fr.get(p, [])
            kids_x = e_x.get(lien[p], [])
            if not kids_fr or not kids_x:
                continue
            ordonne = not alphabetique([S_fr[k]["titre"] for k in kids_fr])
            ea = [(k, comp.empreinte(S_fr[k]["titre"], S_fr[k]["blocs"])) for k in kids_fr]
            eb = [(k, comp.empreinte(S_x[k]["titre"], S_x[k]["blocs"])) for k in kids_x]
            paires = corriger(apparier(comp, ea, eb, ordonne), corrections, lambda k: S_fr[k]["titre"],
                              lambda k: S_x[k]["titre"], kids_x)
            for ka, (kb, sc) in paires.items():
                lien[ka] = kb
                file.append(ka)
                if sc < 6:
                    doutes.append((round(sc, 1), S_fr[ka]["titre"], S_x[kb]["titre"]))
                elif sc >= 8:
                    sures.append((S_fr[ka]["titre"] + " " + texte(S_fr[ka]["blocs"]), S_x[kb]["titre"] + " " + texte(S_x[kb]["blocs"])))
        sec = {}
        for k, s in enumerate(S_fr):
            if k in lien:
                v = S_x[lien[k]]
                sec[s["id"]] = {"titre": v["titre"], "blocs": v["blocs"]}
                vues.append(("  " * (s["niveau"] - 2) + s["titre"], v["titre"]))
        sortie_chap[c_fr["id"]] = {"titre": c_x["titre"], "intro": c_x["intro"], "sections": sec}
    ea = [(o["id"], comp.empreinte(o["nom"], o["blocs"], o["sousTitre"])) for o in fr["objets"]]
    eb = [(k, comp.empreinte(o["nom"], o["blocs"], o["sousTitre"])) for k, o in enumerate(x["objets"])]
    objets = {}
    par_id = {o["id"]: o for o in fr["objets"]}
    paires = corriger(apparier(comp, ea, eb, False), corrections, lambda k: par_id[k]["nom"],
                      lambda k: x["objets"][k]["nom"], range(len(x["objets"])))
    for ka, (kb, sc) in paires.items():
        o = x["objets"][kb]
        objets[ka] = {"nom": o["nom"], "sousTitre": o["sousTitre"], "blocs": o["blocs"]}
        vues.append(("◈ " + par_id[ka]["nom"], o["nom"]))
        if sc < 6:
            doutes.append((round(sc, 1), "◈ " + par_id[ka]["nom"], o["nom"]))
        elif sc >= 8:
            f = par_id[ka]
            sures.append((f["nom"] + " " + f["sousTitre"] + " " + texte(f["blocs"]), o["nom"] + " " + o["sousTitre"] + " " + texte(o["blocs"])))
    return sortie_chap, objets, vues, doutes, sures


# ---------------------------------------------------------------- le glossaire et ses motifs

# Comme en français (scripts/extraire_regles.py, motif()), mais dans l'autre langue. Le texte anglais met une
# majuscule aux termes de règle (« the Dodge action », « the Prone condition ») ; l'espagnol les écrit en
# minuscules et les accorde (« el estado de agarrada », « la acción de esquivar »).
MOTIFS_SPECIAUX = {
    "en": {"Opportunity Attacks": "Opportunity Attacks?", "Hover": "[Hh]over"},
    "es": {"Ataques de oportunidad": "[Aa]taques? de oportunidad", "Preparar una acción": "acci(?:ón|ones) de [Pp]reparar|[Pp]reparar[ \u00a0]una[ \u00a0]acción",
           # « Fuego [peligro] » : « fuego » seul est partout (« daño de fuego »). Pas touchable.
           "Fuego": None},
}
# Les catégories dont le terme est un adjectif (un état, une attitude) ou une action : pas de pluriel en anglais.
ADJECTIFS = {"condition", "attitude", "estado", "actitud"}


def motif_langue(langue, terme):
    m = re.match(r"(.*?)\s*\[(.*)\]$", terme)
    base, categorie = (m.group(1), m.group(2).lower()) if m else (terme, "")
    base = base.replace("\xa0", " ").strip()
    if base in MOTIFS_SPECIAUX[langue]:
        return MOTIFS_SPECIAUX[langue][base]
    corps = re.escape(base).replace("\\ ", "[ \u00a0]")
    seul = " " not in base
    if langue == "es":
        corps = f"[{base[0].upper()}{base[0].lower()}]" + corps[1:]
        if categorie == "acción":
            return "acci(?:ón|ones) de " + corps
        if seul and categorie in ADJECTIFS and base[-1] in "oa":
            return corps[:-1] + "(?:o|a|os|as)"  # agarrado, agarrada, agarrados…
        return corps + "(?:s|es)?" if seul else corps
    if categorie == "action":
        return corps + "[ \u00a0]actions?"
    return corps + "(?:s|es)?" if seul and categorie not in ADJECTIFS else corps


def glossaire(langue, chapitres):
    """Les termes du glossaire, rangés sous l'id français : le terme traduit, son motif s'il est touchable
    en français, ses blocs."""
    fr = json.loads((RACINE / "data" / "glossaire.json").read_text(encoding="utf-8"))
    sections = {k: v for c in chapitres.values() for k, v in c["sections"].items()}
    termes = {}
    for t in fr:
        x = sections.get(t["id"])
        if x is None:
            continue
        m = motif_langue(langue, x["titre"]) if t.get("motif") else None
        termes[t["id"]] = {"terme": x["titre"], **({"motif": m} if m else {}), "blocs": x["blocs"]}
    return termes


def main():
    langue, brut = sys.argv[1], sys.argv[2]
    fr = json.loads((RACINE / "data" / "regles.json").read_text(encoding="utf-8"))
    x = json.loads(Path(brut).read_text(encoding="utf-8"))
    df = Counter()
    secs_fr = [s for c in fr["chapitres"] for s in c["sections"]] + fr["objets"]
    for s in secs_fr:
        df.update(set(mots(texte(s["blocs"]))))
    idf = {w: math.log(len(secs_fr) / (1 + n)) + 1 for w, n in df.items()}
    # Deux passes : les paires sûres de la première enrichissent le dictionnaire de la seconde.
    f = Path(__file__).with_name("apparier_corrections.json")
    corrections = json.loads(f.read_text(encoding="utf-8")).get(langue, {}) if f.exists() else {}
    sures = []
    for _ in range(2):
        comp = Comparateur(dictionnaire(langue, sures), idf)
        sortie_chap, objets, vues, doutes, sures = passe(fr, x, comp, corrections)
    dossier = RACINE / "data" / langue
    donnees = {"_attribution": LB_ATTRIBUTION[langue], "chapitres": sortie_chap, "objets": objets}
    (dossier / "regles.json").write_text(json.dumps(donnees, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    termes = glossaire(langue, sortie_chap)
    (dossier / "glossaire.json").write_text(
        json.dumps({"_attribution": LB_ATTRIBUTION[langue], "termes": termes}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"glossaire : {len(termes)} termes, {sum(1 for t in termes.values() if 'motif' in t)} touchables")
    n = sum(len(c["sections"]) for c in sortie_chap.values())
    print(f"{n} sections et {len(objets)} objets écrits dans data/{langue}/regles.json ; {len(doutes)} paires peu sûres")
    if "--paires" in sys.argv:
        for a, b in vues:
            print(f"{a[:50]:50} | {b}")
    if "--doutes" in sys.argv:
        for d in sorted(doutes):
            print(d)


if __name__ == "__main__":
    main()
