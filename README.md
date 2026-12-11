# Studijní koutek

Rodinná vzdělávací aplikace (PWA) pro domácí přípravu dětí na školní výuku. Pracovní název projektu: Rodinný studijní prostor.

Děti v aplikaci procvičují výpisky, kartičky a kvízy na tabletu, telefonu nebo počítači, i bez internetu. Rodič v rodičovském studiu spravuje učivo, schvaluje materiály a sleduje výsledky. Studijní materiály vznikají mimo aplikaci v Claude a do aplikace se importují jako JSON.

## Stav

Fáze 0 je dokončena, kroky 1a (sdílené balíčky), 1b (Security Rules, admin CLI) 1c (PWA pro děti) a 1d (rodičovské studio) jsou hotové a ověřené proti emulátoru. Zbývá krok 1e: nasazení a test na skutečných zařízeních. Založení Firebase projektu: [docs/SETUP.md](docs/SETUP.md). Viz [docs/ROADMAP.md](docs/ROADMAP.md).

## Základní principy

- Provoz za 0 Kč měsíčně: Firebase Spark bez fakturace.
- Žádné AI API v aplikaci. Obsah generuje rodič v Claude a importuje ho.
- Oprávnění vynucují Firestore Security Rules, ne uživatelské rozhraní.
- Žádné osobní údaje dětí ve zdrojovém kódu ani v historii Gitu.
- Kompletní export dat do dokumentovaného JSON.

## Technologie

React + TypeScript + Vite, PWA (Workbox), Cloud Firestore, Firebase Authentication, Firebase Hosting, Web Speech API. Admin nástroje v Node.js s Firebase Admin SDK. Testy: Vitest, Firebase Emulator Suite, Playwright.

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
| [docs/DECISIONS.md](docs/DECISIONS.md) | Architektonická rozhodnutí |
| [CLAUDE.md](CLAUDE.md) | Instrukce pro Claude Code |
| [CHANGELOG.md](CHANGELOG.md) | Historie změn |
