/* Deník ostrých dávek.

   Sbírá o každé ostré dávce to, co se bude hodit při rozluce ze stavebních
   úřadů k 1. 1. 2028: velikost, počty a druhy vad, časy, verze dávky, vrácení
   od ICZ a pracnost. Společný pro verzi pro Ginis i Athenu — obě stránky jsou
   na stejné adrese a sdílejí úložiště prohlížeče, takže jsou MD, MPO i MMR
   v jednom přehledu.

   Zásady:
   - Nic se nesleduje samo. Dávku musí člověk označit za ostrou, aby se do
     čísel nepletly zkoušky.
   - Ukládají se jen počty a druhy vad. Žádná jména, čísla jednací, názvy
     souborů ani obsah; text nálezu se vždy převede na druh z pevného seznamu.
   - Deník nesmí ohrozit převod: stránky ho volají přes doDeniku(), které
     každou jeho chybu spolkne. Bez denik.js převod funguje dál. */

const Denik = (() => {
  const KLIC = "rozluka.denik.v1";
  const TYPY = {
    prijato: { n: "Dávka přijata od původce" },
    nacteni: { n: "Nahrána verze dávky", auto: true },
    prehled: { n: "Porovnání s přehledem spisů", auto: true },
    zapis: { n: "Zápis a kontrola výstupu", auto: true },
    vyzva: { n: "Výzva původci k opravě", pocet: "počet věcí k opravě" },
    oprava: { n: "Původce odpověděl nebo dodal opravu" },
    nastroj: { n: "Úprava nástroje kvůli dávce" },
    predano: { n: "Předáno ICZ" },
    vraceno: { n: "ICZ vrátila s vadami", pocet: "počet vad", pricina: true },
    import: { n: "Import do eSpisu potvrzen", pocet: "naimportovaných spisů" },
    poimport: { n: "Vada zjištěná po importu", pocet: "počet vad", pricina: true },
    prace: { n: "Odpracovaný čas" },
    poznamka: { n: "Poznámka" },
  };
  const PRICINY = ["data původce", "náš nástroj", "eSpis nebo ICZ", "nejasné zadání", "jiná"];
  const MIC = { my: "u nás", puvodce: "u původce", icz: "u ICZ" };

  let A = null;              // právě načtená dávka: { urad, verzeOtisk, cekaji, … }
  let otevrena = null;       // id dávky s rozbaleným detailem
  let hlaska = "";
  const nove = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ---------------------------------------------------------- úložiště */
  let pamet = { davky: [] }, uloziste = true;
  function nacti() {
    if (!uloziste) return pamet;
    try {
      const t = localStorage.getItem(KLIC);
      if (t) pamet = JSON.parse(t); else pamet = { davky: [] };
      if (!Array.isArray(pamet.davky)) pamet = { davky: [] };
    } catch (e) { /* poškozený zápis nepřepisovat, dokud nepřijde změna */ }
    return pamet;
  }
  /** Změna se vždy dělá nad čerstvě načteným stavem — nástroj bývá otevřený
      ve dvou panelech (Ginis a Athena) a ty by si deník jinak přepisovaly. */
  function zmen(f) {
    const d = nacti(); f(d); d.zmeneno = new Date().toISOString();
    try { localStorage.setItem(KLIC, JSON.stringify(d)); uloziste = true; }
    catch (e) { uloziste = false; }
    pamet = d; kresli();
  }
  const davka = (d, id) => d.davky.find(x => x.id === id);
  const serad = b => [...b.udalosti].sort((x, y) => x.kdy < y.kdy ? -1 : x.kdy > y.kdy ? 1 : 0);
  const uzavrena = b => b.udalosti.some(u => u.typ === "import");

  /* ------------------------------------------------------ druhy nálezů */
  const DRUHY = [
    [/chybí datum vyřízení|vyřízený dokument bez data/, "chybí datum vyřízení"],
    [/chybí datum vzniku/, "chybí datum vzniku"], [/chybí název/, "chybí název"],
    [/chybí číslo jednací/, "chybí číslo jednací"], [/chybí vlastník/, "chybí vlastník"],
    [/chybí věcná skupina/, "chybí věcná skupina"],
    [/předchází/, "vyřízení předchází doručení zásilky"],
    [/odkazovaná|není v souboru/, "odkazovaný soubor v dávce není"],
    [/nemá číslo popisné/, "adresa bez čísla popisného"],
    [/neobsahuje žádný dokument/, "spis bez dokumentů"],
    [/platné XML/, "neplatné XML"], [/má být jeden/, "v souboru není právě jeden spis"],
    [/starší než vznik/, "vyřízení je starší než vznik"],
    [/nelze provést/, "validace proti schématu neproběhla"],
    [/zástupn/, "zástupná adresa"], [/hlavní komponentu/, "víc hlavních komponent"],
    [/metatypem meta/, "komponenta s metatypem meta"],
    [/bez metatypu dorucenka/, "neoznačená doručenka"],
    [/bez způsobu manipulace/, "zásilka bez způsobu manipulace"],
    [/číselník služeb/, "zásilka mimo číselník služeb"],
    [/počet listů/, "počet listů u digitálního dokumentu"],
    [/časové zóny/, "datum bez časové zóny"], [/zatřídění/, "spis k ručnímu zatřídění"],
  ];
  function druhNalezu(t) {
    const s = /Element '(?:\{[^}]*\})?([\w.-]+)'/.exec(t);
    if (s) return `schéma: ${s[1]} — ` + (/facet|not a valid value/.test(t) ? "nepovolená hodnota"
      : /Missing child/.test(t) ? "chybí podřízený prvek"
        : /not expected/.test(t) ? "prvek na nesprávném místě" : "jiná chyba");
    const d = DRUHY.find(([re]) => re.test(t));
    return d ? d[1] : "jiný nález";
  }
  function spocti(seznam, kolik = () => 1) {
    const o = {};
    for (const x of seznam) { const k = druhNalezu(x.co ?? x); o[k] = (o[k] || 0) + kolik(x); }
    return o;
  }
  const soucet = o => Object.values(o || {}).reduce((n, x) => n + x, 0);

  /** Otisk poznává opakované načtení téže verze. Bere jména, velikosti a časy
      souborů, obsah nečte — u desítek GB by to trvalo déle než převod. */
  function otisk(soubory) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (const r of [...soubory].map(f => `${f.name}:${f.size}:${f.lastModified}`).sort())
      for (let i = 0; i < r.length; i++) {
        const c = r.charCodeAt(i);
        a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677);
      }
    return (a >>> 0).toString(16) + (b >>> 0).toString(16);
  }

  /* ----------------------------------------------- volání ze stránky */
  function novaDavka() { A = null; kresli(); }

  function nacteno(ms) {
    const soubory = [...S.soubory.values()];
    const dok = [...S.dokumenty.values()], sp = [...S.spisy.values()];
    const vlastnici = new Set(dok.map(d => d.vlastnik).filter(Boolean));
    const roky = dok.map(d => txt(d.prvek, "DatumCasVytvoreni").slice(0, 4)).filter(Boolean).sort();
    const stavy = {};
    for (const s of sp) { const k = txt(s.prvek, "StavSpisu") || "neuvedeno"; stavy[k] = (stavy[k] || 0) + 1; }
    A = {
      urad: S.puvodce || "MMR", otisk: otisk(soubory), cekaji: [], davka: null, verze: null,
      relace: nove(),
      ev: { id: nove(), kdy: new Date(Date.now() - ms).toISOString(), typ: "nacteni", d: {
        otisk: null, ms: Math.round(ms), nastroj: document.lastModified,
        souboru: soubory.length, bajtu: soubory.reduce((n, f) => n + f.size, 0),
        spisu: sp.length, dokumentu: dok.length, komponent: S.komponenty.size,
        vlastniku: vlastnici.size,
        vlastniciAutomaticky: S.predvyplneniVlastnici ? S.predvyplneniVlastnici.p : null,
        zatridenoAutomaticky: S.predvyplneno ? S.predvyplneno.z : null,
        zatriditRucne: S.predvyplneno ? S.predvyplneno.k : null,
        rokOd: roky[0] || "", rokDo: roky[roky.length - 1] || "", stavySpisu: stavy,
        puvodce: spocti(S.nalezyPuvodce || []),
        nase: spocti(S.nalezyMy || [], x => /^\d+$/.test(x.kde) ? +x.kde : 1),
      } },
    };
    A.ev.d.otisk = A.otisk;
    // Táž verze už v deníku je: naváže se bez ptaní a nic nového se nezapíše.
    for (const b of nacti().davky) {
      const i = b.udalosti.filter(u => u.typ === "nacteni").find(u => u.d.otisk === A.otisk);
      if (i && b.urad === A.urad) { A.davka = b.id; A.verze = i.verze; A.znovu = true; }
    }
    kresli();
  }

  function zaznam(ev) {
    if (!A) return;
    if (!A.davka) { A.cekaji.push(ev); return; }
    zmen(d => {
      const b = davka(d, A.davka);
      if (b && !uzavrena(b)) b.udalosti.push({ ...ev, verze: A.verze });
    });
  }
  function doplnZaznam(id, data) {
    if (!A) return;
    const c = A.cekaji.find(x => x.id === id);
    if (c) { Object.assign(c.d, data); return; }
    if (A.davka) zmen(d => {
      const u = (davka(d, A.davka) || { udalosti: [] }).udalosti.find(x => x.id === id);
      if (u) Object.assign(u.d, data);
    });
  }

  function prehled(v) {
    if (!A) return;
    const forma = {};
    for (const x of v.formy) {
      const k = `${FORMY[x.r.forma]} → ${FORMY[x.nastroj]}`; forma[k] = (forma[k] || 0) + 1;
    }
    const data = { relace: A.relace, radku: v.radku, sparovano: v.spisu,
      chybiVPrehledu: v.chybiVPrehledu.length, chybiVDavce: v.chybiVDavce.length,
      odlozeno: v.odlozene.length, potizi: v.potize.length, formaNesouhlasi: v.formy.length,
      forma, bezSouboru: v.bezSouboru.length };
    // Porovnání se překresluje po každém kliknutí; v deníku stačí poslední stav.
    const stary = A.cekaji.find(u => u.typ === "prehled")
      || (A.davka && (davka(nacti(), A.davka) || { udalosti: [] }).udalosti
        .find(u => u.typ === "prehled" && u.d.relace === A.relace));
    if (stary) {
      if (JSON.stringify(stary.d) !== JSON.stringify(data)) doplnZaznam(stary.id, data);
    } else zaznam({ id: nove(), kdy: new Date().toISOString(), typ: "prehled", d: data });
  }

  function zapsano(ms, prot) {
    if (!A) return;
    const zmeny = {};
    for (const r of prot) {
      const k = `${r[2]}: ${String(r[3]).split(" — ")[0].replace(/\d{4}-\d{2}-\d{2}/g, "").trim()}`;
      zmeny[k] = (zmeny[k] || 0) + 1;
    }
    A.zapis = nove();
    zaznam({ id: A.zapis, kdy: new Date().toISOString(), typ: "zapis", d: {
      ms: Math.round(ms), zmen: prot.length,
      smyslenych: prot.filter(r => r[6] === "ANO").length, zmeny } });
  }
  function zkontrolovano(ms, soubory, nalezy, schema) {
    if (!A || !A.zapis) return;
    doplnZaznam(A.zapis, { msKontroly: Math.round(ms), souboruVystupu: soubory.length,
      bajtuVystupu: soubory.reduce((n, f) => n + f.size, 0), schema: !!schema,
      vystup: spocti(nalezy) });
  }

  /* -------------------------------------------------------- souhrny */
  function souhrn(b) {
    const u = serad(b), nac = u.filter(x => x.typ === "nacteni"), konec = u.find(x => x.typ === "import");
    const od = nac.length ? new Date(nac[0].kdy) : null, doKdy = konec ? new Date(konec.kdy) : new Date();
    const cas = { my: 0, puvodce: 0, icz: 0 };
    let kdo = "my", t = od;
    if (od) for (const x of u) {
      const k = new Date(x.kdy);
      if (k < od || k > doKdy) continue;
      cas[kdo] += k - t; t = k;
      kdo = x.typ === "predano" ? "icz" : x.typ === "vyzva" ? "puvodce"
        : ["vraceno", "oprava", "nacteni"].includes(x.typ) ? "my" : kdo;
    }
    if (od && doKdy > t) cas[kdo] += doKdy - t;
    const suma = (typ, pole) => u.filter(x => x.typ === typ).reduce((n, x) => n + (+x.d[pole] || 0), 0);
    const p = nac[0], q = nac[nac.length - 1];
    const poslZapis = u.filter(x => x.typ === "zapis").pop();
    return { u, nac, konec, od, celkem: od ? doKdy - od : 0, cas, kdo, prvni: p, posledni: q, poslZapis,
      predani: u.filter(x => x.typ === "predano").length,
      vraceni: u.filter(x => x.typ === "vraceno").length, vadIcz: suma("vraceno", "pocet"),
      poImportu: suma("poimport", "pocet"), vyzev: u.filter(x => x.typ === "vyzva").length,
      uprav: u.filter(x => x.typ === "nastroj").length,
      hodin: u.reduce((n, x) => n + (+x.d.hodin || 0), 0),
      stav: konec ? "naimportováno" : MIC[kdo] };
  }

  /* ------------------------------------------------------ formátování */
  const cislo = (n, m = 0) => n == null || n === "" ? "—" : Number(n).toLocaleString("cs-CZ", { maximumFractionDigits: m });
  const objem = b => b >= 1e9 ? `${cislo(b / 1e9, 1)} GB` : `${cislo(b / 1e6, 1)} MB`;
  const kdyTxt = i => new Date(i).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
  function trvani(ms) {
    if (ms < 60000) return `${cislo(ms / 1000, ms < 10000 ? 1 : 0)} s`;
    const m = Math.round(ms / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
    return [d && `${d} d`, h && `${h} h`, !d && m % 60 && `${m % 60} min`].filter(Boolean).join(" ") || "0 min";
  }
  function popisUdalosti(x) {
    const d = x.d, c = [];
    if (x.typ === "nacteni") c.push(`${cislo(d.souboru)} souborů, ${objem(d.bajtu)}, ${cislo(d.spisu)} spisů, `
      + `${cislo(d.dokumentu)} dokumentů`, `vad pro původce: ${soucet(d.puvodce)}`, `načtení ${trvani(d.ms)}`);
    if (x.typ === "prehled") c.push(`spárováno ${d.sparovano} spisů`, `forma nesouhlasí: ${d.formaNesouhlasi}`,
      `dokumentů bez souboru: ${d.bezSouboru}`, `chybí v dávce ${d.chybiVDavce}, v přehledu ${d.chybiVPrehledu}`);
    if (x.typ === "zapis") {
      c.push(`${cislo(d.zmen)} změn, z toho ${cislo(d.smyslenych)} doplněných hodnot`, `zápis ${trvani(d.ms)}`);
      if (d.vystup) c.push(`kontrola ${trvani(d.msKontroly)}: ${soucet(d.vystup) || "žádný"} nález`
        + (d.schema ? "" : " (bez schématu)"));
    }
    if (d.pocet != null && TYPY[x.typ].pocet) c.push(`${TYPY[x.typ].pocet}: ${cislo(d.pocet)}`);
    if (d.pricina) c.push(`příčina: ${d.pricina}`);
    if (d.hodin) c.push(`${cislo(d.hodin, 2)} h práce`);
    if (d.text) c.push(d.text);
    return c.join(" · ");
  }

  /* ------------------------------------------------------- vykreslení */
  const styl = document.createElement("style");
  styl.textContent = `.dk{margin-left:30px;font-size:13px}.dk .obal-t{margin-left:0;overflow-x:auto}
.dk .t tr.vyb td{background:var(--ak-sl)}.dk .t td.r,.dk .t th.r{text-align:right;white-space:nowrap}
.dk form{display:flex;flex-wrap:wrap;gap:9px;align-items:end;margin:10px 0}
.dk label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--sl)}
.dk input,.dk select{padding:6px 9px;border:1px solid var(--li);border-radius:6px;background:var(--pl);color:var(--tx);font-size:13px}
.dk h3{margin:18px 0 4px;font-size:13.5px}.dk .mala{color:var(--sl);font-size:12.5px;margin:4px 0}
.dk .chybaTxt{color:var(--ch)}
#dkPanel{margin:14px 0 0 30px;padding:11px 14px;border:1px solid var(--ak);border-radius:7px;background:var(--ak-sl);font-size:13.5px}
#dkPanel .rada{margin:9px 0 0}`;
  document.head.append(styl);
  const panel = document.createElement("div"); panel.id = "dkPanel"; panel.hidden = true;
  el("s2").after(panel);
  const sekce = document.createElement("section"); sekce.className = "krok"; sekce.id = "k7";
  sekce.innerHTML = `<h2><span class="cis">7</span> Deník ostrých dávek</h2>
<p class="n">Časy, počty vad a postup oprav u ostrých dávek ze všech úřadů, jako podklad pro rozluku
ze stavebních úřadů. Ukládají se jen počty a druhy vad, žádná jména ani čísla jednací. Deník je jen
v tomto prohlížeči, proto si ho průběžně zálohujte.</p><div class="dk" id="dk"></div>
<input type="file" id="dkSoubor" accept=".json">`;
  el("k6").after(sekce);

  function kresliPanel() {
    panel.hidden = !A;
    if (!A) return;
    const b = A.davka && davka(nacti(), A.davka);
    if (b) {
      panel.innerHTML = uzavrena(b)
        ? `<strong>${esc(b.nazev)}</strong> má import potvrzený, do deníku se už nic samo nezapisuje.`
        : `Zapisuje se do deníku: <strong>${esc(b.nazev)}</strong>, verze ${A.verze}`
          + (A.znovu ? " (stejná verze jako dřív)" : "") + ".";
      return;
    }
    const otevrene = nacti().davky.filter(x => x.urad === A.urad && !uzavrena(x));
    panel.innerHTML = `<strong>Je tohle ostrá dávka?</strong> Zkoušky nechte bez označení, do deníku se nezapíšou.
      <div class="rada">${otevrene.map(x => `<button class="tl hlavni" data-verze="${x.id}">Další verze: ${esc(x.nazev)}</button>
        <button class="tl" data-stejna="${x.id}">Stejná verze, jen znovu načtená</button>`).join("")}
      <button class="tl${otevrene.length ? "" : " hlavni"}" id="dkNova">Ano, začít sledovat novou dávku</button></div>`;
    panel.querySelectorAll("[data-verze]").forEach(t => t.onclick = () => prirad(t.dataset.verze, true));
    panel.querySelectorAll("[data-stejna]").forEach(t => t.onclick = () => prirad(t.dataset.stejna, false));
    el("dkNova").onclick = () => prirad(null, true);
  }

  function prirad(id, novaVerze) {
    if (!A || A.davka) return;
    zmen(d => {
      let b = id && davka(d, id);
      if (!b) {
        const n = d.davky.filter(x => x.urad === A.urad).length + 1;
        b = { id: nove(), urad: A.urad, nazev: `${A.urad} – dávka ${n}`, udalosti: [] };
        d.davky.push(b);
      }
      const verze = b.udalosti.filter(u => u.typ === "nacteni").length;
      A.davka = b.id; A.verze = novaVerze ? verze + 1 : verze; otevrena = b.id;
      if (novaVerze) b.udalosti.push({ ...A.ev, verze: A.verze });
      for (const u of A.cekaji) b.udalosti.push({ ...u, verze: A.verze });
      A.cekaji = [];
    });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  /** Tabulka druh vady × verze dávky: z ní je vidět, co opravy vyřešily. */
  function tabulkaVad(nadpis, sloupce, bunky) {
    const druhy = [...new Set(bunky.flatMap(o => Object.keys(o || {})))]
      .sort((x, y) => Math.max(...bunky.map(o => (o || {})[y] || 0)) - Math.max(...bunky.map(o => (o || {})[x] || 0)));
    if (!druhy.length) return `<h3>${nadpis}</h3><p class="mala">žádné</p>`;
    return `<h3>${nadpis}</h3><div class="obal-t"><table class="t"><tr><th>Druh</th>`
      + sloupce.map(s => `<th class="r">${s}</th>`).join("") + "</tr>"
      + druhy.map(k => `<tr><td>${esc(k)}</td>` + bunky.map(o =>
        `<td class="r">${o ? cislo(o[k] || 0) : "—"}</td>`).join("") + "</tr>").join("") + "</table></div>";
  }

  function kresliDetail(b) {
    const s = souhrn(b), ver = s.nac.map(x => `verze ${x.verze}`);
    const zap = s.nac.map(x => { const z = s.u.filter(y => y.typ === "zapis" && y.verze === x.verze).pop(); return z ? z.d.vystup : null; });
    const nesedi = s.konec && s.konec.d.pocet != null && s.posledni && +s.konec.d.pocet !== s.posledni.d.spisu;
    return `<h3>${esc(b.nazev)}</h3>
<p class="mala">Od nahrání první verze ${s.konec ? "do potvrzení importu" : "zatím"}: <strong>${trvani(s.celkem)}</strong>
 — z toho ${Object.entries(MIC).map(([k, n]) => `${n} ${trvani(s.cas[k])}`).join(", ")}.
 Výzev původci: ${s.vyzev}, úprav nástroje: ${s.uprav}, předání ICZ: ${s.predani}, vad po importu: ${s.poImportu}.</p>
${nesedi ? `<p class="chybaTxt">Potvrzeno ${cislo(s.konec.d.pocet)} naimportovaných spisů, poslední verze jich ale měla ${cislo(s.posledni.d.spisu)}.</p>` : ""}
<form id="dkForm"><label>Co se stalo<select name="typ">${Object.entries(TYPY).filter(([k, t]) => !t.auto && !(k === "import" && s.konec))
  .map(([k, t]) => `<option value="${k}">${t.n}</option>`).join("")}</select></label>
<label>Kdy (prázdné = teď)<input type="datetime-local" name="kdy" max="9999-12-31T23:59"></label>
<label id="dkPocet"><span></span><input type="number" name="pocet" min="0" step="1" style="width:130px"></label>
<label id="dkPricina">Příčina<select name="pricina"><option value="">neurčeno</option>${PRICINY.map(p => `<option>${p}</option>`).join("")}</select></label>
<label>Hodin práce<input type="number" name="hodin" min="0" step="0.25" style="width:90px"></label>
<label style="flex:1;min-width:200px">Poznámka (bez jmen)<input name="text" maxlength="300"></label>
<button class="tl hlavni">Zapsat</button></form><p class="chybaTxt" id="dkChyba"></p>
<h3>Průběh</h3><div class="obal-t"><table class="t"><tr><th>Kdy</th><th>Událost</th><th>Verze</th><th>Podrobnosti</th><th></th></tr>
${s.u.map(x => `<tr><td style="white-space:nowrap">${kdyTxt(x.kdy)}</td><td>${TYPY[x.typ] ? TYPY[x.typ].n : esc(x.typ)}</td>
<td>${x.verze || ""}</td><td>${TYPY[x.typ] ? esc(popisUdalosti(x)) : ""}</td>
<td><button class="tlRadek" data-smaz="${x.id}">Smazat</button></td></tr>`).join("")}</table></div>
${tabulkaVad("Vady, které může opravit jen původce", ver, s.nac.map(x => x.d.puvodce))}
${tabulkaVad("Vady, které opravuje nástroj", ver, s.nac.map(x => x.d.nase))}
${tabulkaVad("Nálezy v hotovém výstupu (poslední zápis verze)", ver, zap)}
<div class="rada" style="margin:14px 0 0"><button class="tl" id="dkPrejm">Přejmenovat</button><button class="tl" id="dkSmazDavku">Smazat dávku z deníku</button></div>`;
  }

  /** Mazání na dvě kliknutí; dialog prohlížeče by zastavil běžící převod. */
  function dvakrat(t, f) {
    t.onclick = () => {
      if (t.dataset.jiste) return f();
      const p = t.textContent; t.dataset.jiste = 1; t.textContent = "Opravdu smazat?";
      setTimeout(() => { delete t.dataset.jiste; t.textContent = p; }, 4000);
    };
  }

  function kresli() {
    kresliPanel();
    const d = nacti(), box = el("dk"), b = otevrena && davka(d, otevrena);
    // Rozepsaný formulář nesmí zmizet, když převod na pozadí něco zapíše.
    const f0 = el("dkForm"), rozepsane = f0 && f0.dataset.davka === otevrena && f0.dataset.zmeneno
      ? Object.fromEntries(new FormData(f0)) : null;
    const nezalohovano = d.davky.length && (!d.zalohovano || d.zalohovano < d.zmeneno);
    box.innerHTML = (uloziste ? "" : '<p class="chybaTxt">Prohlížeč nedovolil deník uložit. Po zavření stránky zmizí, uložte si zálohu.</p>')
      + (hlaska ? `<p class="mala">${esc(hlaska)}</p>` : "")
      + (d.davky.length ? `<div class="obal-t"><table class="t"><tr><th>Dávka</th><th>Stav</th><th class="r">Celkem</th><th class="r">Verzí</th>
<th class="r">Spisů</th><th class="r">Objem</th><th class="r">Vady původce</th><th class="r">Vráceno ICZ</th><th class="r">Práce</th><th></th></tr>`
        + d.davky.map(x => { const s = souhrn(x), p = s.prvni, q = s.posledni;
          return `<tr class="${x.id === otevrena ? "vyb" : ""}"><td>${esc(x.nazev)}</td><td>${s.stav}</td><td class="r">${trvani(s.celkem)}</td>
<td class="r">${s.nac.length}</td><td class="r">${q ? cislo(q.d.spisu) : "—"}</td><td class="r">${q ? objem(q.d.bajtu) : "—"}</td>
<td class="r">${p ? soucet(p.d.puvodce) + (s.nac.length > 1 ? ` → ${soucet(q.d.puvodce)}` : "") : "—"}</td>
<td class="r">${s.vraceni}×${s.vadIcz ? ` (${s.vadIcz} vad)` : ""}</td><td class="r">${s.hodin ? cislo(s.hodin, 2) + " h" : "—"}</td>
<td><button class="tlRadek" data-otevri="${x.id}">${x.id === otevrena ? "Zavřít" : "Otevřít"}</button></td></tr>`; }).join("") + "</table></div>"
        : '<p class="mala">Zatím prázdný. Po nahrání ostré dávky v kroku 2 zvolte „Ano, začít sledovat novou dávku“.</p>')
      + `<div class="rada" style="margin:12px 0 0">${d.davky.length ? '<button class="tl" id="dkXlsx">Export do Excelu…</button><button class="tl" id="dkZaloha">Uložit zálohu…</button>' : ""}
<button class="tl" id="dkObnov">Načíst zálohu…</button></div>`
      + (d.davky.length ? `<p class="${nezalohovano ? "chybaTxt" : "mala"}">${d.zalohovano ? `Poslední záloha ${kdyTxt(d.zalohovano)}` : "Záloha zatím není"}${nezalohovano && d.zalohovano ? " — deník má novější změny." : "."}</p>` : "")
      + (b ? kresliDetail(b) : "");
    box.querySelectorAll("[data-otevri]").forEach(t => t.onclick = () => {
      otevrena = otevrena === t.dataset.otevri ? null : t.dataset.otevri; hlaska = ""; kresli(); });
    if (d.davky.length) { el("dkXlsx").onclick = exportXlsx; el("dkZaloha").onclick = zaloha; }
    el("dkObnov").onclick = () => el("dkSoubor").click();
    if (!b) return;
    const f = el("dkForm"); f.dataset.davka = b.id;
    const pole = () => {
      const t = TYPY[f.typ.value];
      el("dkPocet").hidden = !t.pocet; el("dkPocet").style.display = t.pocet ? "" : "none";
      el("dkPocet").firstElementChild.textContent = t.pocet || "";
      el("dkPricina").style.display = t.pricina ? "" : "none";
    };
    if (rozepsane) {
      for (const [k, h] of Object.entries(rozepsane)) if (f.elements[k]) f.elements[k].value = h;
      f.dataset.zmeneno = 1;
    }
    f.typ.onchange = pole; f.oninput = () => { f.dataset.zmeneno = 1; }; pole();
    f.onsubmit = e => { e.preventDefault(); zapisRucne(b.id, f); };
    box.querySelectorAll("[data-smaz]").forEach(t => dvakrat(t, () => zmen(dd => {
      const x = davka(dd, b.id); x.udalosti = x.udalosti.filter(u => u.id !== t.dataset.smaz); })));
    dvakrat(el("dkSmazDavku"), () => {
      otevrena = null; if (A && A.davka === b.id) { A.davka = null; A.znovu = false; }
      zmen(dd => { dd.davky = dd.davky.filter(x => x.id !== b.id); }); });
    el("dkPrejm").onclick = e => {
      const i = document.createElement("input"); i.value = b.nazev; i.maxLength = 60; e.target.replaceWith(i); i.focus();
      const hotovo = () => { const n = i.value.trim(); i.onblur = null; zmen(dd => { if (n) davka(dd, b.id).nazev = n; }); };
      i.onblur = hotovo; i.onkeydown = ev => { if (ev.key === "Enter") hotovo(); };
    };
  }

  function zapisRucne(id, f) {
    const typ = f.typ.value, t = TYPY[typ], kdy = f.kdy.value ? new Date(f.kdy.value) : new Date(), chyba = x => { el("dkChyba").textContent = x; };
    const s = souhrn(davka(nacti(), id));
    if (isNaN(kdy) || f.kdy.validity.badInput) return chyba("Datum a čas nejsou vyplněné celé.");
    if (kdy > Date.now() + 60000) return chyba("Čas je v budoucnosti.");
    // Pole zná jen minuty; událost ve stejné minutě jako nahrání není chyba.
    if (s.od && !["prijato", "prace", "poznamka"].includes(typ) && kdy < s.od) {
      if (s.od - kdy < 60000) kdy.setTime(+s.od + 1);
      else return chyba(`Čas je dřív než nahrání první verze (${kdyTxt(s.od)}).`);
    }
    if (typ === "prace" && !+f.hodin.value) return chyba("Doplňte počet hodin.");
    if (typ === "poznamka" && !f.text.value.trim()) return chyba("Doplňte text poznámky.");
    const d = {};
    if (t.pocet && f.pocet.value !== "") d.pocet = +f.pocet.value;
    if (t.pricina && f.pricina.value) d.pricina = f.pricina.value;
    if (+f.hodin.value) d.hodin = +f.hodin.value;
    if (f.text.value.trim()) d.text = f.text.value.trim();
    delete f.dataset.zmeneno;
    zmen(dd => davka(dd, id).udalosti.push({ id: nove(), kdy: kdy.toISOString(), typ, rucne: true,
      verze: s.nac.length || undefined, d }));
  }

  /* ------------------------------------------------- záloha a export */
  const den = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function zaloha() {
    stahni(`denik_davek_${den()}.json`, JSON.stringify({ format: KLIC, ...nacti() }, null, 1), "application/json");
    zmen(d => { d.zalohovano = new Date(Date.now() + 1000).toISOString(); });
  }
  el("dkSoubor").onchange = async e => {
    try {
      const n = JSON.parse(await e.target.files[0].text());
      if (n.format !== KLIC || !Array.isArray(n.davky)
        || !n.davky.every(b => b.id && b.nazev && Array.isArray(b.udalosti)
          && b.udalosti.every(u => u.id && u.typ && u.d && !isNaN(new Date(u.kdy))))) throw 0;
      let davek = 0, udalosti = 0;
      zmen(d => {
        for (const b of n.davky) {
          const m = davka(d, b.id);
          if (!m) { d.davky.push(b); davek++; udalosti += b.udalosti.length; continue; }
          for (const u of b.udalosti) if (!m.udalosti.some(x => x.id === u.id)) { m.udalosti.push(u); udalosti++; }
        }
        hlaska = `Ze zálohy přidáno: nových dávek ${davek}, záznamů ${udalosti}. Co v deníku už bylo, zůstalo beze změny.`;
      });
    } catch (x) { hlaska = "Soubor není záloha deníku."; kresli(); }
    e.target.value = "";
  };

  /** Xlsx bez knihovny: zip s nekomprimovanými XML. */
  function xlsx(listy) {
    const enc = new TextEncoder(), kusy = [], adresar = []; let pos = 0;
    const tab = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    const crc = b => { let c = ~0; for (const x of b) c = tab[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
    const cisla = (...p) => { const b = new Uint8Array(p.reduce((n, [, v]) => n + v, 0)), dv = new DataView(b.buffer); let o = 0;
      for (const [h, v] of p) { v === 2 ? dv.setUint16(o, h, true) : dv.setUint32(o, h, true); o += v; } return b; };
    const pridej = (jmeno, text) => {
      const n = enc.encode(jmeno), t = enc.encode(text), c = crc(t);
      const spol = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [c, 4], [t.length, 4], [t.length, 4], [n.length, 2], [0, 2]];
      adresar.push(cisla([0x02014b50, 4], [20, 2], ...spol, [0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]), n);
      const h = cisla([0x04034b50, 4], ...spol); kusy.push(h, n, t); pos += h.length + n.length + t.length;
    };
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006";
    const cista = s => esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""));
    const bunka = (v, hl) => v == null || v === "" ? "<c/>" : v instanceof Date
      ? `<c s="2"><v>${(v - v.getTimezoneOffset() * 60000) / 864e5 + 25569}</v></c>`
      : typeof v === "number" ? `<c><v>${v}</v></c>` : `<c t="inlineStr"${hl ? ' s="1"' : ""}><is><t xml:space="preserve">${cista(v)}</t></is></c>`;
    pridej("[Content_Types].xml", `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${listy.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
    pridej("_rels/.rels", `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    pridej("xl/workbook.xml", `${X}<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${listy.map((l, i) => `<sheet name="${cista(l.nazev)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
    pridej("xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="${P}/relationships">${listy.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId99" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
    pridej("xl/styles.xml", `${X}<styleSheet xmlns="${M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="22" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
    listy.forEach((l, i) => pridej(`xl/worksheets/sheet${i + 1}.xml`, `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${l.radky[0].map((h, k) => `<col min="${k + 1}" max="${k + 1}" width="${Math.min(60, Math.max(12, ...l.radky.map(r => r[k] instanceof Date ? 16 : String(r[k] ?? "").length + 2)))}" customWidth="1"/>`).join("")}</cols><sheetData>${l.radky.map((r, j) => `<row>${r.map(v => bunka(v, !j)).join("")}</row>`).join("")}</sheetData></worksheet>`));
    const d = adresar.reduce((n, x) => n + x.length, 0), n = adresar.length / 2;
    return new Blob([...kusy, ...adresar, cisla([0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [d, 4], [pos, 4], [0, 2])]);
  }

  function exportXlsx() {
    const h = ms => Math.round(ms / 36000) / 100, sek = ms => ms == null ? null : Math.round(ms / 100) / 10;
    const davky = [["Dávka", "Úřad", "Stav", "Nahrána první verze", "Import potvrzen", "Celkem hodin", "Hodin u nás", "Hodin u původce", "Hodin u ICZ",
      "Verzí dávky", "Souborů", "GB", "Spisů", "Dokumentů", "Komponent", "Vlastníků", "Nejstarší rok", "Nejnovější rok", "Spisů k ručnímu zatřídění",
      "Vady původce v první verzi", "Vady původce v poslední verzi", "Vady opravené nástrojem", "Změn v protokolu", "Doplněných hodnot", "Nálezů ve výstupu",
      "Forma nesouhlasí s přehledem", "Dokumentů bez souboru", "Výzev původci", "Úprav nástroje", "Předání ICZ", "Vrácení ICZ", "Vad od ICZ",
      "Vad po importu", "Naimportovaných spisů", "Hodin práce", "Načtení (s)", "Zápis (s)", "Kontrola (s)"]];
    const ud = [["Dávka", "Kdy", "Událost", "Verze", "Počet", "Příčina", "Hodin práce", "Podrobnosti"]];
    const na = [["Dávka", "Verze", "Zdroj", "Druh", "Počet"]];
    for (const b of nacti().davky) {
      const s = souhrn(b), p = s.prvni ? s.prvni.d : {}, q = s.posledni ? s.posledni.d : {}, z = s.poslZapis ? s.poslZapis.d : {};
      const pr = (s.u.filter(x => x.typ === "prehled").pop() || { d: {} }).d;
      davky.push([b.nazev, b.urad, s.stav, s.od, s.konec ? new Date(s.konec.kdy) : null, h(s.celkem), h(s.cas.my), h(s.cas.puvodce), h(s.cas.icz),
        s.nac.length, q.souboru, q.bajtu == null ? null : Math.round(q.bajtu / 1e6) / 1000, q.spisu, q.dokumentu, q.komponent, q.vlastniku, +q.rokOd || null, +q.rokDo || null, q.zatriditRucne,
        soucet(p.puvodce), soucet(q.puvodce), soucet(q.nase), z.zmen, z.smyslenych, z.vystup ? soucet(z.vystup) : null,
        pr.formaNesouhlasi, pr.bezSouboru, s.vyzev, s.uprav, s.predani, s.vraceni, s.vadIcz, s.poImportu, s.konec ? s.konec.d.pocet : null, s.hodin,
        sek(q.ms), sek(z.ms), sek(z.msKontroly)]);
      for (const x of s.u) {
        ud.push([b.nazev, new Date(x.kdy), TYPY[x.typ] ? TYPY[x.typ].n : x.typ, x.verze, x.d.pocet, x.d.pricina, x.d.hodin, TYPY[x.typ] ? popisUdalosti(x) : ""]);
        for (const [zdroj, o] of [["může opravit jen původce", x.d.puvodce], ["opravuje nástroj", x.d.nase], ["nález ve výstupu", x.d.vystup],
          ["změna v protokolu", x.d.zmeny], ["forma: přehled → zápis", x.d.forma], ["stav spisů", x.d.stavySpisu]])
          for (const [k, n] of Object.entries(o || {})) na.push([b.nazev, x.verze, zdroj, k, n]);
      }
    }
    stahni(`denik_davek_${den()}.xlsx`, xlsx([{ nazev: "Dávky", radky: davky }, { nazev: "Události", radky: ud }, { nazev: "Vady a změny", radky: na }]),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }

  addEventListener("storage", e => { if (e.key === KLIC) kresli(); });
  kresli();
  return { novaDavka, nacteno, prehled, zapsano, zkontrolovano };
})();
