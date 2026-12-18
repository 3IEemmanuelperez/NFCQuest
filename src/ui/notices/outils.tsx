// Les briques de la notice, communes à toutes les langues (5.34).
import type { ComponentChildren } from "preact";
import { NOMS_BADGES, type BadgeId } from "../../badges";
import type { NomIcone } from "../icones";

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
