"""Extrait du SRD 5.2.1 (français) tout ce qui n'est pas déjà dans l'app : les règles du jeu, la création
de personnage, les origines, les dons, l'équipement (hors armes et armures), l'incantation, le glossaire,
la boîte à outils du MJ et les objets magiques, vers data/regles.json.

Exclus (déjà dans l'app) : classes et aptitudes, description des sorts, armes, armures, monstres.

Usage : python3 scripts/extraire_regles.py chemin/FR_SRD_CC_v5.2.1.pdf
Licence du SRD 5.2.1 : Creative Commons Attribution 4.0 (CC-BY-4.0).
"""
import json
import re
import sys
from pathlib import Path

import pymupdf

from extraire_bestiaire import joindre, propre, slug

SORTIE = Path(__file__).resolve().parent.parent / "data" / "regles.json"
SORTIE_GLOSSAIRE = SORTIE.with_name("glossaire.json")

# Les termes touchables partout dans l'app : ceux d'une catégorie (État, Action, Danger, Zone d'effet,
# Attitude) et ces termes de règle courants. Les autres (« Cible », « Créature »…) ne le sont pas : trop fréquents.
LIABLES = {
    "Avantage", "Désavantage", "Repos court", "Repos long", "Concentration", "Inspiration héroïque", "Coup critique",
    "Abris", "Attaques d’Opportunité", "Action Bonus", "Réaction", "Terrain difficile", "Lumière faible", "Lumière vive",
    "Ténèbres", "Visibilité nulle", "Visibilité réduite", "Vision aveugle", "Vision dans le noir", "Vision lucide",
    "Perception des vibrations", "Résistance", "Vulnérabilité", "Immunité", "Points de vie temporaires", "Dés de vie",
    "Harmonisation", "Rituel", "Surprise", "Stabilisé", "En péril", "Téléportation", "Télépathie", "Expertise",
    "Jet de sauvegarde contre la mort", "Seuil de dégâts", "Vol stationnaire", "Lutte",
}
MOTIFS_SPECIAUX = {"Abris": "Abris?", "Attaques d’Opportunité": "[Aa]ttaques? d’Opportunité"}


def motif(terme):
    """Le motif (expression régulière JavaScript, drapeau u) qui reconnaît le terme dans un texte."""
    m = re.match(r"(.*?)\s*\[(.*)\]$", terme)
    base, categorie = (m.group(1), m.group(2)) if m else (terme, "")
    base = base.replace("\xa0", " ").strip()
    if not categorie and terme not in LIABLES:
        return None
    if terme in MOTIFS_SPECIAUX:
        corps = MOTIFS_SPECIAUX[terme]
    else:
        corps = re.escape(base).replace("\\ ", "[ \u00a0]")
        if " " not in base:
            corps += "(?:e|s|es)?"  # Agrippée, Neutralisés, Résistances
    if categorie == "Action":
        corps = "actions? " + corps  # « l'action Esquive » : le mot seul (« Attaque ») serait trop fréquent
    return corps

# Les chapitres gardés : (première page, dernière page), pages du PDF comptées à partir de 1.
CHAPITRES = [(5, 19), (20, 29), (87, 91), (92, 94), (95, 110), (111, 113), (187, 202), (203, 214), (215, 266)]
# Les sections (titres de 18 pt) laissées de côté, déjà dans l'app.
SAUTER = {"Armes", "Armures", "Description des sorts"}
ROUGE = 0x8C2220


def titre_propre(t):
    """Les espaces insécables d'un titre deviennent ordinaires, sauf celles de la typographie (« : », « »)."""
    return re.sub(r"\xa0(?![:;!?»])(?<!«\xa0)", " ", t).strip()


def est_entete(s):
    """Bandeau et folio des pages (gris)."""
    return s["color"] in (0x808285, 0x8E9093) and s["size"] >= 10.5


class Extracteur:
    def __init__(self):
        self.chapitres = []
        self.objets = []
        self.chapitre = None
        self.section = None
        self.para = None  # le paragraphe en cours : dict bloc
        self.saute = False
        self.mode_objets = False
        self.objet = None
        self.dernier_y = None
        self.precedent = None  # (col, y) de la ligne précédente

    # ------------------------------------------------------------------ structure

    def nouveau_chapitre(self, titre):
        if self.chapitre and self.chapitre["titre"] and titre and not self.chapitre["sections"] and not self.chapitre["intro"]:
            self.chapitre["titre"] = (self.chapitre["titre"] + " " + titre).strip()  # titre sur deux lignes
            self.chapitre["id"] = slug(self.chapitre["titre"])
            return
        self.chapitre = {"id": slug(titre), "titre": titre, "intro": [], "sections": []}
        self.chapitres.append(self.chapitre)
        self.section = None
        self.para = None
        self.saute = False
        self.mode_objets = False

    def nouvelle_section(self, titre, niveau):
        s = self.section
        if s and s["niveau"] == niveau and not s["blocs"] and self.precedent_etait_titre:
            s["titre"] = joindre(s["titre"], titre)  # titre sur deux lignes
            s["id"] = self.chapitre["id"] + "--" + slug(s["titre"])
            return
        if niveau == 2:
            self.saute = titre in SAUTER
            self.mode_objets = titre.startswith("Objets magiques de A")
        if self.saute:
            return
        if self.mode_objets and niveau >= 3:
            o = self.objet
            # Un nom sur deux lignes (« Encensoir de contrôle des élémentaires » / « de l’air ») : un seul objet.
            if o is not None and not o["blocs"] and not o["sousTitre"] and self.precedent_etait_titre:
                o["nom"] = joindre(o["nom"], titre)
                o["id"] = slug(o["nom"])
                return
            self.objet = {"id": slug(titre), "nom": titre, "sousTitre": "", "blocs": []}
            self.objets.append(self.objet)
            self.para = None
            return
        self.section = {"id": self.chapitre["id"] + "--" + slug(titre), "titre": titre, "niveau": niveau, "blocs": []}
        self.chapitre["sections"].append(self.section)
        self.para = None

    def blocs(self):
        if self.mode_objets and self.objet is not None:
            return self.objet["blocs"]
        return self.section["blocs"] if self.section else self.chapitre["intro"]

    def ajouter_bloc(self, bloc):
        if self.saute or (self.mode_objets and self.objet is None):
            return
        self.blocs().append(bloc)
        self.para = bloc if bloc["t"] in ("p", "n", "li", "ol", "h") else None

    # ------------------------------------------------------------------ texte

    @staticmethod
    def morceaux(spans):
        """Les morceaux stylés d'une ligne : (style, texte), style parmi '', 'b' (gras), 'i' (italique)."""
        out = []
        x_fin = None
        for s in spans:
            t = propre(s["text"]).replace("\t", " ")
            # petites capitales : chaque mot est un fragment à part ; l'écart entre eux est l'espace
            if x_fin is not None and s["bbox"][0] - x_fin > 1.2 and out and not out[-1][1].endswith(" ") and not t.startswith(" "):
                t = " " + t
            x_fin = s["bbox"][2]
            f = s["font"]
            style = "b" if ("Bold" in f or "SemiBold" in f) else "i" if "Italic" in f else ""
            if out and (out[-1][0] == style or not t.strip()):
                out[-1] = (out[-1][0], out[-1][1] + t)
            else:
                out.append((style, t))
        return out

    @staticmethod
    def recoller(runs, nouveaux):
        """Ajoute une ligne aux morceaux d'un paragraphe ; une coupure de mot en fin de ligne est réparée."""
        if not runs:
            return list(nouveaux)
        runs = list(runs)
        style, fin = runs[-1]
        suite = list(nouveaux)
        tete_style, tete = suite[0]
        joint = joindre(fin, tete)
        if joint.startswith(fin.rstrip()) and not joint.startswith(fin.rstrip() + " ") and fin.rstrip().endswith("-") is False:
            pass
        if tete_style == style:
            runs[-1] = (style, joint + tete[len(tete.rstrip()):])
            suite = suite[1:]
        else:
            # styles différents : le trait d'union d'une coupure disparaît, sinon une espace sépare
            if re.search(r"\w-$", fin.rstrip()) and tete.strip()[:1].isalpha():
                runs[-1] = (style, fin.rstrip()[:-1])
                suite[0] = (tete_style, tete.lstrip())
            else:
                runs[-1] = (style, fin.rstrip() + " ")
                suite[0] = (tete_style, tete.lstrip())
        return runs + suite

    @staticmethod
    def rendre(runs):
        """Les morceaux, en texte balisé **gras** et _italique_."""
        out = []
        for style, t in runs:
            if not t.strip():
                out.append(t)
                continue
            debut, nu, fin = t[: len(t) - len(t.lstrip())], t.strip(), t[len(t.rstrip()):]
            nu = re.sub(r"\s+", " ", nu)
            if style == "b":
                nu = f"**{nu}**"
            elif style == "i":
                nu = f"_{nu}_"
            out.append(debut + nu + fin)
        return re.sub(r"\s+", " ", "".join(out)).strip()

    def ligne(self, spans, col, y, rel):
        f, taille, couleur = spans[0]["font"], round(spans[0]["size"], 1), spans[0]["color"]
        brut = propre("".join(s["text"] for s in spans)).strip()
        if not brut:
            return
        titre = couleur == ROUGE and f.startswith("GillSans-SemiBold")
        if titre:
            brut = titre_propre(brut)
        if titre and taille >= 25:
            self.nouveau_chapitre(brut)
            self.precedent_etait_titre = True
            return
        if titre and taille >= 13:
            niveau = 2 if taille >= 17 else 3
            self.nouvelle_section(brut, niveau)
            self.precedent_etait_titre = True
            return
        if titre and taille >= 11.5:
            self.nouvelle_section(brut, 4)
            self.precedent_etait_titre = True
            return
        etait_titre = getattr(self, "precedent_etait_titre", False)
        self.precedent_etait_titre = False
        etait_h = getattr(self, "precedent_etait_h", False)
        self.precedent_etait_h = False
        if self.chapitre is None or self.saute:
            return
        # Le sous-titre d'un objet magique : « Anneau, rare (Harmonisation requise) ».
        if self.mode_objets and self.objet is not None and f == "Cambria-Italic" and taille == 10.0 and not self.objet["blocs"]:
            self.objet["sousTitre"] = joindre(self.objet["sousTitre"], brut)
            return
        if (f.startswith("GillSans-SemiBold") and taille >= 10.4 and couleur != ROUGE) or ("SC700" in f and couleur != ROUGE):
            brut = self.rendre([(st, t) for st, t in self.morceaux(spans)]).replace("**", "").replace("_", "")
            # titre de tableau ou d'encadré
            if self.para is not None and self.para["t"] == "h" and etait_h:
                self.para["x"] = joindre(self.para["x"], brut)
            else:
                self.ajouter_bloc({"t": "h", "x": brut})
            self.precedent_etait_h = True
            return
        runs = self.morceaux(spans)
        note = f.startswith("GillSans") and taille <= 9.1
        # Une formule (« CA de base = 10 + … ») : un bloc à elle seule.
        formule = f.startswith("GillSans") and taille == 10.0 and not note
        type_ = "n" if note else "p"
        ecart = self.precedent is not None and (self.precedent[0] != col or y - self.precedent[1] > 14.5 or y < self.precedent[1])
        puce = brut.startswith("•")
        numero = re.match(r"\d+\.\s", brut) is not None and f == "Cambria-Bold"
        retrait = 4 < rel < 11
        dernier = (self.para["runs"][-1][1] if "runs" in self.para else self.para["x"]) if self.para is not None else ""
        fin_phrase = self.para is not None and re.search(r"[.:!?»)]\s*$", dernier)
        nouveau = (
            self.para is None
            or etait_titre
            or (formule and not (self.para.get("formule") and not ecart and runs[0][0] != "b"))
            or (self.para.get("formule") and not formule)
            or (f.startswith("GillSans-SemiBold") and not note and taille < 10.4)
            or puce
            or numero
            or f.endswith("BoldItalic")
            or (retrait and fin_phrase)
            or (ecart and fin_phrase and not (self.precedent and self.precedent[0] != col))
            or self.para["t"] == "h"
            or self.para["t"] != type_ and not (self.para["t"] in ("li", "ol") and type_ == "p")
        )
        # Une coupure de colonne ou de page au milieu d'une phrase : le paragraphe continue.
        if not nouveau:
            self.para["runs"] = self.recoller(self.para["runs"], runs)
        else:
            if puce:
                runs[0] = (runs[0][0], runs[0][1].lstrip().lstrip("•").lstrip())
                if not runs[0][1]:
                    runs = runs[1:] or [("", "")]
                self.ajouter_bloc({"t": "li", "runs": runs})
            elif numero:
                self.ajouter_bloc({"t": "ol", "runs": runs})
            else:
                self.ajouter_bloc({"t": type_, "runs": runs, **({"formule": True} if formule else {})})
        self.precedent = (col, y)

    def tableau(self, lignes):
        lignes = [[re.sub(r"\s+", " ", propre(c or "")).strip() for c in l] for l in lignes]
        lignes = [l for l in lignes if any(l)]
        if len(lignes) < 2:
            return
        # Une cellule vide sous la 1re colonne : la suite de la ligne d'au-dessus (cellule sur deux lignes).
        net = []
        for l in lignes:
            seule_tete = len(l) > 1 and l[0] and not any(l[1:])
            if net and len(l) == len(net[-1]) and (not l[0] or (seule_tete and len(net) > 1)):
                # suite d'une cellule sur deux lignes (1re colonne vide, ou 1re colonne seule)
                net[-1] = [joindre(a, b) if b else a for a, b in zip(net[-1], l)]
            else:
                net.append(l)
        # Une colonne vide de bout en bout (hors en-tête) : un morceau d'en-tête sur deux lignes, ou une gouttière.
        j = 0
        while j < len(net[0]):
            if len(net) > 1 and all(not r[j] for r in net[1:]):
                tete = net[0][j]
                voisin = j + 1 if j + 1 < len(net[0]) else j - 1
                if tete and voisin >= 0:
                    net[0][voisin] = f"{net[0][voisin]} {tete}" if tete[:1].islower() else f"{tete} {net[0][voisin]}"
                for r in net:
                    del r[j]
                if not net[0]:
                    return
            else:
                j += 1
        blocs = self.blocs() if not self.saute else []
        if blocs and blocs[-1]["t"] == "tab" and blocs[-1]["l"][0] == net[0]:
            blocs[-1]["l"].extend(net[1:])  # la suite du tableau, dans l'autre colonne ou la page suivante
        else:
            self.ajouter_bloc({"t": "tab", "l": net})
        self.para = None


def est_police_tableau(s):
    return s["font"].startswith("GillSans") and 8.5 <= s["size"] <= 10.1


def assembler_tableau(zone, toutes, t):
    """Les lignes d'un tableau : la zone ombrée détectée, élargie à son en-tête (au-dessus) et à ses
    dernières lignes non ombrées (au-dessous) ; chaque fragment va dans la colonne de son en-tête."""
    dans = lambda l, z: l["r"].x0 >= z.x0 - 8 and l["r"].x1 <= z.x1 + 8
    membres = [l for l in toutes if not l["pris"] and dans(l, zone) and zone.y0 - 1 <= (l["r"].y0 + l["r"].y1) / 2 <= zone.y1 + 1]
    if not membres:
        return None, zone
    # en-tête : lignes en demi-gras 9,2 juste au-dessus
    haut = min(l["r"].y0 for l in membres)
    entete = [l for l in toutes if not l["pris"] and dans(l, zone) and haut - 34 <= l["r"].y1 <= haut + 2 and l not in membres
              and l["spans"][0]["font"].startswith("GillSans") and 8.9 <= l["spans"][0]["size"] < 10]
    if not any(l["spans"][0]["font"].startswith("GillSans-SemiBold") for l in entete):
        entete = []  # un en-tête a au moins une cellule en demi-gras
    membres += entete
    # dernières lignes non ombrées : la police du tableau, sans grand écart
    bas = max(l["r"].y1 for l in membres)
    while True:
        suite = [l for l in toutes if not l["pris"] and l not in membres and dans(l, zone) and bas - 1 <= l["r"].y0 <= bas + 6
                 and all(est_police_tableau(s) for s in l["spans"])]
        if not suite:
            break
        membres += suite
        bas = max(l["r"].y1 for l in suite)
    for l in membres:
        l["pris"] = True
    zone = pymupdf.Rect(zone.x0, min(l["r"].y0 for l in membres), zone.x1, bas)
    # Les colonnes : les débuts des cellules d'en-tête, sinon les colonnes détectées.
    spans = [s for l in membres for s in l["spans"]]
    tete = sorted({round(s["bbox"][0]) for l in entete for s in l["spans"]})
    if len(tete) < 2:
        try:
            tete = sorted({round(c[0]) for c in t.cells if c})
        except Exception:
            tete = [round(zone.x0)]
    debuts = []
    for x in tete:
        if not debuts or x - debuts[-1] > 12:
            debuts.append(x)
    # les nombres alignés à droite commencent un peu avant le titre de leur colonne
    col_de = lambda x: max([i for i, d in enumerate(debuts) if d <= x + 12] or [0])
    # Les rangées : par ligne de base.
    rangs = {}
    for s in spans:
        y = round(s["origin"][1])
        cle = next((k for k in rangs if abs(k - y) <= 2), y)
        rangs.setdefault(cle, []).append(s)
    # Les rangées d'en-tête (tout en demi-gras) en haut du tableau : une seule, même sur deux lignes.
    ids_entete = {id(s) for l in entete for s in l["spans"]}

    def entete_seule(y):
        return all(id(s) in ids_entete or s["font"].startswith(("GillSans-SemiBold", "GillSans-Bold")) for s in rangs[y])
    ordre = sorted(rangs)
    nb_tete = 0
    while nb_tete < len(ordre) - 1 and entete_seule(ordre[nb_tete]):
        nb_tete += 1
    if nb_tete > 1:
        premier = ordre[0]
        for y in ordre[1:nb_tete]:
            rangs[premier] += rangs.pop(y)
    lignes = []
    for y in sorted(rangs):
        cellules = [""] * len(debuts)
        for s in sorted(rangs[y], key=lambda s: (col_de(s["bbox"][0]), s["origin"][1], s["bbox"][0])):
            i = col_de(s["bbox"][0])
            # « 0,5 kg\t25 po » : un fragment, plusieurs cellules séparées par des tabulations
            for k, morceau in enumerate(propre(p) for p in s["text"].split("\t") if p.strip()):
                j = min(i + k, len(debuts) - 1)
                cellules[j] = joindre(cellules[j], morceau)
        lignes.append(cellules)
    return lignes, zone


def extraire(pdf):
    doc = pymupdf.open(pdf)
    ex = Extracteur()
    for debut, fin in CHAPITRES:
        for pno in range(debut - 1, fin):
            page = doc[pno]
            milieu = page.rect.width / 2
            tables = page.find_tables(strategy="lines").tables
            # Toutes les lignes de la page, avec leurs fragments.
            toutes = []
            for b in page.get_text("dict")["blocks"]:
                for l in b.get("lines", []):
                    spans = [s for s in l["spans"] if s["text"].strip() and not est_entete(s)]
                    if spans:
                        toutes.append({"r": pymupdf.Rect(l["bbox"]), "y": round(spans[0]["origin"][1], 1), "spans": spans, "pris": False})
            elements = []
            larges = []  # les tableaux pleine largeur coupent la page en bandes
            for t in tables:
                lignes_t, zone = assembler_tableau(pymupdf.Rect(t.bbox), toutes, t)
                if lignes_t:
                    large = zone.width > page.rect.width * 0.6
                    if large:
                        larges.append(zone)
                    elements.append([0 if zone.x0 < milieu - 20 else 1, zone.y0, zone.x0, "tab", lignes_t, large])
            for l in toutes:
                if l["pris"]:
                    continue
                r = l["r"]
                col = 0 if r.x0 < milieu - 20 else 1
                elements.append([col, l["y"], r.x0, "ligne", l["spans"], False])

            def titre_de_tableau(e):
                sp = e[4]
                return e[3] == "ligne" and sp[0]["font"].startswith("GillSans-SemiBold") and 10.4 <= sp[0]["size"] <= 11 and sp[0]["color"] != ROUGE

            def bande(e):
                # au-dessus du 1er tableau large : 0 ; le tableau (et son titre) : 1 ; dessous : 2 ; etc.
                b = 0
                for z in sorted(larges, key=lambda z: z.y0):
                    if e[5] and abs(e[1] - z.y0) < 1:
                        return b + 1
                    if titre_de_tableau(e) and 0 < z.y0 - e[1] < 34:
                        return b + 1
                    if e[1] > z.y0:
                        b += 2
                return b
            elements = [(bande(e), *e[:5]) for e in elements]
            elements.sort(key=lambda e: (e[0], e[1], e[2], e[3]))
            for _, col, y, x, genre, contenu in elements:
                if genre == "tab":
                    ex.tableau(contenu)
                    ex.precedent = None
                else:
                    ex.ligne(contenu, col, y, x - (63 if col == 0 else 313))
    return ex


def nettoyer(blocs):
    out = []
    for b in blocs:
        if "runs" in b:
            b = {"t": b["t"], "x": Extracteur.rendre(b["runs"])}
        if b["t"] in ("p", "n", "li", "ol", "h"):
            b["x"] = re.sub(r"\s+", " ", b["x"]).strip()
            if not b["x"]:
                continue
        out.append(b)
    return out


def rapatrier_tableaux(c):
    """Un tableau titré tombé dans une autre section (il est en bas de page dans le livre) revient dans
    la section qui le cite par son nom (« … de la table « Environnements de voyage » »), avec sa note."""
    texte = lambda sec: " ".join(b.get("x", "") for b in sec["blocs"])
    for i, s in enumerate(c["sections"]):
        b = s["blocs"]
        k = 0
        while k < len(b) - 1:
            if b[k]["t"] == "h" and b[k + 1]["t"] == "tab":
                titre = b[k]["x"]
                cite = lambda sec: f"« {titre} »" in texte(sec).replace("\xa0", " ")
                if not cite(s):
                    cible = next((x for x in c["sections"][:i] if cite(x)), None)
                    if cible is not None:
                        fin = k + 2
                        if fin < len(b) and b[fin]["t"] == "n" and b[fin]["x"].startswith("*"):
                            fin += 1  # la note de bas de tableau
                        cible["blocs"].extend(b[k:fin])
                        del b[k:fin]
                        continue
            k += 1


def remonter_tableaux(c):
    """Un grand tableau titré, tombé au milieu des fiches (outils, matériel), remonte dans sa section parente."""
    if c["id"].startswith("glossaire"):
        return
    parent = None
    for s in c["sections"]:
        if s["niveau"] < 4:
            parent = s
            continue
        b = s["blocs"]
        i = 0
        while i < len(b) - 1:
            if parent is not None and b[i]["t"] == "h" and b[i + 1]["t"] == "tab" and len(b[i + 1]["l"]) >= 12:
                parent["blocs"].extend(b[i:i + 2])
                del b[i:i + 2]
            else:
                i += 1


def main():
    pdf = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/srd/srd.pdf"
    ex = extraire(pdf)
    chapitres = []
    for c in ex.chapitres:
        c["intro"] = nettoyer(c["intro"])
        c["sections"] = [dict(s, blocs=nettoyer(s["blocs"])) for s in c["sections"]]
        remonter_tableaux(c)
        rapatrier_tableaux(c)
        c["sections"] = [s for s in c["sections"] if s["blocs"] or s["niveau"] < 4]
        chapitres.append(c)
    # Le glossaire : chaque terme (titre de 12 pt du chapitre « Glossaire de règles »).
    glossaire, complet = [], []
    for c in chapitres:
        if c["id"].startswith("glossaire"):
            for s in c["sections"]:
                if s["niveau"] == 4:
                    glossaire.append({"id": s["id"], "terme": s["titre"]})
                    m = motif(s["titre"])
                    complet.append({"id": s["id"], "terme": s["titre"], **({"motif": m} if m else {}), "blocs": s["blocs"]})
    SORTIE_GLOSSAIRE.write_text(json.dumps(complet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    objets = [dict(o, blocs=nettoyer(o["blocs"])) for o in ex.objets]
    SORTIE.write_text(
        json.dumps({"chapitres": chapitres, "glossaire": glossaire, "objets": objets}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    n_sections = sum(len(c["sections"]) for c in chapitres)
    print(f"{len(chapitres)} chapitres, {n_sections} sections, {len(glossaire)} termes, {len(objets)} objets magiques")
    print(f"{SORTIE.stat().st_size // 1024} Ko ; glossaire {SORTIE_GLOSSAIRE.stat().st_size // 1024} Ko, "
          f"{sum(1 for g in complet if 'motif' in g)} termes touchables")


if __name__ == "__main__":
    main()
