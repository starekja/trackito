# CLAUDE.md – Trackito

> Zadání aplikace **Trackito**. Vizuální reference jsou ve složce `design/`.
> Značka **[UX]** = rozhodnuto při návrhu, bez mockupu nebo nad jeho rámec.

## 1. O projektu

Osobní aplikace na evidenci odpracovaných hodin na projektech. Jediný uživatel (já), jedno zařízení (iPhone). Bez backendu a bez účtů, data zůstávají v telefonu. Výstupy (export CSV) sdílím e-mailem.

**Hlavní princip:** žádný timer, který je potřeba ráno spustit. Hodiny se zadávají **zpětně táhly u projektů**, typicky na konci dne. Zapomenutý den jde snadno doplnit.

## 2. Jak se mnou pracovat (pokyny pro Claude Code)

- Komunikuj česky, UI aplikace je česky.
- Stav po malých krocích. Po každém kroku krátce shrň, co se změnilo, a udělej commit.
- Co v tomto dokumentu není rozhodnuté, neřeš odhadem a zeptej se mě.
- Nepřidávej funkce, které tu nejsou. Když tě nějaká napadne, navrhni ji a počkej na souhlas.
- Mobile-first: ovládání palcem, velké dotykové plochy (min. 44 px), funguje offline.

## 3. Technologie

- **PWA**: React + Vite + TypeScript, service worker (offline, instalace na plochu iPhonu). Název v manifestu: **Trackito**.
- **Data**: IndexedDB přes knihovnu Dexie, databáze `trackito`. Žádný server.
- **Datum a čas**: date-fns, locale `cs`.
- **České svátky**: počítat v kódu. Pevné svátky + Velký pátek a Velikonoční pondělí podle data Velikonoc. Bez externího API.
- **Hosting**: GitHub Pages (zdarma), repozitář `trackito`, Vite `base: '/trackito/'`.
- **Testy**: Vitest. Povinně na výpočty (časová osa, fond, svátky, přesčasy, CSV).

## 4. Pravidla pracovní doby

- Pracovní doba je 8,5 h přítomnosti včetně 30 min oběda (např. 8:00–16:30), tedy **8 h čisté práce**.
- **Hodiny na táhlech jsou čistá práce.** Oběd se z nich **neodečítá**. Ovlivňuje jen časovou osu a konec dne: když je součet práce za den víc než 6 h, vloží se do osy 30 min oběda (viz 6.1) a konec dne se o ně posune.
- **Měsíční fond hodin** = počet pracovních dnů (Po–Pá) bez českých svátků × 8 h.
- **Nepřítomnosti**: Dovolená, Lékař, Nemoc. Celý den = 8 h, nebo po hodinách v rámci dne. **Všechny se započítávají do fondu jako odpracované.**
- **Přesčasy**: saldo = (práce + nepřítomnosti) − fond. Období = **kalendářní čtvrtletí**. Co si do konce čtvrtletí nevyberu, se proplatí a saldo se vynuluje.
- **Náhradní volno**: vybrání přesčasu, snižuje saldo.

## 5. Datový model

```ts
Project    { id, name, color, archived: boolean, order: number, createdAt }
Workplace  { id, name, archived: boolean }            // výchozí: Homeoffice, Kancelář

Day {                                                 // jeden pracovní den
  date: string,                                       // 'YYYY-MM-DD', primární klíč
  start: number | null,                               // začátek práce v minutách od půlnoci (480 = 8:00)
  workplaceId: string,                                // pracoviště pro CELÝ den
  savedAt: Date | null
}
Allocation {                                          // hodiny na projektu v daný den
  id, date, projectId,
  hours: number,                                      // krok 0,25 h (15 min), 0 < hours ≤ 10
  seq: number,                                        // pořadí na časové ose = pořadí, v jakém jsem projekt táhl
  note?: string
}
Absence {
  id, date,
  type: 'vacation' | 'doctor' | 'sick' | 'comp_leave', // dovolená | lékař | nemoc | náhradní volno
  hours: number                                       // celý den = 8
}
Settings { dailyNetHours: 8, lunchMinutes: 30, lunchThresholdHours: 6, lunchAt: 720, overtimePeriod: 'quarter', lastWorkplaceId, lastStart }
```

**Pravidla**
- Projekt s 0 h nemá Allocation (záznam se smaže). **Poznámka se ale při stažení na 0 h nemaže**: drž ji v konceptu dne, dokud den neuložím. Po uložení se projekt s 0 h i s poznámkou zahodí.
- Časy od–do se **neukládají, ale počítají** z `Day.start` + `seq` + vložení oběda (funkce `buildTimeline(day)`, pokrýt testy). Používá je časová osa i export CSV.
- Projekt, který má záznamy, se **archivuje**, nemaže.

## 6. Navigace a obrazovky

**Spodní lišta**: `Pracuj` (vlevo) · `+` (uprostřed) = **Doplnit den** · `Analyzuj` (vpravo)
**Pravý horní roh**: ozubené kolečko → `Nastav`

### 6.1 Pracuj (vždy dnešní den)

Reference: `design/screens/01–04`.

- Nahoře den a datum („Čtvrtek / 3. prosince · dnes“).
- **Velké číslo = součet hodin** ze všech projektů (např. „7,5 h“).
- Pod ním řádek: `8:00–16:00 (vč. oběda) · zbývá 0,5 h`, nebo `+0,5 h přesčas`, nebo `fond splněn`. Prázdný den: „Potáhni projekty a nastav jim hodiny“.
- **Časová osa** 6:00–18:00:
  - úseky projektů v **barvě projektu**, za sebou od začátku práce v pořadí `seq`,
  - mezi úseky tenká mezera,
  - oběd šrafovaně (jen když je práce > 6 h).
  - **Vložení oběda:** když osa protne 12:00 (`lunchAt`), úsek se v tom místě rozdělí a vloží se 12:00–12:30. **[UX]** Když práce začíná ve 12:00 nebo později, vloží se oběd po 4 h práce.
- Řádek pilulek: **[🕓 od 8:00]** (otevře volbu začátku) · **Homeoffice** · **Kancelář** (pracoviště pro celý den, předvybrané poslední).
- Seznam projektů s **táhly** (`design/screens/01`):
  - řádek: tečka v barvě projektu + název, vpravo hodiny („3,5 h“; 0 h šedě)
  - táhlo: dráha 8 px `--line`, výplň v barvě projektu, bílý kruhový jezdec 28 px s černým obrysem. Dotyková plocha celé výšky 32 px. Rozsah 0–10 h, krok 0,25 h.
  - **Ikona poznámky** v řádku s názvem vpravo od hodin, **jen když má projekt > 0 h**:
    - bez poznámky: **pero** (šedé, `--ink-muted`)
    - s poznámkou: **popsaný lístek** (černý) a pod názvem šedě první řádek poznámky (13 px, oříznutý „…“). Ťuknutí na lístek i na text otevře poznámku.
  - nad seznamem: „Projekty · potáhni, kolik hodin“ a vpravo odkaz **Vynulovat** (vynuluje den, i začátek a poznámky).
- **První potažení v prázdném dni** (žádný projekt nemá hodiny a `start` je null) → vyjede panel **„Kdy jsi začal pracovat?“** (`design/screens/03`): rychlé volby 7:00–9:30 po půlhodinách, pole „Jiný čas“, tlačítko Potvrdit. Předvybraný je `Settings.lastStart`. Panel jde znovu otevřít pilulkou „od 8:00“.
- **Panel poznámky** (`design/screens/04`): nadpis „Poznámka“, projekt + hodiny, textové pole „Co jsi dělal (nepovinné)“, pilulky **Naposledy u projektu** (3–4 poslední různé poznámky k tomuto projektu, ťuknutí vloží text), Uložit poznámku, u existující poznámky odkaz Smazat poznámku. Ťuknutí na ztmavené pozadí panel zavře bez uložení.
- **Uložit den**: černé tlačítko 56 px. **[UX]** Rozdělaný den se průběžně ukládá jako koncept (neztratí se zavřením aplikace). Uložení ho označí jako hotový (`savedAt`). Po uložení se zobrazí toast „Den uložen“.
- **[UX] Nepřítomnosti (bez mockupu):** pod projekty sbalená sekce „Nepřítomnost“. Po rozbalení jsou táhla Dovolená / Lékař / Nemoc / Náhradní volno v neutrální šedé (`--ink-disabled`), se stejným chováním a stylem. Na časové ose nemají úsek, ale počítají se do součtu dne pro fond. Pod sekcí zkratka „Celý den dovolená“ (nastaví 8 h dovolené).
- Obsah obrazovky se posouvá (scroll), spodní lišta zůstává pevně dole.

### 6.2 + Doplnit den

Reference: `design/screens/05–06`.

- Celoobrazovkový formulář bez spodní lišty. Nahoře „Zrušit“ a nadpis „Doplnit den“.
- **Týdenní pás** (Po–Ne) s šipkami na předchozí a další týden, i když je v mockupu nemá **[UX]**. U každého dne zkratka, číslo a stav: „8 h“, **„chybí“ červeně** (pracovní den v minulosti bez hodin), „dnes“. Víkendy a svátky šedé. Vybraný den je černý.
- **Výchozí vybraný den** = nejbližší minulý pracovní den, kterému chybí hodiny. Když žádný nechybí, včerejší pracovní den.
- Pod pásem **úplně stejná logika a komponenty jako Pracuj** (velké číslo, osa, začátek, pracoviště, táhla, poznámky, nepřítomnosti). Vytvoř je jako **jednu sdílenou komponentu `DayEditor`**, kterou používají obě obrazovky.
- Tlačítko **Uložit [den]**, např. „Uložit středu 2. 12.“. **[UX]** Po uložení: když v posledních 14 dnech chybí další den, toast „Uloženo · Doplnit další (Po 30. 11.)“ s přechodem na něj. Jinak návrat na předchozí obrazovku.

### 6.3 Analyzuj

Reference: `design/screens/07`.

- Měsíc, velké číslo hodin vůči fondu, kalendář s hodinami a tečkami projektů, svátky vyznačené.
- **Ťuknutí na den otevře Doplnit den s tímto dnem** (oprava a úprava dne).
- Souhrny: přesčasy Q4, nepřítomnosti, hodiny po projektech, hodiny po pracovištích.
- **Export CSV** → výběr období → **Sdílet** (Web Share API) → Mail. Záložní varianta: stažení souboru.
  - Sloupce: `datum; typ; projekt; pracoviště; hodiny; od; do; poznámka`. Od–do se počítají přes `buildTimeline`, u nepřítomností zůstávají prázdné.
  - UTF-8 s BOM, oddělovač středník, desetinná čárka.

### 6.4 Nastav

- **Projekty**: přidat, upravit název, barva (8 předvoleb), **pořadí v seznamu táhel**, archivovat nebo smazat.
- **Pracoviště**: přidat, upravit, archivovat.
- **Pracovní doba**: denní úvazek, délka oběda, hranice pro oběd (6 h), čas oběda (12:00).
- **Záloha dat**: export a import JSON.

## 6.5 Vizuální styl

**Vizuální reference: složka `design/`.** PNG ukazuje, jak má obrazovka vypadat. Statické HTML je snímek s přesnými rozměry, barvami a odsazením. Při stavbě obrazovky si nejdřív otevři obojí a drž se toho. Barvy a typografie jsou v `design/tokens.css`.

Styl: minimalistický, „papír a inkoust“. Hodně místa, velká typografie, žádné stíny ani gradienty. Font **Inter** (self-host kvůli offline), velké číslo 72 px weight 300 `tabular-nums`.

**Barvy:**
- UI je černobílé.
- **Barvy projektů** se používají ve **výplni táhla, v úseku časové osy a v tečce**. Jinde ne: tlačítka a plochy zůstávají černobílé.
- Červený akcent `--accent` jen pro „chybí“ v týdenním pásu a pro chyby.

**Komponenty:**
- **Pilulky**: výška vždy 44 px, obrys 1 px `--ink`. Vybraná pilulka je černá s bílým textem.
- **Hlavní tlačítko**: černá pilulka 56 px přes celou šířku.
- **Spodní panely** (začátek práce, poznámka): pozadí `--surface`, horní rohy 16 px, úchyt 40×4 px, pod panelem ztmavení `rgba(17,17,17,.45)`.
- **Spodní lišta**: světlá (`--surface`), linka nahoře, ikony Lucide 1,5 px. Aktivní položka černá s tečkou.
- **Ikony poznámky**: Lucide `pencil` (pero) a `file-text` (popsaný lístek), 18 px, dotyková plocha 40 px.

## 7. Scénáře (user flows)

Legenda: `([ ])` začátek/konec · `[ ]` obrazovka · `( )` akce · `{ }` rozhodnutí · `[[ ]]` systém

### Flow 1 – Na konci dne vyplňuji hodiny

```mermaid
flowchart LR
  A([Konec pracovního dne]) --> B[Pracuj: dnešní den]
  B --> C(Táhnu první projekt)
  C --> D{Je zadaný začátek práce?}
  D -- Ne --> E[Panel: Kdy jsi začal pracovat?] --> F(Volím 8:00) --> G
  D -- Ano --> G[Osa a součet se průběžně překreslují]
  G --> H(Táhnu další projekty, případně přidám poznámky)
  H --> I(Klik: Uložit den)
  I --> J([Den uložen])
```

### Flow 2 – Poznámka k projektu

```mermaid
flowchart LR
  A([Projekt má hodiny]) --> B(Klik: pero)
  B --> C[Panel Poznámka]
  C --> D(Píšu, nebo vyberu z Naposledy)
  D --> E{Uložit / Zavřít}
  E -- Uložit --> F[[Pero → popsaný lístek, text pod názvem]] --> G([Poznámka uložena])
  E -- Zavřít --> H([Beze změny])
```

### Flow 3 – Doplňuji zapomenutý den

```mermaid
flowchart LR
  A([Zapomněl jsem vyplnit den]) --> B(Klik: +)
  B --> C[Doplnit den: předvybraný chybějící den]
  C --> D(Případně volím jiný den v týdenním pásu)
  D --> E(Táhla + začátek práce, stejně jako flow 1)
  E --> F(Klik: Uložit den)
  F --> G{Chybí další den?}
  G -- Ano --> H[Toast: Doplnit další] --> C
  G -- Ne --> I([Hotovo])
```

### Flow 4 – Oprava dne

```mermaid
flowchart LR
  A([Našel jsem chybu]) --> B(Klik: Analyzuj) --> C(Klik na den) --> D[Doplnit den s tímto dnem] --> E(Upravím táhla) --> F(Uložit) --> G([Opraveno])
```

### Flow 5 – Report e-mailem

```mermaid
flowchart LR
  A([Chci poslat report]) --> B(Analyzuj) --> C(Export CSV) --> D[Výběr období] --> E(Sdílet) --> F(Mail) --> G([E-mail s CSV])
```

## 7.5 Rozhodnutí z kontroly zadání (fáze 0)

Tato rozhodnutí upřesňují zadání výše. Kde se s ním liší, platí tato.

**Koncept a uložení**
- Koncept dne se drží v samostatné tabulce `drafts`. Do `Day` / `Allocation` / `Absence` se zapíše až po Uložit. Analyzuj, CSV i stav „chybí“ počítají **jen s uloženými dny**.
- „Zrušit“ v Doplnit den koncept **zahodí**.
- Úprava už uloženého dne se zapisuje **rovnou** (bez nového konceptu).

**Časová osa**
- **Bez zadaného začátku nejde táhnout.** Dokud `start` je null, ťuknutí na táhlo otevře panel „Kdy jsi začal pracovat?“ a hodiny se nezmění. Táhnout jde až po Potvrdit. (Liší se od mockupu 03, kde je už 1,5 h natažené.)
- Když je práce > 6 h, ale osa skončí před 12:00 (`lunchAt`), vloží se oběd **po 4 h práce** (stejně jako při začátku ve 12:00 nebo později).
- Když je začátek před 6:00 nebo konec po 18:00, **rozsah osy se zvětší** (popisky a měřítko se přepočítají).
- `seq` se přidělí, když projekt poprvé vyjede z 0 h. Po stažení na 0 a znovu nahoru se zařadí na konec osy.
- O vložení oběda rozhoduje jen práce na projektech, nepřítomnosti ne.

**Fond, přesčasy, nepřítomnosti**
- **Přesčasy po měsících** (úprava po fázi 9): saldo měsíce = (práce + nepřítomnosti − náhradní volno) − fond měsíce. **Běžící měsíc** jen do dneška: fond pracovních dnů do včerejška, dnešek až když je uložený; uložené dny po dnešku (dovolená dopředu) se zatím nepočítají. Saldo se **převádí do dalšího měsíce** v rámci čtvrtletí; první měsíc čtvrtletí začíná od nuly.
- **Převod jde přepsat** (např. když vím, že z listopadu mám +1,5 h): ukládá se jako převod DO měsíce (tabulka `overtimeCarry`, klíč `YYYY-MM`) a další měsíce na něj navazují. Jde vrátit na vypočtenou hodnotu.
- Na konci čtvrtletí se saldo **vynuluje** (kladné i záporné).
- **Náhradní volno** se do salda nezapočítá (snižuje ho), ale den **kryje**: ve „zbývá“ i ve stavu „chybí“ se počítá jako odpracované.
- Změna úvazku v Nastav platí i **zpětně**. Celá nepřítomnost je vždy **8 h**.
- „Celý den dovolená“ nastaví 8 h dovolené a **vynuluje hodiny na projektech**. Když už projekty mají hodiny, nejdřív se zeptá.

**Sekce Nepřítomnost (fáze 5, návrh `design/proposals/08-Nepritomnost-navrh.html`)**
- Sbalený řádek „Nepřítomnost“ pod projekty, vpravo součet nepřítomností. Den s nepřítomností se otevře rozbalený.
- Táhla nepřítomností mají rozsah **0–8 h** (krok 0,25 h).
- Nepřítomnosti **nepotřebují začátek práce** (na ose nemají úsek).
- Řádek pod velkým číslem jmenuje nepřítomnosti bez hodin, např. „Dovolená · fond splněn“ nebo „10:00–16:00 · Lékař · fond splněn“.
- **Svátky** se v kalendáři a týdenním pásu vyznačí automaticky a fond je zohlední (pracovní den se svátkem se do fondu nepočítá).

**Doplnit den**
- Den „chybí“ = pracovní den v minulosti **bez uloženého záznamu**. Den s částečnými hodinami nechybí.
- V týdenním pásu jdou vybrat i **budoucí dny** (např. dovolená dopředu), víkendy a svátky.
- Předvýběr nejbližšího chybějícího dne: bez omezení na počet dnů.
- **[UX] Začátek evidence** = nejstarší uložený den nebo den založení prvního projektu. Dny před ním nechybí (jinak by chyběla celá minulost).
- **[UX]** Šipky týdenního pásu jsou po stranách pásu. Dnešek má v pásu vždy popisek „dnes“. Zrušit zahodí koncepty dnů rozdělaných během návštěvy obrazovky (koncepty založené dřív zůstanou).
- Doplnit den jde otevřít s konkrétním dnem přes `#/doplnit?date=YYYY-MM-DD`.

**Projekty a pracoviště**
- Archivovaný projekt se v DayEditoru zobrazí jen u dne, kde má hodiny.
- Pilulky pracovišť: když se nevejdou, řádek se posouvá do strany.
- Den bez práce na projektech (např. jen nepřítomnost) může být **bez pracoviště**: vybranou pilulku jde ťuknutím odznačit. „Celý den dovolená“ pracoviště odznačí sama. Když se pak potáhne projekt, pracoviště se vybere samo (naposledy vybrané v tom dni, jinak naposledy použité).

**Analyzuj**
- Černě zvýrazněný den v kalendáři = **dnes**. Jde vybrat i jiný den.
- Částečné nepřítomnosti se v kalendáři i v kartě zobrazí. Konkrétní podobu navrhnu ve fázi 7.
- Karta **„Přesčasy k dispozici · Q4“** ukazuje pro zobrazený měsíc, kolik mám k dispozici: velké číslo = převod + měsíc, pod tím řádky „Z listopadu“ (ťuknutím přepsat, v prvním měsíci čtvrtletí chybí) a „Za prosinec · do dneška“. Příklad: z listopadu +1,5 h, 1. 12. 9 h → k dispozici +2,5 h. Pod tím „Převede se do …“, v posledním měsíci čtvrtletí upozornění „Nevybraných +X h se 31. 12. proplatí.“ / „Záporné saldo se 31. 12. vynuluje.“
- Karty Přesčasy a Nepřítomnosti jsou pod sebou přes celou šířku.
- **Pracoviště:** počet uložených dnů s prací po pracovištích za zobrazený měsíc a za jeho rok (místo hodin po pracovištích).
- **[UX] Fáze 7:** celodenní nepřítomnost bez práce se v kalendáři zobrazí zkratkou (dov. / lékař / nemoc / NV), částečná jako hodiny se šedou tečkou. Zobrazený měsíc je v adrese (`#/analyzuj?m=YYYY-MM`), takže zůstane po návratu z Doplnit den.

**Export CSV**
- Výběr období: měsíc, čtvrtletí, vlastní rozsah od–do.
- Datum ve formátu `3.12.2026`.
- Sloupec `typ`: práce, dovolená, lékař, nemoc, náhradní volno.
- U nepřítomností zůstává pracoviště prázdné.
- **Fáze 8:** projekt rozdělený obědem je v CSV **jeden řádek** (od = začátek, do = konec včetně oběda). Panel exportu: pilulky Měsíc / Čtvrtletí / Vlastní, předvybraný měsíc otevřený v Analyzuj. **[UX]** V rámci dne nejdřív práce v pořadí osy, pak nepřítomnosti. Soubor `trackito-2026-11.csv` (`-2026-Q4`, `-OD_DO`), řádky CRLF, poznámka se středníkem nebo uvozovkami v uvozovkách.

**Prostředí**
- Projekt zůstává ve složce `Documents\Claude Code\Trackito`.

**Fáze 9**
- Obnova ze zálohy JSON **nahradí všechna data** (po potvrzení). Záloha obsahuje i koncepty a nastavení.
- Ikona: varianta **B · Táhlo** (`public/icon.svg`, PNG přes `npm run icons`).
- Nastav má sekci **Pracovní doba**: úvazek 1–12 h po 0,25 h, oběd 0–120 min, hranice 0–12 h, čas oběda.
- Repozitář `starekja/trackito` je veřejný, commity jsou pod GitHub noreply adresou. Push do `main` nasadí aplikaci na https://starekja.github.io/trackito/.

## 8. Plán stavby

Stav po fázích. Další fázi začni až po mém odsouhlasení předchozí.

0. Kontrola zadání: shrň zadání, vypiš nejasnosti, nic neprogramuj
1. Kostra: projekt, git, tokens, spodní lišta, Nastav (projekty, pracoviště)
2. Datový model (Day, Allocation, Absence, Settings) + `buildTimeline` + svátky + fond, s testy
3. Komponenta `DayEditor` (táhla, osa, součet, začátek práce, pracoviště) + obrazovka Pracuj
4. Poznámky (pero → popsaný lístek, panel, Naposledy u projektu)
5. Nepřítomnosti (sekce bez mockupu: nejdřív ukázat návrh)
6. Doplnit den (týdenní pás, chybějící dny, toast Doplnit další)
7. Analyzuj (kalendář, souhrny, ťuknutí na den → Doplnit den), přesčasy
8. Export CSV + sdílení
9. Záloha a obnova JSON, offline, ikona, nasazení na GitHub Pages
