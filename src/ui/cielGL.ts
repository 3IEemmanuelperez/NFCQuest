// 6.88 : le vrai ciel dans les moteurs WebGL (le zeppelin et la nature vue d'en haut, la mer, le Bivouac).
// Les étoiles et les planètes en points de lumière, la lune avec sa phase, posées à l'infini avant le ciel : le
// ciel (ses couleurs, ses nuages) se dessine ensuite par-dessus, et ne laisse passer les astres que là où il est
// dégagé. Le shader du ciel y ajoute la Voie lactée.
import type { CielReel } from '../domaine/cielReel';

type V3 = [number, number, number];

const VS = `
attribute vec3 aDir; attribute float aMag; attribute vec3 aCol;
uniform mat4 uVP; uniform float uEchelle; uniform float uVoile; uniform float uEspace;
varying vec3 vCol; varying float vA;
void main() {
  vec4 p = uVP * vec4(aDir, 0.0);
  gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
  float m = aMag;
  gl_PointSize = clamp((6.4 - m) * 0.8, 1.3, 9.0) * uEchelle;
  // Plus une étoile est faible, plus elle s'efface au crépuscule ; près de l'horizon, l'air l'éteint.
  float eclat = clamp(0.38 + (5.0 - m) * 0.3, 0.3, 2.0);
  float seuil = smoothstep(0.0, 1.0, uVoile * 1.6 - m * 0.12);
  // 6.124 : dans l'espace, pas d'horizon ni d'air : toute la sphère des étoiles.
  vA = eclat * seuil * mix(smoothstep(-0.01, 0.1, aDir.y) * (0.45 + 0.55 * smoothstep(0.0, 0.35, aDir.y)), 1.0, uEspace);
  vCol = aCol;
}`;
const FS = `
precision mediump float;
varying vec3 vCol; varying float vA;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  float a = exp(-r * 4.5) + exp(-r * 40.0) * 0.8;
  gl_FragColor = vec4(vCol * a * vA, 1.0);
}`;

const VS_LUNE = `
attribute vec3 aDir;
uniform mat4 uVP; uniform float uTaille;
void main() {
  vec4 p = uVP * vec4(aDir, 0.0);
  gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
  gl_PointSize = uTaille;
}`;
const FS_LUNE = `
precision mediump float;
uniform vec3 uLumiere; uniform float uA; uniform float uJour;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  q.y = -q.y;
  float r = dot(q, q);
  // Le halo, puis le disque.
  float halo = exp(-r * 3.0) * 0.22 * (1.0 - uJour);
  if (r > 0.36) { gl_FragColor = vec4(vec3(0.75, 0.8, 0.9) * halo * uA, 1.0); return; }
  vec2 d = q / 0.6;
  vec3 n = vec3(d, sqrt(max(0.0, 1.0 - dot(d, d))));
  float lit = smoothstep(-0.06, 0.06, dot(n, uLumiere));
  // Les mers sombres de la lune (taches fixes).
  float mers = 0.82 + 0.18 * smoothstep(0.35, 0.7, h(floor(d * 5.0 + 3.0)));
  float bord = 1.0 - smoothstep(0.92, 1.0, length(d));
  vec3 c = vec3(0.98, 0.97, 0.92) * mers * (lit * (1.0 - 0.25 * uJour) + 0.035) * bord;
  gl_FragColor = vec4(c * uA + vec3(0.75, 0.8, 0.9) * halo * uA, 1.0);
}`;

export interface MoteurCielReel {
  /** Dessine les astres (à appeler avant le ciel). `voile` : 1 nuit claire, 0 rien ; `echelle` : taille des points. */
  dessiner(vp: Float32Array, c: CielReel, o: { voile: number; echelle: number; champ: number; H: number; jour: number; /** 6.124 : dans l'espace (sans horizon). */ espace?: boolean }): void;
}

export function armerCielReel(gl: WebGLRenderingContext): MoteurCielReel {
  const prog = (vs: string, fs: string) => {
    const sh = (t: number, src: string) => {
      const s = gl.createShader(t)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    return { p, u: (n: string) => gl.getUniformLocation(p, n), a: (n: string) => gl.getAttribLocation(p, n) };
  };
  const etoiles = prog(VS, FS);
  const lune = prog(VS_LUNE, FS_LUNE);
  const tampon = gl.createBuffer()!;
  const tLune = gl.createBuffer()!;
  let dernier: CielReel | undefined;
  let n = 0;
  const lier = (pr: ReturnType<typeof prog>, attrs: [string, number, number][], stride: number) => {
    for (const [nom, t, o] of attrs) {
      const a = pr.a(nom);
      if (a < 0) continue;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, t, gl.FLOAT, false, stride, o);
    }
  };
  const delier = (pr: ReturnType<typeof prog>, noms: string[]) => noms.forEach((nm) => pr.a(nm) >= 0 && gl.disableVertexAttribArray(pr.a(nm)));

  return {
    dessiner(vp, c, o) {
      if (c !== dernier) {
        // Les étoiles, puis les planètes (des points plus vifs, Mars un peu rouge).
        const pl = c.planetes.map((p) => [...p.dir, p.mag - 0.6, ...(p.id === 'mars' ? [1, 0.7, 0.5] : p.id === 'saturne' ? [1, 0.93, 0.75] : [1, 0.98, 0.92])]);
        const tout = new Float32Array(c.etoiles.length + pl.length * 7);
        tout.set(c.etoiles);
        tout.set(pl.flat(), c.etoiles.length);
        gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
        gl.bufferData(gl.ARRAY_BUFFER, tout, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, tLune);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(c.lune), gl.DYNAMIC_DRAW);
        n = tout.length / 7;
        dernier = c;
      }
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (o.voile > 0.01) {
        gl.useProgram(etoiles.p);
        gl.uniformMatrix4fv(etoiles.u('uVP'), false, vp);
        gl.uniform1f(etoiles.u('uEchelle'), o.echelle);
        gl.uniform1f(etoiles.u('uVoile'), o.voile);
        gl.uniform1f(etoiles.u('uEspace'), o.espace ? 1 : 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
        lier(etoiles, [
          ['aDir', 3, 0],
          ['aMag', 1, 12],
          ['aCol', 3, 16],
        ], 28);
        gl.drawArrays(gl.POINTS, 0, n);
        delier(etoiles, ['aDir', 'aMag', 'aCol']);
      }
      // La lune, avec sa phase : éclairée du côté du soleil.
      if (c.hauteurLune > -1) {
        const L: V3 = lumiereSurLune(c, vp);
        // Plus grande que nature (son disque fait 2,2° au lieu de 0,52°), pour qu'on la voie bien sur un téléphone.
        const taille = Math.max(22, Math.min(180, ((3.7 * Math.PI) / 180 / o.champ) * o.H));
        gl.useProgram(lune.p);
        gl.uniformMatrix4fv(lune.u('uVP'), false, vp);
        gl.uniform1f(lune.u('uTaille'), taille);
        gl.uniform3fv(lune.u('uLumiere'), L);
        gl.uniform1f(lune.u('uA'), Math.min(1, 0.35 + o.voile) * Math.max(0, Math.min(1, (c.hauteurLune + 1) / 3)));
        gl.uniform1f(lune.u('uJour'), o.jour);
        gl.bindBuffer(gl.ARRAY_BUFFER, tLune);
        lier(lune, [['aDir', 3, 0]], 12);
        gl.drawArrays(gl.POINTS, 0, 1);
        delier(lune, ['aDir']);
      }
      gl.disable(gl.BLEND);
    },
  };
}

/** D'où vient la lumière sur le disque de la lune, dans le repère de l'image (x à droite, y en haut, z vers nous). */
function lumiereSurLune(c: CielReel, vp: Float32Array): V3 {
  const proj = (v: V3) => {
    const x = vp[0]! * v[0] + vp[4]! * v[1] + vp[8]! * v[2];
    const y = vp[1]! * v[0] + vp[5]! * v[1] + vp[9]! * v[2];
    const w = vp[3]! * v[0] + vp[7]! * v[1] + vp[11]! * v[2];
    return [x / w, y / w] as const;
  };
  const m = c.lune;
  const s = c.soleil;
  // Un petit pas de la lune vers le soleil, à l'écran.
  const k = 0.02;
  const vers: V3 = [m[0] + (s[0] - m[0]) * k, m[1] + (s[1] - m[1]) * k, m[2] + (s[2] - m[2]) * k];
  const a = proj(m);
  const b = proj(vers);
  let dx = b[0] - a[0];
  let dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  dx /= l;
  dy /= l;
  // L'élongation : 0 à la nouvelle lune (le soleil derrière elle), 180° à la pleine (le soleil derrière nous).
  const e = c.phase * 2 * Math.PI;
  return [dx * Math.sin(e > Math.PI ? 2 * Math.PI - e : e), dy * Math.sin(e > Math.PI ? 2 * Math.PI - e : e), -Math.cos(e)];
}
