# Plán vývoje

## Fáze 0 – Analýza (hotovo 2026-12-10)

- [x] Ověření Edookit MCP, oprava přepínání dětí
- [x] Ověření bezplatných limitů Firebase, Supabase, Cloudflare
- [x] Architektura, datový model, bezpečnost
- [x] Rozhodnutí (viz [DECISIONS.md](DECISIONS.md))
- [x] Založení repozitáře a dokumentace (krok 0b)

## Fáze 1 – První funkční verze

| Krok | Obsah | Kritérium hotovo |
| --- | --- | --- |
| 1a ✓ | `packages/schema`, `packages/grading`, `packages/practice` s testy | Testy hodnocení včetně povinných případů procházejí (hotovo 2026-12-10) |
| 1b ◐ | Firebase projekt (Spark, eur3), `firestore.rules` + testy v emulátoru, admin CLI | Pravidla (24 testů v emulátoru), CLI a přihlášení dítěte ověřeny v emulátoru 2026-12-10; čeká: založení projektu podle [SETUP.md](SETUP.md) |
| 1c ✓ | PWA: přihlášení (profil + PIN), knihovna, kartičky, kvíz, výsledky, hlas | Ověřeno v prohlížeči proti emulátoru 2026-12-11; test na tabletu v kroku 1e |
| 1d ✓ | Rodičovské studio: import s náhledem, schválení, export | Ověřeno v prohlížeči proti emulátoru 2026-12-11 |
| 1e | Offline, instalace, testy na iPadu/iPhonu, Androidu a Windows | Kvíz v režimu letadlo, synchronizace po připojení |

Obsah první verze: účty rodiče a dvou dětí; knihovna; výpisky; kartičky (bez opakování); kvíz `single-choice`, `true-false`, `text-knowledge`, `numeric`; výukový a testovací režim; opakování chyb; import/export JSON; schvalování; historie pokusů; hvězdičky podle věku; hlasové předčítání; PWA a offline; světlý a tmavý režim; admin CLI (účty, záloha, obnova); prompt pro generování balíčku.

## Fáze 2 – Claude a Edookit

- Standardizované prompty pro balíčky podle ročníku a typu učiva
- Formát `rsp.school` a import písemek a úkolů z Edookit MCP (známky hotové 2026-12-12, ADR-015)
- Evidence známek, vazba na témata
- Porovnání přípravy a výsledku písemky
- Export souhrnu výsledků pro analýzu v Claude

## Fáze 3 – Rozšířené vzdělávací funkce

- Leitnerovy přihrádky, později FSRS
- Rozšířené typy otázek (`text-spelling`, `quantity`, `multi-choice`, doplňování, dvojice, řazení, obrázkové)
- Pracovní listy A4 (tiskový CSS)
- Statistiky v čase, adaptivní výběr otázek
- Odznaky, avatary, týdenní cíle

## Fáze 4 – Dlouhodobý rozvoj

- Lokální MCP server aplikace (koncepty témat, čtení výsledků)
- Pokročilá doporučení učiva
- Další dětské profily, druhý rodič
