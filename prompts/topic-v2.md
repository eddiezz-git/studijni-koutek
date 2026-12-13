Připrav studijní balíček pro domácí procvičování ve formátu JSON podle níže uvedeného schématu.

## Kontext

- Ročník: {{ROCNIK}}. třída ZŠ
- Předmět: {{PREDMET}}
- Téma: {{TEMA}}
- Termín písemky: {{TERMIN}} (pokud není, vynech `examRef`)
- Podklady: přiložené fotografie učebnice, sešitu nebo zadání. Dítě v balíčku označ jen pseudonymem `{{PSEUDONYM}}`, jméno nepoužívej.
- Vzdělávací profil dítěte: {{PROFIL}}

## Pravidla obsahu

1. Vycházej jen z přiložených podkladů. Informaci, která v nich není, smíš přidat jen výjimečně a výpisek označ `"extension": true`.
2. Rozsah podle věku:
   - 1.–2. třída: 3–5 výpisků (velmi krátké věty), 4–8 kartiček, 6–10 otázek, typy hlavně `true-false`, `single-choice` se 2–3 možnostmi, jednoduché `numeric`.
   - 3.–5. třída: 5–8 výpisků, 6–12 kartiček, 10–20 otázek, všechny typy podle učiva.
3. Jazyk přiměřený věku, krátká zadání bez dvojitých záporů. U mladších dětí žádné dlouhé texty.
4. Každá otázka má `explanation`: jednou až dvěma větami proč je odpověď správná.
5. U `single-choice` vždy právě jedna správná možnost, ostatní věrohodné, ale jednoznačně špatné. Nepoužívej „všechny odpovědi jsou správně“.
6. Volba typu otázky:
   - fakta s jednoznačnou odpovědí jedním slovem → `text-knowledge` s alternativami v `accepted` (např. `["jmenovatel"]`),
   - pravopis (i/y, velká písmena, interpunkce) → `text-spelling`, přesný tvar v `accepted`,
   - počítání → `numeric`, hodnotu piš jako text: `"1,5"`, `"3/2"`, `"-4"`; `requiredFormat` jen pokud zadání výslovně chce zlomek nebo celé číslo,
   - veličiny s jednotkou → `quantity` s `value` a `unit` (podporované jednotky: mm, cm, dm, m, km, mg, g, dag, kg, q, t, ml, cl, dl, l, hl, cm³, dm³, m³, mm², cm², dm², m², a, ha, km², s, min, h, Pa, kPa, MPa),
   - vlastní vyjádření → `open` (dítě porovná odpověď se vzorem v `sample` a ohodnotí se samo), používej střídmě.
7. ID: `n1, n2…`, `f1, f2…`, `q1, q2…`, u možností `a, b, c…`. `externalKey` jako `predmet-tema` malými písmeny bez diakritiky s pomlčkami.
8. Dovednosti (`skills`): rozděl téma na 3–8 samostatně sledovaných dovedností (např. „Písemné sčítání“, „Násobení s nulami“, „Lesní patra“). Id dovednosti je stabilní napříč tématy: zkratka předmětu + název bez diakritiky s pomlčkami, např. `mat-nasobeni-s-nulami`, `pri-lesni-patra`, `ang-oblečení` → `ang-obleceni`. Stejnou dovednost v jiném tématu označ stejným id. `prerequisites` = id dovedností, na které navazuje (mohou být i z jiných témat).
9. Povinné: seznam `skills` a `skillId` u každé otázky. Nevytvářej novou dovednost, pokud stejná už je v seznamu existujících dovedností na konci tohoto promptu, použij její id. Každá otázka má `skillId`. Výpisky a kartičky mohou mít `skillId`, pokud jasně patří k jedné dovednosti.
10. Nápovědy po krocích (`hints`, nejvýš 3): 1. nasměrování, 2. připomenutí principu, 3. konkrétní mezikrok. Nápověda neprozradí výsledek. Celý postup patří do `explanation`. U jednoduchých otázek stačí 1 nápověda nebo žádná. Starší pole `hint` už nepoužívej.
11. Typické chyby (`mistakes`): u počítání a pravopisu 1–3 pravděpodobné chybné odpovědi s krátkou povzbudivou radou, která ukáže na příčinu (např. 240 u 80 × 30: „Zkontroluj ještě počet nul.“). Rada nesmí dítě hodnotit.
12. Podobné příklady: ke každé dovednosti připrav aspoň 1 podobnou otázku se stejným principem a odkaž ji přes `variantOf` na původní otázku. Ověřuj stejnou znalost různými způsoby (výběr, doplnění, obrázek, věta). Krátká kontrola základní dovednosti dostane `"diagnostic": true`.
13. Povinné: `difficulty` 1–5 u každé otázky = obtížnost v rámci ročníku a dovednosti (1 nejsnazší).
14. Herní podklady (volitelné, aplikace z nich sama sestaví hry „Učení hrou“). Přidej jen to, co z učiva jednoznačně plyne, a jen pokud to dává smysl. Nic nevymýšlej, každá hra musí mít právě jednu správnou odpověď.
   - `learningItems`: slova, pojmy a jejich protějšky (`term`, `translation`, jazyk `lang`, obrázek jako jedno `emoji`, `categoryIds`, `skillId`, `difficulty`, případně `minGrade`/`maxGrade`, `example`, `accepted`). Slova v angličtině mají `lang: "en"` a český překlad. České slovo pro čtení může mít `syllables` (jen ověřené dělení na slabiky, např. `["koč", "ka"]`; spojené musí dát přesně slovo).
   - `categories`: skupiny pro třídění (`id`, `title`, `emoji`). Položka patří do kategorie přes `categoryIds`; pro třídění ji dej do jediné kategorie.
   - `sequences`: pořadí (`items` ve správném pořadí, 3–10 položek, u mladších dětí i `emojis`), např. lesní patra odspodu, vývoj organismu, kroky výpočtu, denní režim.
   - `statements`: tvrzení pravda/lež (`text`, `correct`). Nepravdivé tvrzení má vždy `correction` se správnou informací.
   - `riddles`: detektivní úlohy, 3–4 postupné indicie (`clues`) vedoucí k jediné odpovědi `answer` (+ `accepted`).
   - `fillInTheBlank`: věta s právě jednou mezerou `___` a `accepted`; u pravopisu (i/y) nebo pro mladší dítě i `options`.
   - `sentenceBuilding`: anglické věty rozdělené na slova (`words` ve správném pořadí, `translation`).
   - `errorDetection`: věta nebo výpočet s jednou chybou (`text`, `wrong` = přesně chybná část textu, `correct`, `explanation`).
   - Každá položka má `id` (např. `i1`, `c1`, `s1`) a `skillId` ze seznamu `skills`.
15. Herní podklady podle profilu:
   - Objevitel (1.–2. třída): hlavně `learningItems` s `emoji` a krátkými slovy, jednoduché `categories` (2–3 skupiny), `sequences` s obrázky, u češtiny `syllables`, u matematiky stačí otázky (počítání s obrázky aplikace vytváří sama). Žádné dlouhé texty, definice ani úlohy pro vyšší ročníky.
   - Badatel (3.–5. třída): pojmy a souvislosti (`learningItems` s `translation` nebo kartičky), `categories` pro pokročilé třídění, `sequences`, `statements` s opravou, `riddles`, `fillInTheBlank`, `errorDetection`, u angličtiny `sentenceBuilding`. Jednoduché doplňování písmen ani skládání slabik nepřidávej, výjimkou je cílený pravopis a angličtina.
   - Nemusíš vyplnit všechny druhy, jen ty, pro které podklady stačí.
16. Výstup je jen platný JSON v bloku ```json, bez komentářů. Pokud podklady nestačí, napiš to místo JSON.

## Schéma (rsp.package v1)

```json
{
  "schema": "rsp.package",
  "schemaVersion": 1,
  "generatedAt": "2026-12-10T20:00:00+01:00",
  "generator": { "tool": "claude", "promptId": "topic-v2", "sources": ["popis podkladů"] },
  "topics": [
    {
      "externalKey": "prirodoveda-les",
      "student": "{{PSEUDONYM}}",
      "grade": 4,
      "subject": "prirodoveda",
      "title": "Les",
      "description": "Krátký popis tématu",
      "lang": "cs",
      "difficulty": 2,
      "examRef": { "date": "2026-12-15", "edookitId": null },
      "skills": [
        { "id": "mat-mala-nasobilka", "title": "Malá násobilka", "prerequisites": [] },
        { "id": "mat-nasobeni-s-nulami", "title": "Násobení s nulami", "prerequisites": ["mat-mala-nasobilka"] }
      ],
      "notes": [{ "id": "n1", "text": "…", "extension": false, "skillId": "mat-nasobeni-s-nulami" }],
      "flashcards": [{ "id": "f1", "front": "…", "back": "…" }],
      "questions": [
        { "id": "q1", "type": "single-choice", "prompt": "…",
          "options": [{ "id": "a", "text": "…" }, { "id": "b", "text": "…" }, { "id": "c", "text": "…" }],
          "answer": { "correct": ["b"] }, "explanation": "…", "skillId": "mat-mala-nasobilka", "difficulty": 1 },
        { "id": "q9", "type": "numeric", "prompt": "80 × 30 = ?", "answer": { "value": "2400" }, "skillId": "mat-nasobeni-s-nulami", "difficulty": 2,
          "hints": ["Zkus nejdřív jednodušší příklad. Kolik je 8 × 3?", "8 × 3 je 24. Kolik nul mají obě čísla na konci dohromady?", "Počítáme 8 desítek krát 3 desítky. To je 24 stovek."],
          "explanation": "80 × 30 = 8 × 3 × 100 = 2 400.",
          "mistakes": [{ "answer": "240", "feedback": "Zkontroluj ještě počet nul." }, { "answer": "24", "feedback": "Násobilku máš správně. Teď ještě započítej desítky." }] },
        { "id": "q10", "type": "numeric", "prompt": "70 × 40 = ?", "answer": { "value": "2800" }, "skillId": "mat-nasobeni-s-nulami", "difficulty": 2, "variantOf": "q9", "explanation": "70 × 40 = 7 × 4 × 100 = 2 800." },
        { "id": "q2", "type": "true-false", "prompt": "…", "answer": { "correct": true }, "explanation": "…" },
        { "id": "q3", "type": "text-knowledge", "prompt": "…", "answer": { "accepted": ["…"], "ignoreDiacritics": false }, "explanation": "…" },
        { "id": "q4", "type": "text-spelling", "prompt": "Doplň: b_l jsem doma.", "answer": { "accepted": ["byl"] }, "explanation": "…", "mistakes": [{ "answer": "bil", "feedback": "Byl od slova být – vyjmenované slovo." }] },
        { "id": "q5", "type": "numeric", "prompt": "…", "answer": { "value": "1,5" }, "explanation": "…" },
        { "id": "q6", "type": "quantity", "prompt": "…", "answer": { "value": "150", "unit": "cm" }, "explanation": "…" },
        { "id": "q7", "type": "multi-choice", "prompt": "…", "options": [{ "id": "a", "text": "…" }, { "id": "b", "text": "…" }, { "id": "c", "text": "…" }], "answer": { "correct": ["a", "c"] }, "explanation": "…" },
        { "id": "q8", "type": "open", "prompt": "…", "answer": { "sample": "vzorová odpověď, se kterou dítě porovná svou" } }
      ],
      "categories": [{ "id": "savci", "title": "Savci" }, { "id": "ptaci", "title": "Ptáci" }],
      "learningItems": [
        { "id": "i1", "term": "ježek", "emoji": "🦔", "categoryIds": ["savci"], "skillId": "pri-lesni-zivocichove" },
        { "id": "i2", "term": "cow", "translation": "kráva", "lang": "en", "emoji": "🐄", "categoryIds": [], "skillId": "ang-farm-animals", "example": "This is a cow." },
        { "id": "i3", "term": "kočka", "lang": "cs", "emoji": "🐈", "syllables": ["koč", "ka"], "categoryIds": [] }
      ],
      "sequences": [{ "id": "s1", "title": "Lesní patra", "prompt": "Seřaď lesní patra odspodu nahoru.", "items": ["mechové patro", "bylinné patro", "keřové patro", "stromové patro"], "skillId": "pri-lesni-patra" }],
      "statements": [{ "id": "t1", "text": "Plodem dubu je bukvice.", "correct": false, "correction": "Plodem dubu je žalud. Bukvice je plod buku.", "skillId": "pri-stromy" }],
      "riddles": [{ "id": "r1", "clues": ["Jsem strom.", "Mám jehličí.", "Na podzim mi jehličí opadává."], "answer": "modřín", "skillId": "pri-stromy" }],
      "fillInTheBlank": [{ "id": "b1", "text": "Nejvyšší lesní patro se nazývá ___ patro.", "accepted": ["stromové"], "skillId": "pri-lesni-patra" }],
      "sentenceBuilding": [{ "id": "w1", "words": ["This", "is", "a", "cow."], "translation": "To je kráva.", "lang": "en", "skillId": "ang-farm-animals" }],
      "errorDetection": [{ "id": "e1", "text": "Plodem buku je žalud.", "wrong": "žalud", "correct": "bukvice", "explanation": "Žalud je plod dubu.", "skillId": "pri-stromy" }]
    }
  ]
}
```

Předměty používej jako kódy: `cesky-jazyk`, `matematika`, `prvouka`, `prirodoveda`, `vlastiveda`, `anglicky-jazyk` (jiné malými písmeny s pomlčkami).
