// 6.130 : le saut en parachute. Un saut de descente pure, contemplatif : on saute de l'avion (qui poursuit son vol
// tout seul), quelques secondes de chute, la voile s'ouvre, et l'on descend longuement, en guidant la voile d'une
// main ou de l'autre, en freinant pour l'arrondi, jusqu'au sol. Les lois sont simples, mais elles tiennent : une
// voile avance d'une dizaine de mètres par seconde et descend de cinq ; le vent la porte ; en virage, elle plonge ;
// freinée, elle ralentit et descend moins vite.

export type PhaseSaut = 'avion' | 'chute' | 'ouverture' | 'voile' | 'sol';

export interface EtatSaut {
  phase: PhaseSaut;
  /** La position (en mètres) : x vers l'est, z vers le sud, y l'altitude. */
  x: number;
  y: number;
  z: number;
  /** Le cap (0 = l'est, π/2 = le sud). */
  cap: number;
  /** La vitesse verticale (m/s, négative en descente). */
  vy: number;
  /** Le temps depuis le saut (s). */
  t: number;
  /** Le temps depuis le début de la phase (s). */
  tPhase: number;
  /** Ce qu'on tire des commandes : -1 la gauche à fond, 1 la droite ; les freins des deux mains (0 à 1). */
  virage: number;
  freins: number;
  /** Le virage réel de la voile (elle répond avec un peu de retard). */
  lacet: number;
  /** Le chemin parcouru en voile (m). */
  parcouru: number;
  /** À l'atterrissage : la vitesse verticale au contact, et sur quoi. */
  contact?: { vy: number; sur: 'sol' | 'eau' | 'arbre' };
}

/** La voile : sa vitesse propre et sa descente, bras hauts, puis freins à fond. */
export const VOILE = { avance: 10.5, chute: 4.8, avanceFreins: 4.5, chuteFreins: 2.6, virage: 0.38, plongee: 2.4 };
/** La chute libre avant l'ouverture (s), et l'ouverture elle-même. */
export const CHUTE_LIBRE = 3.2;
export const OUVERTURE = 2.4;
/** Les hauteurs de saut proposées (m au-dessus du sol). */
export const HAUTEURS_SAUT = [900, 1800, 3200] as const;

export function nouveauSaut(x: number, y: number, z: number, cap: number): EtatSaut {
  return { phase: 'avion', x, y, z, cap, vy: 0, t: 0, tPhase: 0, virage: 0, freins: 0, lacet: 0, parcouru: 0 };
}

/** On saute : on quitte l'avion avec sa vitesse, qui s'éteint vite dans l'air. */
export const sauter = (e: EtatSaut): EtatSaut => ({ ...e, phase: 'chute', t: 0, tPhase: 0, vy: 0 });

/** La vitesse propre de la voile (m/s, vers l'avant) et sa descente (m/s, positive), selon les commandes. */
export function allureVoile(freins: number, lacet: number): { avance: number; chute: number } {
  const f = Math.max(0, Math.min(1, freins));
  const avance = VOILE.avance + (VOILE.avanceFreins - VOILE.avance) * f;
  const chute = VOILE.chute + (VOILE.chuteFreins - VOILE.chute) * f * f + VOILE.plongee * Math.abs(lacet);
  return { avance, chute };
}

/** Un pas du saut. `vent` : le vent (m/s, vers l'est et le sud) ; `sol(x, z)` : la hauteur du sol, de l'eau, des arbres. */
export function pasDeSaut(e: EtatSaut, dt: number, vent: { x: number; z: number }, sol: (x: number, z: number) => { h: number; sur: 'sol' | 'eau' | 'arbre' }, elanAvion = 0): EtatSaut {
  if (e.phase === 'avion' || e.phase === 'sol') return e;
  const n = { ...e, t: e.t + dt, tPhase: e.tPhase + dt };
  if (e.phase === 'chute') {
    // La chute libre : on accélère vers le bas ; l'élan de l'avion s'éteint dans l'air.
    n.vy = Math.max(-52, e.vy - 9.81 * dt * (1 + e.vy / 60));
    const elan = elanAvion * Math.exp(-e.tPhase * 1.2);
    n.x += (Math.cos(e.cap) * elan + vent.x) * dt;
    n.z += (Math.sin(e.cap) * elan + vent.z) * dt;
    n.y += n.vy * dt;
    if (n.tPhase >= CHUTE_LIBRE) Object.assign(n, { phase: 'ouverture', tPhase: 0 });
  } else if (e.phase === 'ouverture') {
    // La voile s'ouvre : un grand coup de frein, de la chute libre à la descente sous voile.
    const k = Math.min(1, n.tPhase / OUVERTURE);
    const cible = -VOILE.chute;
    n.vy = e.vy + (cible - e.vy) * Math.min(1, dt * (2 + 6 * k));
    const av = VOILE.avance * k;
    n.x += (Math.cos(e.cap) * av + vent.x) * dt;
    n.z += (Math.sin(e.cap) * av + vent.z) * dt;
    n.y += n.vy * dt;
    if (n.tPhase >= OUVERTURE) Object.assign(n, { phase: 'voile', tPhase: 0 });
  } else {
    // Sous voile : la voile répond aux commandes avec un peu de retard ; elle tourne, plonge en virage, ralentit freinée.
    n.lacet = e.lacet + (e.virage - e.lacet) * Math.min(1, dt * 1.6);
    n.cap = e.cap + n.lacet * VOILE.virage * dt;
    const a = allureVoile(e.freins, n.lacet);
    n.vy = e.vy + (-a.chute - e.vy) * Math.min(1, dt * 1.8);
    const dx = (Math.cos(n.cap) * a.avance + vent.x) * dt;
    const dz = (Math.sin(n.cap) * a.avance + vent.z) * dt;
    n.x += dx;
    n.z += dz;
    n.y += n.vy * dt;
    n.parcouru = e.parcouru + Math.hypot(dx, dz);
  }
  const s = sol(n.x, n.z);
  if (n.y <= s.h) Object.assign(n, { y: s.h, phase: 'sol', tPhase: 0, contact: { vy: n.vy, sur: s.sur } });
  return n;
}

/** La douceur de l'atterrissage, selon la vitesse verticale au contact. */
export type Douceur = 'plume' | 'douce' | 'ferme' | 'rude';
export function douceur(vy: number): Douceur {
  const v = Math.abs(vy);
  return v <= 2.9 ? 'plume' : v <= 3.9 ? 'douce' : v <= 5.2 ? 'ferme' : 'rude';
}

/** Un vent pour ce saut : sa force (2 à 6 m/s) et sa direction. */
export function ventDuSaut(hasard: () => number): { x: number; z: number; force: number; dir: number } {
  const force = 2 + hasard() * 4;
  const dir = hasard() * Math.PI * 2;
  return { x: Math.cos(dir) * force, z: Math.sin(dir) * force, force, dir };
}
