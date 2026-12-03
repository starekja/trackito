# Jak postavit Trackito s Claude Code

## 1. Příprava (jednou)

1. Rozbal tuhle složku do `C:\Projekty\trackito\`. Ne do OneDrive, synchronizace s vývojovými soubory zlobí.
2. Nainstaluj si:
   - **Node.js LTS** (nodejs.org)
   - **Git for Windows** (git-scm.com)
   - účet na **GitHub** (zdarma), kvůli zveřejnění aplikace
3. Otevři složku v Claude Code: desktopová aplikace Claude → záložka **Code** → vyber složku. Nebo v terminálu:
   ```powershell
   cd C:\Projekty\trackito
   claude
   ```

## 2. Prompty po fázích

Zadávej je postupně. Další fázi pusť, až předchozí funguje a máš ji vyzkoušenou na telefonu.

**Fáze 0: kontrola zadání**
> Přečti CLAUDE.md a design/README.md a prohlédni si obrázky v design/screens. Shrň mi vlastními slovy, co budeme stavět, a vypiš, co je ti nejasné. Zatím nic neprogramuj.

**Fáze 1: kostra**
> Fáze 1 podle CLAUDE.md: založ projekt (React + Vite + TypeScript + PWA, Vitest), inicializuj git, převezmi design/tokens.css, self-hostuj font Inter, udělej spodní lištu a obrazovku Nastav s projekty a pracovišti. Na konci mi napiš, jak to spustit a jak to otevřít na iPhonu ve stejné Wi-Fi.

**Fáze 2: data a výpočty**
> Fáze 2: datový model, buildTimeline (oběd ve 12:00 nad 6 h práce), české svátky, fond hodin. Všechno pokryj testy a ukaž mi jejich výsledek.

**Fáze 3: Pracuj**
> Fáze 3: sdílená komponenta DayEditor a obrazovka Pracuj podle design/screens/01–03, včetně panelu „Kdy jsi začal pracovat?“ při prvním potažení.

**Fáze 4: poznámky**
> Fáze 4: poznámky podle design/screens/04 a flow 2. Pero jen u projektů s hodinami, po uložení ikona popsaného lístku a text pod názvem.

**Fáze 5: nepřítomnosti**
> Fáze 5: sekce Nepřítomnost podle 6.1. Nemá mockup, takže mi nejdřív ukaž návrh a počkej na souhlas.

**Fáze 6: Doplnit den**
> Fáze 6: Doplnit den podle design/screens/05–06 a flow 3.

**Fáze 7: Analyzuj**
> Fáze 7: Analyzuj podle design/screens/07, ťuknutí na den otevře Doplnit den, přesčasy po čtvrtletích s testy.

**Fáze 8: export**
> Fáze 8: export CSV (UTF-8 s BOM, středník, desetinná čárka) a sdílení přes Web Share API.

**Fáze 9: dokončení a zveřejnění**
> Fáze 9: záloha a obnova JSON, offline režim, ikona aplikace. Pak mě krok za krokem proveď vytvořením repozitáře trackito na GitHubu a zapnutím GitHub Pages, a jak aplikaci přidat na plochu iPhonu. Git a GitHub moc neznám, vysvětluj.

## 3. Tipy

- Táhla zkoušej hned na telefonu. Jak se jezdec drží pod palcem, v prohlížeči na počítači nepoznáš.
- Když se ti něco nelíbí, popiš to konkrétně a ideálně přilož screenshot: „jezdec je moc malý, porovnej s 01-Pracuj-vyplneny.png“.
- Když změníš pravidlo nebo rozhodnutí, nech ho Clauda zapsat i do CLAUDE.md, ať platí i v dalších sezeních.
- Po každé fázi commit. Git je tvoje historie a pojistka.
