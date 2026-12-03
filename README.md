# Trackito

Osobní PWA na evidenci odpracovaných hodin na projektech. Hodiny se zadávají zpětně táhly, data zůstávají jen v telefonu (IndexedDB), výstupy jdou exportem CSV.

**Aplikace:** https://starekja.github.io/trackito/

## Instalace na iPhone

1. Otevři adresu v **Safari**.
2. Sdílet → **Přidat na plochu**.
3. Aplikace pak běží i offline.

Data nejsou nikde na serveru. Zálohu udělej v Nastav → Záloha dat → Exportovat zálohu.

## Vývoj

```bash
npm install
npm run dev      # vývojový server, http://localhost:5173/trackito/
npm test         # testy (Vitest)
npm run build    # produkční build do dist/
npm run preview  # náhled buildu
npm run icons    # PNG ikony z public/icon.svg
```

Zadání a rozhodnutí jsou v `CLAUDE.md`, vizuální podklady v `design/`.

## Nasazení

Každý push do `main` spustí GitHub Actions (`.github/workflows/deploy.yml`): testy, build a nasazení na GitHub Pages.
