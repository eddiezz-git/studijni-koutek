Připrav studijní balíček pro domácí procvičování ve formátu JSON podle níže uvedeného schématu.

## Kontext

- Ročník: {{ROCNIK}}. třída ZŠ
- Předmět: {{PREDMET}}
- Téma: {{TEMA}}
- Termín písemky: {{TERMIN}} (pokud není, vynech `examRef`)
- Podklady: přiložené fotografie učebnice, sešitu nebo zadání. Dítě v balíčku označ jen pseudonymem `{{PSEUDONYM}}`, jméno nepoužívej.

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
   - vlastní vyjádření → `open` (hodnotí rodič), používej střídmě.
7. ID: `n1, n2…`, `f1, f2…`, `q1, q2…`, u možností `a, b, c…`. `externalKey` jako `predmet-tema` malými písmeny bez diakritiky s pomlčkami.
8. Výstup je jen platný JSON v bloku ```json, bez komentářů. Pokud podklady nestačí, napiš to místo JSON.

## Schéma (rsp.package v1)

```json
{
  "schema": "rsp.package",
  "schemaVersion": 1,
  "generatedAt": "2026-12-10T20:00:00+01:00",
  "generator": { "tool": "claude", "promptId": "topic-v1", "sources": ["popis podkladů"] },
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
      "notes": [{ "id": "n1", "text": "…", "extension": false }],
      "flashcards": [{ "id": "f1", "front": "…", "back": "…" }],
      "questions": [
        { "id": "q1", "type": "single-choice", "prompt": "…",
          "options": [{ "id": "a", "text": "…" }, { "id": "b", "text": "…" }, { "id": "c", "text": "…" }],
          "answer": { "correct": ["b"] }, "explanation": "…", "hint": "volitelná nápověda" },
        { "id": "q2", "type": "true-false", "prompt": "…", "answer": { "correct": true }, "explanation": "…" },
        { "id": "q3", "type": "text-knowledge", "prompt": "…", "answer": { "accepted": ["…"], "ignoreDiacritics": false }, "explanation": "…" },
        { "id": "q4", "type": "text-spelling", "prompt": "Doplň: b_l jsem doma.", "answer": { "accepted": ["byl"] }, "explanation": "…" },
        { "id": "q5", "type": "numeric", "prompt": "…", "answer": { "value": "1,5" }, "explanation": "…" },
        { "id": "q6", "type": "quantity", "prompt": "…", "answer": { "value": "150", "unit": "cm" }, "explanation": "…" },
        { "id": "q7", "type": "multi-choice", "prompt": "…", "options": [{ "id": "a", "text": "…" }, { "id": "b", "text": "…" }, { "id": "c", "text": "…" }], "answer": { "correct": ["a", "c"] }, "explanation": "…" },
        { "id": "q8", "type": "open", "prompt": "…", "answer": { "sample": "vzorová odpověď pro rodiče" } }
      ]
    }
  ]
}
```

Předměty používej jako kódy: `cesky-jazyk`, `matematika`, `prvouka`, `prirodoveda`, `vlastiveda`, `anglicky-jazyk` (jiné malými písmeny s pomlčkami).
