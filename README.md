# Spisová rozluka — transformace dávky

Nástroj pro přípravu migrační dávky spisové rozluky do spisové služby
eSpis G2 při vzniku Úřadu rozvoje území ČR k 1. 1. 2027.

**Spustit: https://uru-cr.github.io/rozluka/**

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
3. **Rozhodnutí** — věcná skupina a vlastník se podle pravidel ICZ volí po
   spisech. Přiřazení vlastníků je převodník, dá se uložit a u další dávky
   načíst.
4. **Zápis** — jeden XML na spis plus protokol o všech změnách.
5. **Kontrola** — hotová dávka se ověří proti podmínkám ICZ.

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

## Nepotvrzené hodnoty

Kód spisového plánu `SP2027_URU` je odhad; až ICZ sdělí, jak plán v eSpis G2
skutečně pojmenovala, je to jedna konstanta v `index.html`. Obsah komponent
se zapisuje jako base64 přímo do XML — ICZ preferuje odkaz na soubor na
disku, ale z dodaného vzoru nejde vyčíst, do kterého tagu cesta patří.
