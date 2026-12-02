"""Construit data/sorts-effets.json : comment se lancent les dégâts et les soins des sorts du SRD 5.2.1.

Table écrite à la main (on ne devine pas une règle depuis un texte), puis vérifiée contre data/sorts.json :
chaque formule de base doit figurer dans le texte du sort, et le modificateur d'incantation est repéré
quand le texte dit « + votre modificateur de caractéristique d'incantation ».
Format : lignes = [(dés, bonus, type, dés en plus par niveau)], fois (traits, rayons), +fois par niveau,
paliers des sorts mineurs (niveaux 5, 11, 17), soins.
"""
import json
import re
from pathlib import Path

R = Path(__file__).resolve().parent.parent / "data"

MINEURS = {  # dés par palier : niveaux 1-4, 5-10, 11-16, 17+
    "aspersion-acide": ("d6", "acide"), "bouffee-de-poison": ("d12", "poison"), "contact-glacial": ("d10", "nécrotique"),
    "flamme-sacree": ("d8", "radiant"), "flammes": ("d8", "feu"), "moquerie-cruelle": ("d6", "psychique"),
    "poigne-electrique": ("d8", "foudre"), "poussiere-d-etoile": ("d8", "radiant"), "rayon-de-givre": ("d8", "froid"),
    "trait-de-feu": ("d10", "feu"), "eruption-ensorcelee": ("d8", "au choix"),
}

# id : (lignes [(dés, bonus, type, en plus par niveau)], fois, fois en plus par niveau, soins)
SORTS = {
    "projectile-magique": ([("1d4", 1, "force", "")], 3, 1, False),
    "rayon-ardent": ([("2d6", 0, "feu", "")], 3, 1, False),
    "appel-de-la-foudre": ([("3d10", 0, "foudre", "1d10")], 1, 0, False),
    "arme-spirituelle": ([("1d8", 0, "force", "1d8")], 1, 0, False),
    "assassin-imaginaire": ([("4d10", 0, "psychique", "1d10")], 1, 0, False),
    "blessure": ([("2d10", 0, "nécrotique", "1d10")], 1, 0, False),
    "boule-de-feu": ([("8d6", 0, "feu", "1d6")], 1, 0, False),
    "brume-mortelle": ([("5d8", 0, "poison", "1d8")], 1, 0, False),
    "caresse-du-vampire": ([("3d6", 0, "nécrotique", "1d6")], 1, 0, False),
    "cercle-de-mort": ([("8d8", 0, "nécrotique", "2d8")], 1, 0, False),
    "chaine-d-eclairs": ([("10d8", 0, "foudre", "")], 1, 0, False),
    "chatiment-de-fournaise": ([("1d6", 0, "feu", "1d6")], 1, 0, False),
    "chatiment-de-revelation": ([("2d6", 0, "radiant", "1d6")], 1, 0, False),
    "chatiment-divin": ([("2d8", 0, "radiant", "1d8")], 1, 0, False),
    "colonne-de-flamme": ([("5d6", 0, "feu", "1d6"), ("5d6", 0, "radiant", "1d6")], 1, 0, False),
    "cone-de-froid": ([("8d8", 0, "froid", "1d8")], 1, 0, False),
    "couteau-de-glace": ([("1d10", 0, "perforant", ""), ("2d6", 0, "froid", "1d6")], 1, 0, False),
    "desintegration": ([("10d6", 40, "force", "3d6")], 1, 0, False),
    "doigt-de-mort": ([("7d8", 30, "nécrotique", "")], 1, 0, False),
    "eclair": ([("8d6", 0, "foudre", "1d6")], 1, 0, False),
    "epine-mentale": ([("3d8", 0, "psychique", "1d8")], 1, 0, False),
    "esprits-gardiens": ([("3d8", 0, "radiant ou nécrotique", "1d8")], 1, 0, False),
    "fleche-acide": ([("4d4", 0, "acide", "1d4")], 1, 0, False),
    "fleau-d-insectes": ([("4d10", 0, "perforant", "1d10")], 1, 0, False),
    "fletrissement": ([("8d8", 0, "nécrotique", "1d8")], 1, 0, False),
    "fracassement": ([("3d8", 0, "tonnerre", "1d8")], 1, 0, False),
    "frappe-piegeuse": ([("1d6", 0, "perforant", "1d6")], 1, 0, False),
    "lame-de-feu": ([("3d6", 0, "feu", "1d6")], 1, 0, False),
    "mains-brulantes": ([("3d6", 0, "feu", "1d6")], 1, 0, False),
    "metal-brulant": ([("2d8", 0, "feu", "1d8")], 1, 0, False),
    "murmures-dissonants": ([("3d6", 0, "psychique", "1d6")], 1, 0, False),
    "mur-de-feu": ([("5d8", 0, "feu", "1d8")], 1, 0, False),
    "mur-d-epines": ([("7d8", 0, "perforant", "1d8")], 1, 0, False),
    "mur-de-glace": ([("10d6", 0, "froid", "2d6")], 1, 0, False),
    "orbe-chromatique": ([("3d8", 0, "au choix", "1d8")], 1, 0, False),
    "rayon-de-lune": ([("2d10", 0, "radiant", "1d10")], 1, 0, False),
    "rayon-empoisonne": ([("2d8", 0, "poison", "1d8")], 1, 0, False),
    "rayon-tracant": ([("4d6", 0, "radiant", "1d6")], 1, 0, False),
    "represailles-infernales": ([("2d10", 0, "feu", "1d10")], 1, 0, False),
    "souffle-du-dragon": ([("3d6", 0, "au choix", "1d6")], 1, 0, False),
    "sphere-de-feu": ([("2d6", 0, "feu", "1d6")], 1, 0, False),
    "sphere-glacee": ([("10d6", 0, "froid", "1d6")], 1, 0, False),
    "sphere-de-vitriol": ([("10d4", 0, "acide", "2d4")], 1, 0, False),
    "vague-tonnante": ([("2d8", 0, "tonnerre", "1d8")], 1, 0, False),
    "tempete-de-grele": ([("2d10", 0, "contondant", "1d10"), ("4d6", 0, "froid", "")], 1, 0, False),
    "barriere-de-lames": ([("6d10", 0, "tranchant", "")], 1, 0, False),
    "nuage-incendiaire": ([("10d8", 0, "feu", "")], 1, 0, False),
    "rayon-de-soleil": ([("6d8", 0, "radiant", "")], 1, 0, False),
    "eclat-du-soleil": ([("12d6", 0, "radiant", "")], 1, 0, False),
    "tempete-de-feu": ([("7d10", 0, "feu", "")], 1, 0, False),
    "nuee-de-meteores": ([("20d6", 0, "feu", ""), ("20d6", 0, "contondant", "")], 1, 0, False),
    "alienation": ([("10d12", 0, "psychique", "")], 1, 0, False),
    "contamination": ([("14d6", 0, "nécrotique", "")], 1, 0, False),
    "mur-de-vent": ([("4d8", 0, "contondant", "")], 1, 0, False),
    "tentacules-noirs": ([("3d6", 0, "contondant", "")], 1, 0, False),
    "symbole": ([("10d10", 0, "nécrotique", "")], 1, 0, False),
    "glyphe-de-garde": ([("5d8", 0, "au choix", "1d8")], 1, 0, False),
    "malefice": ([("1d6", 0, "nécrotique", "")], 1, 0, False),
    "marque-du-chasseur": ([("1d6", 0, "force", "")], 1, 0, False),
    "faveur-divine": ([("1d4", 0, "radiant", "")], 1, 0, False),
    "malediction": ([("1d8", 0, "nécrotique", "")], 1, 0, False),
    "bouclier-de-feu": ([("2d8", 0, "feu ou froid", "")], 1, 0, False),
    "chien-de-garde": ([("4d8", 0, "perforant", "")], 1, 0, False),
    "invocation-d-animaux": ([("3d10", 0, "tranchant", "1d10")], 1, 0, False),
    "invocation-d-etres-sylvestres": ([("5d8", 0, "force", "1d8")], 1, 0, False),
    "invocation-de-fee": ([("3d12", 0, "force", "1d12")], 1, 0, False),
    "invocation-d-elementaires-mineurs": ([("2d8", 0, "au choix", "1d8")], 1, 0, False),
    "ennemi-subconscient": ([("10d10", 0, "psychique", "")], 1, 0, False),
    "mot-de-pouvoir-mortel": ([("12d12", 0, "psychique", "")], 1, 0, False),
    "epee-arcanique": ([("4d12", 0, "force", "")], 1, 0, False),
    # soins
    "soins": ([("2d8", 0, "", "2d8")], 1, 0, True),
    "mot-de-guerison": ([("2d4", 0, "", "2d4")], 1, 0, True),
    "mot-de-guerison-de-groupe": ([("2d4", 0, "", "1d4")], 1, 0, True),
    "priere-de-guerison": ([("2d8", 0, "", "1d8")], 1, 0, True),
    "soins-de-groupe": ([("5d8", 0, "", "1d8")], 1, 0, True),
    "regeneration": ([("4d8", 15, "", "")], 1, 0, True),
}


def main():
    sorts = {s["id"]: s for s in json.loads((R / "sorts.json").read_text())["sorts"]}
    effets = {}
    for id_, (de, type_) in MINEURS.items():
        assert id_ in sorts, id_
        effets[id_] = {"lignes": [{"des": f"1{de}", "bonus": 0, "type": type_, "parNiveau": ""}], "paliers": True}
    effets["decharge-occulte"] = {"lignes": [{"des": "1d10", "bonus": 0, "type": "force", "parNiveau": ""}], "foisPaliers": [1, 2, 3, 4]}
    for id_, (lignes, fois, plus, soins) in SORTS.items():
        s = sorts[id_]
        corps = " ".join(s["texte"])
        for des, *_ in lignes:
            assert re.search(rf"\b{des}\b", corps), (id_, des)
        mod = bool(re.search(r"\d+d\d+\s*\+\s*votre modificateur de caractéristique d’incantation", corps))
        effets[id_] = {
            "lignes": [{"des": d, "bonus": b, "type": t, "parNiveau": p} for d, b, t, p in lignes],
            **({"fois": fois} if fois > 1 else {}),
            **({"foisParNiveau": plus} if plus else {}),
            **({"soins": True} if soins else {}),
            **({"mod": True} if mod else {}),
        }
    (R / "sorts-effets.json").write_text(json.dumps(effets, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(effets), "sorts ; avec modificateur :", [k for k, v in effets.items() if v.get("mod")])


if __name__ == "__main__":
    main()
