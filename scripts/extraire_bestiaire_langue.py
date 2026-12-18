"""5.10 : extrait les profils de créatures du SRD 5.2.1 anglais ou espagnol (PDF officiels de Wizards
of the Coast) vers data/<langue>/bestiaire.json.

Usage : python3 scripts/extraire_bestiaire_langue.py en chemin/SRD_CC_v5.2.1.pdf
        python3 scripts/extraire_bestiaire_langue.py es chemin/ES_SRD_CC_v5.2.1.pdf
(nécessite PyMuPDF et wordfreq : pip install pymupdf wordfreq)

Les trois PDF ont la même mise en page (polices, tailles) ; seules les étiquettes changent.
Le fichier produit est une « surcouche » : pour chaque créature du bestiaire français (même
identifiant), les textes à afficher dans l'autre langue. Les nombres, les codes et tout ce dont
le moteur se sert restent ceux du bestiaire français. Chaque créature est retrouvée par sa
signature (FP, PV, CA et les six caractéristiques), pas par son nom.

Le SRD 5.2.1 est publié sous licence Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import pymupdf
import wordfreq

RACINE = Path(__file__).resolve().parent.parent

LANGUES = {
    "en": {
        "premiere": "Monsters A–Z",
        "champs": {"AC": "ca", "Initiative": "initiative", "HP": "pv", "Speed": "vitesse", "Skills": "competences",
                   "Resistances": "resistances", "Vulnerabilities": "vulnerabilites", "Immunities": "immunites",
                   "Senses": "sens", "Languages": "langues", "CR": "fp", "Gear": "equipement"},
        "sections": {"Traits": "Traits", "Actions": "Actions", "Bonus Actions": "Actions Bonus",
                     "Reactions": "Réactions", "Legendary Actions": "Actions Légendaires"},
        "caracs": {"Str": "for", "Dex": "dex", "Con": "con", "Int": "int", "Wis": "sag", "Cha": "cha"},
        "animaux": "Animals",
        "attribution": (
            "This work includes material from the System Reference Document 5.2.1 (\"SRD 5.2.1\") by Wizards of "
            "the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the "
            "Creative Commons Attribution 4.0 International License, available at "
            "https://creativecommons.org/licenses/by/4.0/legalcode."
        ),
    },
    "es": {
        "premiere": "Monstruos de la A",
        "champs": {"CA": "ca", "Iniciativa": "initiative", "PG": "pv", "Velocidad": "vitesse", "Habilidades": "competences",
                   "Resistencias": "resistances", "Vulnerabilidades": "vulnerabilites", "Inmunidades": "immunites",
                   "Sentidos": "sens", "Idiomas": "langues", "VD": "fp", "Equipo": "equipement"},
        "sections": {"Atributos": "Traits", "Acciones": "Actions", "Acciones adicionales": "Actions Bonus",
                     "Reacciones": "Réactions", "Acciones legendarias": "Actions Légendaires"},
        "caracs": {"Fue": "for", "Des": "dex", "Con": "con", "Int": "int", "Sab": "sag", "Car": "cha"},
        "animaux": "Animales",
        "attribution": (
            "Este trabajo incluye material del Documento de referencia del sistema 5.2.1 (\"SRD 5.2.1\") de "
            "Wizards of the Coast LLC, disponible en https://www.dndbeyond.com/srd. El SRD 5.2.1 se distribuye "
            "bajo la licencia Creative Commons Atribución 4.0 Internacional, disponible en "
            "https://creativecommons.org/licenses/by/4.0/legalcode."
        ),
    },
}

TIRET_DOUX = "\u00ad"
# Les mots que le livre écrit d'un seul tenant ailleurs (« spellcasting ») : une césure les recolle.
MOTS_DU_LIVRE: set[str] = set()


def propre(t: str) -> str:
    t = t.replace("\t", " ").replace(TIRET_DOUX, "")
    t = re.sub(r"[  ]+", lambda m: " " if " " in m.group() else " ", t)
    # 5.30 : « 30- foot », un trait d'union coupé en fin de ligne du PDF anglais.
    return re.sub(r"(\d)- (foot|feet)", r"\1-\2", t)


def joindre(a: str, b: str, coupe: bool, langue: str = "en") -> str:
    """Recolle deux lignes. `coupe` : la ligne d'avant finissait par un tiret (doux, ou « suc- » / « 5-foot- »)."""
    a, b = a.rstrip(), b.strip()
    if not a:
        return b
    if coupe:
        if not a.endswith("-"):
            return a + b  # tiret doux : la césure ne laisse rien
        # Un vrai tiret en fin de ligne : césure (« suc-ceed ») ou mot composé (« 5-foot-wide ») ?
        avant = re.search(r"([A-Za-zÀ-ÿ]+)-$", a)
        apres = re.match(r"[A-Za-zÀ-ÿ]+", b)
        colle = (avant.group(1) + apres.group(0)).lower() if avant and apres else ""
        if colle and colle not in MOTS_DU_LIVRE and wordfreq.zipf_frequency(colle, langue) < 2.0:
            return a + b  # « foot » + « wide » n'est pas un mot : on garde le tiret
        return a[:-1] + b
    return a + " " + b


def nombre(t: str) -> int:
    return int(re.sub(r"[\s ,.]", "", t.replace("−", "-").replace("–", "-")))


def lignes(doc, premiere):
    for pno in range(premiere - 1, len(doc)):
        page = doc[pno]
        milieu = page.rect.width / 2
        lst = []
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                spans = [s for s in l["spans"] if s["text"].strip()]
                if spans:
                    lst.append((0 if l["bbox"][0] < milieu else 1, round(l["bbox"][1], 1), l["bbox"][0], spans, pno + 1))
        lst.sort(key=lambda x: (x[0], x[1], x[2]))
        for col, y, x, spans, p in lst:
            yield spans, (p, col)


def genre(spans, L):
    s = spans[0]
    f, z = s["font"], round(s["size"], 1)
    texte = "".join(x["text"] for x in spans).strip()
    if f.startswith("GillSans") and z == 11.0:
        return "pied"
    if f == "GillSans-SemiBold" and z == 26.0:
        return "partie"
    if f == "GillSans-SemiBold" and z == 18.0:
        return "groupe"
    if f == "GillSans-SemiBold" and z == 14.8:
        return "nom"
    if f == "GillSans" and z == 12.0 and texte in L["sections"]:
        return "section"
    if f.startswith("GillSans") and z < 11:
        return "carac"
    if f == "Optima-Bold" and z == 9.0 and re.split(r"[\s:]", texte)[0] in L["champs"]:
        return "champ"
    if f == "Optima-Italic" and z == 9.0:
        return "type"
    if f == "Optima-BoldItalic":
        return "entree"
    return "texte"


def coupe_en_fin(spans) -> bool:
    brut = "".join(s["text"] for s in spans).rstrip()
    return brut.endswith(TIRET_DOUX) or bool(re.search(r"[a-záéíóúñü]-$", brut))


def extraire(pdf: str, L):
    doc = pymupdf.open(pdf)
    MOTS_DU_LIVRE.update(m.lower() for p in doc for m in re.findall(r"[A-Za-zÀ-ÿ]{4,}", p.get_text()))
    premiere = next(p + 1 for p in range(200, len(doc)) if L["premiere"] in doc[p].get_text())
    creatures, partie, groupe, c, zone, champ, coupe = [], "monstre", None, None, None, None, False
    for spans, (page, col) in lignes(doc, premiere):
        g = genre(spans, L)
        texte = propre("".join(s["text"] for s in spans)).strip()
        if g == "nom":
            # Les fragments d'un nom se suivent parfois sans espace (« Gray » + « Ooze »).
            texte = re.sub(r"(?<=[a-záéíóúñü])(?=[A-ZÁÉÍÓÚÑ])", " ", texte)
        if g == "pied":
            continue
        if g == "partie":
            partie = "animal" if texte == L["animaux"] else partie
            groupe = None
            continue
        if g == "groupe":
            groupe = texte
            continue
        if g == "nom":
            if c:
                creatures.append(c)
            c = {"nom": texte, "partie": partie, "entete": {}, "caracSpans": [], "sections": []}
            if groupe and groupe != texte:
                c["groupe"] = groupe
            zone, champ, coupe = "entete", None, False
            continue
        if c is None:
            continue
        fin_coupee = coupe_en_fin(spans)
        if g == "type" and zone == "entete" and not c["entete"]:
            c["typeLigne"] = (c.get("typeLigne", "") + " " + texte).strip()
            continue
        if g == "section":
            zone = L["sections"][texte]
            c["sections"].append({"titre": zone, "intro": "", "entrees": []})
            coupe = False
            continue
        if zone == "entete":
            if g == "carac":
                for sp in spans:
                    c["caracSpans"].append((page, col, sp["bbox"][1], sp["bbox"][0], sp["bbox"][2], sp["text"]))
                continue
            if g == "champ":
                label = re.split(r"[\s:]", texte)[0]
                champ = L["champs"][label]
                c["entete"][champ] = texte[len(label):].lstrip(":").strip()
            elif champ:
                c["entete"][champ] = joindre(c["entete"][champ], texte, coupe)
            coupe = fin_coupee
            continue
        sec = c["sections"][-1]
        if g == "entree":
            nom_entree = propre("".join(s["text"] for s in spans if s["font"] == "Optima-BoldItalic")).strip()
            reste = texte[len(nom_entree):].strip() if texte.startswith(nom_entree) else texte
            prec = sec["entrees"][-1] if sec["entrees"] else None
            if prec and not prec["texte"] and not prec["nom"].endswith("."):
                prec["nom"] = joindre(prec["nom"], nom_entree, coupe)
                prec["texte"] = reste
            else:
                sec["entrees"].append({"nom": nom_entree, "texte": reste})
        elif sec["entrees"]:
            e = sec["entrees"][-1]
            e["texte"] = joindre(e["texte"], texte, coupe)
        else:
            sec["intro"] = joindre(sec["intro"], texte, coupe)
        coupe = fin_coupee
    if c:
        creatures.append(c)
    return creatures


def caracs(c, L):
    rangees = []
    for sp in sorted(c["caracSpans"], key=lambda x: (x[0], x[1], x[2], x[3])):
        r = rangees[-1] if rangees else None
        # Rangée par proximité avec le fragment précédent : les petites capitales (« S » + « tr ») sont décalées.
        if r and r["cle"][:2] == sp[:2] and abs(r["y"] - sp[2]) < 4:
            r["spans"].append(sp)
            r["y"] = sp[2]
        else:
            rangees.append({"cle": sp[:2], "y": sp[2], "spans": [sp]})
    morceaux = []
    for r in rangees:
        t, fin_x = "", None
        for sp in sorted(r["spans"], key=lambda x: x[3]):
            t += ("" if fin_x is not None and sp[3] - fin_x < 1.5 else " ") + sp[5]
            fin_x = sp[4]
        morceaux.append(propre(t))
    noms = "|".join(L["caracs"])
    out = {}
    for k, val, mod, js in re.findall(rf"\b({noms})\s*(\d+)\s*([+−–-]?\s*\d+)\s*([+−–-]?\s*\d+)", " ".join(morceaux)):
        out[L["caracs"][k]] = int(val)
    if len(out) != 6:
        raise ValueError(f"caractéristiques incomplètes : {c['nom']}")
    return out


def surcouche(c, L):
    e = c["entete"]
    s = {"nom": c["nom"], "type": c.get("typeLigne", "")}
    if "groupe" in c:
        s["groupe"] = c["groupe"]
    for k in ("ca", "vitesse", "competences", "resistances", "vulnerabilites", "immunites", "sens", "langues", "equipement"):
        if k in e:
            s[k] = e[k].strip()
    s["fpTexte"] = e["fp"].strip()
    secs = []
    for sec in c["sections"]:
        if not (sec["entrees"] or sec["intro"]):
            continue
        x = {"titre": sec["titre"]}
        if sec["intro"]:
            x["intro"] = sec["intro"]
        x["entrees"] = [{"nom": en["nom"].rstrip(" ."), "texte": en["texte"]} for en in sec["entrees"]]
        secs.append(x)
    s["sections"] = secs
    pv = re.match(r"^(\d[\d,.  ]*)", e["pv"])
    fp = re.match(r"^(\d+(?:/\d+)?)", e["fp"])
    signature = (fp.group(1), nombre(pv.group(1)), re.match(r"\d+", e["ca"]).group(0), tuple(sorted(caracs(c, L).items())))
    return signature, s


def signature_fr(c):
    return (c["fp"], c["pv"]["moyenne"], re.match(r"\d+", c["ca"]).group(0), tuple(sorted((k, v["valeur"]) for k, v in c["carac"].items())))


def main():
    langue, pdf = sys.argv[1], sys.argv[2]
    L = LANGUES[langue]
    fr = json.loads((RACINE / "data" / "bestiaire.json").read_text(encoding="utf-8"))["creatures"]
    par_signature = {}
    for c in fr:
        par_signature.setdefault(signature_fr(c), []).append(c)
    autres = [surcouche(c, L) for c in extraire(pdf, L)]
    sortie, orphelins = {}, []
    # Même signature pour plusieurs créatures (rare) : on les apparie dans l'ordre du livre, par groupe.
    for sig, s in autres:
        candidats = [c for c in par_signature.get(sig, []) if c["id"] not in sortie]
        if not candidats:
            orphelins.append(s["nom"])
            continue
        sortie[candidats[0]["id"]] = s
    manquants = [c["nom"] for c in fr if c["id"] not in sortie]
    if orphelins or manquants:
        raise SystemExit(f"appariement incomplet : orphelins {orphelins}, sans traduction {manquants}")
    dossier = RACINE / "data" / langue
    dossier.mkdir(exist_ok=True)
    donnees = {"_attribution": L["attribution"], "creatures": sortie}
    (dossier / "bestiaire.json").write_text(json.dumps(donnees, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(sortie)} créatures écrites dans data/{langue}/bestiaire.json")


if __name__ == "__main__":
    main()
