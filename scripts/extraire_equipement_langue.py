"""5.14 : les tableaux « Armes » et « Armures » du SRD 5.2.1 anglais ou espagnol vers data/<langue>/equipement.json.

Usage : python3 scripts/extraire_equipement_langue.py en chemin/SRD_CC_v5.2.1.pdf
        python3 scripts/extraire_equipement_langue.py es chemin/ES_SRD_CC_v5.2.1.pdf
(nécessite pdftotext, du paquet poppler-utils)

C'est une surcouche de data/armes.json et data/armures.json, rangée sous le nom français (celui que garde
l'inventaire d'un héros) : le nom, le type de dégâts, les propriétés et la botte de chaque arme ; le nom de
chaque armure et du bouclier. Les chiffres (dés, CA, Force) restent ceux du français : le moteur ne lit qu'eux.
Une arme est retrouvée par sa signature : catégorie (courante ou de guerre, corps à corps ou distance),
dés, type de dégâts et botte. Les armures suivent le même ordre dans les trois livres.

Le SRD 5.2.1 est publié sous licence Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import subprocess
import sys
from pathlib import Path

from extraire_bestiaire_langue import LANGUES as LB

RACINE = Path(__file__).resolve().parent.parent

LANGUES = {
    "en": {
        "armes": "Weapons\n",
        "groupes": {"Simple Melee Weapons": ("courante", "cac"), "Simple Ranged Weapons": ("courante", "dist"),
                    "Martial Melee Weapons": ("guerre", "cac"), "Martial Ranged Weapons": ("guerre", "dist")},
        "types": {"Bludgeoning": "contondant", "Piercing": "perforant", "Slashing": "tranchant"},
        "bottes": {"Topple": "Renversement", "Nick": "Coup double", "Slow": "Ralentissement", "Vex": "Ouverture",
                   "Sap": "Sape", "Push": "Poussée", "Graze": "Écorchure", "Cleave": "Enchaînement"},
        "armures": ("Light Armor (", "Shield (Utilize"),
        "bouclier": "Shield",
    },
    "es": {
        "armes": "Armas\n",
        "groupes": {"Armas cuerpo a cuerpo sencillas": ("courante", "cac"), "Armas a distancia sencillas": ("courante", "dist"),
                    "Armas cuerpo a cuerpo marciales": ("guerre", "cac"), "Armas a distancia marciales": ("guerre", "dist")},
        "types": {"contundente": "contondant", "perforante": "perforant", "cortante": "tranchant"},
        "bottes": {"Derribar": "Renversement", "Mellar": "Coup double", "Ralentizar": "Ralentissement", "Molestar": "Ouverture",
                   "Debilitar": "Sape", "Empujar": "Poussée", "Rozar": "Écorchure", "Hender": "Enchaînement"},
        "armures": ("Armaduras ligeras (", "Escudos (acción"),
        "bouclier": "Escudo",
    },
}

# Une ligne du tableau des armes : nom, dés et type, propriétés, botte, poids, prix.
LIGNE_ARME = re.compile(
    r"^\s+(?P<nom>\S.*?)\s+(?P<des>\d+(?:d\d+)?) (?P<type>\w+)\s+(?P<prop>\S.*?)\s+(?P<botte>[A-Z]\w+)\s+(?P<poids>[—\d][^A-Z]*?)\s+(?P<prix>[\d,]+ [A-Za-z]{2})$"
)
LIGNE_ARMURE = re.compile(r"^\s+(?P<nom>\S.*?)\s{2,}(?P<ca>\+?\d+)\b")


def texte(pdf):
    return subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True, check=True).stdout


def recoller(a, b):
    """Une propriété sur deux lignes : « pe- » / « sada », ou « Loading, » / « Two-Handed »."""
    return a[:-1] + b if re.search(r"\w-$", a) else a + " " + b


def armes(t, L):
    debut = t.index("\n" + " " * 5 + L["armes"]) if ("\n" + " " * 5 + L["armes"]) in t else t.index(L["armes"])
    lignes = t[debut:].splitlines()[2:]
    out, groupe = [], None
    for l in lignes:
        s = l.strip()
        if s in L["groupes"]:
            groupe = L["groupes"][s]
            continue
        if groupe is None:
            continue
        m = LIGNE_ARME.match(l)
        if m:
            out.append({"groupe": groupe, **{k: v.strip() for k, v in m.groupdict().items()}})
        elif s and len(l) - len(l.lstrip()) > 20:
            out[-1]["prop"] = recoller(out[-1]["prop"], s)  # la suite des propriétés, sous la colonne
        elif s:
            break  # le pied de page : la fin du tableau
    return out


def armures(t, L):
    debut, fin = t.index(L["armures"][0]), t.index(L["armures"][1])
    out = []
    for l in t[debut:fin].splitlines()[1:]:
        m = LIGNE_ARMURE.match(l)
        if m and not l.strip().startswith(("Medium", "Heavy", "Armaduras")):
            out.append({"nom": m["nom"].strip(), "ca": int(m["ca"])})
        elif out and l.strip() and len(l) - len(l.lstrip()) < 12 and not re.search(r"\d", l):
            out[-1]["nom"] += " " + l.strip()  # « Armadura de cuero » / « tachonado »
    return out


def main():
    langue, pdf = sys.argv[1], sys.argv[2]
    L = LANGUES[langue]
    t = texte(pdf)
    fr_armes = json.loads((RACINE / "data" / "armes.json").read_text(encoding="utf-8"))["armes"]
    fr_armures = json.loads((RACINE / "data" / "armures.json").read_text(encoding="utf-8"))

    lues = armes(t, L)
    sortie_armes, manquent = {}, []
    for a in fr_armes:
        sig = ((a["categorie"], a["portee"]), a["des"], a["type"], a["botte"])
        candidates = [x for x in lues if (x["groupe"], x["des"], L["types"].get(x["type"]), L["bottes"].get(x["botte"])) == sig]
        if len(candidates) > 1:
            # Même signature : le nombre de propriétés et la portée de lancer départagent.
            # Même signature (Morgenstern et Pic de guerre) : avoir des propriétés ou non (« — »), puis leur nombre.
            sans = a["proprietes"] == "—"
            candidates = [x for x in candidates if (x["prop"] == "—") == sans] or candidates
            n = len(a["proprietes"].split(","))
            candidates = [x for x in candidates if len(re.split(r",(?![^(]*\))", x["prop"])) == n] or candidates
        if len(candidates) != 1:
            manquent.append((a["nom"], [x["nom"] for x in candidates]))
            continue
        x = candidates[0]
        lues.remove(x)
        sortie_armes[a["nom"]] = {"nom": x["nom"], "type": x["type"], "proprietes": x["prop"], "botte": x["botte"]}

    lues_armures = armures(t, L)
    assert [x["ca"] for x in lues_armures] == [a["base"] for a in fr_armures["armures"]], lues_armures
    sortie = {
        "_attribution": LB[langue]["attribution"],
        "armes": sortie_armes,
        "armures": {a["nom"]: {"nom": x["nom"]} for a, x in zip(fr_armures["armures"], lues_armures)},
        "bouclier": {"nom": L["bouclier"]},
    }
    dossier = Path(sys.argv[3]) if len(sys.argv) > 3 else RACINE / "data" / langue
    dossier.mkdir(exist_ok=True, parents=True)
    (dossier / "equipement.json").write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")
    for fr, x in sortie_armes.items():
        print(f"{fr:22} | {x['nom']:20} | {x['type']:12} | {x['botte']:10} | {x['proprietes']}")
    for fr, x in sortie["armures"].items():
        print(f"{fr:22} | {x['nom']}")
    print(f"{len(sortie_armes)} armes sur {len(fr_armes)}, restent : {manquent} ; non utilisées : {[x['nom'] for x in lues]}")


if __name__ == "__main__":
    main()
