# Studijní koutek

> **English summary.** A family learning app (installable PWA) that my two daughters use for home practice alongside school. Children work through notes, flashcards, quizzes and a mental-math warm-up on a tablet or phone, also offline. A parent studio manages the content, approves it and tracks progress in a mastery-based knowledge map. Study material is generated outside the app with Claude from textbook photos and school assignments, validated against a Zod schema and imported as versioned JSON packages. Runs in production on the Firebase free tier (no billing, no AI API in the app).
>
> **Highlights**
> - **Learning games** – one imported topic becomes up to 24 age-appropriate games (pexeso, matching, sorting, true/false, ordering, spelling, listening, detective clues, interactive pictures); a central registry decides availability per child profile and subject level.
> - **Mastery learning** – every question maps to a skill; mastery levels, spaced review, adaptive question order and hints are pure, unit-tested TypeScript (`packages/practice`, design in [docs/MASTERY.md](docs/MASTERY.md)).
> - **Security by rules, not UI** – role, family and child are custom claims; Firestore Security Rules enforce every read and write and are covered by emulator tests (`firebase/tests`).
> - **Offline-first PWA** – Firestore persistent cache, Workbox precache, works on a child's tablet without internet.
> - **Monorepo** – npm workspaces: Zod schemas, grading, practice logic, React app and an admin CLI (accounts, claims, backups).
> - **Documented decisions** – 28 architecture decision records in [docs/DECISIONS.md](docs/DECISIONS.md).
> - **Tests** – Vitest (239 unit tests) and Firestore rules tests in the Firebase Emulator Suite.
>
> Stack: React 19, TypeScript, Vite, vite-plugin-pwa, Cloud Firestore, Firebase Authentication and Hosting, Zod, Vitest. The UI and documentation are in Czech. Developed with AI pair programming (Claude); requirements, design decisions and review are mine.

Rodinná vzdělávací aplikace (PWA) pro domácí přípravu dětí na školní výuku. Pracovní název projektu: Rodinný studijní prostor.

Děti v aplikaci procvičují výpisky, kartičky a kvízy na tabletu, telefonu nebo počítači, i bez internetu. Rodič v rodičovském studiu spravuje učivo, schvaluje materiály a sleduje výsledky. Studijní materiály vznikají mimo aplikaci v Claude a do aplikace se importují jako JSON.

## Stav

Aplikace běží v produkci na Firebase Hosting a rodina ji denně používá. Hotové je procvičování (výpisky, kartičky, kvízy, sebehodnocení otevřených odpovědí), Učení hrou (24 her podle věku a schopností dítěte), Dnešní výzva, mapa znalostí s mastery learningem, matematická rozcvička, návyky a rodičovské studio. Přehled změn je v [CHANGELOG.md](CHANGELOG.md), další plán v [docs/ROADMAP.md](docs/ROADMAP.md).

## Základní principy

- Provoz za 0 Kč měsíčně: Firebase Spark bez fakturace.
- Žádné AI API v aplikaci. Obsah generuje rodič v Claude a importuje ho.
- Oprávnění vynucují Firestore Security Rules, ne uživatelské rozhraní.
- Žádné osobní údaje dětí ve zdrojovém kódu. Testy a příklady používají smyšlená jména.
- Kompletní export dat do dokumentovaného JSON.

## Technologie

React + TypeScript + Vite, PWA (Workbox), Cloud Firestore, Firebase Authentication, Firebase Hosting, Web Speech API. Admin nástroje v Node.js s Firebase Admin SDK. Testy: Vitest, Firebase Emulator Suite.

## Vývoj

```bash
npm install
npm run check        # typecheck + jednotkové testy
npm run test:rules   # Security Rules v emulátoru (potřebuje Javu)
```

Vyžaduje Node.js 22 nebo novější, pro emulátor Javu 21.

Lokální vývoj aplikace proti emulátoru (bez skutečného Firebase):

```bash
cp apps/web/.env.example apps/web/.env.local   # VITE_USE_EMULATORS=true
npm run emulators                               # 1. terminál
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run seed:dev   # 2. terminál
npm run dev                                     # http://localhost:5173
```

Demo údaje: rodič `rodic@example.com` / `demo-heslo-1234`, Anna (4. třída) heslo `anna482`, Bára (1. třída) heslo `bara739`. V PowerShellu nastav proměnné přes `$env:FIRESTORE_EMULATOR_HOST="127.0.0.1:8080"`.

## Struktura (cílová)

```text
apps/web/          PWA
packages/schema/   Zod schémata a verze studijního balíčku
packages/grading/  hodnocení odpovědí
packages/practice/ výběr otázek, opakování, hvězdičky
tools/admin/       lokální CLI rodiče (účty, claims, záloha, import)
tools/mcp-server/  lokální MCP server (fáze 4)
firebase/          pravidla, indexy, testy pravidel
prompts/           prompty pro generování balíčků v Claude
fixtures/          syntetická testovací data
docs/              dokumentace
```

## Dokumentace

| Dokument | Obsah |
| --- | --- |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Funkční požadavky |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technická architektura |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Datový model a formát balíčku |
| [docs/EDOOKIT.md](docs/EDOOKIT.md) | Integrace se školním systémem |
| [docs/SECURITY.md](docs/SECURITY.md) | Bezpečnost a ochrana údajů |
| [docs/SETUP.md](docs/SETUP.md) | Založení projektu, admin nástroj, zálohy |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Plán vývoje |
| [docs/GAMES.md](docs/GAMES.md) | Učení hrou: hry, profily, dostupnost |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Architektonická rozhodnutí |
| [CLAUDE.md](CLAUDE.md) | Instrukce pro Claude Code |
| [CHANGELOG.md](CHANGELOG.md) | Historie změn |

## Licence

[MIT](LICENSE)
