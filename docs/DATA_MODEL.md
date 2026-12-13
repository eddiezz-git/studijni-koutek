# Datový model

Málo kolekcí s většími dokumenty. Téma včetně výpisků, kartiček a otázek je jeden dokument. Každý absolvovaný test je jeden neměnný dokument. Zdrojem pravdy o pokroku jsou pokusy.

## Kolekce Firestore

| Cesta | Logické objekty | Zapisuje |
| --- | --- | --- |
| `families/{familyId}` | Family, Subject (pole), nastavení | Rodič |
| `families/{f}/members/{uid}` | User: role, zobrazované jméno, vazba na dítě | Admin CLI |
| `families/{f}/students/{studentId}` | StudentProfile, SchoolYear, nastavení rozhraní, Achievement; `focus` = opakování připravené rodičem (`topicId`, `mode`, `setAt`, ADR-016) | Rodič; dítě jen povolená pole |
| `families/{f}/topics/{topicId}` | Topic + StudyNote, Flashcard, Question, Quiz, metadata AIGeneration | Rodič; MCP jen koncept |
| `families/{f}/students/{s}/attempts/{attemptId}` | QuizAttempt + QuestionAttempt | Dítě, jen vytvoření |
| `families/{f}/students/{s}/progress/{topicId}` | LearningProgress (statistiky otázek, stav kartiček) | Dítě; přepočitatelné |
| `families/{f}/students/{s}/school/{itemId}` | SchoolExam, SchoolAssignment, SchoolGrade (`kind`); známky jako `g-{edookitId}` s poli `edookitId, date, subject, subjectName, group, category, categoryLabel, title, mark, weight, note, teacher, examEdookitId, source, importedAt` | Rodič, import `rsp.school` (ADR-015) |
| `families/{f}/syncRecords/{id}` | SyncRecord | Rodič, import |
| `families/{f}/students/{s}` → `learning` | Nastavení vzdělávacích aktivit: `profile`, `subjects`, `length`, `tasks`, `readAloud`, `sounds`, `timed`, `games` (ADR-028) | Rodič |
| `families/{f}/students/{s}/games/stats` | Statistiky her, osobní rekordy, odznaky (`badges` se jen přidávají) | Dítě |
| `families/{f}/images/{imageId}` | Obrázek interaktivní aktivity: `data` (data URL WebP/JPEG), `w`, `h`, `title` | Rodič |

Attachment se v první verzi neukládá jako soubor (Cloud Storage vyžaduje Blaze). Obrázky interaktivních aktivit jsou zmenšené data URL v jednom dokumentu (ADR-028). Téma nese textový odkaz na zdroj, případně obecnou ilustraci přibalenou k aplikaci.

## Klíčová pravidla

- **Viditelnost tématu:** `status` (`draft` | `approved` | `archived`) a `studentIds[]`. Dítě čte jen `approved` se svým ID. Dotazy v aplikaci musí obsahovat stejné podmínky jako pravidla.
- **Verzování otázek:** trvalé `id` + číslo `rev`. Věcná změna zadání nebo odpovědi zvýší `rev`. Pokus ukládá snapshot zadání, možností, očekávané odpovědi a `rev`.
- **Téma:** `contentVersion` se zvyšuje při každé změně obsahu.
- **ID pokusu:** UUID generované v zařízení při zahájení testu.
- **Školní položky:** ID `edookit-assignment-<číslo>` z Edookitu; bez ID hash z (dítě, druh, předmět, datum, název).
- **Oddělení dat:** školní data v `school`, studijní obsah v `topics`; vazba jen přes `examRef` v tématu a `topicId` u známky.
- **Velikost:** dokument max. 1 MiB. Téma s 60 otázkami má řádově desítky kB.

## Hodnocení rodičem (`reviews/{attemptId}_{questionId}`)

`{ attemptId, questionId, outcome: "correct" | "incorrect", gradedAt }`. Vytváří jen rodič, nelze měnit (pravidla). Pokus samotný zůstává beze změny; zobrazení výsledku použije hodnocení rodiče, pokud existuje.

## Import a verze témat

ID dokumentu tématu = `externalKey`. Import tématu se stejným klíčem nabídne novou verzi: `contentVersion + 1`, změněné otázky dostanou vyšší `rev` (`bumpRevisions` v `@sk/schema`), stav se vrátí na `draft`. Stejně se chová úprava obsahu v rodičovském studiu.

## Dokument pokusu (`attempts/{uuid}`)

Povinná pole: `id` (= ID dokumentu, UUID), `studentId`, `topicId`, `contentVersion`, `mode` (`learn` | `test` | `mistakes`), `startedAt`, `finishedAt` (timestamp, nejvýše 10 min v budoucnu), `answers` (max. 100 položek), `score` `{ correct, total }` s `total = answers.length`. Volitelná: `stars`, `durationMs`, `hintsUsed`, `deviceId`, `appVersion`. Jiná pole pravidla odmítnou. Položka `answers` obsahuje snapshot otázky a výsledek hodnocení.

Opakované odeslání téhož pokusu pravidla odmítnou (je to update). Aplikace chybu `permission-denied` u existujícího dokumentu se stejným ID považuje za úspěch.

## Studijní balíček (výměnný formát s Claude)

Soubor JSON, schéma `rsp.package`, pole `schemaVersion`. Jeden soubor může obsahovat více témat.

```json
{
  "schema": "rsp.package",
  "schemaVersion": 1,
  "generatedAt": "2026-12-10T20:00:00+01:00",
  "generator": { "tool": "claude", "promptId": "topic-v1", "sources": ["photo:ucebnice-str-34", "edookit:exam"] },
  "topics": [{
    "externalKey": "prirodoveda-les",
    "student": "student-a",
    "grade": 4,
    "subject": "prirodoveda",
    "title": "Les",
    "lang": "cs",
    "difficulty": 2,
    "examRef": { "date": "2026-12-15", "edookitId": null },
    "notes": [{ "id": "n1", "text": "...", "extension": false }],
    "flashcards": [{ "id": "f1", "front": "...", "back": "..." }],
    "questions": [
      { "id": "q1", "rev": 1, "type": "single-choice", "prompt": "...",
        "options": [{ "id": "a", "text": "..." }, { "id": "b", "text": "..." }],
        "answer": { "correct": ["a"] }, "explanation": "..." },
      { "id": "q2", "rev": 1, "type": "numeric", "prompt": "Kolik je polovina ze 3?",
        "answer": { "value": "3/2", "tolerance": 0, "allowFraction": true }, "explanation": "..." }
    ]
  }]
}
```

- `student` je pseudonym. Přiřazení ke skutečnému profilu proběhne v náhledu importu, jméno dítěte se do Claude neposílá.
- `extension: true` označuje informaci mimo dodané podklady.
- Možnosti odpovědí mají vlastní `id`; hodnotí se podle `id`, ne podle textu.
- Číselné hodnoty v balíčku se zapisují jako řetězec (`"1,5"`, `"3/2"`, `"-4"`), aby se zachoval přesný zápis.

### Import

1. Validace schématu (Zod) → seznam chyb a varování.
2. Náhled: přiřazení dítěte a předmětu, oprava údajů.
3. Kontrola duplicit podle `externalKey` → sloučit, nová verze, nebo nové téma.
4. Uložení jako `draft`. Zpřístupnění dítěti až schválením.

## Typy otázek a hodnocení

| Typ | Hodnocení | Volby |
| --- | --- | --- |
| `single-choice`, `multi-choice`, `true-false` | Shoda ID možností | – |
| `text-knowledge` | Normalizace podle voleb + alternativy | `ignoreCase`, `ignoreDiacritics` |
| `text-spelling` | Přesná shoda po oříznutí okrajových mezer | `checkPunctuation` |
| `numeric` | Parsování na racionální číslo, porovnání hodnot | `tolerance`, `allowFraction`, `requiredFormat` |
| `quantity` | Hodnota + jednotka, převod na základní jednotku | `allowedUnits`, `tolerance` |
| `open` | Ruční hodnocení rodičem | – |

Výsledek hodnocení: `correct` | `incorrect` | `review`. Nejednoznačný vstup (např. „1.500“) vrací `review`.

Povinné testovací případy: 1,5 ≠ 15; −3 ≠ 3; 1/2 ≠ 12; 0,5 = 1/2 (pokud není vyžadován formát); 1,5 = 1.5.

## Výběr otázek a opakování

- Parametry podle profilu: Dítě B 5–8 otázek, Dítě A 10–15.
- Priorita otázky: chybovost, doba od posledního procvičení, dosud neviděno.
- Kartičky: Leitnerovy přihrádky (5 přihrádek, intervaly 1, 2, 4, 8, 16 dní). FSRS zvážit ve fázi 3.

## Dovednosti (ADR-019)

- `topics/{id}.skills[]`: `{ id, title, description?, prerequisites[] }`.
- Otázka: `skillId?`, `hints?[]` (max. 3), `mistakes?[] { answer, feedback, skillId? }`, `variantOf?`, `diagnostic?`, `difficulty?`.
- Výpisek a kartička: `skillId?`.
- Odpověď v pokusu: `hintLevel?` (0–4), `skillId?`.
- `families/{f}/students/{s}/skills/{skillId}`: `{ skillId, title, subject, topicIds[], events[{q,d,o,h,k}] (max. 60), totals{answers,correct,independent,hints}, level, peak, updatedAt, attemptIds[] }`. Zapisuje dítě, čte rodič i dítě.
- Vzor: `fixtures/package-skills-sample.json`, návod pro generování: `prompts/topic-v1.md`.

## Herní podklady (ADR-028)

Volitelná pole tématu v balíčku i v dokumentu tématu. Starší balíčky je nemají a hry se pak skládají z kartiček a otázek (pravda/nepravda, otevřené se vzorem).

| Pole | Položka | Hry |
| --- | --- | --- |
| `learningItems` | `id, term, translation?, lang?, emoji?, imageId?, categoryIds, skillId?, difficulty?, minGrade?, maxGrade?, example?, exampleTranslation?, accepted?, syllables?` | pexeso, dvojice, poslech, slovíčka, poznej podle obrázku, písmenka, doplň písmenko, slabiky, třídění |
| `categories` | `id, title, emoji?, skillId?` | třídění |
| `sequences` | `id, title, prompt?, items (3–10, správné pořadí), emojis?, skillId?, minGrade?, maxGrade?` | seřaď správně |
| `statements` | `id, text, correct, correction?, explanation?, skillId?, minGrade?` | pravda nebo lež (nepravdivé jen s opravou) |
| `riddles` | `id, clues (2–6), answer, accepted?, skillId?, minGrade?` | detektivní úlohy |
| `fillInTheBlank` | `id, text (jedna mezera ___), accepted, options?, explanation?, skillId?, minGrade?` | doplňování znalostí, český pravopis |
| `sentenceBuilding` | `id, words, translation?, lang, skillId?, minGrade?` | skládání anglických vět |
| `errorDetection` | `id, text, wrong (přesně část textu), correct, explanation?, skillId?, minGrade?` | hledej chybu |
| `imageActivities` | `id, title, imageId, regions [{id, label, accepted?, x, y, w, h}] (souřadnice 0–1), map?, skillId?, minGrade?` | obrázkové testy, slepé mapy |

Validace kontroluje duplicitní id, odkazy na `skills` a `categories`, slabiky (spojené dají slovo), chybu v textu (`wrong` je v `text`), pořadí bez opakování a nepravdivá tvrzení bez opravy (varování). Výsledek hry je pokus `mode: "game"` s polem `game` (`id`, `profile`, `level`, `evidence`, `extraMoves?`); odpověď má `type: "game"`, volné vysvětlení `type: "open"` a `outcome: "review"`.
