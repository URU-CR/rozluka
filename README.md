# Spisová rozluka — transformace dávky

Nástroj pro přípravu migrační dávky spisové rozluky do spisové služby
eSpis G2 při vzniku Úřadu rozvoje území ČR k 1. 1. 2027.

**Ginis (MD, MPO): https://uru-cr.github.io/rozluka/**
**Athena (MMR): https://uru-cr.github.io/rozluka/athena/**

Dvě samostatné stránky záměrně. Verze pro Ginis prošla ověřením ICZ na dávce
z MD a do jejího dořešení se nemění; verze pro Athenu se vyvíjí a může být
rozbitá. Každá stránka je jeden soubor bez společného kódu, takže se navzájem
neovlivní. Dávka, kterou ICZ ověřila, vznikla z commitu `552a7e3`; transformační
logika je od té doby nedotčená (`66d5c48` přidal jen kontrolu proti referenci
a hlášení zrušeného výběru složky).

Až ICZ odsouhlasí obě dávky, stránky se spojí do jedné s rozpoznáním zdroje.
Podmínka spojení: krok 6 obou referenčních dávek musí proti spojené verzi
projít bez jediného rozdílu. Co se v athénské verzi odchýlilo, je v
`athena/ROZDILY.md`.

## K čemu to je

Spisové služby původců (Ginis, Athena) exportují rozluku jako jeden soubor
na objekt — zvlášť spisy, zvlášť dokumenty, zvlášť komponenty. eSpis G2 čeká
jeden soubor na spis se vším, co k němu patří, a v podobě, kterou popisují
validační podmínky ICZ. Mezi tím je řada rozdílů, které nejde opravit ručně.

Stránka proto dávku načte, poskládá do spisů, doplní a opraví, co podmínkám
neodpovídá, a výsledek rovnou zkontroluje.

## Jak to běží

1. **Číselníky** — spisový plán ÚRÚ i funkční místa jsou součástí stránky.
   Nahradit je lze novým exportem, až se změní.
2. **Zdrojová dávka** — vybere se složka s exportem. Čte se jen struktura,
   obsah příloh se přeskakuje, takže i gigabajtová dávka je hotová rychle.
   Dávku rozdělenou do víc složek načte verze pro Ginis postupně tlačítkem
   „Přidat další složku“ a zpracuje ji jako celek.
   Verze pro Ginis pozná úřad podle předpony identifikátorů (`MDCR` je MD,
   `MIPO` je MPO) a podle něj píše `ZdrojID` `MIG_MD`, nebo `MIG_MPO`.
   Smíšenou nebo nerozpoznanou dávku odmítne.
   Ve verzi pro Ginis jde přidat i přehled spisů od původce (xlsx, CSV).
   Porovná se s dávkou podle PID, případně spisové značky, a vypíše chybějící
   a přebývající spisy, rozdíly ve formě a dokumenty bez souboru. Do zapisované
   dávky se z něj nic nepřebírá.
   Verze pro Ginis tu také upozorní na dokumenty mimo spisy (do výstupu se
   nezapíší), na opakovaná čísla jednací a na dokumenty bez čísla jednacího.
   Krok 5 kvůli nim předání nedoporučí; vynechání dokumentů mimo spisy jde
   potvrdit zaškrtnutím. Celý výsledek kroku jde zkopírovat jako text; jména
   zpracovatelů, názvy dokumentů a příloh se do něj nedávají.
3. **Rozhodnutí** — věcná skupina a vlastník se podle pravidel ICZ volí po
   spisech. Přiřazení vlastníků je převodník, dá se uložit a u další dávky
   načíst.
   U Ginisu tu jdou ručně doplnit adresy, které původce poslal bez čísla
   popisného. Ukládají se v prohlížeči a v souboru s rozhodnutími i se jménem
   subjektu, soubor proto nepatří do repozitáře.
   U Ginisu se tu také volí, které spisy a dokumenty se nepřevádějí, a jak se
   zapíší dokumenty s papírovým originálem (podle přehledu od původce). Bez
   volby se papír nerozlišuje. Soubor s rozhodnutími, který má
   `"doplnek": true`, se k dosavadním jen přidá.
4. **Zápis** — jeden XML na spis plus protokol o všech změnách.
5. **Kontrola** — hotová dávka se ověří proti podmínkám ICZ. Verze pro Ginis
   předání doporučí, jen když dávka souhlasí i s přehledem spisů od původce.

## Deník ostrých dávek

`denik.js` je jediný kód společný oběma stránkám. Jen pozoruje: stránky ho
volají přes `doDeniku()`, které jeho chyby spolkne, a bez něj převod funguje
dál. U dávek, které člověk označí za ostré, zapisuje časy, velikosti, počty
a druhy vad, předání ICZ, vrácení a potvrzení importu. Ukládá se do úložiště
prohlížeče bez jmen, čísel jednacích a názvů souborů; ruční poznámky jsou na
tom, kdo je píše. Export je do Excelu, záloha do JSON.

Při změně `denik.js` zvyšte číslo v `denik.js?v=` na obou stránkách.

## Co je potřeba vědět

**Data nikam neodcházejí.** Stránka je statická, všechno se zpracuje
v prohlížeči. Žádný server nic nevidí.

**Použijte Chrome nebo Edge.** Jen tam jde vybrat výstupní složku a zapisovat
do ní průběžně. Ostatní prohlížeče dávku vyrobí do paměti a nabídnou ke
stažení, což u velkých dávek nemusí stačit.

**Protokol čtěte.** Hodnoty, které ve zdrojových datech nejsou a stránka je
doplňuje, jsou v protokolu označené ve sloupci *Smyšlená*. Dávka, která jich
obsahuje hodně, se hodí k otestování importu, ne k ostré migraci — tytéž
údaje musí nakonec přijít od původce.

**Zabudovaná funkční místa nenesou jména zaměstnanců**, protože stránka je
veřejně dostupná. Po nahrání snapshotu z OrgAdminu se jména doplní jen ve
vašem prohlížeči.

## Validace proti schématu NSESSS

Krok 5 validuje hotovou dávku proti schématu týmž libxml2, jakým ji kontroluje
ICZ — přeloženým do WebAssembly (`vendor/`, [xmllint-wasm](https://github.com/vasilich6107/xmllint-wasm),
MIT, viz `vendor/COPYING`). Nativní XSD validaci prohlížeče nemají.

**Schéma samo v repozitáři není**: poslala ho ICZ a repozitář je veřejný.
Nahrává se v kroku 1 (`ermsAsynU.xsd` a `ermsTypes.xsd`) a pamatuje se
v prohlížeči. Dva kusy jsou naopak naše a jsou v `index.html` natvrdo:

- kořenové schéma pro prvek `UdalostiRequest`, protože `ermsAsynU.xsd` jeho
  deklaraci neobsahuje — ta je v souboru, který ICZ neposlala. Tvar je podle
  pokynu ICZ z 18. 12. (`Zdroj="iczmig" Cil="desues"`, bez atributu `Poradi`);
- náhrada za ISDS `dmBaseTypes.xsd`, ze kterého se používají jen typy `tIdDm`
  a `tIdDb`. Je definovaná volně, jen s minimální délkou 1, aby neprošel
  prázdný `dmID`. Nahraný originál má přednost.

Validuje se kopie bez base64 obsahu komponent — schéma u nich kontroluje jen
to, že jsou to base64, takže výsledek je stejný a vejde se do paměti i u velké
dávky (u testovaného spisu 1078 kB → 72 kB).

## Nepotvrzené hodnoty

Obsah komponent se zapisuje jako base64 přímo do XML — ICZ preferuje odkaz na
soubor na disku, ale z dodaného vzoru nejde vyčíst, do kterého tagu cesta
patří. Otevřený je také dotaz na hybridní formu dokumentu (`FormaDokumentu`
`H`) — zatím z našich dat vychází vždy `A`, nebo `E`.
