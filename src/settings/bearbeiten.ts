/**
 * Website-Editor (/bearbeiten/, docs/bearbeiten.md): wohin „Veröffentlichen“ die Änderungen schreibt.
 * Ein Commit auf diesen Zweig baut die Website neu (Workflow „Deploy“, docs/github-workflows/).
 */
export const bearbeiten = {
  /** Repository auf GitHub (Besitzer/Name) */
  repo: 'maltlinski/hornlab_website',
  /** Zweig, von dem die Website gebaut wird */
  zweig: 'main',
} as const;
