# Personalizované učení (mastery learning) – přehled

Souhrn etap 1–5 z 12. 12. 2026. Podrobnosti jsou v ADR-019 až ADR-022 (`docs/DECISIONS.md`).

## Co přibylo

| Etapa | Obsah | ADR |
|---|---|---|
| 1 | Dovednosti se stabilním id, nápovědy po krocích, typické chyby, úrovně zvládnutí, rozšířený import a prompt | 019 |
| 2 | Opakování dovedností v intervalech, adaptivní Dnešní výzva, podobné příklady, ověření základů, adaptivní obtížnost | 020 |
| 3 | Zahrada znalostí (rostlinka za dovednost), konvička, krátké procvičení, zvířecí průvodce | 021 |
| 4 | Mapa znalostí pro rodiče, týdenní shrnutí s doporučeními, cílená výzva jedním klikem | 022 |
| 5 | Souhrnné testy napříč etapami, tento přehled | – |

## Jak funguje vzdělávací algoritmus

1. **Odpověď** se vyhodnotí jako dřív. Navíc se uloží nejvyšší použitá nápověda (0–4) a dovednost otázky. Typická chybná odpověď dostane cílenou radu.
2. **Během procvičování** (ne v testu nanečisto): po chybě nebo výrazné nápovědě přijde podobný příklad. Po 2 chybách v dovednosti přijdou 1–2 otázky z návazné základní dovednosti a pak znovu původní otázka. Chybná otázka bez podobné se vrátí po 3 dalších. Zbývající otázky se řadí podle obtížnosti podle posledních výsledků. Nejvýš 3 vložené otázky.
3. **Po dokončení** se pro každou dovednost přidají události do `students/{s}/skills/{id}` a přepočte se úroveň: 0 Semínko, 1 Klíčím, 2 Rostu, 3 Umím, 4 Mám zvládnuto. Vyšší úrovně vyžadují různé otázky, samostatnost, více dní a opakování s odstupem. Úroveň klesá nejvýš o stupeň, `peak` nikdy.
4. **Opakování:** chyba dnes, výrazná pomoc zítra, samostatně 3 dny, pak 7 a 14 dní, zvládnuté 30 dní. Po pauze delší než 4 dny je výzva krátká.
5. **Dnešní výzva:** téma vybere rodič, písemka nebo chyby. Uvnitř tématu 1 rozjezd, 2 aktuální učivo, 2 problémy, 1 opakování. Dítě vidí důvod. Za první dokončenou výzvu dne je hvězda, za každých 5 hvězd zvířátko.
6. **Zahrada a mapa** zobrazují stejná data: rostlinka podle `peak`, konvička podle aktuální potřeby. Rodičovská doporučení se skládají jen z napočítaných čísel.

Parametry jsou v `packages/practice/src/mastery.ts` (`MASTERY`) a `adapt.ts` (`SPACING`, `ADAPT`).

## Migrace a kompatibilita

- **Žádná migrace dat.** Všechna nová pole jsou volitelná. Starší balíčky a témata fungují beze změny a starý `hint` platí jako první nápověda.
- **Historie:** doplnění dovednosti, nápověd, typických chyb, obtížnosti nebo vysvětlení nemění revizi otázky. Opakovaný import se stejným `externalKey` vytvoří novou verzi tématu a zachová revize nezměněných otázek.
- **Odměny:** denní hvězdy, zvířátka a dosavadní hvězdy z pokusů zůstávají. Pokrok dovedností se nepočítá zpětně ze starších pokusů a začíná prvním procvičováním po nasazení.
- **Pravidla Firestore:** nová kolekce `skills` (zapisuje dítě, čte rodič a dítě, `peak` neklesá) a pole `guide` u dítěte. Nasazení: `npx firebase deploy --only hosting,firestore:rules`.

## Výsledky testování (12. 12. 2026)

- Kontrola typů: bez chyb.
- Jednotkové testy: 176/176 (algoritmus úrovní, intervaly, simulace přes více dní, skládání výzvy, vkládání otázek, obtížnost, doporučení pro rodiče, import dovedností, revize).
- Pravidla Firestore: 32/32 (oddělení dětí, zápis dovedností, `peak`, denní hvězda jen jednou, sbírka, průvodce).
- Průchod v prohlížeči (emulátor), 30/30:
  - import staršího balíčku bez dovedností i nového s dovednostmi;
  - adaptace po chybě, růst dovedností, výsledek v historii;
  - doplnění dovednosti a nápovědy ke staršímu tématu beze změny revize;
  - mapa znalostí, oddělení profilů (mapa i zahrada Báry bez Anniných dat);
  - hvězda za výzvu, druhé zařízení vidí splněnou výzvu i růst dovednosti, druhá výzva hvězdu nepřidá, počet hvězd se nezdvojil;
  - dětské stránky (úvod, zahrada, kvíz, výsledky) a mapa rodiče na šířkách 390, 774 a 1280 px bez přetékání;
  - žádné chyby JavaScriptu.

## Otevřené body

- Výzva bere otázky z jednoho tématu, ne z více předmětů najednou.
- Výsledek kvízu započítává i vložené a zopakované otázky.
- Na mobilu se tabulka mapy znalostí posouvá vodorovně uvnitř rámečku.
- Úroveň zvládnutí se nepočítá ze starších pokusů (nemají dovednosti ani úroveň nápovědy).
- Nevyzkoušeno na skutečných zařízeních a v produkčním Firebase.
