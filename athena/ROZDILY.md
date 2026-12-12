# Odchylky athénské verze od verze pro Ginis

Seznam slouží k pozdějšímu spojení obou stránek do jedné. Každá položka musí
mít jasně řečeno, jestli je to **vlastnost zdroje** (po spojení se bude
rozhodovat podle rozpoznaného zdroje dávky), nebo **oprava**, která patří do
obou verzí.

| # | Odchylka | Druh | Stav |
|---|---|---|---|
| 1 | Pořadí událostí: `SouborZalozeni` musí předcházet `SpisPostoupeni` | vlastnost zdroje | — |
| 2 | Vlastník se dohledává z historie v `DoplnujiciData` (akce „Přidán přístup … (Pozice) – Vlastník" bez pozdějšího odebrání) | vlastnost zdroje | — |
| 3 | Zpracovatel se dohledává z `User/UserName` v historii, mimo `SYSTEM` | vlastnost zdroje | — |
| 4 | Datum vyřízení se dohledává z poslední akce „Dokument uzavřen" | vlastnost zdroje | — |
| 5 | Metatyp se čte z `dmFileLink`, ne z prvku `Soubor` | oprava do obou | — |
| 6 | Metatyp `meta` (protokoly výstupního formátu, archivní doložky) | vlastnost zdroje | čeká na rozhodnutí |
| 7 | Doručenky se párují k vypravení přes `ZasilkaInfo/dmID` a číslo v názvu souboru | vlastnost zdroje | — |
| 8 | `main` + `PocetListu` > 0 → dvě hlavní komponenty | vlastnost zdroje | čeká na rozhodnutí |
| 9 | `DoplnujiciData` se po vydolování zahazují | vlastnost zdroje | — |
| 10 | Více podacích deníků na dokumentech (`83`, `ADMIN`, `OÚSS`, `OLP`, `OKM`, `OKO`) | vlastnost zdroje | čeká na MMR |

## Co se naopak nemění

Cílový tvar je týž: jmenné prostory, struktura `UdalostiRequest`, číselné
řazení pořadí, `provedlKdy` jako okamžik exportu, nejvýš jedna hlavní
komponenta na dokument, vyřízení až po doručení všech zásilek. Všechno, co
ICZ vytkla u dávky z MD, platí i tady — proto se tyto části kopírují bez
úprav a případná oprava patří do obou verzí (druh „oprava do obou").
