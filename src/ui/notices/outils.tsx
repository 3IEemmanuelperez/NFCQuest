// Les briques de la notice, communes à toutes les langues (5.34).
import type { ComponentChildren } from "preact";
import { NOMS_BADGES, type BadgeId } from "../../badges";
import type { NomIcone } from "../icones";
import logo from "../../assets/questaria-logo.svg";

export interface Chapitre {
  id: string;
  icone: NomIcone;
  titre: string;
  contenu: ComponentChildren;
}

/** Une ligne de récit : ce qui se passe dans ta tête. */
export function Recit({ children }: { children: ComponentChildren }) {
  return <p class="recit">{children}</p>;
}

/** Un geste : le badge touché, et ce que l'app répond. */
export function Geste({ b, children }: { b: BadgeId; children: ComponentChildren }) {
  return (
    <p class="geste">
      <span class={`pastille b-${b}`} aria-hidden="true" />
      <span>
        <strong>{NOMS_BADGES[b]}</strong> — {children}
      </span>
    </p>
  );
}

/** Les onze badges et leur rôle, dans la langue de la notice. */
export function ListeBadges({ roles }: { roles: { b: BadgeId; role: string }[] }) {
  return (
    <ul class="notice-badges">
      {roles.map(({ b, role }) => (
        <li key={b}>
          <span class={`pastille b-${b}`} aria-hidden="true" />
          <span>
            <strong>{NOMS_BADGES[b]}</strong> · {role}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** ❖, dessiné : quatre petits carrés sur la pointe, entre deux filets qui s'effacent. */
export function Losanges() {
  return (
    <div class="losanges" aria-hidden="true">
      <svg viewBox="0 0 24 24">
        <path d="M12 1l5 5-5 5-5-5zM6 7l5 5-5 5-5-5zM18 7l5 5-5 5-5-5zM12 13l5 5-5 5-5-5z" />
      </svg>
    </div>
  );
}

export interface CreditsMerci {
  titre: string;
  roles: { role: string; noms: string[] }[];
  mentions: ComponentChildren[];
}

/**
 * 6.16 : la page des remerciements, après les crédits. Le logo en haut, le texte d'Emmanuel en orange
 * Questaria sur fond noir. Chaque paragraphe est une ligne du tableau ; le dernier est l'envoi.
 * 6.24 : les crédits suivent la signature, séparés par nos quatre petits carrés (❖) ; au toucher du
 * chapitre, la page défile en générique (generique.tsx). Immobile, elle se lit ici.
 * 6.23.1 : la dédicace à MJ ouvre la page (« MJ » ne se traduit pas), Emmanuel la signe.
 */
export function PageMerci({ dedicace, paragraphes, envoi, signature, credits }: {
  dedicace: ComponentChildren;
  paragraphes: ComponentChildren[];
  envoi: string;
  signature: string;
  credits: CreditsMerci;
}) {
  return (
    <div class="merci">
      <img class="merci-logo" src={logo} alt="Questaria" />
      <p class="merci-dedicace">{dedicace}</p>
      {paragraphes.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <p class="merci-envoi">{envoi}</p>
      <p class="merci-signature">{signature}</p>
      <div class="merci-credits">
        <Losanges />
        <p class="merci-credits-titre">{credits.titre}</p>
        {credits.roles.map((r) => (
          <div key={r.role}>
            <Losanges />
            <p class="merci-role">{r.role}</p>
            {r.noms.map((n) => (
              <p key={n} class="merci-nom">
                {n}
              </p>
            ))}
          </div>
        ))}
        {credits.mentions.map((m, i) => (
          <div key={i}>
            <Losanges />
            <p class="merci-mention">{m}</p>
          </div>
        ))}
        <Losanges />
      </div>
    </div>
  );
}
