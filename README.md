# IdleBlox

Et avslappende brikkespill som kan installeres som PWA. Spillregler og driftsgrunnlag ligger i [prosjektbeskrivelsen](IdleBlox%20Prosjekt.md).

## Kjør lokalt

```powershell
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

Åpne [IdleBlox lokalt](http://localhost:8000/).

## GitHub Pages

Publiseringskilden er "GitHub Actions" under [Settings > Pages](https://github.com/Bamsen61/IdleBlox/settings/pages). Workflowen publiserer `site/` ved relevante push til `main` og kan kjøres manuelt fra Actions. Adressen er [IdleBlox på GitHub Pages](https://bamsen61.github.io/IdleBlox/).
