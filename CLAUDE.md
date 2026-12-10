# CLAUDE.md – instrukce pro Claude Code

## Projekt

Studijní koutek: rodinná PWA pro domácí přípravu dětí. Podrobnosti v `docs/`. Před změnou architektury nebo datového modelu si přečti `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md` a `docs/DECISIONS.md`.

## Jazyk

- Komunikace, dokumentace, texty rozhraní a commity: česky.
- Identifikátory v kódu (proměnné, funkce, typy, soubory): anglicky.
- Komentáře v kódu: anglicky, stručně, jen tam, kde vysvětlují proč.

## Závazná pravidla

1. **Žádné osobní údaje dětí v repozitáři.** Ani jména, věk, třída, škola, ID z Edookitu, známky. Testy a příklady používají syntetická data z `fixtures/` (pseudonymy `student-a`, `student-b`).
2. **Žádná tajemství v repozitáři.** Servisní klíč Admin SDK, `.env`, hesla, tokeny. Konfigurace Firebase web aplikace tajemstvím není, ale patří do `.env.local`, ne natvrdo do kódu.
3. **Nic, co vyžaduje fakturaci.** Nepoužívat Cloud Storage, Cloud Functions, spravované zálohy Firestore ani jiné služby mimo tarif Spark.
4. **Oprávnění jen v Security Rules.** Skrytí tlačítka není ochrana. Každá změna pravidel musí mít test v `firebase/tests/`.
5. **Pokusy (`attempts`) jsou nevratné záznamy.** Žádné `update` ani `delete`. ID generuje klient (UUID).
6. **Hodnocení odpovědí je deterministické** a nevolá AI. Nejednoznačný vstup vrací stav `review`, nikdy automaticky `incorrect`.
7. **Service Worker** precachuje jen soubory aplikace. Nikdy necachovat odpovědi Firestore ani Authentication.
8. **LocalStorage** jen pro jednoduchá nastavení (motiv, poslední profil). Strukturovaná data v IndexedDB nebo Firestore cache.
9. **Žádné zápisové akce v Edookitu** (zprávy, omluvenky, absence) bez výslovného souhlasu uživatele v konverzaci.

## Struktura

- `apps/web` – PWA (React, Vite). Funkce v `src/features/<oblast>`, datová vrstva v `src/data`.
- `packages/schema` – Zod schémata; jediný zdroj pravdy o formátu dat. Sdílí ho aplikace, admin CLI i MCP server.
- `packages/grading`, `packages/practice` – čisté funkce bez závislosti na Firebase a DOM.
- `tools/admin` – Node CLI s Admin SDK. Běží jen lokálně na počítači rodiče.
- `firebase/` – `firestore.rules`, indexy, testy pravidel.

## Postup

- Před commitem: `npm run check` (typecheck + testy). Linter zatím není nastaven.
- Nová logika v `packages/*` vždy s jednotkovými testy.
- Změna schématu = nová `schemaVersion` + migrace + test migrace.
- Po podstatné změně aktualizuj dotčený dokument v `docs/` a `CHANGELOG.md`.
- Architektonické rozhodnutí zapiš do `docs/DECISIONS.md` jako nový záznam.

## Typografie v textech rozhraní

Desetinná čárka, mezera mezi číslem a jednotkou (25 kPa), pomlčka v rozsazích bez mezer (2–7), české uvozovky „…“.
