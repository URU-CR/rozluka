# Odchylky athénské verze od verze pro Ginis

Seznam slouží k pozdějšímu spojení obou stránek do jedné. Každá položka musí
mít jasně řečeno, jestli je to **vlastnost zdroje** (po spojení se bude
rozhodovat podle rozpoznaného zdroje dávky), nebo **oprava**, která patří do
obou verzí.

| # | Odchylka | Druh | Stav |
|---|---|---|---|
| 1 | Pořadí událostí: `SouborZalozeni` musí předcházet `SpisPostoupeni` | — | **řeší writer už dnes**, skládá soubor znovu |
| 2 | Vlastník se dohledává z historie v `DoplnujiciData` (akce „Přidán přístup … (Pozice) – Vlastník" bez pozdějšího odebrání) | vlastnost zdroje | hotovo |
| 3 | Zpracovatel se dohledává z `User/UserName` v historii, mimo `SYSTEM` | vlastnost zdroje | hotovo |
| 4 | Datum vyřízení se dohledává z poslední akce „Dokument uzavřen" | vlastnost zdroje | hotovo |
| 5 | Metatyp se čte z `dmFileLink`, ne z prvku `Soubor` | oprava do obou | hotovo |
| 6 | Metatyp `meta` (protokoly výstupního formátu, archivní doložky) → `enclosure` | vlastnost zdroje | hotovo, lze přepnout na nemigrovat |
| 7 | Metatyp doručenky (`enclosure` → `dorucenka`) podle názvu souboru | vlastnost zdroje | hotovo |
| 7b | Rozdělení souborů mezi vypravení: Athena nechává u vypravení datovou schránkou seznam prázdný a všechny zprávy i doručenky sype do jednoho. Páruje se přes `dmID` a číslo v názvu; cizí soubor se z vypravení odebere | vlastnost zdroje | hotovo — v dávce MMR 145 vypravení spárováno, 84 si seznam nese samo |
| 8 | `main` + `PocetListu` > 0 → dvě hlavní komponenty | — | **řešil writer už dnes** nulováním počtu listů |
| 8b | Dokument **bez** digitální komponenty (19 z 397): nulování počtu listů z něj dělá prázdný záznam | oprava do obou | hotovo — počty listů se ponechají, forma dokumentu k potvrzení ICZ |
| 9 | `DoplnujiciData` se po vydolování zahazují | — | **řeší writer už dnes**, píše jen rozšíření ICZ |
| 9b | Datumy Atheny jsou bez časové zóny, eSpis je chce s posunem | vlastnost zdroje | hotovo |
| 11 | Zatřídění se předvyplní z převodníku (Athena: MMR, 152 položek; Ginis: všechny zdrojové plány, 308 kódů, předvyplní jen jednoznačné) | přeneseno do obou | hotovo |
| 12 | Vlastník se páruje na funkční místo ÚRÚ podle kódu, jinak podle jména pracovníka v ESPIS (přes tituly a poznámky); hledání v nabídce psaním příjmení; potvrzení výchozí skupiny jedním klikem | přeneseno do obou | hotovo |
| 10 | Více podacích deníků na dokumentech (`83`, `ADMIN`, `OÚSS`, `OLP`, `OKM`, `OKO`) | vlastnost zdroje | čeká na MMR |

| 13 | `ZdrojID` nese zkratku úřadu (`MIG_MD` × `MIG_MMR`), aby byl po migraci vidět původ; NSESSS ho omezuje na 10 znaků, proto krátký tvar | vlastnost zdroje | hotovo |
| 14 | `PodaciDenik` = `PD`, `SpisovyPlan` = `SP_2026-12-15` podle konfigurace DESÚ | oprava do obou | hotovo |
| 15 | Zásilka musí sednout na jednu z 26 definovaných služeb eSpisu; dohledává se podle způsobu manipulace, druhu a doplňkových služeb | oprava do obou | hotovo |
| 15b | Způsoby manipulace, které DESÚ v číselníku nemá (`EPodatelnaMail`, `Kuryr`, `Fax`) | vlastnost zdroje | čeká na ICZ |

## Stav k 30. 12. 2026

Úpravy z Ginisu z 27.–30. 12. jsou přenesené i sem: víc složek najednou,
přehled od původce, upozornění na dokumenty mimo spisy a na čísla jednací,
kopírování výsledku kroku 2, doplnění adres, vynechání spisů a dokumentů,
volba formy papírových originálů, přísnější závěr kroku 5. Dávku, která není
z Atheny, stránka nově odmítne. Dokumenty se ve spisu řadí podle data vzniku;
dřív se řadily podle posledního čísla v čísle jednacím, a to je u MMR kód
útvaru. Papírový originál se pozná jen z textů, které píše Ginis — až přijde
přehled z MMR, je potřeba ověřit, jak ho označuje.

## Co se naopak nemění

Cílový tvar je týž: jmenné prostory, struktura `UdalostiRequest`, číselné
řazení pořadí, `provedlKdy` jako okamžik exportu, nejvýš jedna hlavní
komponenta na dokument, vyřízení až po doručení všech zásilek. Všechno, co
ICZ vytkla u dávky z MD, platí i tady — proto se tyto části kopírují bez
úprav a případná oprava patří do obou verzí (druh „oprava do obou").
