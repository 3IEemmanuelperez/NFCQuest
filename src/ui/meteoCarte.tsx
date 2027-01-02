// 6.133 : la météo d'une battlemap. Un voile animé posé sur l'image, à ses dimensions exactes : il zoome et se
// déplace avec elle (il est dans le plan de la carte), sous les pions qui restent lisibles. Pluie, orage (pluie
// battante, éclairs), neige, blizzard, tempête de sable, brouillard, cendres, feuilles au vent, canicule.
import { useEffect, useRef } from 'preact/hooks';
import type { MeteoCarte } from '../domaine/cartes';

/** Une particule, en coordonnées de la toile. */
interface Grain {
  x: number;
  y: number;
  v: number;
  t: number;
  p: number;
  a: number;
}

/** La résolution de la toile : assez fine, mais pas plus large que 1100 px (on dessine à chaque image). */
const LARGEUR_MAX = 1100;

export function MeteoBattlemap({ meteo, largeur, hauteur }: { meteo: MeteoCarte; largeur: number; hauteur: number }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    const k = Math.min(1, LARGEUR_MAX / largeur);
    const W = Math.max(1, Math.round(largeur * k));
    const H = Math.max(1, Math.round(hauteur * k));
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (!g) return;
    // L'échelle des effets suit la carte : une goutte, un flocon ont une taille fixe par rapport à elle.
    const u = Math.max(W, H) / 1000;
    const aire = (W * H) / (1000 * 700);
    const nombre = (n: number) => Math.round(n * Math.max(0.35, Math.min(2.2, aire)));
    const hasard = Math.random;
    const semer = (n: number): Grain[] => Array.from({ length: nombre(n) }, () => ({ x: hasard() * W, y: hasard() * H, v: 0.6 + hasard() * 0.8, t: hasard() * Math.PI * 2, p: hasard(), a: hasard() * Math.PI * 2 }));
    const grains = semer(
      { pluie: 420, orage: 700, neige: 380, blizzard: 900, sable: 650, brouillard: 0, cendres: 260, feuilles: 60, canicule: 0 }[meteo],
    );
    const braises = meteo === 'cendres' ? semer(26) : [];
    // Le brouillard et la canicule : de grandes nappes qui dérivent.
    const nappes = Array.from({ length: meteo === 'brouillard' ? 14 : meteo === 'canicule' ? 8 : meteo === 'sable' ? 7 : meteo === 'blizzard' ? 6 : 0 }, () => ({
      x: hasard() * W,
      y: hasard() * H,
      r: (0.18 + hasard() * 0.22) * Math.max(W, H),
      v: 0.3 + hasard() * 0.6,
      p: hasard() * Math.PI * 2,
    }));
    let eclair = 0;
    let prochainEclair = performance.now() + 4000 + hasard() * 6000;
    let id = 0;
    let avant = performance.now();
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const ms = performance.now();
      const dt = Math.min(0.05, (ms - avant) / 1000);
      avant = ms;
      const s = ms / 1000;
      g.clearRect(0, 0, W, H);
      // Les rafales : le vent forcit et faiblit.
      const rafale = 0.75 + 0.25 * Math.sin(s * 0.7) * Math.sin(s * 0.23 + 1);
      const voile = (coul: string) => {
        g.fillStyle = coul;
        g.fillRect(0, 0, W, H);
      };
      const nappesDe = (coul: (a: number) => string, force: number, dx: number) => {
        for (const n of nappes) {
          n.x += dx * n.v * dt * u * 60;
          if (n.x - n.r > W) n.x = -n.r;
          if (n.x + n.r < 0) n.x = W + n.r;
          const a = force * (0.6 + 0.4 * Math.sin(s * 0.3 + n.p));
          const gr = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
          gr.addColorStop(0, coul(a));
          gr.addColorStop(1, coul(0));
          g.fillStyle = gr;
          g.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
        }
      };
      if (meteo === 'pluie' || meteo === 'orage') {
        const orage = meteo === 'orage';
        voile(orage ? 'rgba(12,18,34,0.3)' : 'rgba(25,35,55,0.14)');
        const vx = (orage ? 0.45 : 0.22) * rafale;
        const L = (orage ? 26 : 18) * u;
        g.strokeStyle = orage ? 'rgba(205,218,238,0.62)' : 'rgba(195,210,230,0.55)';
        g.lineWidth = Math.max(1, 1.1 * u);
        g.beginPath();
        for (const q of grains) {
          const vit = (orage ? 1500 : 1000) * u * q.v * dt;
          q.y += vit;
          q.x += vit * vx;
          if (q.y > H) (q.y -= H + L), (q.x = hasard() * W);
          if (q.x > W) q.x -= W;
          g.moveTo(q.x, q.y);
          g.lineTo(q.x - vx * L, q.y - L);
        }
        g.stroke();
        // Les éclaboussures : de petits cercles qui s'ouvrent au sol.
        g.strokeStyle = 'rgba(210,220,235,0.35)';
        g.beginPath();
        for (let i = 0; i < nombre(orage ? 40 : 22); i++) {
          const q = grains[i]!;
          const ph = (s * 2 + q.p * 7) % 1;
          const x = (q.p * 9973) % W;
          const y = (q.a * 7919) % H;
          g.moveTo(x + ph * 6 * u, y);
          g.ellipse(x, y, ph * 6 * u, ph * 3 * u, 0, 0, Math.PI * 2);
        }
        g.stroke();
        if (orage) {
          if (ms > prochainEclair) {
            eclair = 1;
            prochainEclair = ms + 5000 + hasard() * 9000;
          }
          if (eclair > 0) {
            // Un double éclair : un premier flash, un second plus faible.
            const f = eclair > 0.6 ? eclair : eclair * (0.5 + 0.5 * Math.sin(eclair * 40));
            voile(`rgba(235,240,255,${0.55 * f})`);
            eclair = Math.max(0, eclair - dt * 2.2);
          }
        }
      } else if (meteo === 'neige' || meteo === 'blizzard') {
        const bliz = meteo === 'blizzard';
        voile(bliz ? 'rgba(225,232,242,0.22)' : 'rgba(225,232,245,0.08)');
        if (bliz) nappesDe((a) => `rgba(240,244,250,${a})`, 0.35, 3);
        g.fillStyle = 'rgba(255,255,255,0.88)';
        g.beginPath();
        for (const q of grains) {
          const r = (bliz ? 1.3 : 1.6 + q.p * 1.8) * u;
          if (bliz) {
            q.x += (520 + 300 * q.v) * u * dt * rafale;
            q.y += (90 + 60 * Math.sin(s * 3 + q.t)) * u * dt;
          } else {
            q.y += (45 + 35 * q.v) * u * dt;
            q.x += (Math.sin(s * 0.9 + q.t) * 22 + 10 * rafale) * u * dt;
          }
          if (q.y > H + r) (q.y = -r), (q.x = hasard() * W);
          if (q.x > W + r) (q.x = -r), (q.y = hasard() * H);
          if (q.x < -r) q.x = W + r;
          g.moveTo(q.x + r, q.y);
          g.arc(q.x, q.y, r, 0, Math.PI * 2);
        }
        g.fill();
      } else if (meteo === 'sable') {
        voile(`rgba(196,140,70,${0.22 + 0.1 * rafale})`);
        nappesDe((a) => `rgba(205,150,80,${a})`, 0.4, 5);
        g.strokeStyle = 'rgba(230,190,120,0.5)';
        g.lineWidth = Math.max(1, 1.2 * u);
        g.beginPath();
        for (const q of grains) {
          const vit = (600 + 500 * q.v) * u * dt * rafale;
          q.x += vit;
          q.y += Math.sin(s * 2 + q.t) * 30 * u * dt;
          if (q.x > W) (q.x -= W + 20 * u), (q.y = hasard() * H);
          g.moveTo(q.x, q.y);
          g.lineTo(q.x - 10 * u * q.v, q.y);
        }
        g.stroke();
      } else if (meteo === 'brouillard') {
        voile('rgba(215,220,225,0.18)');
        nappesDe((a) => `rgba(225,229,233,${a})`, 0.55, 1);
      } else if (meteo === 'cendres') {
        voile('rgba(45,40,40,0.2)');
        g.fillStyle = 'rgba(185,180,175,0.8)';
        g.beginPath();
        for (const q of grains) {
          const r = (1.6 + q.p * 2) * u;
          q.y += (28 + 20 * q.v) * u * dt;
          q.x += (Math.sin(s * 0.6 + q.t) * 14 + 8) * u * dt;
          if (q.y > H + r) (q.y = -r), (q.x = hasard() * W);
          if (q.x > W + r) q.x = -r;
          g.moveTo(q.x + r, q.y);
          g.arc(q.x, q.y, r, 0, Math.PI * 2);
        }
        g.fill();
        // Des braises qui montent en rougeoyant.
        for (const q of braises) {
          q.y -= (30 + 30 * q.v) * u * dt;
          q.x += Math.sin(s * 1.5 + q.t) * 18 * u * dt;
          if (q.y < -5) (q.y = H + 5), (q.x = hasard() * W);
          const lu = 0.5 + 0.5 * Math.sin(s * 6 + q.t * 5);
          g.fillStyle = `rgba(255,${130 + Math.round(70 * lu)},40,${0.5 + 0.45 * lu})`;
          g.beginPath();
          g.arc(q.x, q.y, (1.5 + lu) * u, 0, Math.PI * 2);
          g.fill();
        }
      } else if (meteo === 'feuilles') {
        const couleurs = ['rgba(196,98,34,0.9)', 'rgba(214,150,40,0.9)', 'rgba(150,70,30,0.9)', 'rgba(170,120,40,0.9)'];
        for (const q of grains) {
          q.x += (70 + 60 * q.v) * u * dt * rafale;
          q.y += (25 + 20 * Math.sin(s * 1.3 + q.t)) * u * dt;
          q.a += (1.5 + q.v * 2) * dt;
          if (q.x > W + 10 * u) (q.x = -10 * u), (q.y = hasard() * H);
          if (q.y > H + 10 * u) (q.y = -10 * u), (q.x = hasard() * W);
          g.save();
          g.translate(q.x, q.y);
          g.rotate(q.a);
          g.scale(1, Math.abs(Math.cos(q.a * 1.7)) * 0.7 + 0.3);
          g.fillStyle = couleurs[Math.floor(q.p * couleurs.length)]!;
          g.beginPath();
          g.ellipse(0, 0, 6 * u, 3 * u, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      } else if (meteo === 'canicule') {
        // La fournaise : un voile chaud qui respire, des nappes de chaleur qui ondulent.
        voile(`rgba(255,170,60,${0.1 + 0.04 * Math.sin(s * 0.8)})`);
        nappesDe((a) => `rgba(255,220,150,${a})`, 0.22, 0.6);
      }
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [meteo, largeur, hauteur]);
  return <canvas ref={toile} class="meteo-carte" style={{ width: `${largeur}px`, height: `${hauteur}px` }} aria-hidden="true" />;
}
