/**
 * Die vier Phasen jeder Lektion – Reihenfolge nie ändern. Die Namen sind in beiden Sprachen englisch,
 * weil sie Teil der Kursstruktur sind (design/system/README.md). Jede Phase hat Farbe UND Form (PhaseTag).
 */
export const PHASEN = ['understand', 'explore', 'train', 'apply'] as const;
export type Phase = (typeof PHASEN)[number];
