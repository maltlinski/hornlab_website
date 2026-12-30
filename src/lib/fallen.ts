/**
 * Fallphysik für den Schlüssel auf der Startseite (src/scripts/gravitation.ts): ein starrer Körper aus Eckpunkten, der
 * fällt, an Flächen stößt, kippt und liegen bleibt. Reine Rechnung ohne Seite, geprüft von tests/gravitation.spec.ts.
 *
 * Einheiten: die des viewBox, y nach unten, Winkel im Bogenmaß im Uhrzeigersinn. Eine Fläche ist [nx, ny, abstand]:
 * die Normale zeigt ins Freie, frei ist jeder Punkt mit x·nx + y·ny ≥ abstand (Boden bei y = b: [0, -1, -b]).
 */
export type Flaeche = readonly [nx: number, ny: number, abstand: number];

/** Rechenschritt in Sekunden */
export const SCHRITT = 1 / 900;
/** wie stark Aufprall und Reibung nachwirken */
const FEDERUNG = 0.3;
const REIBUNG = 0.35;
/** so lange muss er ruhen (s), dann liegt er */
const RUHT_NACH = 0.12;

export class Koerper {
  x = 0; y = 0; winkel = 0;
  vx = 0; vy = 0; dreh = 0;
  private ruht = 0;
  /** so lange steht oder lehnt er schon aufrecht (s). Das nimmt ihm die Reibung: Er rutscht ab, bis er liegt */
  private steht = 0;

  /** Eckpunkte um den Schwerpunkt, Trägheitsradius */
  constructor(private punkte: readonly (readonly [number, number])[], private radius: number) {}

  loslassen(vx: number, vy: number, dreh: number): void {
    Object.assign(this, { vx, vy, dreh, ruht: 0, steht: 0 });
  }

  /** ein Schritt weiter; true, sobald er liegt. `stoss` meldet jeden Aufprall mit seiner Geschwindigkeit */
  schritt(g: number, flaechen: readonly Flaeche[], stoss?: (tempo: number) => void): boolean {
    const dt = SCHRITT;
    const traegheit = this.radius ** 2;
    this.vy += g * dt;
    this.x += this.vx * dt; this.y += this.vy * dt; this.winkel += this.dreh * dt;
    const c = Math.cos(this.winkel);
    const s = Math.sin(this.winkel);
    for (const [nx, ny, abstand] of flaechen) {
      let tief = 0;
      for (const [px, py] of this.punkte) {
        const rx = c * px - s * py;
        const ry = s * px + c * py;
        const frei = (this.x + rx) * nx + (this.y + ry) * ny - abstand;
        if (frei >= 0) continue;
        tief = Math.min(tief, frei);
        const vx = this.vx - this.dreh * ry;
        const vy = this.vy + this.dreh * rx;
        const vn = vx * nx + vy * ny;
        if (vn >= 0) continue;
        // Stoß entlang der Normalen, dann Reibung quer dazu
        const rn = rx * ny - ry * nx;
        const j = (-(1 + (-vn > g * 0.05 ? FEDERUNG : 0)) * vn) / (1 + rn ** 2 / traegheit);
        const [tx, ty] = [-ny, nx];
        const rt = rx * ty - ry * tx;
        const quer = -(vx * tx + vy * ty) / (1 + rt ** 2 / traegheit);
        const haft = this.steht ? 0 : REIBUNG * j;
        const r = Math.max(-haft, Math.min(haft, quer));
        this.vx += j * nx + r * tx;
        this.vy += j * ny + r * ty;
        this.dreh += (j * rn + r * rt) / traegheit;
        stoss?.(-vn);
      }
      this.x -= tief * nx; this.y -= tief * ny;
    }
    this.dreh *= 1 - 0.6 * dt;
    this.vx *= 1 - 0.2 * dt;
    this.ruht = Math.hypot(this.vx, this.vy) < g * 0.02 && Math.abs(this.dreh) < 0.12 ? this.ruht + dt : 0;
    // Aufrecht stehen oder am Rand lehnen bleibt er nicht: Er kippt zu der Seite, zu der er schon neigt, und wenn dort
    // etwas im Weg ist, nach einer halben Sekunde zur anderen.
    if (Math.abs(c) < 0.5) this.steht = 0;
    else if (this.ruht) {
      this.ruht = 0;
      this.steht += dt;
      this.dreh += (s >= 0 === this.steht % 1 < 0.5 ? 1 : -1) * 3 * dt;
    }
    return this.ruht > RUHT_NACH;
  }
}
