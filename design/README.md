# Design reference – Trackito

Každý stav má dva soubory se stejným názvem:
- `screens/<název>.png`: jak má obrazovka vypadat (iPhone, šířka 390 px, retina 2×)
- `screens/<název>.html`: statický snímek s přesnými barvami, velikostmi a odsazením

Data (projekty, hodiny, poznámky) jsou **jen ukázková**.

| Soubor | Obrazovka v CLAUDE.md | Co ukazuje |
|---|---|---|
| `01-Pracuj-vyplneny` | 6.1 Pracuj | Vyplněný den: součet, osa s barvami projektů a obědem, táhla. Ovladače mají poznámku (popsaný lístek), Haptika a Režie mají pero, Inovace má 0 h a ikonu nemá |
| `02-Pracuj-prazdny` | 6.1 Pracuj | Prázdný den, žádný začátek práce |
| `03-Pracuj-zacatek-prace` | 6.1 / flow 1 | Panel „Kdy jsi začal pracovat?“ po prvním potažení |
| `04-Pracuj-poznamka` | 6.1 / flow 2 | Panel poznámky s pilulkami Naposledy u projektu |
| `05-DoplnitDen-prazdny` | 6.2 Doplnit den | Týdenní pás, vybraný chybějící den (středa) |
| `06-DoplnitDen-vyplneny` | 6.2 Doplnit den | Vyplněný chybějící den s poznámkou |
| `07-Analyzuj` | 6.3 Analyzuj | Měsíční přehled, obrazovka se scrolluje |

Bez mockupu (postav ve stejném stylu ze stejných komponent): sekce Nepřítomnost, Nastav, toast „Den uložen“ / „Doplnit další“.

Na snímcích z prohlížeče se pole „Jiný čas“ zobrazuje jako „08:00 AM“. Na iPhonu s češtinou bude 24hodinový formát.

Barvy a typografie: `tokens.css`.
