# GitHub-Workflows (Vorlagen)

Der Bot, der an der Website mitarbeitet, darf in `.github/workflows/` aus Sicherheitsgründen nichts anlegen oder
ändern. Darum stehen die Workflows hier und müssen einmal von Hand übernommen werden: auf GitHub
„Add file → Create new file“, als Namen `.github/workflows/ci.yml` (bzw. `deploy.yml`) eintragen, den Inhalt von hier
hineinkopieren und speichern.

- `ci.yml` prüft jede Änderung: Designsystem, Typen, Build und Tests (Playwright).
- `deploy.yml` veröffentlicht die Website bei jedem Push auf `main` auf GitHub Pages
  (Settings → Pages → Source: „GitHub Actions“; eigene Domain: Variable `SITE_URL`, `BASE_PATH` leer).
