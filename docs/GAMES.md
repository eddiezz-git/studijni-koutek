# Učení hrou

Přehled her, jejich dostupnosti a napojení. Rozhodnutí a architektura: [DECISIONS.md, ADR-028](DECISIONS.md). Formát podkladů: [DATA_MODEL.md](DATA_MODEL.md#herní-podklady-adr-028).

## Profily

| Profil | Ročník | Úloh ve hře | Možností | Předčítání | Průvodce |
| --- | --- | --- | --- | --- | --- |
| Objevitel | 1.–2. | 4–8 (výchozí 6) | 2–4 | zapnuté | zajíček |
| Badatel | 3.–5. | 5–15 (výchozí 10) | 3–6 | jen angličtina a poslech | liška |
| Student | 6.–9. | 6–20 (výchozí 12) | 4–6 | vypnuté | sova (připraveno v datech) |

Rodič může profil přepsat, nastavit úroveň každého předmětu (začátečník, podle ročníku, pokročilý) a u každé hry zvolit Automaticky, Vždy povolit při vhodném obsahu, nebo Vždy skrýt.

## Hry a výchozí dostupnost

Ano = výchozí při vhodném učivu, ne = skryto, volitelně = po povolení rodičem nebo podle úrovně předmětu (hra pro mladší se otevře začátečníkovi, náročnější hra pokročilému).

| Hra | Objevitel | Badatel | Potřebné podklady | Vypovídací hodnota |
| --- | --- | --- | --- | --- |
| Obrázkové pexeso | ano | volitelně | dvojice s obrázkem nebo krátkým slovem (min. 3) | procvičení, nejde do dovedností |
| Vědomostní pexeso | ne | ano | dvojice pojmů (min. 4) | procvičení |
| Spojování dvojic | ano | volitelně | dvojice s obrázkem (min. 3) | střední |
| Spojování souvislostí | ne | ano | dvojice pojmů (min. 4) | střední |
| Jednoduché třídění | ano | volitelně | 2+ kategorie s 2+ položkami | střední |
| Třídění do kategorií | ne | ano | kategorie, min. 6 položek | střední |
| Pravda nebo lež | volitelně | ano | tvrzení s opravou nebo otázky pravda/nepravda (min. 4) | slabá (jako s lehkou nápovědou) |
| Seřaď správně | ano | ano | pořadí (sequences) | střední |
| Písmenka | ano | ne | česká slova s obrázkem (min. 4) | střední |
| Slabiky | ano | ne | slova s ověřenými slabikami (min. 3) | střední |
| Doplň písmenko | ano | ne | krátká slova (min. 4) | střední |
| Počítej (počítání obrázků, porovnávání, číselná osa) | ano | ne | matematické téma | střední |
| Poslech a výběr | ano | ano | slova s obrázkem, hlas zařízení | střední |
| Doplňování znalostí | ne | ano | věty s mezerou (min. 3) | silná (psaní) |
| Český pravopis | volitelně | ano | věty s mezerou a možnostmi, předmět čeština | střední |
| Skládání anglických vět | ne | ano | věty rozdělené na slova (min. 2) | silná |
| Anglická slovíčka | ano (výběr) | ano (psaní) | anglická slova (min. 4) | silná |
| Obrázkové testy | ano | ano | slova s obrázkem nebo obrázek s místy | střední |
| Slepé mapy a popisky | ne | ano | obrázek s místy | silná (psaní) |
| Hledej chybu | ne | ano | texty s chybou (min. 2) | silná |
| Detektivní úlohy | volitelně | ano | hádanky s indiciemi (min. 2) | silná |
| Vysvětli vlastními slovy | ne | ano | otevřené otázky se vzorem | hodnotí rodič |
| Násobilka a dělení | ne | ano | matematické téma (otevře Matematickou rozcvičku) | silná |
| Sčítání a odčítání do 20 | ano | volitelně | matematické téma (do 20 jen pokročilý) | střední |
| Převody jednotek, Pokročilé slovní úlohy | ne | ano | připravujeme | – |

## Kontrola dostupnosti

Stejná funkce (`availability`) pro nabídku, přímý odkaz, Dnešní výzvu i náhled rodiče: přístup k tématu → nastavení rodiče → předmět → profil a úroveň předmětu → ročník → podklady → zařízení (hlas). Nedostupná hra se dítěti neukáže; rodič v náhledu vidí důvod a co doplnit.
