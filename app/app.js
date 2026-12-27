/* Previsioni - logica dell'app.
 * Dalla v26.5 la barra ha Palinsesto (palinsesto.json: quote di Pinnacle e,
 * dalla v26.6, partite del passato con la stessa identica quota) e Value bet (valuebet.json: la prova sulla
 * carta), scritti da ~/archivio_quote/palinsesto.py. Le schermate sotto
 * (sistema in pausa dal 4/12/2026) restano raggiungibili dal loro indirizzo.
 * Legge app.json, prodotto ogni mezz'ora dal sistema sul server, e
 * valore.json, scritto da valore.py. Quattro schermate nella barra in
 * basso: Oggi (le giocate di valore da fare adesso), Partite (con la
 * pagina di ogni partita), Giocate (le proposte del modello e i
 * risultati esatti) e Risultati (la prova sulla carta e la verifica del
 * modello).
 */
(function () {
  "use strict";

  var VERSIONE_APP = "37.5";

  var stato = {
    dati: null,
    datiCaricati: false,       // il primo tentativo di scaricare app.json e' finito
    fuoriLinea: false,
    valore: null,              // valore.json: giocate di valore e prova sulla carta
    valoreCaricato: false,     // il primo tentativo di scaricarlo e' finito
    giorno: "tutti",           // partite: giorno scelto
    lega: "tutte",             // partite: campionato scelto
    golScheda: "totale",       // campionati con piu' gol: totale, pt, st
    scheda: "alta",            // giocate: alta, sistemi, miste, esatti
    risultati: "carta",        // risultati: carta o modello
    aperta: false,             // il modello: schedine concluse ieri
    oggiAperto: {},            // oggi: righe "in corso" e "chiuse" aperte
    mercati: {},               // pagina della partita: gruppi di mercati aperti
    grafico: null,             // risultati: i punti del grafico, per il dito
    notifiche: "sconosciuto",  // attive, spente, negate, installa, non-supportate
    pal: null,                 // palinsesto.json (v26.5): partite con Pinnacle e stessa quota nel passato (v26.6)
    palCaricato: false,
    vb: null,                  // valuebet.json (v26.5): giocate della prova sulla carta
    vbRis: null,               // v30.9: chiave della value bet con il modulo del risultato aperto
    vbMod: null,               // v31.5: id della value bet con il modulo di quota e sito aperto
    mov: null,                 // movimenti.json (v27.9): movimenti forti di Pinnacle prima del via
    pGiorno: null,             // palinsesto: giorno scelto (all'inizio il primo)
    pLega: "tutte",            // palinsesto: campionato scelto
    pMercato: "tutti",         // palinsesto (v27.5): mercato del filtro sulla probabilità
    pOrdine: "ora",            // palinsesto: "ora", "prob", dalla v28.4 anche "qbassa" e "qalta"
    pQmin: 0,                  // palinsesto (v28.4): quota minima e massima (gradini di Q_PASSI) e probabilità
    pQmax: 24,                 //   minima e massima in punti (al posto delle fasce fisse della v27.5)
    pPmin: 0,
    pPmax: 100,
    pPannello: false,          // palinsesto (v28.4): pannello dei filtri aperto
    pPref: false,              // palinsesto (v30.6): solo le partite preferite
    pEtich: false,             // palinsesto (v34.2): solo le partite con l'etichetta di almeno un filtro
    pEsito: "tutti",           // palinsesto (v28.7): esito scelto (1, X, Over, Gol...); pMercato può essere anche "k:ou_1.5"
    pSto: "[]",                // palinsesto (v30.2): criteri sullo storico, come testo JSON (così si confrontano e si salvano)
    pMaschili: 0,              // palinsesto (v35.4): 1 = senza femminili e coppe
    pQuote: "[]",              // palinsesto (v31.8): quote di un mercato qualsiasi ({k, nome, op, val}), come testo JSON
    qNuovo: { sel: "ou_2.5|Over 2,5", op: "max", val: 1.9 },
    stoModifica: null, qModifica: null, pCaricato: null,   // v32.9: criterio che si sta correggendo, filtro salvato caricato   // v31.8: il criterio sulla quota che si sta preparando
    stoNuovo: { chi: "cc", cosa: "o15", op: "min", val: 8, n: 10 },   // v30.2: il criterio che si sta preparando
    tog: {},                   // v28.4: sezioni aperte (pagina della partita, registri)
    andLinea: {},              // v28.4: linea di Under/Over scelta per il grafico
    and: null,                 // andamento.json (v28.4): quote di Pinnacle a ogni lettura, per i grafici
    andStato: null,
    sto: null,                 // storico.json (v30.0): storico delle squadre, si scarica alla prima pagina di partita
    stoStato: null,
    movReg: null,              // movimenti_registro.json (v28.4): i movimenti delle giornate passate
    movRegStato: null,
    pOra: "tutte",             // palinsesto (v28.2): fascia oraria
    pCerca: "",                // palinsesto (v28.3): ricerca per nome (squadra o campionato), su tutti i giorni
    palScorri: true,           // palinsesto (v28.3): all'apertura scorre fino alle partite in corso
    oggiScheda: "sicure"       // Oggi (v28.8): linguetta scelta
  };

  var schermo = document.getElementById("schermo");

  // ---------------------------------------------------------------
  //  utilita'
  // ---------------------------------------------------------------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pct(v, dec) {
    if (v == null || isNaN(v)) return "–";
    return (v * 100).toFixed(dec || 0).replace(".", ",") + "%";
  }
  function pctSegno(v, dec) {
    if (v == null || isNaN(v)) return "–";
    var s = Math.abs(v * 100).toFixed(dec == null ? 1 : dec).replace(".", ",");
    return (v > 0 ? "+" : v < 0 ? "−" : "") + s + "%";
  }
  // v24.2: le probabilita' piccolissime (Quota 1000) come "1 su 1.044"
  function probTesto(v) {
    if (v == null || isNaN(v) || v <= 0) return "–";
    if (v >= 0.01) return pct(v);
    return "1 su " + String(Math.round(1 / v)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }
  function quota(v, dec) {
    if (v == null || isNaN(v)) return "–";
    return Number(v).toFixed(dec == null ? 2 : dec);
  }
  function segno(v) {
    var n = Math.round(v * 100);
    return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
  }
  function euro(v, segnoSempre) {
    if (v == null || isNaN(v)) return "–";
    var s = Math.abs(v).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var pre = v < -0.004 ? "−" : (segnoSempre && v > 0.004 ? "+" : "");
    return pre + s + " €";
  }
  function euroTondo(v) {
    return Math.round(v) === v ? v + " €" : euro(v);
  }
  function data(iso) { return new Date(iso); }
  function chiaveGiorno(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
           "-" + String(d.getDate()).padStart(2, "0");
  }
  var GIORNI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
  var GIORNI_LUNGHI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
  var MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio",
              "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  function oraDi(d) {
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  function dataBreve(d) {
    return GIORNI[d.getDay()] + " " + String(d.getDate()).padStart(2, "0") + "/" +
           String(d.getMonth() + 1).padStart(2, "0");
  }
  function giornoCorto(d) { return d.getDate() + " " + MESI[d.getMonth()].slice(0, 3); }
  function daChiave(chiave) {
    var p = String(chiave).split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  // La giornata delle giocate va dalle 7 alle 7 del giorno dopo, come sul
  // server: le partite sudamericane della notte restano con la sera prima.
  function giornataDi(d) {
    return chiaveGiorno(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 7 ? 1 : 0)));
  }
  function ieri() { var d = daChiave(giornataDi(new Date())); d.setDate(d.getDate() - 1); return chiaveGiorno(d); }
  // l'ora di una partita, col giorno davanti se non e' oggi (quelle della notte)
  function oraConGiorno(d) {
    return (chiaveGiorno(d) !== chiaveGiorno(new Date()) ? GIORNI[d.getDay()].toLowerCase() + " " : "") + oraDi(d);
  }
  function relativo(chiave) {
    var oggi = new Date();
    var domani = new Date(); domani.setDate(oggi.getDate() + 1);
    if (chiave === chiaveGiorno(oggi)) return "Oggi";
    if (chiave === chiaveGiorno(domani)) return "Domani";
    return null;
  }
  function titoloGiorno(chiave) {
    var d = daChiave(chiave);
    var base = GIORNI_LUNGHI[d.getDay()] + " " + d.getDate() + " " + MESI[d.getMonth()];
    var r = relativo(chiave);
    return r ? r + " · " + base.toLowerCase() : base;
  }
  function nomeLega(campionato) {
    var parti = String(campionato || "").split(" - ");
    return { paese: parti.length > 1 ? parti[0] : "", nome: parti[parti.length - 1] };
  }
  // Bandierine: il paese arriva in inglese dall'API (es. "Czech-Republic").
  // Inghilterra, Scozia e Galles hanno bandiere proprie, diverse dal Regno Unito.
  var ISO = {
    "italy": "IT", "spain": "ES", "germany": "DE", "france": "FR", "netherlands": "NL",
    "portugal": "PT", "belgium": "BE", "turkey": "TR", "turkiye": "TR", "greece": "GR",
    "austria": "AT", "switzerland": "CH", "denmark": "DK", "sweden": "SE", "norway": "NO",
    "poland": "PL", "czech republic": "CZ", "czechia": "CZ", "croatia": "HR", "serbia": "RS",
    "romania": "RO", "bulgaria": "BG", "ukraine": "UA", "israel": "IL", "finland": "FI",
    "ireland": "IE", "northern ireland": "GB", "japan": "JP", "south korea": "KR",
    "korea republic": "KR", "china": "CN", "saudi arabia": "SA", "qatar": "QA",
    "united arab emirates": "AE", "brazil": "BR", "argentina": "AR", "colombia": "CO",
    "chile": "CL", "peru": "PE", "ecuador": "EC", "uruguay": "UY", "paraguay": "PY",
    "bolivia": "BO", "venezuela": "VE", "usa": "US", "united states": "US", "mexico": "MX",
    "canada": "CA", "hungary": "HU", "slovakia": "SK", "slovenia": "SI", "cyprus": "CY",
    "australia": "AU", "iceland": "IS", "russia": "RU", "egypt": "EG", "morocco": "MA",
    "india": "IN", "iran": "IR", "kazakhstan": "KZ", "belarus": "BY", "lithuania": "LT",
    "latvia": "LV", "estonia": "EE", "bosnia": "BA", "north macedonia": "MK", "albania": "AL",
    "georgia": "GE", "armenia": "AM", "azerbaijan": "AZ", "moldova": "MD", "montenegro": "ME",
    "costa rica": "CR", "wales": "#gbwls", "scotland": "#gbsct", "england": "#gbeng",
    // v28.2: paesi del palinsesto di Pinnacle
    "indonesia": "ID", "thailand": "TH", "uae": "AE", "tunisia": "TN", "uganda": "UG", "san marino": "SM",
    "chinese taipei": "TW", "taiwan": "TW", "lebanon": "LB", "botswana": "BW", "guatemala": "GT", "luxembourg": "LU",
    "uzbekistan": "UZ", "maldives": "MV", "south africa": "ZA", "algeria": "DZ", "egipt": "EG", "libya": "LY",
    "bosnia and herzegovina": "BA", "vietnam": "VN", "malaysia": "MY", "singapore": "SG", "jordan": "JO",
    "kuwait": "KW", "bahrain": "BH", "oman": "OM", "iraq": "IQ", "syria": "SY", "nigeria": "NG", "ghana": "GH",
    "kenya": "KE", "tanzania": "TZ", "zambia": "ZM", "zimbabwe": "ZW", "ethiopia": "ET", "rwanda": "RW",
    "senegal": "SN", "ivory coast": "CI", "cameroon": "CM", "angola": "AO", "honduras": "HN", "el salvador": "SV",
    "nicaragua": "NI", "panama": "PA", "jamaica": "JM", "trinidad and tobago": "TT", "dominican republic": "DO",
    "cuba": "CU", "haiti": "HT", "hong kong": "HK", "philippines": "PH", "myanmar": "MM", "cambodia": "KH",
    "nepal": "NP", "bangladesh": "BD", "pakistan": "PK", "mongolia": "MN", "kyrgyzstan": "KG",
    "tajikistan": "TJ", "turkmenistan": "TM", "new zealand": "NZ", "malta": "MT", "faroe islands": "FO",
    "andorra": "AD", "gibraltar": "GI", "korea": "KR"
  };
  // competizioni fra paesi diversi: il globo
  var MONDO = { "world": 1, "uefa": 1, "asia": 1, "europe": 1, "africa": 1, "conmebol": 1, "concacaf": 1,
                "international": 1, "south america": 1, "north america": 1 };
  function bandiera(paese) {
    var chiave = String(paese || "").toLowerCase().replace(/[-_]/g, " ").trim();
    if (MONDO[chiave]) return String.fromCodePoint(0x1F30D);
    var codice = ISO[chiave];
    if (!codice) return "";
    if (codice.charAt(0) === "#") {
      var punti = [0x1F3F4];
      codice.slice(1).split("").forEach(function (c) { punti.push(0xE0000 + c.charCodeAt(0)); });
      punti.push(0xE007F);
      return String.fromCodePoint.apply(null, punti);
    }
    return String.fromCodePoint(0x1F1E6 + codice.charCodeAt(0) - 65, 0x1F1E6 + codice.charCodeAt(1) - 65);
  }
  // la partita con la bandiera del paese davanti (Giocate e risultati
  // esatti dalla v19.8, Oggi e giocate di valore dalla v19.9); senza
  // campionato nei dati, solo il nome
  function conBandiera(e) {
    var b = e.campionato ? bandiera(nomeLega(e.campionato).paese) : "";
    return (b ? b + " " : "") + esc(e.partita);
  }
  function trovaPartita(id) {
    var lista = (stato.dati && stato.dati.partite) || [];
    for (var i = 0; i < lista.length; i++) if (String(lista[i].id) === String(id)) return lista[i];
    return null;
  }
  function contaGiocate(n) { return n === 1 ? "1 giocata" : n + " giocate"; }

  // ---------------------------------------------------------------
  //  pezzi grafici ricorrenti
  // ---------------------------------------------------------------
  var PERCORSI = {
    destra: '<path d="M9.5 6l6 6-6 6"></path>',
    sinistra: '<path d="M15 5l-7 7 7 7"></path>',
    giu: '<path d="M6 9.5l6 6 6-6"></path>',
    su: '<path d="M6 14.5l6-6 6 6"></path>',
    orologio: '<circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 2"></path>',
    info: '<circle cx="12" cy="12" r="9"></circle><path d="M12 11v5.5M12 7.9v.2"></path>',
    vinta: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>',
    persa: '<path d="M7 7l10 10M17 7L7 17"></path>',
    avviso: '<path d="M12 3l9.5 17h-19z"></path><path d="M12 10v4M12 17.5v.5"></path>',
    etichetta: '<path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2-8.8 8.8z"></path><circle cx="8.2" cy="8.2" r="1.3"></circle>'   // v34.2
  };
  function icona(nome, cls) {
    return '<svg class="ic' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + PERCORSI[nome] + "</svg>";
  }

  function testa(titolo, sotto, destra, grande) {
    return '<header class="testa' + (grande ? " grande" : "") + '"><div class="testa-riga"><div class="testa-testi">' +
           (grande ? '<div class="marchio">Previsioni</div>' : "") +
           '<h1 class="titolo">' + esc(titolo) + "</h1>" +
           (sotto ? '<div class="sottotitolo">' + sotto + "</div>" : "") + "</div>" +
           (destra || "") + "</div></header>";
  }
  function campana() {
    var attiva = stato.notifiche === "attive";
    return '<button class="campana' + (attiva ? " attiva" : "") + '" data-campana="1" aria-label="' +
      (attiva ? "Notifiche attive: tocca per disattivarle" : "Attiva le notifiche") + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15z"></path>' +
      '<path d="M10 20.5a2 2 0 0 0 4 0"></path></svg></button>';
  }
  function avvisoFuoriLinea() {
    return stato.fuoriLinea
      ? '<div class="fuori-linea">Sei senza rete: stai vedendo gli ultimi dati salvati.</div>' : "";
  }
  function senzaDati() {
    if (!stato.datiCaricati) return '<div class="caricamento">Caricamento…</div>';
    return '<div class="vuoto"><h3>Nessun dato</h3>Non riesco a scaricare le previsioni. Controlla la connessione e riprova.' +
           '<br><button data-ricarica="1">Riprova</button></div>';
  }
  // tre segmenti grigi: il piu' probabile chiaro, gli altri piu' scuri
  function barra3(p) {
    var v = [p["1"], p["X"], p["2"]];
    var ord = v.slice().sort(function (a, b) { return b - a; });
    return '<div class="barra3">' + v.map(function (x) {
      var cls = x === ord[0] ? "forte" : (x === ord[1] ? "medio" : "");
      return '<div class="' + cls + '" style="width:' + (x * 100).toFixed(1) + '%"></div>';
    }).join("") + "</div>";
  }
  function badge(formazioni) {
    if (formazioni === "ufficiale") return '<span class="badge uff">UFF</span>';
    if (formazioni === "probabile") return '<span class="badge">PROB</span>';
    return "";
  }
  // due esiti opposti con la barra: il piu' probabile in chiaro. Con le
  // quote giuste accanto quando le percentuali vengono dal mercato.
  // siA/siB (analisi dell'intervallo, v22.1): true se a partita finita e' uscito
  function coppia(nA, a, nB, b, conQuote, siA, siB) {
    var pari = Math.abs(a - b) < 0.02, vinceA = a >= b;
    function lato(nome, p, vince, si) {
      return '<span class="' + (vince && !pari ? "vince" : "") + (si ? " uscito" : "") + '">' + esc(nome) + " <b>" + pct(p) + "</b>" +
        (conQuote ? ' <span class="fioco">' + quota(1 / p) + "</span>" : "") + "</span>";
    }
    return '<div class="coppia"><div class="coppia-testi">' + lato(nA, a, vinceA, siA) + lato(nB, b, !vinceA, siB) + "</div>" +
      '<div class="barra2"><div class="' + (pari ? "pari" : (vinceA ? "forte" : "")) + '" style="width:' + (a * 100).toFixed(1) + '%"></div>' +
      '<div class="' + (pari ? "pari" : (!vinceA ? "forte" : "")) + '" style="width:' + (b * 100).toFixed(1) + '%"></div></div></div>';
  }
  // riquadri con percentuale e quota: il piu' probabile bordato di bianco
  function tessere(voci, conQuote) {
    var massimo = Math.max.apply(null, voci.map(function (x) { return x.p; }));
    return '<div class="griglia3">' + voci.map(function (x) {
      return '<div class="tessera piccola' + (x.p === massimo ? " primo" : "") + (x.si ? " uscito" : "") + '"' + (x.lungo ? ' title="' + esc(x.lungo) + '"' : "") + ">" +
        "<small>" + esc(x.n) + "</small><b>" + pct(x.p) + "</b>" +
        (conQuote ? '<span class="eq">' + quota(1 / x.p) + "</span>" : "") + "</div>";
    }).join("") + "</div>";
  }

  // ---------------------------------------------------------------
  //  GIOCATE DI VALORE (valore.json)
  // ---------------------------------------------------------------
  // In che momento e' una giocata di oggi: si puo' ancora fare, e' in
  // corso, o e' chiusa. Quelle nate all'intervallo si possono fare solo
  // durante la pausa, cioe' per un quarto d'ora.
  function momentoValore(r) {
    if (r.esito === "vinta" || r.esito === "persa" || r.esito === "annullata") return "chiuse";
    var ora = Date.now();
    if (r.intervallo) {
      var nata = r.registrata ? data(r.registrata).getTime() : 0;
      // v22.0: appena il server vede la partita ripresa, non si gioca piu'
      var an = r.fixture_id != null ? trovaAnalisi(r.fixture_id) : null;
      if (an && an.ripresa) return "corso";
      return ora - nata < 15 * 60000 ? "giocare" : "corso";
    }
    return data(r.data).getTime() > ora ? "giocare" : "corso";
  }
  function momentoSchedina(s) {
    if (s.esito === "vinta" || s.esito === "persa" || s.esito === "annullata") return "chiuse";
    return s.prima && data(s.prima).getTime() > Date.now() ? "giocare" : "corso";
  }
  function nomeValore(r) { return String(r.nome || "").replace(/ \(intervallo [^)]*\)$/, ""); }
  function libroValore(r) { return esc(r.book) + (r.commissione ? " exchange" : ""); }
  function puntata() { return (stato.valore && stato.valore.puntata) || 10; }
  function utileValore(r) {
    if (r.esito === "vinta") return (1 + (r.quota - 1) * (1 - (r.commissione || 0)) - 1) * puntata();
    if (r.esito === "persa") return -puntata();
    return 0;
  }
  function utileSchedina(s) {
    if (s.esito === "vinta") return (s.quota - 1) * puntata();
    if (s.esito === "persa") return -puntata();
    return 0;
  }
  function minutiPausa(r) {
    var resto = 15 - (Date.now() - data(r.registrata || 0).getTime()) / 60000;
    return Math.max(1, Math.ceil(resto));
  }
  function linkPartita(fid) {
    return fid != null && trovaPartita(fid) ? "#/partita/" + encodeURIComponent(fid) : null;
  }
  // prima quelle all'intervallo, che scadono; poi le altre
  // in ordine di individuazione, la prima trovata in alto (v20.3); a pari
  // ora prima la partita che comincia prima
  function ordineDaFare(a, b) {
    if (!!a.intervallo !== !!b.intervallo) return a.intervallo ? -1 : 1;
    var ta = a.registrata ? data(a.registrata).getTime() : 0, tb = b.registrata ? data(b.registrata).getTime() : 0;
    return (ta - tb) || (data(a.data) - data(b.data));
  }
  function daFareOggi() {
    var v = stato.valore;
    return ((v && v.oggi) || []).filter(function (r) { return momentoValore(r) === "giocare"; });
  }
  var FAMIGLIE_VALORE = [
    ["esito e doppia chance", "Esito e doppia chance"], ["Under/Over", "Under / Over"],
    ["Gol/NoGol", "Gol / NoGol"], ["primo e secondo tempo", "Primo e secondo tempo"],
    ["all'intervallo", "All'intervallo"]
  ];
  var VERDETTI_VALORE = {
    presto: ["Ancora presto", "Il verdetto arriva dopo {min} giocate confrontate con l'ultima quota di Pinnacle: ora sono {n}. Fino ad allora solo sulla carta."],
    vero: ["Il vantaggio è vero", "Le quote prese battono quelle finali di Pinnacle in modo dimostrato. Si può passare ai soldi veri: puntata fissa, solo alla quota minima o sopra."],
    no: ["Nessun vantaggio", "Le quote prese non battono quelle finali di Pinnacle: con questi bookmaker il metodo non funziona."],
    incerto: ["Non ancora chiaro", "I numeri non dicono ancora né sì né no: si continua sulla carta."]
  };
  function etichettaProva(v) {
    return v.prova && v.prova.giorno <= v.prova.di
      ? "Prova sulla carta · giorno " + v.prova.giorno + " di " + v.prova.di : "Prova sulla carta";
  }

  // una giocata da fare: partita, giocata e bookmaker a sinistra, quota
  // minima a destra. Quelle all'intervallo hanno in piu' il tempo che resta.
  // statistiche del primo tempo e confronto alla ripresa (v20.5)
  function rigaStatPt(st) {
    if (!st) return "";
    var pezzi = [];
    [["tiri", "Tiri"], ["porta", "in porta"], ["angoli", "angoli"], ["possesso", "possesso"], ["xg", "xG"]].forEach(function (n) {
      var x = st[n[0]];
      if (!x || x.length !== 2) return;
      var f = function (v) { return String(v).replace(".", ","); };
      pezzi.push(n[1] + " " + f(x[0]) + "–" + f(x[1]) + (n[0] === "possesso" ? "%" : ""));
    });
    return pezzi.length ? '<span class="val-stat">1° tempo: ' + esc(pezzi.join(" · ")) + "</span>" : "";
  }
  function testoRipresa(x) {
    if (!x) return "";
    if (!x.misurata) return "ripresa non misurabile";
    return "Bet365 alla ripresa " + quota(x.quota) + " (" + x.minuto + "')";
  }
  // il verdetto all'intervallo (v20.9): chi prevede meglio gli esiti, noi o Bet365
  function testoChiHaRagione(c) {
    if (!c) return "";
    if (!c.n) return "Chi ha ragione, noi o Bet365: ancora nessuna giocata misurata e chiusa. Il verdetto arriva dopo " + c.min_verdetto + ".";
    var base = "Chi ha ragione, noi o Bet365: su " + c.n + (c.n === 1 ? " giocata" : " giocate") + " vinte " + c.vinte +
      ", secondo noi " + String(c.attese_noi).replace(".", ",") + ", secondo Bet365 " + String(c.attese_bet365).replace(".", ",") + ".";
    if (c.verdetto === "vero") return base + " Le nostre probabilità sono più precise: il valore c'è.";
    if (c.verdetto === "no") return base + " Bet365 è più preciso di noi: il valore non c'è.";
    if (c.verdetto === "incerto") return base + " Non ancora chiaro.";
    return base + " Ancora presto: il verdetto arriva dopo " + c.min_verdetto + ".";
  }
  function cartaValore(r) {
    var href = linkPartita(r.fixture_id);
    var tag = href ? "a" : "div";
    var pausa = !!r.intervallo;
    var html = "<" + tag + ' class="val carta' + (pausa ? " pausa" : "") + '"' + (href ? ' href="' + href + '"' : "") + ">";
    if (pausa) {
      // la partita va sulla riga sotto, a tutta larghezza (v19.7): qui veniva tagliata
      html += '<div class="val-testa"><span class="tag-live">Intervallo ' + esc(r.intervallo) + "</span>" +
        '<span class="val-conto">' + icona("orologio") + "ancora " + minutiPausa(r) + " min</span></div>";
    }
    html += '<div class="val-corpo"><div class="val-sx">';
    html += '<div class="val-riga1">' + (pausa ? "" : '<b class="val-ora">' + oraConGiorno(data(r.data)) + "</b>") +
      '<span class="val-partita">' + conBandiera(r) + "</span></div>" + (pausa ? rigaStatPt(r.stat_pt) : "");
    html += '<span class="val-nome">' + esc(nomeValore(r)) + "</span>" +
      '<span class="val-libro">' + libroValore(r) + " " + quota(r.quota) + ' · <b class="lime">' + pctSegno(r.vantaggio, 0) + "</b></span>" +
      // quando e' stata proposta (v20.0): le quote dell'API possono avere qualche ora
      (r.registrata ? '<span class="val-proposta">proposta alle ' + oraConGiorno(data(r.registrata)) + "</span>" : "") + "</div>" +
      '<div class="val-dx"><span class="val-etich">Minima</span><b class="val-min">' + quota(r.minima) + "</b>" +
      '<span class="val-giusto">giusto ' + quota(r.giusta) + "</span></div>" +
      (href ? icona("destra", "freccia") : "") + "</div></" + tag + ">";
    return html;
  }

  function orarioVoce(v) {
    var oggi = (stato.valore && stato.valore.oggi) || [];
    for (var i = 0; i < oggi.length; i++) {
      if (oggi[i].partita === v.partita && oggi[i].nome === v.nome) return oraConGiorno(data(oggi[i].data));
    }
    return "";
  }
  function nomeSchedina(s) { return s.ora ? "Schedina delle " + String(s.ora).split(":")[0] : "Schedina del giorno"; }
  function cartaSchedina(s) {
    var html = '<article class="schedina carta">' +
      (s.ora ? '<div class="sch-titolo">' + nomeSchedina(s) + " · tutta su " + esc(s.book) + "</div>" : "");
    (s.voci || []).forEach(function (v) {
      var ora = orarioVoce(v);
      var fatto = v.esito === "vinta" ? icona("vinta", "turchese") : v.esito === "persa" ? icona("persa", "arancio") : "";
      html += '<div class="sch-voce"><div class="sch-sx"><b>' + esc(v.nome) + "</b><small>" + conBandiera(v) +
        (ora ? " · " + ora : "") + '</small></div><span class="sch-q">' + fatto + quota(v.quota) + "</span></div>";
    });
    var esito = s.esito === "vinta" ? "Vinta · " : s.esito === "persa" ? "Persa · " : "";
    return html + '<div class="sch-piede"><span>' + esito + "Esce " + Math.round(s.prob * 100) + " volte su 100 · vantaggio " +
      '<b class="lime">' + pctSegno(s.prob * s.quota - 1, 0) + '</b></span><span class="sch-tot"><small>quota</small><b>' +
      quota(s.quota) + "</b></span></div></article>";
  }

  // una riga compatta: in corso (con l'orario) o chiusa (con l'esito e i soldi)
  function rigaGiocata(r, chiusa, conData) {
    var segnoR, dx;
    if (chiusa) {
      segnoR = r.esito === "vinta" ? '<span class="tondo vinta">' + icona("vinta") + "</span>"
        : r.esito === "persa" ? '<span class="tondo persa">' + icona("persa") + "</span>"
        : '<span class="tondo nulla">–</span>';
      var u = utileValore(r);
      dx = '<div class="rg-dx"><b class="' + (u > 0 ? "turchese" : u < 0 ? "arancio" : "fioco") + '">' +
        (r.esito === "annullata" ? "annullata" : euro(u, true)) + "</b><small>quota " + quota(r.quota) + "</small></div>";
    } else {
      segnoR = '<span class="tondo attesa">' + icona("orologio") + "</span>";
      // quasi due ore dopo il calcio d'inizio la partita e' finita: il
      // risultato arriva al primo controllo del server (ogni 15 minuti)
      var finita = Date.now() - data(r.data).getTime() > 115 * 60000;
      dx = '<div class="rg-dx"><small>' + (finita ? "risultato in arrivo" : r.intervallo ? "dall'intervallo" : "dalle " + oraConGiorno(data(r.data))) + "</small></div>";
    }
    var sotto = conBandiera(r);
    if (chiusa) {
      if (r.risultato) sotto += " · finita " + esc(String(r.risultato).split(" ")[0]);
      if (conData) sotto += " · " + giornoCorto(data(r.data));
    } else {
      sotto += " · " + libroValore(r) + " " + quota(r.quota);
    }
    var rip = r.intervallo && r.ripresa ? "<small>" + esc(testoRipresa(r.ripresa)) + "</small>" : "";
    return '<div class="riga-giocata">' + segnoR + '<div class="rg-testi"><b>' + esc(nomeValore(r)) + "</b><small>" + sotto + "</small>" + rip + "</div>" + dx + "</div>";
  }
  function rigaSchedina(s, chiusa) {
    var segnoR, dx;
    if (chiusa) {
      segnoR = s.esito === "vinta" ? '<span class="tondo vinta">' + icona("vinta") + "</span>"
        : s.esito === "persa" ? '<span class="tondo persa">' + icona("persa") + "</span>" : '<span class="tondo nulla">–</span>';
      var u = utileSchedina(s);
      dx = '<div class="rg-dx"><b class="' + (u > 0 ? "turchese" : u < 0 ? "arancio" : "fioco") + '">' +
        (s.esito === "annullata" ? "annullata" : euro(u, true)) + "</b><small>quota " + quota(s.quota) + "</small></div>";
    } else {
      segnoR = '<span class="tondo attesa">' + icona("orologio") + "</span>";
      dx = '<div class="rg-dx"><small>quota ' + quota(s.quota) + "</small></div>";
    }
    var n = (s.voci || []).length;
    return '<div class="riga-giocata">' + segnoR + '<div class="rg-testi"><b>' + nomeSchedina(s) + "</b><small>" + n +
      (n === 1 ? " partita" : " partite") + " · " + esc(s.book) + "</small></div>" + dx + "</div>";
  }

  // ---------------------------------------------------------------
  //  OGGI
  // ---------------------------------------------------------------
  function riepilogoProva(v) {
    // dalla v19.5 valore.json separa le giocate prima della partita (che
    // contano per il verdetto) da quelle all'intervallo; col file vecchio, tutte
    var b = v.bilancio || {};
    var s = (b.prima || b.singole) || { n: 0 };
    var pz = b.prima && b.intervallo && b.intervallo.n ? b.intervallo.n : 0;
    var p = puntata(), num = "0,00 €", cls = "";
    if (s.n) {
      var u = s.utile * p;
      num = euro(u, true);
      cls = u > 0.004 ? "turchese" : u < -0.004 ? "arancio" : "";
    }
    var sotto = s.n
      ? contaGiocate(s.n).replace("giocata", "giocata chiusa").replace("giocate", "giocate chiuse") + " · " + s.vinte + (s.vinte === 1 ? " vinta" : " vinte") + " · " + euroTondo(p) + " a giocata"
      : "Ancora nessuna giocata chiusa · " + euroTondo(p) + " a giocata";
    if (b.prima) sotto = "Prima della partita: " + sotto.charAt(0).toLowerCase() + sotto.slice(1) +
      (pz ? " · più " + pz + " all'intervallo, a parte" : "");
    return '<a class="riepilogo carta" href="#/risultati"><div class="riep-testi"><span class="etichetta">' + etichettaProva(v) +
      '</span><span class="riep-num ' + cls + '">' + num + '</span><span class="riep-sotto">' + sotto + "</span></div>" +
      icona("destra", "freccia") + "</a>";
  }

  function notaOggi() {
    return '<p class="nota-info">' + icona("info") + "<span>Gioca solo se sul tuo sito trovi almeno la quota minima: le quote qui " +
      "possono essere vecchie di qualche ora. Le giocate all'intervallo sono nella sezione Live. " +
      "La giornata va dalle 7 alle 7: le partite della notte restano con la sera prima.</span></p>";
  }

  // ---------------------------------------------------------------
  //  LIVE (dalla v20.1): le giocate durante la partita, per ora quelle
  //  all'intervallo, che prima stavano in Oggi
  // ---------------------------------------------------------------
  function pausaDaGiocare() {
    var v = stato.valore;
    return ((v && v.oggi) || []).filter(function (r) { return r.intervallo && momentoValore(r) === "giocare"; });
  }
  function avvisoLive() {
    var n = pausaDaGiocare().length;
    if (!n) return "";
    return '<a class="riepilogo carta" href="#/live"><div class="riep-testi"><span class="etichetta">Live · all\'intervallo</span>' +
      '<span class="riep-sotto">' + contaGiocate(n) + " da fare adesso, prima che ricominci la partita</span></div>" +
      icona("destra", "freccia") + "</a>";
  }
  function riepilogoLive(v) {
    var pz = ((v.bilancio || {}).intervallo) || { n: 0 };
    var p = puntata(), num = "0,00 €", cls = "";
    if (pz.n) {
      var u = pz.utile * p;
      num = euro(u, true);
      cls = u > 0.004 ? "turchese" : u < -0.004 ? "arancio" : "";
    }
    var sotto = pz.n
      ? contaGiocate(pz.n).replace("giocata", "giocata chiusa").replace("giocate", "giocate chiuse") + " · " + pz.vinte +
        (pz.vinte === 1 ? " vinta" : " vinte") + " (attese " + String(pz.attese).replace(".", ",") + ") · " + euroTondo(p) + " a giocata"
      : "Ancora nessuna giocata all'intervallo chiusa · " + euroTondo(p) + " a giocata";
    var rp = (v.bilancio || {}).chi_ha_ragione;
    return '<a class="riepilogo carta" href="#/risultati"><div class="riep-testi"><span class="etichetta">All\'intervallo, sulla carta</span>' +
      '<span class="riep-num ' + cls + '">' + num + '</span><span class="riep-sotto">' + sotto + "</span>" +
      (rp ? '<span class="riep-sotto">' + esc(testoChiHaRagione(rp)) + "</span>" : "") + "</div>" +
      icona("destra", "freccia") + "</a>";
  }
  function notaLive() {
    return '<p class="nota-info">' + icona("info") + "<span>Le quote all'intervallo sono quelle live di Bet365, aggiornate di continuo: " +
      "gioca prima che ricominci la partita, e solo se sul tuo sito trovi almeno la quota minima. " +
      "Non contano per il verdetto della prova: all'intervallo non c'è una quota di Pinnacle con cui confrontarle.</span></p>";
  }
  function vistaLive(analisi) {
    var v = stato.valore;
    var html = testa("Live", "Le partite all'intervallo: cosa può succedere nel secondo tempo", campana()) + avvisoFuoriLinea() + '<div class="corpo">';
    if (!v) {
      if (!stato.valoreCaricato) return html + '<div class="caricamento">Caricamento…</div></div>';
      return html + '<div class="vuoto"><h3>Ancora nessun dato</h3>La pagina si riempie appena il server legge le partite all\'intervallo.</div></div>';
    }
    if (analisi) return html + corpoAnalisi(v) + "</div>";
    html += riepilogoLive(v);

    var lista = (v.oggi || []).filter(function (r) { return r.intervallo; });
    var gruppi = { giocare: [], corso: [], chiuse: [] };
    lista.forEach(function (r) { gruppi[momentoValore(r)].push(r); });
    gruppi.giocare.sort(ordineDaFare);

    html += '<section class="gruppo"><div class="gruppo-testa"><h2>Da giocare adesso</h2><span>' +
      contaGiocate(gruppi.giocare.length) + "</span></div>";
    if (!gruppi.giocare.length) {
      html += '<div class="vuoto piccolo">Adesso nessuna partita all\'intervallo con una quota di valore. Il server controlla ' +
        "le partite di oggi ogni 5 minuti e manda una notifica appena ne trova una.</div>";
    }
    gruppi.giocare.forEach(function (r) { html += cartaValore(r); });
    html += "</section>";

    var righe = "";
    var corso = gruppi.corso.slice().sort(function (a, b) { return data(a.data) - data(b.data); });
    if (corso.length) {
      righe += rigaApri("live-corso", "In corso", String(corso.length), corso.map(function (r) { return rigaGiocata(r, false); }).join(""));
    }
    var chiuse = gruppi.chiuse.slice().sort(function (a, b) { return data(b.data) - data(a.data); });
    var quando = "oggi";
    if (!chiuse.length) {
      quando = "ieri";
      var giornoPrima = ieri();
      // v21.4: valore.json ha tutte le giocate di ieri; col file vecchio le "ultime"
      chiuse = (v.ieri || v.ultime || []).filter(function (r) { return r.intervallo && r.esito && giornataDi(data(r.data)) === giornoPrima; });
    }
    if (chiuse.length) {
      var decise = chiuse.filter(function (r) { return r.esito !== "annullata"; });
      var vinte = decise.filter(function (r) { return r.esito === "vinta"; }).length, soldi = 0;
      chiuse.forEach(function (r) { soldi += utileValore(r); });
      var destra = vinte + " su " + decise.length + ' · <b class="' + (soldi > 0.004 ? "turchese" : soldi < -0.004 ? "arancio" : "") + '">' + euro(soldi, true) + "</b>";
      righe += rigaApri("live-chiuse", "Chiuse " + quando, destra, chiuse.map(function (r) { return rigaGiocata(r, true); }).join(""));
    }
    if (righe) html += '<div class="elenco-righe carta">' + righe + "</div>";
    return html + notaLive() + "</div>";
  }

  // ---------------------------------------------------------------
  //  ANALISI DELL'INTERVALLO (v21.5, pagina sua dalla v21.6)
  // ---------------------------------------------------------------
  // Per ogni partita all'intervallo cosa dice il calcolo sul secondo
  // tempo: si parte dai gol attesi di Pinnacle prima della partita e si
  // correggono col primo tempo (modello dell'intervallo). Solo
  // informazione per giocare da se': niente quote dei bookmaker, niente
  // "valore". Le probabilita' si calcolano qui, dai gol attesi.
  function poissonLista(l, n) {
    var out = [], t = Math.exp(-l);
    for (var k = 0; k <= n; k++) { out.push(t); t = t * l / (k + 1); }
    return out;
  }
  // v22.7: con i gol attesi stimati da noi (senza quote) i gol del secondo
  // tempo si trattano come incerti: media di piu' Poisson, con i fattori
  // che manda il server (incertezza_stima in valore.json)
  function poissonMisto(l, n, a) {
    var fattori = a && a.fonte_gol === "stima" && stato.valore && stato.valore.incertezza_stima;
    if (!fattori || !fattori.length) return poissonLista(l, n);
    var out = [];
    for (var k = 0; k <= n; k++) out.push(0);
    fattori.forEach(function (f) {
      poissonLista(l * f[0], n).forEach(function (x, k) { out[k] += f[1] * x; });
    });
    return out;
  }
  // tutte le probabilita' dell'analisi; null se mancano i dati
  function calcoloAnalisi(a) {
    var g = a.gol_2t || [], ht = String(a.ht || "").split("-").map(Number);
    if (g.length !== 2 || ht.length !== 2 || isNaN(ht[0]) || isNaN(ht[1])) return null;
    var N = 10, pa = poissonMisto(g[0], N, a), pb = poissonMisto(g[1], N, a);
    var hc = ht[0], hf = ht[1];
    var fin = /^\d+-\d+$/.test(a.finale || "") ? a.finale.split("-").map(Number) : null;
    var esito = fin ? [fin[0] - hc, fin[1] - hf] : null;      // gol del secondo tempo davvero
    var r = { ht: ht, fin: fin, esito: esito, celle: [] };
    for (var i = 0; i <= N; i++) for (var j = 0; j <= N; j++) r.celle.push({ i: i, j: j, p: pa[i] * pb[j] });
    // probabilita' di una condizione su (gol casa 2T, gol ospite 2T)
    r.prob = function (f) {
      var s = 0;
      r.celle.forEach(function (c) { if (f(c.i, c.j)) s += c.p; });
      return s;
    };
    // se e' successo davvero (solo a partita finita)
    r.si = function (f) { return esito ? !!f(esito[0], esito[1]) : null; };
    return r;
  }
  // una voce: nome, probabilita', e il segno se a partita finita e' uscita
  function voceA(r, nome, f) {
    var p = r.prob(f), si = r.si(f);
    return { n: nome + (si ? " ✓" : ""), p: Math.max(p, 0.0001), si: !!si };
  }
  function coppieA(r, elenco) {
    var v = [];
    elenco.forEach(function (x) {
      var p = r.prob(x[1]);
      if (p > 0.995 || p < 0.005) return;                // gia' deciso o quasi
      v.push(voceA(r, x[0], x[1]));
      v.push(voceA(r, x[2], function (i, j) { return !x[1](i, j); }));
    });
    return v;
  }
  function esattiA(r, quanti, finale) {
    var celle = r.celle.slice().sort(function (x, y) { return y.p - x.p; }).slice(0, quanti);
    // v22.2: a partita finita, il risultato uscito c'e' sempre, anche se meno probabile
    if (r.esito && !celle.some(function (c) { return c.i === r.esito[0] && c.j === r.esito[1]; })) {
      r.celle.forEach(function (c) { if (c.i === r.esito[0] && c.j === r.esito[1]) celle.push(c); });
    }
    return celle.map(function (c) {
      var nome = finale ? (r.ht[0] + c.i) + "-" + (r.ht[1] + c.j) : c.i + "-" + c.j;
      var si = r.esito ? r.esito[0] === c.i && r.esito[1] === c.j : false;
      return { n: nome + (si ? " ✓" : ""), p: c.p, si: si };
    });
  }
  function gruppiSecondoTempo(r, a) {
    var casa = a.casa || "Casa", fuori = a.fuori || "Ospite";
    return [
      { chiave: "an-st-esito", t: "Chi vince il secondo tempo", sotto: "Contano solo i gol del secondo tempo", gruppi: [
        { t: "Esito del secondo tempo", f: "tessere", v: [
          voceA(r, "1", function (i, j) { return i > j; }), voceA(r, "X", function (i, j) { return i === j; }),
          voceA(r, "2", function (i, j) { return i < j; }), voceA(r, "1X", function (i, j) { return i >= j; }),
          voceA(r, "12", function (i, j) { return i !== j; }), voceA(r, "X2", function (i, j) { return i <= j; })] }] },
      { chiave: "an-st-gol", t: "Gol nel secondo tempo", sotto: "Under/Over, Gol/NoGol, chi segna", gruppi: [
        { t: "Gol nel secondo tempo", f: "coppie", v: coppieA(r, [
          ["Over 0.5", function (i, j) { return i + j > 0; }, "Under 0.5"],
          ["Over 1.5", function (i, j) { return i + j > 1; }, "Under 1.5"],
          ["Over 2.5", function (i, j) { return i + j > 2; }, "Under 2.5"],
          ["Gol", function (i, j) { return i > 0 && j > 0; }, "NoGol"],
          [casa + " segna", function (i) { return i > 0; }, "Non segna"],
          [fuori + " segna", function (i, j) { return j > 0; }, "Non segna"]]) }] },
      { chiave: "an-st-quanti", t: "Quanti gol nel secondo tempo", sotto: "Nessuno, uno, due, tre o più", gruppi: [
        { t: "Quanti gol", f: "tessere", v: [
          voceA(r, "0", function (i, j) { return i + j === 0; }), voceA(r, "1", function (i, j) { return i + j === 1; }),
          voceA(r, "2", function (i, j) { return i + j === 2; }), voceA(r, "3 o più", function (i, j) { return i + j >= 3; })] }] },
      { chiave: "an-st-esatti", t: "Risultato esatto del secondo tempo", sotto: "I sei più probabili", senzaConta: true, gruppi: [
        { t: "Risultato esatto del secondo tempo", f: "tessere", v: esattiA(r, 6, false) }] }
    ];
  }
  // v22.2: a partita finita, sotto il titolo di ogni riga cosa e' uscito,
  // cosi' si vede anche a riga chiusa
  function nomiUsciti(gruppi) {
    var n = [];
    gruppi.forEach(function (g) { g.v.forEach(function (x) { if (x.si) n.push(String(x.n).replace(" ✓", "")); }); });
    return n;
  }
  function conUsciti(righe, r, testi) {
    if (!r.esito) return righe;
    righe.forEach(function (x) {
      var t = testi[x.chiave];
      if (t == null) {
        var n = nomiUsciti(x.gruppi);
        t = n.length ? n.join(", ") : "nessuno di questi";
      }
      x.sotto = "✓ " + t;
      x.senzaConta = true;
    });
    return righe;
  }
  function testiSecondoTempo(r) {
    if (!r.esito) return {};
    var i = r.esito[0], j = r.esito[1], tot = i + j;
    return {
      "an-st-esito": (i > j ? "1" : i === j ? "X" : "2") + " · secondo tempo " + i + "-" + j,
      "an-st-gol": "secondo tempo " + i + "-" + j + (tot === 1 ? ", 1 gol" : ", " + tot + " gol"),
      "an-st-quanti": tot === 1 ? "1 gol" : tot + " gol",
      "an-st-esatti": i + "-" + j
    };
  }
  function testiFinale(r) {
    if (!r.fin) return {};
    var tot = r.fin[0] + r.fin[1];
    return { "an-fin-gol": "finita " + r.fin[0] + "-" + r.fin[1] + ", " + tot + " gol", "an-fin-esatti": r.fin[0] + "-" + r.fin[1] };
  }
  function gruppiFinale(r) {
    var hc = r.ht[0], hf = r.ht[1];
    function fc(i) { return hc + i; }
    function ff(j) { return hf + j; }
    function tot(i, j) { return hc + hf + i + j; }
    var esiti = [["1", function (i, j) { return fc(i) > ff(j); }], ["X", function (i, j) { return fc(i) === ff(j); }],
                 ["2", function (i, j) { return fc(i) < ff(j); }]];
    var combo = [];
    esiti.forEach(function (e) {
      combo.push(voceA(r, e[0] + " + Over 2.5", function (i, j) { return e[1](i, j) && tot(i, j) > 2; }));
      combo.push(voceA(r, e[0] + " + Under 2.5", function (i, j) { return e[1](i, j) && tot(i, j) < 3; }));
      combo.push(voceA(r, e[0] + " + Gol", function (i, j) { return e[1](i, j) && fc(i) > 0 && ff(j) > 0; }));
      combo.push(voceA(r, e[0] + " + NoGol", function (i, j) { return e[1](i, j) && !(fc(i) > 0 && ff(j) > 0); }));
    });
    var multi = [[1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [3, 5], [4, 6]].map(function (m) {
      return voceA(r, "Multigol " + m[0] + "-" + m[1], function (i, j) { var t = tot(i, j); return t >= m[0] && t <= m[1]; });
    });
    var filtra = function (v) { return v.filter(function (x) { return x.p >= 0.005 && x.p <= 0.995; }); };
    return [
      { chiave: "an-fin-gol", t: "Under/Over e Gol della partita", sotto: "Contando anche i gol del primo tempo", gruppi: [
        { t: "Gol della partita", f: "coppie", v: coppieA(r, [
          ["Over 1.5", function (i, j) { return tot(i, j) > 1; }, "Under 1.5"],
          ["Over 2.5", function (i, j) { return tot(i, j) > 2; }, "Under 2.5"],
          ["Over 3.5", function (i, j) { return tot(i, j) > 3; }, "Under 3.5"],
          ["Over 4.5", function (i, j) { return tot(i, j) > 4; }, "Under 4.5"],
          ["Gol", function (i, j) { return fc(i) > 0 && ff(j) > 0; }, "NoGol"]]) }] },
      { chiave: "an-fin-esatti", t: "Risultato finale esatto", sotto: "I nove più probabili", senzaConta: true, gruppi: [
        { t: "Risultato finale esatto", f: "tessere", v: esattiA(r, 9, true) }] },
      { chiave: "an-fin-combo", t: "Combinazioni", sotto: "Esito con Under/Over 2.5 e con Gol/NoGol", gruppi: [
        { t: "Combinazioni", f: "tessere", v: filtra(combo) }] },
      { chiave: "an-fin-multi", t: "Multigol", sotto: "Gol totali della partita", gruppi: [
        { t: "Multigol", f: "tessere", v: filtra(multi) }] }
    ].map(function (x) {
      x.gruppi = x.gruppi.filter(function (g) { return g.v.length; });
      return x;
    }).filter(function (x) { return x.gruppi.length; });
  }
  function esitoFinaleA(r) {
    var hc = r.ht[0], hf = r.ht[1];
    var p = {
      "1": r.prob(function (i, j) { return hc + i > hf + j; }),
      "X": r.prob(function (i, j) { return hc + i === hf + j; }),
      "2": r.prob(function (i, j) { return hc + i < hf + j; })
    };
    var uscito = r.fin ? (r.fin[0] > r.fin[1] ? "1" : r.fin[0] === r.fin[1] ? "X" : "2") : null;
    return { p: p, uscito: uscito };
  }
  // la squadra quando all'intervallo era sotto, pari o avanti
  var STATI_REAZIONE = [["sotto", "Sotto all'intervallo"], ["pari", "Pari all'intervallo"], ["avanti", "Avanti all'intervallo"]];
  function righeReazione(nome, rz, adesso) {
    if (!rz || !rz.stati) return '<div class="an-reaz"><b>' + esc(nome) + '</b><span class="fioco">Ancora nessuna partita nello storico di questa stagione.</span></div>';
    var html = '<div class="an-reaz"><b>' + esc(nome) + '</b><span class="fioco">' + rz.partite + " partite in questa stagione</span>";
    STATI_REAZIONE.forEach(function (s) {
      var x = rz.stati[s[0]];
      var cls = s[0] === adesso ? " an-ora" : "";
      if (!x) { html += '<div class="an-reaz-riga' + cls + '"><span>' + s[1] + "</span><span class=\"fioco\">mai</span></div>"; return; }
      var f = function (v) { return v == null ? "–" : String(v.toFixed(1)).replace(".", ","); };
      html += '<div class="an-reaz-riga' + cls + '"><span>' + s[1] + " · " + x.n + (x.n === 1 ? " volta" : " volte") + "</span>" +
        "<span>finite: vinte " + x.v + ", pari " + x.x + ", perse " + x.p + "</span>" +
        "<span>nel 2° tempo gol fatti " + f(x.fatti) + (x.lega_fatti != null ? ' <i class="fioco">(campionato ' + f(x.lega_fatti) + ")</i>" : "") +
        ", subiti " + f(x.subiti) + (x.lega_subiti != null ? ' <i class="fioco">(' + f(x.lega_subiti) + ")</i>" : "") + "</span></div>";
    });
    return html + "</div>";
  }
  function trovaAnalisi(id) {
    var lista = (stato.valore && stato.valore.analisi) || [];
    for (var i = 0; i < lista.length; i++) if (String(lista[i].fixture_id) === String(id)) return lista[i];
    return null;
  }
  // ---------------------------------------------------------------
  //  le tre giocate dell'intervallo (v22.4): la piu' sicura (70-90%),
  //  un'equilibrata (50-70%) e una rischiosa (30-50%), scelte fra i
  //  mercati che i bookmaker offrono all'intervallo, con la quota giusta
  // ---------------------------------------------------------------
  var LIVELLI = [
    { k: "sicura", nome: "Più sicura", segno: "★", da: 0.70, a: 0.90 },
    { k: "equilibrata", nome: "Equilibrata", segno: "●", da: 0.50, a: 0.70 },
    { k: "rischiosa", nome: "Rischiosa", segno: "◆", da: 0.30, a: 0.50 }
  ];
  function candidateIntervallo(r, casa, fuori) {
    var hc = r.ht[0], hf = r.ht[1];
    function fc(i) { return hc + i; }
    function ff(j) { return hf + j; }
    var c = [
      [casa + " vince", function (i, j) { return fc(i) > ff(j); }],
      ["Pareggio", function (i, j) { return fc(i) === ff(j); }],
      [fuori + " vince", function (i, j) { return fc(i) < ff(j); }],
      [casa + " o pareggio (1X)", function (i, j) { return fc(i) >= ff(j); }],
      [fuori + " o pareggio (X2)", function (i, j) { return fc(i) <= ff(j); }],
      ["Non finisce pari (12)", function (i, j) { return fc(i) !== ff(j); }],
      [casa + " vince il 2° tempo", function (i, j) { return i > j; }],
      ["2° tempo in pareggio", function (i, j) { return i === j; }],
      [fuori + " vince il 2° tempo", function (i, j) { return i < j; }],
      ["Almeno un gol nel 2° tempo", function (i, j) { return i + j > 0; }],
      ["Almeno 2 gol nel 2° tempo", function (i, j) { return i + j > 1; }],
      ["Al massimo un gol nel 2° tempo", function (i, j) { return i + j < 2; }],
      [casa + " segna nel 2° tempo", function (i) { return i > 0; }],
      [fuori + " segna nel 2° tempo", function (i, j) { return j > 0; }],
      [casa + " non segna nel 2° tempo", function (i) { return i === 0; }],
      [fuori + " non segna nel 2° tempo", function (i, j) { return j === 0; }],
      ["Gol (segnano tutte e due)", function (i, j) { return fc(i) > 0 && ff(j) > 0; }],
      ["NoGol", function (i, j) { return !(fc(i) > 0 && ff(j) > 0); }]
    ];
    [1, 2, 3, 4, 5].forEach(function (k) {
      c.push(["Over " + k + ".5 finale", function (i, j) { return hc + hf + i + j > k; }]);
      c.push(["Under " + k + ".5 finale", function (i, j) { return hc + hf + i + j <= k; }]);
    });
    return c.map(function (x) { return { nome: x[0], p: r.prob(x[1]), si: r.si(x[1]) }; });
  }
  function consigliAnalisi(a, r) {
    var nomi = String(a.partita || "").split(" - ");
    var casa = a.casa || nomi[0] || "Casa", fuori = a.fuori || nomi[1] || "Ospite";
    var tutte = candidateIntervallo(r, casa, fuori);
    return LIVELLI.map(function (l) {
      var dentro = tutte.filter(function (x) { return x.p >= l.da && x.p < l.a; });
      if (!dentro.length) return null;
      // la piu' probabile della sua fascia
      var x = dentro.sort(function (u, v) { return v.p - u.p; })[0];
      return { livello: l, nome: x.nome, p: x.p, si: x.si };
    }).filter(function (x) { return x; });
  }
  function htmlConsigli(lista, grande) {
    if (!lista.length) return '<div class="vuoto piccolo">Nessuna giocata fra il 30% e il 90%: la partita è quasi decisa.</div>';
    return '<div class="an-consigli' + (grande ? " grande" : "") + '">' + lista.map(function (c) {
      var esito = c.si === true ? " an-si" : c.si === false ? " an-no" : "";
      return '<div class="an-cons lv-' + c.livello.k + esito + '"><span class="an-liv">' + c.livello.segno + " " + c.livello.nome +
        "</span><span class=\"an-nome\">" + esc(c.nome) + (c.si === true ? " ✓" : "") + "</span><b>" + pct(c.p) + "</b>" +
        '<span class="an-q">' + quota(1 / c.p) + "</span></div>";
    }).join("") + "</div>";
  }
  // quando riprende (circa): il server la vede in pausa entro 5 minuti
  // dall'inizio dell'intervallo, che dura un quarto d'ora
  function statoPausa(a) {
    if (a.finale && a.finale.indexOf("-") > 0) return "finita " + a.finale;
    if (a.ripresa) return "ripresa";
    if (!a.letta) return "";
    var t = data(a.letta).getTime() + 12 * 60000;
    return t > Date.now() ? "riprende verso le " + oraDi(new Date(t)) : "ripresa";
  }
  // il perche', in poche righe semplici
  function perche(a, r, casa, fuori) {
    var frasi = [];
    if (a.lc != null && a.lf != null) {
      var pc = poissonLista(a.lc, 10), pf = poissonLista(a.lf, 10), p1 = 0, p2 = 0;
      for (var i = 0; i <= 10; i++) for (var j = 0; j <= 10; j++) {
        if (i > j) p1 += pc[i] * pf[j];
        if (i < j) p2 += pc[i] * pf[j];
      }
      var fav = p1 >= p2 ? casa : fuori, pf2 = Math.max(p1, p2);
      frasi.push(Math.abs(p1 - p2) < 0.08 ? "Prima della partita era equilibrata."
        : "Prima della partita " + fav + " era " + (pf2 > 0.6 ? "nettamente " : "") + "favorito (" + pct(pf2) + " di vincere).");
    }
    var diff = r.ht[0] - r.ht[1], att = a.attesi_pt;
    var vivo = "";
    if (att && att.length === 2) {
      var sc = r.ht[0] + r.ht[1] - att[0] - att[1];
      vivo = sc >= 0.8 ? ", con più gol del previsto" : sc <= -0.8 ? ", con meno gol del previsto" : "";
    }
    frasi.push("All'intervallo " + (diff === 0 ? "è " + a.ht : (diff > 0 ? casa : fuori) + " è avanti " + (diff > 0 ? a.ht : r.ht[1] + "-" + r.ht[0])) + vivo + ".");
    var rz = a.reazioni || {}, sotto = diff > 0 ? fuori : diff < 0 ? casa : null;
    var rs = diff > 0 ? rz.fuori : diff < 0 ? rz.casa : null;
    var x = rs && rs.stati && rs.stati.sotto;
    if (sotto && x && x.n >= 2) {
      frasi.push(sotto + ", quando quest'anno era sotto all'intervallo: " + x.v + (x.v === 1 ? " vinta, " : " vinte, ") + x.x + " pari, " +
        x.p + (x.p === 1 ? " persa" : " perse") + " su " + x.n + ".");
    }
    var g = a.gol_2t || [0, 0];
    frasi.push("Il calcolo si aspetta " + quota(g[0] + g[1], 1).replace(".", ",") + " gol nel secondo tempo (" + casa + " " +
      quota(g[0], 1).replace(".", ",") + ", " + fuori + " " + quota(g[1], 1).replace(".", ",") + ").");
    return frasi.join(" ");
  }
  // una sezione a tendina della pagina della partita
  function tendine(parti) {
    var html = '<div class="carta lista-apri an-tendine">';
    parti.forEach(function (p) {
      var aperta = !!stato.mercati[p.chiave];
      html += '<button class="riga-apri" data-mercato="' + p.chiave + '" aria-expanded="' + aperta + '">' +
        '<span class="ra-testi"><span class="ra-t1">' + esc(p.t) + '</span><span class="ra-t2">' + esc(p.sotto) + "</span></span>" +
        icona(aperta ? "su" : "giu") + "</button>";
      if (aperta) html += '<div class="an-aperta">' + p.html + "</div>";
    });
    return html + "</div>";
  }

  function vistaAnalisi(id) {
    var a = trovaAnalisi(id);
    var indietro = '<a class="indietro" href="#/live">' + icona("sinistra") + "Live</a>";
    if (!a) return indietro + '<div class="vuoto"><h3>Partita non trovata</h3>Le analisi restano solo per la giornata.</div>';
    var r = calcoloAnalisi(a);
    var lega = nomeLega(a.campionato || "");
    var nomi = String(a.partita || "").split(" - ");
    var casa = a.casa || nomi[0] || "Casa", fuori = a.fuori || nomi[1] || "Ospite";
    var html = indietro + '<div class="eroe"><div class="riga"><span class="lega">' + bandiera(lega.paese) + " " + esc(lega.nome) +
      (lega.paese ? " · " + esc(lega.paese) : "") + '</span><span class="badge">' + (r && r.fin ? "FINITA " + esc(a.finale) : esc(statoPausa(a).toUpperCase() || "INTERVALLO " + a.ht)) +
      '</span></div><h1 class="nomi"><span class="nome">' + esc(casa) + '</span><span class="contro">' + esc(a.ht) +
      ' all\'intervallo</span><span class="nome">' + esc(fuori) + "</span></h1></div>";
    if (!r) return html + '<div class="vuoto">Per questa partita mancano i gol attesi: niente calcolo.</div>';

    // v22.4: in alto cosa giocare e perche'; sotto tutto il resto a tendina
    html += '<section class="blocco carta"><div class="blocco-testa"><h2>Cosa giocare</h2><span>' +
      (r.fin ? "a partita finita" : "con la quota giusta") + "</span></div>" + htmlConsigli(consigliAnalisi(a, r), true) +
      (a.fonte_gol === "stima" ? '<div class="nota-stima">Per questa partita non c\'erano quote prima del via: i gol attesi sono stimati da noi dallo storico della stagione, quindi le percentuali sono meno precise.</div>' : "") +
      '<p class="an-testo an-perche"><b>Perché.</b> ' + esc(perche(a, r, casa, fuori)) + "</p>" +
      '<p class="nota">La quota accanto è quella giusta secondo il calcolo: se il tuo sito paga di più, conviene; se paga meno, a lungo andare si perde.</p></section>';
    var corpo = html, parti = [];
    html = "";

    // 1. prima della partita
    if (a.lc != null && a.lf != null) {
      var pc = poissonLista(a.lc, 10), pf = poissonLista(a.lf, 10), pre = { "1": 0, "X": 0, "2": 0 }, o25 = 0, gg = 0;
      for (var i = 0; i <= 10; i++) for (var j = 0; j <= 10; j++) {
        var q = pc[i] * pf[j];
        pre[i > j ? "1" : i === j ? "X" : "2"] += q;
        if (i + j > 2) o25 += q;
        if (i > 0 && j > 0) gg += q;
      }
      var maxPre = Math.max(pre["1"], pre.X, pre["2"]);
      html += '<section class="blocco carta"><div class="blocco-testa"><h2>Prima della partita</h2><span>' +
        (a.fonte_gol === "stima" ? "stima nostra" : a.fonte_gol && a.fonte_gol !== "pinnacle" ? "media dei bookmaker" : "Pinnacle") + "</span></div>" +
        '<div class="griglia3">' + ["1", "X", "2"].map(function (k) {
          return '<div class="tessera' + (pre[k] === maxPre ? " primo" : "") + '"><small>' + k + "</small><b>" + pct(pre[k]) +
            '</b><span class="eq">' + quota(1 / pre[k]) + "</span></div>";
        }).join("") + "</div>" + coppia("Over 2.5", o25, "Under 2.5", 1 - o25, true) + coppia("Gol", gg, "NoGol", 1 - gg, true) +
        '<p class="nota">Gol attesi: ' + esc(casa) + " " + quota(a.lc) + " · " + esc(fuori) + " " + quota(a.lf) + ". " +
        (a.fonte_gol === "stima" ? "Nessuna quota per questa partita: gol attesi stimati da noi, da quanto le due squadre segnano e subiscono in questa stagione. Meno precisi delle quote."
          : a.fonte_gol && a.fonte_gol !== "pinnacle" ? "Pinnacle non quotava la partita: gol attesi dalla media dei bookmaker." : "Ricavati dalle quote di Pinnacle, senza margine.") + "</p></section>";
      parti.push({ chiave: "an-p-prima", t: "Prima della partita", sotto: a.fonte_gol === "stima" ? "Stima nostra, senza quote" : "Cosa diceva " + (a.fonte_gol && a.fonte_gol !== "pinnacle" ? "il mercato" : "Pinnacle"), html: html });
      html = "";
    }

    // 2. il primo tempo
    var att = a.attesi_pt, fatti = r.ht[0] + r.ht[1];
    html += '<section class="blocco carta"><div class="blocco-testa"><h2>Il primo tempo</h2><span>' + esc(a.ht) + "</span></div>";
    if (a.stat_pt) html += '<div class="an-statpt">' + rigaStatPt(a.stat_pt) + "</div>";
    if (att && att.length === 2) {
      var attesi = att[0] + att[1], scarto = fatti - attesi;
      html += '<p class="an-testo">Gol nel primo tempo: <b>' + fatti + "</b>, se ne aspettavano " + quota(attesi, 1).replace(".", ",") +
        " (" + esc(casa) + " " + quota(att[0], 1).replace(".", ",") + ", " + esc(fuori) + " " + quota(att[1], 1).replace(".", ",") + "): " +
        (scarto >= 0.8 ? "partita più viva del previsto, il calcolo alza un po' il ritmo del secondo tempo."
          : scarto <= -0.8 ? "partita più bloccata del previsto, il calcolo abbassa un po' il ritmo del secondo tempo."
          : "in linea con le attese.") + "</p>";
    }
    var diff = r.ht[0] - r.ht[1];
    html += '<p class="an-testo">' + (diff === 0 ? "In parità: di solito le due squadre continuano col loro passo."
      : esc(diff > 0 ? fuori : casa) + " è sotto" + (Math.abs(diff) > 1 ? " di " + Math.abs(diff) + " gol" : "") +
        ": in media chi è sotto spinge di più e chi è avanti si copre, e il calcolo ne tiene conto.") + "</p></section>";
    parti.push({ chiave: "an-p-pt", t: "Il primo tempo", sotto: "Statistiche e gol rispetto alle attese", html: html });
    html = "";

    // 3. come reagiscono le due squadre
    var rz = a.reazioni || {};
    html += '<section class="blocco carta"><div class="blocco-testa"><h2>Come reagiscono</h2><span>storico della stagione</span></div>' +
      righeReazione(casa, rz.casa, diff < 0 ? "sotto" : diff === 0 ? "pari" : "avanti") +
      righeReazione(fuori, rz.fuori, diff > 0 ? "sotto" : diff === 0 ? "pari" : "avanti") +
      '<p class="nota">In evidenza la situazione di adesso. Sono poche partite per squadra: è un\'indicazione, non entra nel calcolo ' +
      "finché non si dimostra che lo migliora.</p></section>";
    parti.push({ chiave: "an-p-reaz", t: "Come reagiscono le squadre", sotto: "Storico della stagione: sotto, pari, avanti", html: html });
    html = "";

    // 4. il secondo tempo
    var g = a.gol_2t, tot2 = Math.max(g[0] + g[1], 0.0001);
    var prossimo = [
      { n: casa, p: g[0] / tot2 * (1 - Math.exp(-tot2)), si: a.primo_2t === "casa" },
      { n: "Nessuno", p: Math.exp(-tot2), si: r.esito ? r.esito[0] + r.esito[1] === 0 : false },
      { n: fuori, p: g[1] / tot2 * (1 - Math.exp(-tot2)), si: a.primo_2t === "fuori" }];
    prossimo.forEach(function (x) { if (x.si) x.n += " ✓"; });
    html += '<section class="blocco carta"><div class="blocco-testa"><h2>Secondo tempo</h2><span>gol attesi ' + quota(g[0]) + " – " + quota(g[1]) + "</span></div>" +
      '<span class="sotto-t">Chi segna il prossimo gol</span>' + tessere(prossimo, true) + "</section>";
    html += '<section class="blocco elenco">' + listaApri(conUsciti(gruppiSecondoTempo(r, { casa: casa, fuori: fuori }), r, testiSecondoTempo(r)), true) + "</section>";
    parti.push({ chiave: "an-p-st", t: "Secondo tempo: tutti gli esiti", sotto: "Prossimo gol, esito, gol, risultato esatto", html: html });
    html = "";

    // 5. il risultato finale
    var e = esitoFinaleA(r), maxE = Math.max(e.p["1"], e.p.X, e.p["2"]);
    var dc = { "1X": e.p["1"] + e.p.X, "12": e.p["1"] + e.p["2"], "X2": e.p.X + e.p["2"] };
    html += '<section class="blocco carta"><div class="blocco-testa"><h2>Risultato finale</h2><span>con il ' + esc(a.ht) + " di adesso</span></div>" +
      '<div class="griglia3">' + ["1", "X", "2"].map(function (k) {
        return '<div class="tessera' + (e.p[k] === maxE ? " primo" : "") + (e.uscito === k ? " uscito" : "") + '"><small>' + k + (e.uscito === k ? " ✓" : "") + "</small><b>" + pct(e.p[k]) +
          '</b><span class="eq">' + quota(1 / Math.max(e.p[k], 0.0001)) + "</span></div>";
      }).join("") + "</div>" + barra3(e.p) +
      '<div class="doppie">' + ["1X", "12", "X2"].map(function (k) {
        var si = e.uscito && k.indexOf(e.uscito) >= 0;
        return "<div" + (si ? ' class="uscito"' : "") + "><small>" + k + (si ? " ✓" : "") + "</small><b>" + pct(dc[k]) + '</b><span class="eq">' + quota(1 / Math.max(dc[k], 0.0001)) + "</span></div>";
      }).join("") + "</div></section>";
    html += '<section class="blocco elenco">' + listaApri(conUsciti(gruppiFinale(r), r, testiFinale(r)), true) + "</section>";
    parti.push({ chiave: "an-p-fin", t: "Risultato finale: tutti gli esiti", sotto: "Esito, Under/Over, esatti, combinazioni", html: html });

    return corpo + '<section class="blocco elenco"><h2>L\'analisi della partita</h2>' + tendine(parti) + "</section>" + '<p class="nota-piccola centro">Accanto a ogni percentuale la quota giusta: se il tuo bookmaker paga di più, ti paga più del dovuto. ' +
      "Il calcolo parte dai gol attesi prima della partita e li corregge con il primo tempo (" +
      (a.modello === "statistiche" ? "punteggio, ritmo e statistiche: tiri, tiri in porta, angoli" : "punteggio e ritmo") + ")." +
      (r.fin ? " ✓ = è uscito." : "") + "</p>";
  }
  // la scheda di una partita nell'elenco: si tocca per aprire l'analisi
  // la scheda di una partita nell'elenco (v22.4): le tre giocate; si tocca per l'analisi
  function cartaAnalisi(a) {
    var r = calcoloAnalisi(a);
    var html = '<a class="carta an-carta" href="#/live/analisi/' + encodeURIComponent(a.fixture_id) + '"><div class="an-testa"><span class="an-partita">' +
      conBandiera(a) + "</span>" + '<span class="an-ris"><b>' + esc(a.ht) + "</b> all'intervallo · " + esc(statoPausa(a)) + "</span></div>";
    html += r ? htmlConsigli(consigliAnalisi(a, r), false) : '<div class="vuoto piccolo">Mancano i gol attesi: niente calcolo.</div>';
    if (a.fonte_gol === "stima") html += '<div class="nota-stima">Senza quote prima della partita: percentuali stimate da noi, meno precise.</div>';
    return html + '<span class="an-apri">Analisi completa' + icona("destra") + "</span></a>";
  }
  function corpoAnalisi(v) {
    var lista = v.analisi;
    var html = '<p class="an-spiega">Le partite di oggi arrivate all\'intervallo. Per ognuna, cosa dice il calcolo sul secondo tempo e ' +
      "sul risultato finale, partendo da quello che diceva Pinnacle prima della partita. Accanto a ogni esito la quota giusta: " +
      "se il tuo bookmaker paga di più, ti paga più del dovuto.</p>";
    if (!lista) return html + '<div class="vuoto piccolo">L\'analisi arriva con il prossimo aggiornamento del server.</div>';
    if (!lista.length) return html + '<div class="vuoto piccolo">Oggi ancora nessuna partita all\'intervallo. Il server le controlla ogni 5 minuti.</div>';
    var adesso = Date.now(), recenti = [], prima = [];
    lista.forEach(function (a) {
      // v22.0: in pausa finche' il server non la vede ripresa (e comunque al massimo 25 minuti)
      (!a.ripresa && a.letta && adesso - data(a.letta) < 25 * 60000 ? recenti : prima).push(a);
    });
    html += '<section class="gruppo"><div class="gruppo-testa"><h2>All\'intervallo adesso</h2><span>' +
      (recenti.length === 1 ? "1 partita" : recenti.length + " partite") + "</span></div>";
    if (!recenti.length) html += '<div class="vuoto piccolo">In questo momento nessuna partita è all\'intervallo.</div>';
    recenti.forEach(function (a) { html += cartaAnalisi(a); });
    html += "</section>";
    if (prima.length) {
      html += '<div class="elenco-righe carta">' + rigaApri("live-analisi", "Analizzate prima, oggi", String(prima.length),
        '<div class="an-dentro">' + prima.map(cartaAnalisi).join("") + "</div>") + "</div>";
    }
    return html;
  }
  // le partite all'intervallo in questo momento (pallino su Live)
  function inPausaAdesso() {
    var lista = (stato.valore && stato.valore.analisi) || [], adesso = Date.now();
    return lista.filter(function (a) { return !a.ripresa && a.letta && adesso - data(a.letta) < 25 * 60000; });
  }
  function segmentiLive(quale) {
    return '<div class="segmenti">' +
      '<a class="segmento' + (quale === "vantaggio" ? " attivo" : "") + '" href="#/live"' + (quale === "vantaggio" ? ' aria-current="page"' : "") + ">Vantaggio all'intervallo</a>" +
      '<a class="segmento' + (quale === "analisi" ? " attivo" : "") + '" href="#/live/analisi"' + (quale === "analisi" ? ' aria-current="page"' : "") + ">Analisi intervallo</a></div>";
  }

  function rigaApri(chiave, titolo, destra, dentro) {
    var aperta = !!stato.oggiAperto[chiave];
    return '<button class="riga-apri" data-apri-oggi="' + chiave + '" aria-expanded="' + aperta + '">' +
      '<span class="ra-t1">' + titolo + '</span><span class="ra-dx">' + destra + icona(aperta ? "su" : "giu") + "</span></button>" +
      (aperta ? '<div class="righe-dentro">' + dentro + "</div>" : "");
  }

  function vistaOggi() {
    var v = stato.valore;
    // fino alle 7 del mattino la pagina resta sulla giornata di ieri sera
    var adesso = new Date(), chiaveOggi = giornataDi(adesso), oggi = daChiave(chiaveOggi);
    var sotto = GIORNI_LUNGHI[oggi.getDay()] + " " + oggi.getDate() + " " + MESI[oggi.getMonth()];
    if (v && v.generato) {
      var dg = data(v.generato);
      sotto += " · " + (giornataDi(dg) === chiaveOggi ? "aggiornato alle " + oraDi(dg)
        : "ultimo aggiornamento " + dataBreve(dg) + " " + oraDi(dg));
    }
    var html = testa("Oggi", sotto, campana(), true) + avvisoFuoriLinea() + '<div class="corpo">';
    if (!v) {
      if (!stato.valoreCaricato) return html + '<div class="caricamento">Caricamento…</div></div>';
      return html + '<div class="vuoto"><h3>Ancora nessun dato</h3>La pagina si riempie appena valore.py gira sul server.</div>' + notaOggi() + "</div>";
    }

    html += avvisoLive() + riepilogoProva(v);

    // le giocate all'intervallo stanno in Live (v20.1)
    var lista = (v.oggi || []).filter(function (r) { return !r.intervallo; });
    var gruppi = { giocare: [], corso: [], chiuse: [] };
    lista.forEach(function (r) { gruppi[momentoValore(r)].push(r); });
    gruppi.giocare.sort(ordineDaFare);
    // dalla v20.6 due schedine al giorno (delle 9 e delle 15); col file vecchio una
    var sched = v.schedine || (v.schedina ? [v.schedina] : []);
    var sGiocare = sched.filter(function (x) { return momentoSchedina(x) === "giocare"; });
    var sCorso = sched.filter(function (x) { return momentoSchedina(x) === "corso"; });
    var sChiuse = sched.filter(function (x) { return momentoSchedina(x) === "chiuse"; });

    html += '<section class="gruppo"><div class="gruppo-testa"><h2>Da giocare adesso</h2><span>' +
      contaGiocate(gruppi.giocare.length) + "</span></div>";
    if (!gruppi.giocare.length) {
      html += '<div class="vuoto piccolo">' + (lista.length
        ? "Adesso niente da giocare: le giocate di oggi sono già partite."
        : "Per ora nessun bookmaker paga più del giusto: oggi si salta. Il server ricontrolla ogni ora; quelle all'intervallo sono in Live.") + "</div>";
    }
    gruppi.giocare.forEach(function (r) { html += cartaValore(r); });
    html += "</section>";

    if (sGiocare.length) {
      html += '<section class="gruppo"><div class="gruppo-testa"><h2>' + (sGiocare.length > 1 ? "Schedine del giorno" : "Schedina del giorno") +
        "</h2><span>" + (sGiocare.length > 1 ? sGiocare.length + " schedine" : "tutta su " + esc(sGiocare[0].book)) + "</span></div>" +
        sGiocare.map(cartaSchedina).join("") + "</section>";
    }

    // in corso e chiuse: due righe che si aprono, cosi' la pagina resta corta
    var righe = "";
    var corso = gruppi.corso.slice().sort(function (a, b) { return data(a.data) - data(b.data); });
    var nCorso = corso.length + sCorso.length;
    if (nCorso) {
      var dentro = corso.map(function (r) { return rigaGiocata(r, false); }).join("") +
        sCorso.map(function (x) { return rigaSchedina(x, false); }).join("");
      righe += rigaApri("corso", "In corso", String(nCorso), dentro);
    }
    var chiuse = gruppi.chiuse.slice().sort(function (a, b) { return data(b.data) - data(a.data); });
    var quando = "oggi";
    if (!chiuse.length && !sChiuse.length) {
      quando = "ieri";
      var giornoPrima = ieri();
      chiuse = (v.ieri || v.ultime || []).filter(function (r) { return !r.intervallo && r.esito && giornataDi(data(r.data)) === giornoPrima; });
    }
    if (chiuse.length || sChiuse.length) {
      var decise = chiuse.filter(function (r) { return r.esito !== "annullata"; });
      var vinte = decise.filter(function (r) { return r.esito === "vinta"; }).length;
      var totale = decise.length, soldi = 0;
      chiuse.forEach(function (r) { soldi += utileValore(r); });
      sChiuse.forEach(function (x) {
        if (x.esito === "annullata") return;
        totale += 1; vinte += x.esito === "vinta" ? 1 : 0; soldi += utileSchedina(x);
      });
      var destra = vinte + " su " + totale + ' · <b class="' + (soldi > 0.004 ? "turchese" : soldi < -0.004 ? "arancio" : "") + '">' + euro(soldi, true) + "</b>";
      var dentroC = chiuse.map(function (r) { return rigaGiocata(r, true); }).join("") +
        sChiuse.map(function (x) { return rigaSchedina(x, true); }).join("");
      righe += rigaApri("chiuse", "Chiuse " + quando, destra, dentroC);
    }
    if (righe) html += '<div class="elenco-righe carta">' + righe + "</div>";

    return html + notaOggi() + "</div>";
  }

  // ---------------------------------------------------------------
  //  PARTITE
  // ---------------------------------------------------------------
  function vistaPartite() {
    var tutte = stato.dati.partite || [];

    // giorni presenti, in ordine
    var giorni = [];
    tutte.forEach(function (m) {
      var k = chiaveGiorno(data(m.data));
      if (giorni.indexOf(k) < 0) giorni.push(k);
    });
    if (stato.giorno !== "tutti" && giorni.indexOf(stato.giorno) < 0) stato.giorno = "tutti";

    // campionati: solo quelli che giocano nel giorno scelto, e se due
    // hanno lo stesso nome si aggiunge il paese
    var delGiorno = tutte.filter(function (m) {
      return stato.giorno === "tutti" || chiaveGiorno(data(m.data)) === stato.giorno;
    });
    var conteggio = {}, perNome = {};
    delGiorno.forEach(function (m) {
      conteggio[m.campionato] = (conteggio[m.campionato] || 0) + 1;
      var n = nomeLega(m.campionato);
      (perNome[n.nome] = perNome[n.nome] || {})[m.campionato] = true;
    });
    var leghe = Object.keys(conteggio).sort(function (a, b) { return conteggio[b] - conteggio[a]; });
    // la bandiera del paese davanti al nome; senza bandiera, il paese
    // scritto quando due campionati hanno lo stesso nome
    function etichettaLega(c) {
      var n = nomeLega(c);
      var b = bandiera(n.paese);
      if (b) return b + " " + n.nome;
      return perNome[n.nome] && Object.keys(perNome[n.nome]).length > 1 && n.paese ? n.nome + " · " + n.paese : n.nome;
    }
    if (stato.lega !== "tutte" && !conteggio[stato.lega]) stato.lega = "tutte";

    var filtrate = tutte.filter(function (m) {
      return (stato.giorno === "tutti" || chiaveGiorno(data(m.data)) === stato.giorno) &&
             (stato.lega === "tutte" || m.campionato === stato.lega);
    });

    var gruppi = [];
    filtrate.forEach(function (m) {
      var k = chiaveGiorno(data(m.data));
      var g = gruppi.length && gruppi[gruppi.length - 1].k === k ? gruppi[gruppi.length - 1] : null;
      if (!g) { g = { k: k, partite: [] }; gruppi.push(g); }
      g.partite.push(m);
    });

    // le partite con una giocata di valore da fare adesso
    var conValore = {};
    daFareOggi().forEach(function (r) { if (r.fixture_id != null) conValore[String(r.fixture_id)] = true; });

    var agg = stato.dati.generato ? oraDi(data(stato.dati.generato)) : "";
    var n = filtrate.length;
    var html = testa("Partite", "Aggiornato alle " + agg + " · " + n + (n === 1 ? " partita" : " partite"), campana());
    // v24.1: la pagina dei campionati con piu' gol (con app.json vecchio non c'e')
    if (stato.dati.campionati_gol) {
      html += '<a class="link-gol carta" href="#/partite/gol"><span><b>Campionati con più gol</b>' +
              "<small>I primi 10 per gol a partita, nel 1° e nel 2° tempo, con le partite di oggi e domani</small></span>" +
              icona("destra", "freccia") + "</a>";
    }

    html += '<div class="filtri"><div class="riga-chip nascosto-scroll">';
    html += '<button class="chip-giorno' + (stato.giorno === "tutti" ? " attivo" : "") +
            '" data-giorno="tutti"><span class="su">Tutti</span><span class="giu">' + giorni.length + " gg</span></button>";
    giorni.forEach(function (k) {
      var d = daChiave(k);
      var r = relativo(k);
      html += '<button class="chip-giorno' + (stato.giorno === k ? " attivo" : "") + '" data-giorno="' + k +
              '"><span class="su">' + (r || GIORNI[d.getDay()]) + '</span><span class="giu">' + d.getDate() + "</span></button>";
    });
    html += '</div><div class="riga-chip nascosto-scroll">';
    html += '<button class="chip leggero' + (stato.lega === "tutte" ? " attivo" : "") + '" data-lega="tutte">Tutti</button>';
    leghe.forEach(function (c) {
      html += '<button class="chip leggero' + (stato.lega === c ? " attivo" : "") + '" data-lega="' + esc(c) + '">' +
              esc(etichettaLega(c)) + "</button>";
    });
    html += "</div></div>" + avvisoFuoriLinea() + '<div class="corpo">';

    if (!filtrate.length) {
      html += '<div class="vuoto"><h3>Nessuna partita</h3>Con questi filtri non ci sono partite in programma.' +
              '<br><button data-azzera="1">Mostra tutto</button></div>';
    } else {
      html += '<p class="nota">Percentuali dalle quote dei bookmaker, senza il loro margine. Dove non ci sono quote, quelle del nostro modello.</p>';
    }
    gruppi.forEach(function (g) {
      html += '<section class="gruppo"><div class="gruppo-testa"><h2>' + esc(titoloGiorno(g.k)) + "</h2><span>" +
              g.partite.length + (g.partite.length === 1 ? " partita" : " partite") + "</span></div>";
      g.partite.forEach(function (m) {
        var d = data(m.data);
        var mk = m.mercato && m.mercato["1"] != null ? m.mercato : null;
        var p = mk || m.p;
        var max = Math.max(p["1"], p["X"], p["2"]);
        html += '<a class="partita carta" href="#/partita/' + encodeURIComponent(m.id) + '">' +
          '<div class="riga"><div class="ora"><b>' + oraDi(d) + "</b><span>" + esc(etichettaLega(m.campionato)) + "</span></div>" +
          '<div class="etichette">' + badge(m.formazioni) + (mk ? "" : '<span class="badge">MODELLO</span>') + (m.solo_quote ? '<span class="badge">SOLO QUOTE</span>' : "") +
          (conValore[String(m.id)] ? '<span class="tag-valore">VALORE</span>' : "") + "</div></div>" +
          '<div class="riga"><div class="squadre"><span>' + esc(m.casa) + "</span><span>" + esc(m.fuori) + "</span></div>" +
          '<div class="pillole">' + ["1", "X", "2"].map(function (k) {
            return '<div class="pillola' + (p[k] === max ? " forte" : "") + '"><small>' + k + "</small><b>" + pct(p[k]) + "</b></div>";
          }).join("") + "</div></div>" + barra3(p) + "</a>";
      });
      html += "</section>";
    });
    return html + "</div>";
  }

  // ---------------------------------------------------------------
  //  CAMPIONATI CON PIU' GOL (v24.1): le tre classifiche dell'archivio
  //  e solo le partite di oggi e domani ancora da giocare
  // ---------------------------------------------------------------
  var SCHEDE_GOL = [
    { id: "totale", nome: "Gol a partita", campo: "g",
      testo: "I campionati con almeno 4 gol a partita, i primi 10." },
    { id: "pt", nome: "1° tempo", campo: "pt", testo: "I 10 campionati con più gol nel primo tempo." },
    { id: "st", nome: "2° tempo", campo: "st", testo: "I 10 campionati con più gol nel secondo tempo." }
  ];
  function vistaCampionatiGol() {
    var indietro = '<a class="indietro" href="#/partite">' + icona("sinistra") + "Partite</a>";
    var cg = stato.dati.campionati_gol;
    if (!cg) return indietro + '<div class="vuoto"><h3>Non ancora disponibile</h3>La pagina compare al prossimo aggiornamento dei dati.</div>';
    var scheda = SCHEDE_GOL.filter(function (s) { return s.id === stato.golScheda; })[0] || SCHEDE_GOL[0];
    var lista = (cg.classifiche || {})[scheda.id] || [];
    var adesso = new Date();
    var f2 = function (v) { return v == null ? "–" : Number(v).toFixed(2).replace(".", ","); };
    var html = indietro + testa("Campionati con più gol", "Ultima stagione di ogni campionato · partite di oggi e domani") +
      '<div class="filtri"><div class="riga-chip stretta nascosto-scroll">' +
      SCHEDE_GOL.map(function (s) {
        return '<button class="chip' + (scheda.id === s.id ? " attivo" : "") + '" data-gol-scheda="' + s.id + '">' + s.nome + "</button>";
      }).join("") + "</div></div>" + avvisoFuoriLinea() + '<div class="corpo"><p class="nota">' + scheda.testo +
      " Dati dell'ultima stagione di ogni campionato (almeno 20 partite), aggiornati ogni mattina. " +
      "Fuori i campionati giovanili e femminili e, per il 1° e 2° tempo, quelli dove l'API non registra il punteggio dell'intervallo.</p>";
    if (!lista.length) return html + '<div class="vuoto"><h3>Nessun campionato</h3>Oggi l\'archivio non ne ha da mostrare.</div></div>';

    function numeri(v) {
      return [["g", " gol a partita"], ["pt", " nel 1° tempo"], ["st", " nel 2° tempo"]].map(function (x) {
        var t = f2(v[x[0]]) + x[1];
        return x[0] === scheda.campo ? "<b>" + t + "</b>" : t;
      }).join(" · ") + " · partite con 4+ gol " + pct(v.q4);
    }
    function avvisi(v) {
      var a = [];
      if (v.n < 40) a.push("poche partite (" + v.n + ")");
      if (v.al && (adesso - data(v.al)) / 864e5 > 365) a.push("dati fermi al " + v.al.slice(8, 10) + "/" + v.al.slice(5, 7) + "/" + v.al.slice(0, 4));
      return a.length ? '<div class="nota-stima">' + icona("avviso") + " " + a.join(" · ") + "</div>" : "";
    }
    function nome(v, i) {
      var l = nomeLega(v.c);
      var b = bandiera(l.paese);
      return '<span class="pos-gol">' + (i + 1) + "</span>" + (b ? b + " " : "") + esc(l.nome) +
             (l.paese ? ' <small>· ' + esc(l.paese.replace(/-/g, " ")) + "</small>" : "");
    }
    var conPartite = [], senza = [];
    lista.forEach(function (v, i) {
      var pp = ((cg.partite || {})[v.c] || []).filter(function (m) { return data(m.data) > adesso; });
      (pp.length ? conPartite : senza).push({ v: v, i: i, pp: pp });
    });
    conPartite.forEach(function (x) {
      html += '<section class="carta lega-gol"><div class="lega-gol-nome">' + nome(x.v, x.i) + "</div>" +
        '<div class="lega-gol-numeri">' + x.v.n + " partite · " + numeri(x.v) + "</div>" + avvisi(x.v);
      x.pp.forEach(function (m) {
        var d = data(m.data);
        var dentro = '<div class="ora"><b>' + oraDi(d) + "</b><span>" + esc(relativo(chiaveGiorno(d)) || dataBreve(d)) + "</span></div>" +
          '<div class="gp-squadre">' + esc(m.casa) + " – " + esc(m.fuori) + "</div>" +
          '<div class="gp-gol">' + (m.gol != null ? "<b>" + Number(m.gol).toFixed(1).replace(".", ",") + "</b><small>gol attesi" + (m.stima ? " (stima)" : "") + "</small>" : "<small>gol attesi non disponibili</small>") + "</div>";
        html += trovaPartita(m.id) ? '<a class="gol-partita" href="#/partita/' + encodeURIComponent(m.id) + '">' + dentro + "</a>"
                                   : '<div class="gol-partita">' + dentro + "</div>";
      });
      html += "</section>";
    });
    if (!conPartite.length) html += '<div class="vuoto"><h3>Nessuna partita</h3>Oggi e domani questi campionati non giocano.</div>';
    if (senza.length) {
      html += '<section class="gruppo"><div class="gruppo-testa"><h2>Non giocano oggi e domani</h2><span>' + senza.length + "</span></div>";
      senza.forEach(function (x) {
        html += '<div class="carta lega-gol chiusa"><div class="lega-gol-nome">' + nome(x.v, x.i) + "</div>" +
          '<div class="lega-gol-numeri">' + x.v.n + " partite · " + numeri(x.v) + "</div>" + avvisi(x.v) + "</div>";
      });
      html += "</section>";
    }
    if (conPartite.some(function (x) { return x.pp.some(function (m) { return m.stima; }); })) {
      html += '<p class="nota-piccola">(stima) = senza quote nell\'API: gol attesi calcolati da quanto le due squadre segnano e subiscono in stagione, meno precisi.</p>';
    }
    return html + "</div>";
  }

  // ---------------------------------------------------------------
  //  PAGINA DELLA PARTITA
  // ---------------------------------------------------------------
  function finaleDi(m) {
    var f = stato.valore && stato.valore.finale;
    return f ? f[String(m.id)] || null : null;
  }
  // da dove vengono le percentuali dell'esito: Pinnacle (partite di oggi),
  // altrimenti la media dei bookmaker, altrimenti il nostro modello
  function fonteEsito(m) {
    var f = finaleDi(m);
    if (f && f["1"] != null && f["X"] != null && f["2"] != null) {
      return { p: { "1": f["1"], X: f["X"], "2": f["2"] },
               dc: { "1X": f["1X"] != null ? f["1X"] : f["1"] + f["X"],
                     "12": f["12"] != null ? f["12"] : f["1"] + f["2"],
                     "X2": f["X2"] != null ? f["X2"] : f["X"] + f["2"] },
               nome: "Pinnacle, senza margine", mercato: true };
    }
    var mk = m.mercato;
    if (mk && mk["1"] != null) {
      return { p: { "1": mk["1"], X: mk["X"], "2": mk["2"] },
               dc: { "1X": mk["1"] + mk["X"], "12": mk["1"] + mk["2"], "X2": mk["X"] + mk["2"] },
               nome: mk.bookmaker === "Pinnacle" ? "Pinnacle, senza margine" : mk.bookmaker ? "media di " + mk.bookmaker + " bookmaker" : "media dei bookmaker", mercato: true };
    }
    return { p: m.p, dc: m.dc, nome: "dal nostro modello", mercato: false };
  }
  function fonteGol(m) {
    var f = finaleDi(m);
    if (f && f.over25 != null && f.under25 != null) {
      var righe = [["Over 1.5", "over15", "Under 1.5", "under15"], ["Over 2.5", "over25", "Under 2.5", "under25"],
                   ["Over 3.5", "over35", "Under 3.5", "under35"]]
        .filter(function (r) { return f[r[1]] != null && f[r[3]] != null; })
        .map(function (r) { return [r[0], f[r[1]], r[2], f[r[3]]]; });
      return { righe: righe, gg: f.gol_gol != null && f.no_gol != null ? ["Gol", f.gol_gol, "NoGol", f.no_gol] : null,
               nome: "Pinnacle, senza margine", quote: true };
    }
    return { righe: [["Over 1.5", m.gol.over15, "Under 1.5", m.gol.under15], ["Over 2.5", m.gol.over25, "Under 2.5", m.gol.under25],
                     ["Over 3.5", m.gol.over35, "Under 3.5", m.gol.under35]],
             gg: ["Gol", m.gg.gol, "NoGol", m.gg.nogol],
             nome: m.solo_quote ? "Pinnacle, senza margine" : "dal nostro modello", quote: !!m.solo_quote };
  }

  // le giocate di valore di questa partita, se ce ne sono da fare adesso
  function bloccoValore(m) {
    var v = stato.valore;
    var mie = ((v && v.oggi) || []).filter(function (r) {
      return String(r.fixture_id) === String(m.id) && momentoValore(r) === "giocare";
    });
    if (!mie.length) return "";
    var html = '<section class="blocco carta valore-blocco"><h2>' + (mie.length === 1 ? "Giocata di valore" : "Giocate di valore") + "</h2>";
    mie.forEach(function (r) {
      html += '<div class="vb"><div class="vb-testa"><span class="vb-nome">' + esc(nomeValore(r)) + '</span><span class="tag-valore grande">' +
        pctSegno(r.vantaggio, 0) + "</span></div>" +
        (r.intervallo ? '<span class="vb-pausa">Intervallo ' + esc(r.intervallo) + " · ancora " + minutiPausa(r) + " min</span>" : "") +
        '<div class="griglia3"><div class="vb-num"><small>' + libroValore(r) + "</small><b>" + quota(r.quota) + "</b></div>" +
        '<div class="vb-num"><small>Giusto</small><b class="fioco">' + quota(r.giusta) + "</b></div>" +
        '<div class="vb-num minima"><small>Minima</small><b class="lime">' + quota(r.minima) + "</b></div></div></div>";
    });
    return html + '<span class="nota">Gioca solo se sul tuo sito trovi almeno la quota minima.</span></section>';
  }

  function bloccoEsito(m) {
    var f = fonteEsito(m);
    var max = Math.max(f.p["1"], f.p["X"], f.p["2"]);
    var html = '<section class="blocco carta"><div class="blocco-testa"><h2>Esito finale</h2><span>' + esc(f.nome) + "</span></div>" +
      '<div class="griglia3">' + ["1", "X", "2"].map(function (k) {
        return '<div class="tessera' + (f.p[k] === max ? " primo" : "") + '"><small>' + k + "</small><b>" + pct(f.p[k]) + "</b>" +
          (f.mercato ? '<span class="eq">' + quota(1 / f.p[k]) + "</span>" : "") + "</div>";
      }).join("") + "</div>" + barra3(f.p);
    html += '<div class="doppie">' + ["1X", "12", "X2"].map(function (k) {
      return "<div><small>" + k + "</small><b>" + pct(f.dc[k]) + "</b>" + (f.mercato ? '<span class="eq">' + quota(1 / f.dc[k]) + "</span>" : "") + "</div>";
    }).join("") + "</div></section>";
    return html + bloccoConfronto(m, f);
  }

  // il nostro modello contro il mercato, esito per esito, come nella
  // versione 17: stesso mercato delle percentuali qui sopra
  function bloccoConfronto(m, f) {
    if (!f.mercato || m.solo_quote) return "";     // v22.6: senza il nostro modello non c'e' confronto
    var mk = m.mercato || {};
    var fonte = f.nome.indexOf("Pinnacle") === 0 ? "Mercato: le quote di Pinnacle, margine già tolto."
      : "Mercato: media di " + (mk.bookmaker || "più") + " bookmaker" + (mk.margine != null ? ", margine del " + pct(mk.margine, 1) : "") + " già tolto.";
    var scarti = ["1", "X", "2"].map(function (k) { return m.p[k] - f.p[k]; });
    var massimo = Math.max.apply(null, scarti.map(Math.abs));
    return '<section class="blocco carta"><h2>Confronto con i bookmaker</h2><div class="confronto">' +
      '<span class="ti"></span><span class="ti dx">NOI</span><span class="ti dx">MERCATO</span><span class="ti dx">SCARTO</span>' +
      ["1", "X", "2"].map(function (k, i) {
        return '<span class="v">' + k + '</span><span class="v dx">' + pct(m.p[k]) + '</span><span class="v dx fioco">' + pct(f.p[k]) +
          '</span><span class="v dx ' + (Math.abs(scarti[i]) >= 0.005 ? "chiaro" : "fioco") + '">' + segno(scarti[i]) + "</span>";
      }).join("") + '</div><span class="nota">' + fonte + "</span>" +
      (massimo >= 0.15 ? '<div class="avviso">' + icona("avviso") + "<span>Divergenza forte. Nei nostri test, quando ci allontaniamo così dal mercato di solito sbagliamo noi.</span></div>" : "") +
      "</section>";
  }

  function bloccoGol(m) {
    var f = fonteGol(m);
    var html = '<section class="blocco carta"><div class="blocco-testa"><h2>Gol</h2><span>' + esc(f.nome) + "</span></div>";
    f.righe.forEach(function (r) { html += coppia(r[0], r[1], r[2], r[3], f.quote); });
    if (f.gg) html += '<div class="separato">' + coppia(f.gg[0], f.gg[1], f.gg[2], f.gg[3], f.quote) + "</div>";
    return html + "</section>";
  }

  // PRIMO E SECONDO TEMPO: le quote giuste arrivano da valore.json,
  // ricavate dalle quote di Pinnacle e corrette su 35.000 partite. Ci
  // sono solo per le partite del giorno con le quote di Pinnacle.
  function gruppiTempi(p, m) {
    function coppiaT(n1, k, n2) {
      return p[k] == null ? [] : [{ n: n1, p: p[k] }, { n: n2, p: 1 - p[k] }];
    }
    function tess(elenco) {
      return elenco.filter(function (x) { return p[x[1]] != null; })
        .map(function (x) { return { n: x[0], p: p[x[1]] }; });
    }
    function tempo(suf, titolo) {
      return [
        { t: "Esito " + titolo, f: "tessere",
          v: tess([["1", "1" + suf], ["X", "X" + suf], ["2", "2" + suf],
                   ["1X", "1X" + suf], ["12", "12" + suf], ["X2", "X2" + suf]]) },
        { t: "Gol " + titolo, f: "coppie",
          v: [].concat(coppiaT("Over 0.5", "over05" + suf, "Under 0.5"),
                       coppiaT("Over 1.5", "over15" + suf, "Under 1.5"),
                       coppiaT("Over 2.5", "over25" + suf, "Under 2.5"),
                       coppiaT("Gol", "gol_gol" + suf, "NoGol"),
                       coppiaT(m.casa + " segna", "casa_segna" + suf, "Non segna"),
                       coppiaT(m.fuori + " segna", "fuori_segna" + suf, "Non segna")) }
      ];
    }
    return [
      { chiave: "tempi-primo", t: "Primo tempo", sotto: "Esito e gol", gruppi: tempo("_pt", "primo tempo") },
      { chiave: "tempi-secondo", t: "Secondo tempo", sotto: "Esito e gol", gruppi: tempo("_st", "secondo tempo") },
      { chiave: "tempi-due", t: "Tra i due tempi", sotto: "Gol in entrambi, tempo con più gol", gruppi: [
        { t: "Gol in tutti e due i tempi", f: "coppie",
          v: [].concat(coppiaT("Gol in entrambi", "gol_entrambi_tempi", "No"),
                       coppiaT(m.casa + " in entrambi", "casa_segna_entrambi", "No"),
                       coppiaT(m.fuori + " in entrambi", "fuori_segna_entrambi", "No")) },
        { t: "Tempo con più gol", f: "tessere",
          v: tess([["1° tempo", "pt_piu_gol"], ["Pari", "tempi_pari_gol"], ["2° tempo", "st_piu_gol"]]) }] }
    ].map(function (r) {
      r.gruppi = r.gruppi.filter(function (g) { return g.v.length; });
      return r;
    }).filter(function (r) { return r.gruppi.length; });
  }

  function corpoGruppo(g, conQuote) {
    if (g.f === "coppie") {
      var html = "";
      for (var i = 0; i + 1 < g.v.length; i += 2) html += coppia(g.v[i].n, g.v[i].p, g.v[i + 1].n, g.v[i + 1].p, conQuote, g.v[i].si, g.v[i + 1].si);
      return '<div class="coppie">' + html + "</div>";
    }
    return tessere(g.v, true);
  }

  // una lista di righe che si aprono una per volta; ogni riga puo'
  // contenere piu' gruppi, ciascuno con il suo titoletto
  function listaApri(righe, conQuote) {
    var html = '<div class="carta lista-apri">';
    righe.forEach(function (r) {
      var aperta = !!stato.mercati[r.chiave];
      var n = r.gruppi.reduce(function (s, g) { return s + g.v.length; }, 0);
      html += '<button class="riga-apri" data-mercato="' + esc(r.chiave) + '" aria-expanded="' + aperta + '">' +
        '<span class="ra-testi"><span class="ra-t1">' + esc(r.t) + '</span><span class="ra-t2">' + esc(r.sotto) +
        (r.senzaConta ? "" : " · " + n + (n === 1 ? " esito" : " esiti")) + "</span></span>" + icona(aperta ? "su" : "giu") + "</button>";
      if (aperta) {
        html += '<div class="ra-dentro">' + r.gruppi.map(function (g) {
          return (r.gruppi.length > 1 || g.titoletto ? '<span class="sotto-t">' + esc(g.t) + "</span>" : "") + corpoGruppo(g, conQuote);
        }).join("") + "</div>";
      }
    });
    return html + "</div>";
  }

  function bloccoTempi(m) {
    var p = stato.valore && stato.valore.tempi && stato.valore.tempi[String(m.id)];
    if (!p) return "";
    var righe = gruppiTempi(p, m);
    if (!righe.length) return "";
    return '<section class="blocco elenco"><h2>Primo e secondo tempo</h2>' + listaApri(righe, true) +
      '<p class="nota">Dalle quote di Pinnacle, corrette su 35.000 partite. Accanto a ogni percentuale c\'è la quota giusta: ' +
      "conviene solo se il bookmaker paga almeno il 5% in più.</p></section>";
  }

  // gli altri mercati del nostro modello, raccolti in poche righe
  var RIGHE_ALTRI = [
    { t: "Multigol", sotto: "Totale e di squadra", da: ["Multigol", "Multigol di squadra"] },
    { t: "Gol delle squadre", sotto: "Segna, Over e Under di ciascuna", da: ["Gol di {casa}", "Gol di {fuori}"] },
    { t: "Combinazioni", sotto: "Esito con Under/Over, Gol, Multigol", da: ["Combinazioni"] },
    { t: "Handicap e altri totali", sotto: "Scarto, Over 4.5, pari e dispari", da: ["Scarto e handicap", "Altri totali"] }
  ];
  function bloccoAltri(m) {
    var righe = [];
    if (m.esatti && m.esatti.length) {
      righe.push({ chiave: "altri-esatti", t: "Risultati esatti", sotto: m.esatti.length === 1 ? "Il più probabile" : "I " + m.esatti.length + " più probabili",
                   senzaConta: true,
                   gruppi: [{ t: "Risultati esatti", f: "tessere", v: m.esatti.map(function (e) { return { n: e.r, p: e.p }; }) }] });
    }
    var vocab = (stato.dati && stato.dati.mercati) || [];
    if (m.altri && m.altri.length && vocab.length) {
      var gruppi = {};
      vocab.forEach(function (g, i) {
        var valori = m.altri[i] || [];
        var gr = {
          t: g.t.replace("{casa}", m.casa).replace("{fuori}", m.fuori), f: g.f,
          v: g.n.map(function (nome, j) {
            return { n: nome, lungo: (g.lunghi || [])[j] || nome, p: (valori[j] || 0) / 1000 };
          })
        };
        // nei riquadri gli esiti sotto lo 0,5% si tolgono; nelle coppie
        // no, altrimenti si scompagnano e la barra non torna
        if (gr.f !== "coppie") gr.v = gr.v.filter(function (x) { return x.p > 0; });
        gruppi[g.t] = gr;
      });
      var usati = {};
      RIGHE_ALTRI.forEach(function (r) {
        var dentro = r.da.map(function (t) { usati[t] = true; return gruppi[t]; })
          .filter(function (g) { return g && g.v.length; });
        if (dentro.length) righe.push({ chiave: "altri-" + r.t, t: r.t, sotto: r.sotto, gruppi: dentro });
      });
      // un gruppo nuovo, che qui non e' previsto, ha una riga sua
      vocab.forEach(function (g) {
        if (!usati[g.t] && gruppi[g.t] && gruppi[g.t].v.length) {
          righe.push({ chiave: "altri-" + g.t, t: gruppi[g.t].t, sotto: "Dal nostro modello", gruppi: [gruppi[g.t]] });
        }
      });
    }
    if (!righe.length) return "";
    return '<section class="blocco elenco"><h2>Altri mercati</h2>' + listaApri(righe, true) +
      '<p class="nota">' + (m.solo_quote ? "Ricavati dalle quote di Pinnacle." : "Dal nostro modello.") +
      " Il numero piccolo è la quota equa, cioè il rovescio della percentuale: non è un consiglio di gioco.</p></section>";
  }

  // v23.9: tiri, tiri in porta e falli dei titolari, in prova (scripts/giocatori.py)
  var MERCATI_GIOCATORI = [
    { t: "Tiri", sotto: "Tutti i tiri, anche fuori", i: 4, chiave: "tiri" },
    { t: "Tiri in porta", sotto: "Solo quelli nello specchio", i: 5, chiave: "porta" },
    { t: "Falli commessi", sotto: "Falli fatti dal giocatore", i: 6, chiave: "falli" }
  ];
  var RUOLI = { G: "P", D: "D", M: "C", F: "A" };
  function bloccoGiocatori(m) {
    var x = m.giocatori;
    if (!x || !x.g || !x.g.length) return "";
    var vivo = (stato.dati && stato.dati.giocatori_dal_vivo) || {};
    var probabile = x.form === "probabile";
    var html = '<section class="blocco elenco"><h2>Giocatori (in prova)</h2>' +
      (probabile ? '<p class="nota">Con la formazione probabile: si ricalcola quando esce quella ufficiale, circa un\'ora prima.</p>' : "") +
      '<div class="carta lista-apri">';
    MERCATI_GIOCATORI.forEach(function (mm) {
      var chiave = "giocatori-" + mm.chiave, aperta = !!stato.mercati[chiave];
      html += '<button class="riga-apri" data-mercato="' + chiave + '" aria-expanded="' + aperta + '">' +
        '<span class="ra-testi"><span class="ra-t1">' + mm.t + '</span><span class="ra-t2">' + mm.sotto +
        " · almeno 1, 2 o 3</span></span>" + icona(aperta ? "su" : "giu") + "</button>";
      if (!aperta) return;
      html += '<div class="ra-dentro">';
      [[1, m.casa], [0, m.fuori]].forEach(function (sq) {
        // i portieri non tirano: nei tiri si tolgono
        var lista = x.g.filter(function (g) { return g[1] === sq[0] && (mm.chiave === "falli" || g[2] !== "G"); })
          .sort(function (a, b) { return b[mm.i][0] - a[mm.i][0]; });
        if (!lista.length) return;
        html += '<span class="sotto-t">' + esc(sq[1]) + '</span><div class="tabella giocatori"><span class="ti">' +
          (probabile ? "Titolare probabile" : "Titolare") + "</span>" +
          '<span class="ti dx">Almeno 1</span><span class="ti dx">Almeno 2</span><span class="ti dx">Almeno 3</span>';
        lista.forEach(function (g) {
          html += '<span class="c nome">' + esc(g[0]) + " <small>" + (RUOLI[g[2]] || "") + "</small></span>" +
            g[mm.i].map(function (v) {
              return '<span class="c dx">' + pct(v / 1000) + "<small>" + quota(1000 / Math.max(v, 1)) + "</small></span>";
            }).join("");
        });
        html += "</div>";
      });
      var r = vivo[mm.chiave];
      if (r && r.n) {
        html += '<p class="nota">Finora dal vivo, su ' + r.n + " previsioni: in media il calcolo diceva " + pct(r.previsto) +
          ", è uscito " + pct(r.uscito) + ".</p>";
      }
      html += "</div>";
    });
    return html + '</div><p class="nota">Solo i titolari, nei cinque grandi campionati. Calcolo nostro (media del giocatore, ' +
      "avversario, minuti da titolare), in prova fino a fine novembre: sotto la percentuale la quota giusta. Bet365 trattiene molto su questi " +
      "mercati: interessa solo una quota almeno del 10% più alta." + (x.senza ? " " + x.senza + (x.senza === 1 ? " titolare" : " titolari") +
      " senza abbastanza partite: non c'è." : "") + "</p></section>";
  }

  function bloccoFiducia(m) {
    // v22.6: le partite dei campionati che il nostro modello non segue
    if (m.solo_quote) {
      return '<section class="blocco carta"><h2>Da dove vengono i numeri</h2><p class="nota">Il nostro modello non segue questo campionato: ' +
        "tutte le percentuali sono ricavate dalle quote di Pinnacle, senza il suo margine.</p>" +
        (m.attesi && m.attesi[0] != null ? '<div class="attesi"><span>Gol attesi</span><b>' + quota(m.attesi[0]) + ' <span class="fioco">–</span> ' + quota(m.attesi[1]) + "</b></div>" : "") +
        "</section>";
    }
    var etichettaForm = m.formazioni === "ufficiale" ? "Formazioni ufficiali" :
                        m.formazioni === "probabile" ? "Formazioni probabili" : "Formazioni non note";
    var etichetta = m.affidabilita_etichetta || "bassa";
    var storia = m.storia || [];
    var html = '<section class="blocco carta"><h2>Quanto fidarsi del nostro modello</h2>' +
      '<div class="indice"><div class="testi"><span>Affidabilità <span class="tag">' + esc(etichetta.toUpperCase()) +
      '</span></span><span class="num">' + Math.round(m.affidabilita || 0) + "<small>/100</small></span></div>" +
      '<div class="traccia"><div style="width:' + Math.max(0, Math.min(100, m.affidabilita || 0)) + '%"></div></div>' +
      '<span class="spiega">Storico di ' + esc(storia[0] == null ? "–" : storia[0]) + " e " + esc(storia[1] == null ? "–" : storia[1]) +
      " partite · " + etichettaForm.toLowerCase() + "</span></div>";
    // prima e dopo le formazioni ufficiali: la notifica porta qui
    if (m.prima && m.formazioni === "ufficiale") {
      html += '<div class="confronto"><span class="ti"></span><span class="ti dx">STIMATE</span><span class="ti dx">UFFICIALI</span><span class="ti dx">SCARTO</span>' +
        ["1", "X", "2"].map(function (k) {
          var s = m.p[k] - m.prima[k];
          return '<span class="v">' + k + '</span><span class="v dx fioco">' + pct(m.prima[k]) + '</span><span class="v dx">' + pct(m.p[k]) +
                 '</span><span class="v dx ' + (Math.abs(s) >= 0.005 ? "chiaro" : "fioco") + '">' + segno(s) + "</span>";
        }).join("") + "</div>";
    }
    if (m.attesi && m.attesi[0] != null) {
      html += '<div class="attesi"><span>Gol attesi</span><b>' + quota(m.attesi[0]) + ' <span class="fioco">–</span> ' + quota(m.attesi[1]) + "</b></div>";
    }
    return html + "</section>";
  }

  function vistaDettaglio(id) {
    var m = trovaPartita(id);
    var indietro = '<a class="indietro" href="#/partite">' + icona("sinistra") + "Partite</a>";
    if (!m) return indietro + '<div class="vuoto"><h3>Partita non trovata</h3>Potrebbe essere già stata giocata.</div>';

    var d = data(m.data);
    var lega = nomeLega(m.campionato);
    var etichettaForm = m.formazioni === "ufficiale" ? "Formazioni ufficiali" :
                        m.formazioni === "probabile" ? "Formazioni probabili" : "Formazioni non note";
    var html = indietro + '<div class="eroe"><div class="riga"><span class="lega">' + bandiera(lega.paese) + " " + esc(lega.nome) +
      (lega.paese ? " · " + esc(lega.paese) : "") + '</span><span class="badge' + (m.formazioni === "ufficiale" ? " uff" : "") + '">' +
      etichettaForm.toUpperCase() + '</span></div><h1 class="nomi"><span class="nome">' + esc(m.casa) +
      '</span><span class="contro">contro</span><span class="nome">' + esc(m.fuori) + "</span></h1>" +
      '<div class="quando">' + GIORNI_LUNGHI[d.getDay()] + " " + d.getDate() + " " + MESI[d.getMonth()] + " · <b>" + oraDi(d) + "</b></div></div>";

    html += bloccoEsito(m) + bloccoGol(m) + bloccoTempi(m) + bloccoAltri(m) + bloccoGiocatori(m) + bloccoFiducia(m);
    return html + '<p class="nota-piccola centro">Sono probabilità, non certezze: un esito al 60% non si verifica quattro volte su dieci.</p>';
  }

  // ---------------------------------------------------------------
  //  GIOCATE: le proposte del modello e i risultati esatti
  // ---------------------------------------------------------------
  var SCHEDE = [
    { id: "alta", nome: "Alta probabilità", testo: "Esiti molto probabili, uno per partita, combinati fino a superare quota 1.45." },
    { id: "sistemi", nome: "Sistemi", testo: "Sistemi integrali da 2 a 4 partite, con 2-4 esiti per partita e almeno un risultato esatto: stesso importo su ogni colonna, nessuna quota minima e quota massima di almeno 500. Basta azzeccare un esito per partita. Si sceglie il sistema che va in attivo più spesso, solo con esiti dalle probabilità concrete. Esiti esclusivi: un esito per partita; esiti sovrapposti: un esito e dei risultati esatti dentro. Ogni giorno tutti quelli che si riescono a costruire, fino a 6, alternando esclusivi e sovrapposti, con partite diverse." },
    { id: "ragionate", nome: "Quota alta", testo: "Due schedine al giorno, a quota 15-30 e a quota circa 40, con partite diverse fra loro: fra tutte le partite di oggi, la combinazione con la probabilità più alta di uscire per quella quota. Una giocata per partita, anche sul 1° o 2° tempo o una combo (esito + Over/Under o Gol/NoGol), pagata da Bet365 al massimo il 2,5% sotto il prezzo giusto di Pinnacle, mai contro un favorito chiaro, ognuna almeno al 45% e a quota 1,25. Ogni quota è contata al massimo il giusto meno il 3% (meno il 10% sui gol di una sola squadra), come la trovi su Bet365 Italia: sul sito di solito è uguale o più alta. Sotto ogni partita, il perché." },
    { id: "quota_mille", nome: "Quota 1000", testo: "Dieci schedine al giorno sopra quota 1000, scelte insieme per avere la probabilità più alta che ne esca almeno una: ognuna è fra le combinazioni più probabili, e le giocate si ripetono solo quando conviene e mai in più di 3 schedine su 10, così una partita storta non le fa cadere tutte. Una giocata per partita, anche sul 1° o 2° tempo o una combo, pagata da Bet365 al massimo il 5% sotto il prezzo giusto di Pinnacle, mai contro un favorito chiaro, ognuna almeno al 15% e a quota 1,25. Ogni quota è contata al massimo il giusto meno il 3% (meno il 10% sui gol di una sola squadra), come la trovi su Bet365 Italia: sul sito di solito è uguale o più alta. Solo partite dalle 13 in poi (e quelle della notte), per avere il tempo di giocarle. Si gioca per il colpo grosso: in media si perde." },
    { id: "esatti", nome: "Esatti", testo: "I risultati esatti più probabili secondo le quote di Pinnacle, dal 14% in su, con la quota di Bet365." }
  ];

  function corpoEsatti() {
    var lista = stato.dati.esatti || [];
    var html = '<div class="avviso">' + icona("avviso") +
      "<span>Anche il punteggio più probabile esce raramente più di una volta su sette. Si propone solo dal 14% in su; " +
      "accanto, la quota di Bet365: se paga meno del giusto, in media si perde.</span></div>";
    if (!lista.length) html += '<div class="vuoto"><h3>Nessun risultato esatto</h3>Oggi nessun punteggio arriva al 14% di probabilità.</div>';
    lista.forEach(function (r, i) {
      html += '<div class="esatto carta' + (r.p >= 0.15 ? " netto" : "") + '"><div class="pos' + (i === 0 ? " primo" : "") + '">' + (i + 1) +
        '</div><div class="punteggio">' + esc(r.ris) + '</div><div class="info"><b>' + conBandiera(r) + "</b><small>" + esc(r.info) +
        "</small><span>stacca il secondo di " + (r.distacco * 100).toFixed(1).replace(".", ",") + " punti</span>" +
        // v21.3: la quota di Bet365 contro il prezzo giusto
        (r.quota ? '<span>Bet365 ' + quota(r.quota) + " · giusto " + quota(1 / r.p) + ' · <b class="' +
          (r.vantaggio >= 0 ? "turchese" : "arancio") + '">' + pctSegno(r.vantaggio, 0) + "</b></span>" : "") +
        '</div><div class="perc">' +
        pct(r.p, 1) + "</div></div>";
    });
    return html;
  }

  // v22.8: i sistemi integrali fatti con i criteri dell'utente
  function corpoIntegrali(lista, nota) {
    if (!lista.length) {
      return '<div class="vuoto"><h3>Nessun sistema oggi</h3>' + esc(nota || "Oggi non ci sono abbastanza partite con questi criteri.") + "</div>";
    }
    var html = "";
    lista.forEach(function (c) {
      html += '<article class="giocata carta"><div class="giocata-testa"><span>' + esc(c.titolo) +
        '</span><div class="quota"><small>quota colonna</small><b>' + quota(c.quota, 1) + "–" + quota(c.quota_max, 0) + "</b></div></div>";
      if (c.nota) html += '<p class="nota integrale-nota">' + esc(c.nota) + "</p>";
      (c.eventi || []).forEach(function (e) {
        html += '<div class="evento"><div class="sx"><b>' + conBandiera(e) + "</b><small>" + esc(e.info) + "</small>" +
          '<small class="motivo">' + esc(e.esito) + '</small></div><div class="dx2"><span class="esito">copre</span><small>' +
          pct(e.p) + "</small></div></div>";
      });
      var colonne = c.combinazioni || 27;
      html += '<div class="nota-stima integrale-info">' + colonne + " colonne con lo stesso importo: con 1 € a colonna giochi " + colonne +
        " €. Incasso massimo " + Math.round(c.incasso_max || c.quota_max) + " €." +
        (c.attivo != null && c.prob - c.attivo < 0.005 ? " Ogni volta che vince sei in attivo." :
          c.attivo != null ? " In attivo " + pct(c.attivo) + " delle volte." : "") + "</div>";
      html += '<div class="piede' + (c.prob < 0.35 ? " rischio" : "") + '"><span>probabilità che vinca</span><b>' + pct(c.prob) + "</b></div></article>";
    });
    return html;
  }

  function vistaGiocate() {
    var scheda = SCHEDE.filter(function (s) { return s.id === stato.scheda; })[0];
    if (!scheda) { stato.scheda = "alta"; scheda = SCHEDE[0]; }
    var g = stato.dati.giocate || {};
    var fatte = g.generato ? "Proposte di oggi, fatte alle " + oraDi(data(g.generato)) : "Le proposte del nostro modello";
    var html = testa("Giocate", fatte) + '<div class="filtri"><div class="riga-chip stretta nascosto-scroll">' +
      SCHEDE.map(function (s) {
        return '<button class="chip' + (stato.scheda === s.id ? " attivo" : "") + '" data-scheda="' + s.id + '">' + s.nome + "</button>";
      }).join("") + "</div></div>" + avvisoFuoriLinea() + '<div class="corpo"><p class="nota">' + scheda.testo + "</p>";

    if (stato.scheda === "esatti") {
      html += corpoEsatti();
    } else if (stato.scheda === "sistemi" && g.integrali) {
      html += corpoIntegrali(g.integrali, (g.note || {}).sistemi);
    } else {
      // v23.0: la scheda "Quota alta" mostra le nuove schedine (con il file vecchio, le ragionate)
      var carte = (stato.scheda === "ragionate" && g.quota_alta ? g.quota_alta : g[stato.scheda]) || [];
      if (!carte.length) {
        var spiega = (g.note || {})[stato.scheda === "ragionate" && g.quota_alta ? "quota_alta" : stato.scheda] || "Oggi il modello non trova giocate di questo tipo.";
        html += '<div class="vuoto"><h3>Nessuna proposta</h3>' + esc(spiega) + "</div>";
      }
      // v24.2: quante volte, giocandole tutte, ne esce almeno una (circa: le partite si ripetono)
      if (stato.scheda === "quota_mille" && carte.length) {
        var nessuna = 1;
        carte.forEach(function (c) { nessuna *= 1 - (c.prob || 0); });
        html += '<div class="avviso">' + icona("info") + "<span>Giocandole tutte (" + carte.length + (carte.length === 1 ? " schedina" : " schedine") +
          "), almeno una esce circa " + (1 - nessuna >= 0.01 ? "il " + pct(1 - nessuna) + " dei giorni" :
            "una volta ogni " + probTesto(1 - nessuna).replace("1 su ", "") + " giorni") + ". Vincerne una ripaga tutte le altre.</span></div>";
      }
      carte.forEach(function (c) {
        var sistema = stato.scheda === "sistemi";
        var q = sistema ? quota(c.quota, 1) + "–" + quota(c.quota_max, 0) : quota(c.quota);
        var titolo = sistema && c.combinazioni ? c.titolo + " · " + c.combinazioni + " combinazioni" : c.titolo;
        html += '<article class="giocata carta"><div class="giocata-testa"><span>' + esc(titolo) +
          '</span><div class="quota"><small>quota</small><b>' + q + "</b></div></div>";
        (c.eventi || []).forEach(function (e) {
          // v21.1: accanto alla probabilita' la quota di Bet365, o "stimata" se non c'e'
          var qe = sistema || e.quota === undefined ? "" : e.quota ? " · Bet365 " + quota(e.quota) : " · quota stimata";
          html += '<div class="evento"><div class="sx"><b>' + conBandiera(e) + "</b><small>" + esc(e.info) + "</small>" +
            (e.motivo ? '<small class="motivo">' + esc(e.motivo) + "</small>" : "") + '</div><div class="dx2"><span class="esito">' + esc(e.esito) + "</span><small>" +
            (e.almeno_uno ? "almeno uno " : "") + pct(e.p) + qe + "</small></div></div>";
        });
        if (sistema || c.stimate) {
          html += '<div class="nota-stima">' + (sistema ? "Quote del sistema stimate da noi" :
            c.stimate === 1 ? "1 evento con la quota stimata da noi" : c.stimate + " eventi con la quota stimata da noi") +
            ": sul sito saranno più basse.</div>";
        }
        var piede = sistema ? "probabilità di vincere almeno una combinazione" : "probabilità che esca tutto";
        html += '<div class="piede' + (c.prob < 0.35 ? " rischio" : "") + '"><span>' + piede + "</span><b>" + probTesto(c.prob) + "</b></div></article>";
      });
    }

    return html + '<p class="nota-info">' + icona("info") + "<span>Proposte fatte al mattino con le probabilità ricavate da Pinnacle " +
      "(prima della v21.1 dal nostro modello), senza un vantaggio dimostrato. Le quote sono quelle di Bet365 dove l'API le passa, " +
      "altrimenti stimate da noi. Nelle multiple il margine del bookmaker si moltiplica: circa 7% su una singola, 14% su una doppia, " +
      "22% su una tripla.</span></p></div>";
  }

  // ---------------------------------------------------------------
  //  RISULTATI: la prova sulla carta e la verifica del modello
  // ---------------------------------------------------------------
  // il grafico della prova, giocata per giocata; il dito ci scorre sopra
  function graficoProva(serie) {
    var p = puntata();
    var punti = [0], giorni = [null];
    serie.forEach(function (x) { punti.push(punti[punti.length - 1] + x[1] * p); giorni.push(x[0]); });
    var W = 326, H = 128, sx = 18, dx = 10, su = 12, giu = 12;
    var min = Math.min(0, Math.min.apply(null, punti)), max = Math.max(0, Math.max.apply(null, punti));
    var margine = (max - min) * 0.08 || 5;
    min -= margine; max += margine;
    var n = punti.length - 1;
    function X(i) { return sx + (W - sx - dx) * i / n; }
    function Y(v) { return su + (H - su - giu) * (1 - (v - min) / (max - min)); }
    var ultimo = punti[n], giu2 = ultimo < 0;
    stato.grafico = { punti: punti, giorni: giorni, W: W, X: X, Y: Y };
    var linea = punti.map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join(" ");
    var y0 = Y(0).toFixed(1);
    var svg = '<div class="grafico-box" data-grafico="1"><svg class="grafico" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Andamento della prova sulla carta, giocata per giocata">' +
      '<line class="g-zero" x1="14" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '"></line>' +
      '<text class="g-asse" x="0" y="' + (Y(0) + 3.5).toFixed(1) + '">0</text>' +
      '<path class="g-linea' + (giu2 ? " giu" : "") + '" d="' + linea + '"></path>' +
      '<line class="g-croce" id="g-croce" x1="0" x2="0" y1="' + su + '" y2="' + (H - giu) + '" style="display:none"></line>' +
      '<circle class="g-punto' + (giu2 ? " giu" : "") + '" cx="' + X(n).toFixed(1) + '" cy="' + Y(ultimo).toFixed(1) + '" r="4.5"></circle>' +
      '<circle class="g-punto mobile" id="g-dito" cx="0" cy="0" r="4.5" style="display:none"></circle></svg>' +
      '<div class="g-etichetta" id="g-etichetta" hidden><b></b><small></small></div></div>';
    var primo = giorni[1], ultimoG = giorni[n], mezzo = giorni[Math.max(1, Math.round(n / 2))];
    // ogni giorno scritto una volta sola: all'inizio le giocate sono quasi tutte dello stesso giorno
    if (mezzo === primo || mezzo === ultimoG) mezzo = null;
    if (ultimoG === primo) ultimoG = null;
    svg += '<div class="asse"><span>' + (primo ? giornoCorto(daChiave(primo)) : "") + "</span><span>" +
      (n > 2 && mezzo ? giornoCorto(daChiave(mezzo)) : "") + "</span><span>" + (ultimoG ? giornoCorto(daChiave(ultimoG)) : "") + "</span></div>";
    return svg;
  }
  function mostraPunto(ev) {
    var box = ev.target.closest && ev.target.closest("[data-grafico]");
    var g = stato.grafico;
    if (!box || !g) return;
    var svg = box.querySelector("svg"), r = svg.getBoundingClientRect();
    if (!r.width) return;
    var x = (ev.clientX - r.left) / r.width * g.W;
    var n = g.punti.length - 1, i = 0, meglio = Infinity;
    for (var k = 1; k <= n; k++) { var dd = Math.abs(g.X(k) - x); if (dd < meglio) { meglio = dd; i = k; } }
    if (!i) return;
    var croce = document.getElementById("g-croce"), dito = document.getElementById("g-dito");
    var et = document.getElementById("g-etichetta");
    croce.setAttribute("x1", g.X(i).toFixed(1)); croce.setAttribute("x2", g.X(i).toFixed(1)); croce.style.display = "";
    dito.setAttribute("cx", g.X(i).toFixed(1)); dito.setAttribute("cy", g.Y(g.punti[i]).toFixed(1)); dito.style.display = "";
    et.querySelector("b").textContent = euro(g.punti[i], true);
    et.querySelector("small").textContent = "dopo " + i + (i === 1 ? " giocata" : " giocate") + (g.giorni[i] ? " · " + giornoCorto(daChiave(g.giorni[i])) : "");
    et.hidden = false;
    var sinistra = g.X(i) / g.W * r.width;
    et.style.left = Math.max(0, Math.min(r.width - et.offsetWidth, sinistra - et.offsetWidth / 2)) + "px";
  }
  function nascondiPunto() {
    ["g-croce", "g-dito"].forEach(function (id) { var e = document.getElementById(id); if (e) e.style.display = "none"; });
    var et = document.getElementById("g-etichetta"); if (et) et.hidden = true;
  }

  function corpoCarta() {
    var v = stato.valore;
    if (!v) {
      return stato.valoreCaricato ? '<div class="vuoto"><h3>Ancora nessun dato</h3>La prova sulla carta compare appena valore.py gira sul server.</div>'
        : '<div class="caricamento">Caricamento…</div>';
    }
    var b = v.bilancio || {};
    // dalla v19.5: prima della partita (contano per il verdetto) e intervallo
    // separati; col valore.json vecchio si mostra tutto insieme come prima
    var divisa = !!b.prima;
    var s = (divisa ? b.prima : b.singole) || { n: 0 };
    var clv = b.clv || { n: 0 };
    var p = puntata();
    var ver = VERDETTI_VALORE[b.verdetto] || VERDETTI_VALORE.presto;
    var min = b.min_verdetto || 100;
    var html = '<section class="riquadro carta"><div><span class="etichetta">' + etichettaProva(v) + '</span><div class="verdetto">' + ver[0] + "</div></div>";
    if (!b.verdetto || b.verdetto === "presto") {
      var fatto = Math.min(1, (clv.n || 0) / min);
      html += '<div class="progresso"><div class="traccia"><div style="width:' + (fatto * 100).toFixed(1) + '%"></div></div>' +
        '<div class="progresso-testi"><span><b>' + (clv.n || 0) + "</b> di " + min + " giocate</span><span>poi il verdetto</span></div></div>";
    }
    html += '<p class="testo">' + esc(ver[1].replace("{min}", min).replace("{n}", clv.n || 0)) + "</p></section>";

    // i soldi sulla carta, con il grafico
    var serie = (v.serie || []).filter(function (x) { return !divisa || !x[2]; });
    var utile = s.n ? s.utile * p : 0;
    var giornoPrima = ieri(), diIeri = serie.filter(function (x) { return x[0] === giornoPrima; });
    var utileIeri = diIeri.reduce(function (t, x) { return t + x[1] * p; }, 0);
    html += '<section class="riquadro carta"><div class="soldi-testa"><div><span class="etichetta">' +
      (divisa ? "Prima della partita, " : "Sulla carta, ") + euroTondo(p) + " a giocata</span>" +
      '<div class="soldi ' + (utile > 0.004 ? "turchese" : utile < -0.004 ? "arancio" : "") + '">' + euro(utile, true) + "</div></div>" +
      (diIeri.length ? '<span class="soldi-ieri">ieri <b class="' + (utileIeri > 0.004 ? "turchese" : utileIeri < -0.004 ? "arancio" : "") + '">' + euro(utileIeri, true) + "</b></span>" : "") +
      "</div>";
    stato.grafico = null;
    if (serie.length >= 2) html += graficoProva(serie);
    else html += '<p class="testo fioco">Il grafico parte quando si chiudono le prime giocate.</p>';
    html += '<div class="tre separato"><div><b>' + (s.n || 0) + "</b><span>chiuse" + (s.n ? " · " + s.vinte + (s.vinte === 1 ? " vinta" : " vinte") : "") + "</span></div>" +
      '<div><b class="' + (s.n ? (s.rendimento >= 0 ? "turchese" : "arancio") : "") + '">' + (s.n ? pctSegno(s.rendimento, Math.abs(s.rendimento) >= 0.995 ? 0 : 1) : "–") + "</b><span>rendimento</span></div>" +
      '<div><b class="' + (clv.n ? (clv.media >= 0 ? "turchese" : "arancio") : "") + '">' + (clv.n ? pctSegno(clv.media) : "–") +
      "</b><span>contro Pinnacle a fine mercato</span></div></div></section>";

    // per mercato
    if (s.n) {
      html += '<section class="riquadro carta"><h2 class="titoletto">Per mercato</h2><div class="tabella"><span class="ti">Mercato</span><span class="ti dx">Gioc.</span>' +
        '<span class="ti dx">Vinte</span><span class="ti dx">Rend.</span>';
      FAMIGLIE_VALORE.forEach(function (f) {
        var c = (b.famiglie || {})[f[0]];
        if (!c || !c.n || (divisa && f[0] === "all'intervallo")) return;
        html += '<span class="c nome">' + f[1] + '</span><span class="c dx">' + c.n + '</span><span class="c dx">' + c.vinte +
          '</span><span class="c dx ' + (c.rendimento >= 0 ? "turchese" : "arancio") + '">' + pctSegno(c.rendimento, 0) + "</span>";
      });
      var sc = b.schedine || { n: 0 };
      if (sc.n) {
        html += '<span class="c nome">Schedine del giorno</span><span class="c dx">' + sc.n + '</span><span class="c dx">' + sc.vinte +
          '</span><span class="c dx ' + (sc.rendimento >= 0 ? "turchese" : "arancio") + '">' + pctSegno(sc.rendimento, 0) + "</span>";
      }
      // dalla v19.6: le giocate prima della partita nei campionati seguiti solo per il valore
      var ag = b.aggiunti || { n: 0 };
      if (divisa && ag.n) {
        html += '<span class="c nome">di cui campionati aggiunti</span><span class="c dx">' + ag.n + '</span><span class="c dx">' + ag.vinte +
          '</span><span class="c dx ' + (ag.rendimento >= 0 ? "turchese" : "arancio") + '">' + pctSegno(ag.rendimento, 0) + "</span>";
      }
      html += "</div></section>";
    }

    // all'intervallo, a parte: non c'e' una quota di Pinnacle per il verdetto
    var pz = b.intervallo || { n: 0 };
    if (divisa && pz.n) {
      var up = pz.utile * p;
      html += '<section class="riquadro carta"><div class="soldi-testa"><div><span class="etichetta">All\'intervallo, a parte</span>' +
        '<div class="soldi ' + (up > 0.004 ? "turchese" : up < -0.004 ? "arancio" : "") + '">' + euro(up, true) + "</div></div></div>" +
        '<div class="tre separato"><div><b>' + pz.n + "</b><span>chiuse · " + pz.vinte + (pz.vinte === 1 ? " vinta" : " vinte") + "</span></div>" +
        "<div><b>" + String(pz.attese).replace(".", ",") + "</b><span>vinte attese</span></div>" +
        '<div><b class="' + (pz.rendimento >= 0 ? "turchese" : "arancio") + '">' + pctSegno(pz.rendimento, Math.abs(pz.rendimento) >= 0.995 ? 0 : 1) +
        "</b><span>rendimento</span></div></div>" +
        (b.chi_ha_ragione ? '<p class="testo">' + esc(testoChiHaRagione(b.chi_ha_ragione)) + "</p>" : "") +
        '<p class="testo fioco">Non contano per il verdetto: all\'intervallo non c\'è una quota di Pinnacle con cui confrontarle. ' +
        "Il loro verdetto: chi prevede meglio i risultati, le nostre probabilità o quelle di Bet365 alla ripresa.</p></section>";
    }

    // le ultime chiuse
    var ultime = (v.ultime || []).slice(0, 10);
    if (ultime.length) {
      html += '<section class="riquadro carta"><div class="blocco-testa"><h2 class="titoletto">Ultime chiuse</h2><span>la più recente in alto</span></div>' +
        '<div class="righe-dentro">' + ultime.map(function (r) { return rigaGiocata(r, true, true); }).join("") + "</div></section>";
    }

    return html + '<p class="nota-piccola">Il prezzo giusto è la quota di Pinnacle senza il suo margine; sui mercati dei tempi che Pinnacle non quota ' +
      "è stimato dalle sue quote finali, e lì si chiede più vantaggio. Le giocate all'intervallo confrontano Bet365 live con il nostro prezzo, " +
      "che parte dalle quote di Pinnacle del mattino e dal risultato del primo tempo. \"Contro Pinnacle a fine mercato\" dice quanto le quote " +
      "prese battono l'ultima quota giusta prima della partita: è il segnale più rapido che il vantaggio è vero.</p>";
  }

  var NOMI_CATEGORIE = { singole: "Singole", alta: "Alta probabilità", valore: "Valore", sistemi: "Sistemi", miste: "Miste", ragionate: "Quota 5-10 e 20+", quota_alta: "Quota alta", quota_mille: "Quota 1000", integrali: "Sistemi integrali", esatti: "Risultati esatti" };

  function corpoModello() {
    if (!stato.dati) return senzaDati();
    var v = stato.dati.verifica;
    var s = stato.dati.schedine || { totale: { n: 0 }, categorie: {}, ieri: [] };
    var html = "";

    if (!v || !v.verificate) {
      html += '<div class="vuoto">Ancora nessuna partita verificata.</div>';
    } else {
      html += '<section class="riquadro carta"><h2 class="titoletto">Le previsioni</h2><div class="griglia2">' +
        '<div class="stat"><small>Verificate</small><b>' + v.verificate + "</b><span>partite, dall'inizio</span></div>" +
        '<div class="stat"><small>Azzeccate</small><b>' + pct(v.azzeccate / v.verificate) + "</b><span>" + v.azzeccate + " su " + v.verificate +
        " · log loss " + Number(v.log_loss).toFixed(4).replace(".", ",") + "</span></div></div></section>";

      if (v.con_quote && v.intervallo) {
        var lo = v.intervallo[0], hi = v.intervallo[1];
        var verdetto = lo > 0 ? "Battiamo il mercato" : (hi < 0 ? "Il mercato è migliore" : "Non distinguibile");
        var frase = lo > 0 ? "Su " + v.con_quote + " partite con quote siamo avanti in modo dimostrato."
          : hi < 0 ? "Su " + v.con_quote + " partite con quote il mercato è più preciso di noi, in modo dimostrato."
          : "Su " + v.con_quote + " partite con quote " + (v.vantaggio >= 0 ? "siamo leggermente avanti" : "siamo leggermente indietro") +
            ", ma la fascia di incertezza attraversa lo zero: ancora troppo presto per dire chi è migliore.";
        var posiz = function (x) { return Math.max(2, Math.min(98, 50 + x / 0.06 * 50)); };
        var sx = posiz(lo), dx = posiz(hi);
        html += '<section class="riquadro carta"><div><span class="etichetta">Contro i bookmaker</span><div class="verdetto">' + verdetto +
          '</div></div><div><div class="scala"><div class="t"></div><div class="f" style="left:' + sx + "%;width:" + (dx - sx) +
          '%"></div><div class="z"></div><div class="p" style="left:' + posiz(v.vantaggio) + '%"></div></div>' +
          '<div class="scala-testi"><span>meglio il mercato</span><span>pari</span><span>meglio noi</span></div></div>' +
          '<p class="testo">' + frase + "</p></section>";
      }
    }

    // v24.5: solo le schedine che si fanno ancora (tolte sistemi vecchi, miste, ragionate, singole, valore);
    // il totale si rifà con quelle
    var ATTUALI = ["alta", "integrali", "quota_alta", "quota_mille", "esatti"];
    var t = { n: 0, vinte: 0, attesa: 0, annullate: (s.totale || {}).annullate };
    ATTUALI.forEach(function (k) {
      var c = (s.categorie || {})[k];
      if (!c || !c.n) return;
      t.n += c.n; t.vinte += c.vinte; t.attesa += c.attesa * c.n;
    });
    if (t.n) t.attesa /= t.n;
    if (!t.n) {
      html += '<div class="vuoto">Nessuna schedina ancora conclusa. I conteggi compariranno appena le prime saranno giocate.</div>';
    } else {
      html += '<section class="riquadro carta"><h2 class="titoletto">Le schedine proposte</h2><div class="tre"><div><b>' + t.n + "</b><span>concluse in totale</span></div>" +
        "<div><b>" + pct(t.vinte / t.n) + "</b><span>uscite</span></div>" +
        "<div><b>" + pct(t.attesa) + "</b><span>attese dal modello</span></div></div>" +
        '<div class="tabella"><span class="ti">Categoria</span><span class="ti dx">Gioc.</span><span class="ti dx">Uscite</span><span class="ti dx">Attese</span>';
      ATTUALI.forEach(function (k) {
        var c = (s.categorie || {})[k];
        if (!c || !c.n) return;
        html += '<span class="c nome">' + NOMI_CATEGORIE[k] + '</span><span class="c dx">' + c.n + '</span><span class="c dx forte">' +
          // v24.2: la Quota 1000 si legge meglio in numero di schedine
          (k === "quota_mille" ? c.vinte : pct(c.vinte / c.n)) + '</span><span class="c dx">' +
          (k === "quota_mille" ? (c.attesa * c.n).toFixed(2).replace(".", ",") : pct(c.attesa)) + "</span>";
      });
      html += '</div><p class="testo fioco">Se "uscite" e "attese" restano vicine, le probabilità delle schedine sono oneste.' +
        (t.annullate ? " " + t.annullate + (t.annullate === 1 ? " schedina annullata" : " schedine annullate") + " per partite rinviate o mai arrivate." : "") +
        "</p></section>";
    }

    var ieriL = s.ieri || [];
    var vinte = ieriL.filter(function (x) { return x.vinta; }).length;
    html += '<div class="carta lista-apri"><button class="riga-apri" data-apri="1" aria-expanded="' + stato.aperta + '">' +
      '<span class="ra-testi"><span class="ra-t1">Schedine concluse ieri</span><span class="ra-t2">' +
      (ieriL.length ? ieriL.length + (ieriL.length === 1 ? " schedina · " : " schedine · ") + vinte + (vinte === 1 ? " vinta" : " vinte") : "Nessuna schedina conclusa ieri") +
      "</span></span>" + icona(stato.aperta ? "su" : "giu") + "</button>";
    if (stato.aperta) {
      html += '<div class="ra-dentro">';
      if (!ieriL.length) html += '<div class="nota">Nessuna schedina si è chiusa ieri.</div>';
      ieriL.forEach(function (x) {
        var q = x.categoria === "sistemi" ? "" : quota(x.quota);
        html += '<div class="conclusa"><div class="riga"><div class="etichette"><span class="esito-badge ' + (x.vinta ? "vinta" : "persa") + '">' +
          (x.vinta ? "VINTA" : "PERSA") + '</span><span class="titolo-conclusa">' + esc(x.titolo) +
          '</span></div><b class="q-conclusa' + (x.vinta ? " turchese" : " fioco") + '">' + q + "</b></div>";
        (x.eventi || []).forEach(function (e) {
          // v24.5: partita ancora senza risultato in una schedina gia' persa
          html += '<div class="riga-evento">' + (e.preso == null ? '<span class="segno no">–' :
            '<span class="segno' + (e.preso ? "" : " no") + '">' + icona(e.preso ? "vinta" : "persa")) +
            '</span><span class="nome">' + esc(e.partita) + '</span><span class="es">' + esc(e.esito) + '</span><span class="rs">' + esc(e.ris) + "</span></div>";
        });
        html += '<span class="nota">Il modello dava ' + (x.prob < 0.01 ? probTesto(x.prob).replace("1 su", "una possibilità su") : "il " + pct(x.prob)) + (x.categoria === "sistemi" ? " di vincere almeno una combinazione" : " che uscisse tutto") + "</span></div>";
      });
      html += "</div>";
    }
    html += "</div>";

    return html + '<p class="nota-piccola">Ogni partita e ogni schedina restano salvate: contano tutte nei totali qui sopra, anche se non vengono elencate.<br><br>App versione ' + VERSIONE_APP + "</p>";
  }

  // v22.3: tolta "Sulla carta" (la prova delle giocate di valore): resta il modello
  // v37.1 (richiesta dell'utente): le pagine fuori dalla barra, raccolte in una
  var ALTRO = [["#/oggi", "Oggi", "Partite in corso, preferite e da giocare oggi"],
               ["#/valuebet", "Value bet", "Siti italiani sopra il prezzo giusto di Pinnacle, segnali e ritardi"],
               ["#/livevb", "Live VB", "Value bet all'intervallo"],
               ["#/live", "Analisi intervallo", "Le partite in pausa e cosa può succedere nel 2° tempo"],
               ["#/partite", "Partite del modello", "Le previsioni del nostro modello"],
               ["#/giocate", "Giocate", "Alta probabilità, quota alta, quota 1000, sistemi"],
               ["#/verifica", "Il modello", "Come sta andando il nostro modello"]];
  function vistaAltro() {
    return testa("Altro", "Le altre pagine dell'app") + '<div class="corpo"><section class="carta altro-lista">' +
      ALTRO.map(function (x) {
        return '<a class="altro-voce" href="' + x[0] + '"><span><b>' + esc(x[1]) + "</b><small>" + esc(x[2]) + "</small></span>" +
          icona("destra", "freccia") + "</a>";
      }).join("") + '</section><p class="nota-piccola">App versione ' + VERSIONE_APP + "</p></div>";
  }
  function vistaRisultati() {
    // v34.7 (richiesta dell'utente): accanto al modello la verifica dei filtri pronti (verifica_filtri.json, da
    // ~/archivio_quote/traccia_filtri.py)
    // v37.1: i filtri hanno il loro pulsante nella barra (#/filtri), il modello è in Altro (#/verifica): niente schede
    var filtri = stato.risultati === "filtri";
    return testa(filtri ? "Filtri" : "Il modello", filtri ? "Come stanno andando i filtri pronti" : "Come sta andando il nostro modello") +
      avvisoFuoriLinea() +
      '<div class="corpo">' + (filtri ? corpoVerificaFiltri() : corpoModello()) + "</div>";
  }
  function corpoVerificaFiltri() {
    if (!stato.verF) {
      if (!stato.verFStato) {
        stato.verFStato = "carica";
        caricaJson("verifica_filtri.json", "verF").then(function () { stato.verFStato = "fatto"; ridisegnaFermo(); });
      }
      return '<p class="testo fioco">' + (stato.verFStato === "fatto" ? "Verifica dei filtri non disponibile." : "Carico la verifica…") + "</p>";
    }
    var v = stato.verF, nomi = v.nomi || {};
    var html = '<p class="testo fioco">Dal ' + esc(dataBreve(data(v.dal))) + ": le partite che al calcio d'inizio avevano l'etichetta " +
      "di un filtro pronto. <b>Uscita</b> = quante volte la giocata del filtro è andata; <b>attesa</b> = la percentuale delle analisi " +
      "sull'archivio. Con meno di 100 casi i numeri ballano molto.</p>";
    // v37.3 (richiesta dell'utente, meno dispersiva): una riga per filtro invece di un riquadro
    html += '<section class="carta ver-lista"><div class="ver-riga ver-testa"><span>Filtro</span><span>Uscita</span><span>Attesa</span><span>Casi</span></div>' +
      (v.filtri || []).map(function (f) {
        var p = f.casi ? Math.round(100 * f.uscite / f.casi) : null;
        var tono = p == null || f.casi < 20 ? "" : p >= f.atteso ? " su" : p <= f.atteso - 10 ? " giu" : "";
        var dett = esc(f.giocata || "") + ": " + f.uscite + " su " + f.casi + (f.partite !== f.casi ? " (" + f.partite + " partite finite)" : "") +
          (f.in_attesa ? " · " + f.in_attesa + " in attesa" : "");
        return '<div class="ver-riga"><span class="ver-nome"><b>' + esc(f.nome) + "</b><small>" + dett + "</small></span>" +
          '<span class="ver-uscita' + tono + '">' + (p == null ? "–" : p + "%") + "</span><span>" + f.atteso + "%</span><span>" + f.casi +
          (f.casi && f.casi < 100 ? "<small>pochi</small>" : "") + "</span></div>" +
          // v35.5 (richiesta dell'utente): gli over 1,5 2T divisi per gol all'intervallo, con la quota minima della didascalia
          (f.fasce ? '<details class="ver-fasce"><summary>Per gol all\'intervallo</summary><div class="tabella"><span class="ti">All\'intervallo</span>' +
            '<span class="ti dx">Casi</span><span class="ti dx">Uscita</span><span class="ti dx">Quota min.</span>' + f.fasce.map(function (x) {
              return '<span class="c nome">' + esc(x.nome) + '</span><span class="c dx">' + x.casi + '</span><span class="c dx forte">' +
                (x.casi ? Math.round(100 * x.uscite / x.casi) + "%" : "–") + '</span><span class="c dx">' + esc(x.min) + "</span>";
            }).join("") + "</div></details>" : "");
      }).join("") + "</section>";
    var ultime = v.ultime || [];
    html += '<h2 class="titoletto">Ultime partite</h2>' + (ultime.length ? '<div class="sto-lista">' + ultime.map(function (u) {
      var d = data(u.inizio), r = u.ft ? u.ft[0] + "-" + u.ft[1] + (u.ht ? " <small>1T " + u.ht[0] + "-" + u.ht[1] + "</small>" : "") :
        (u.stato === "annullata" ? "annullata" : u.stato === "mancante" ? "senza risultato" : "–");
      var chip = u.filtri.map(function (k) {
        var e = u.esiti ? u.esiti[k] : undefined;
        return '<span class="pal-filtro' + (e === false ? " senza" : "") + '">' + (e === true ? "✓ " : e === false ? "✗ " : "") + esc(nomi[k] || k) + "</span>";
      }).join(" ");
      return '<div class="sto-riga"><span class="sto-nome"><b>' + esc(u.partita) + "</b><small>" + esc(dataBreve(d)) + " " + oraDi(d) + " · " +
        esc(nomeLega(u.campionato).nome) + (u.senza_pin ? " · senza Pinnacle" : "") + '</small><span class="pal-filtri" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">' +
        chip + '</span></span><span class="sto-ris"><b>' + r + "</b></span></div>";
    }).join("") + "</div>" : '<p class="testo fioco">Ancora nessuna partita iniziata.</p>') +
      '<p class="nota">✓ la giocata del filtro è uscita, ✗ no; senza segno: la situazione non c\'è stata (per esempio non era 0-0 al 10\' ' +
      "o pari al 75') o mancano i minuti dei gol. Si aggiorna a ogni giro del palinsesto; i minuti dei gol arrivano di solito il mattino dopo.</p>" +
      '<p class="nota-piccola">App versione ' + VERSIONE_APP + "</p>";
    return html;
  }

  // ---------------------------------------------------------------
  //  PALINSESTO (v26.5): le partite con le quote di Pinnacle senza
  //  margine e, per ognuna, come sono finite le partite del
  //  passato con la stessa identica quota (v26.6) (palinsesto.json, da palinsesto.py)
  // ---------------------------------------------------------------
  function senzaPalinsesto() {
    if (!stato.palCaricato) return '<div class="caricamento">Caricamento…</div>';
    return '<div class="vuoto"><h3>Nessun dato</h3>Non riesco a scaricare il palinsesto. Controlla la connessione e riprova.' +
           '<br><button data-ricarica="1">Riprova</button></div>';
  }
  // v27.5: Palinsesto pulito (richiesta dell'utente): quote Pinnacle, tutti i mercati nella pagina della partita
  // e filtro per mercato e fascia di probabilità (tolte le partite del passato con la stessa quota)
  var P_MERCATI = [["tutti", "Tutti i mercati"], ["1x2", "1X2"], ["dc", "Doppia chance"], ["ou", "Under/Over"],
                   ["gng", "Gol/NoGol"], ["pt", "Primo tempo"]];
  // v28.2: fasce orarie (ora italiana), per il filtro e per dividere l'elenco
  var P_ORE = [["tutte", "Tutte le ore"], ["notte", "Notte (0–6)"], ["mattina", "Mattina (6–12)"],
               ["pomeriggio", "Pomeriggio (12–18)"], ["sera", "Sera (18–24)"]];
  function fasciaOra(d) {
    var h = d.getHours();
    return h < 6 ? "notte" : h < 12 ? "mattina" : h < 18 ? "pomeriggio" : "sera";
  }
  function nomeFasciaOra(k) {
    for (var i = 0; i < P_ORE.length; i++) if (P_ORE[i][0] === k) return P_ORE[i][1];
    return k;
  }
  function senzaAccenti(t) {
    t = String(t || "").toLowerCase();
    return t.normalize ? t.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : t;
  }
  // in corso: iniziata da meno di 2 ore e un quarto e senza risultato (v28.3); dalla v36.9 col risultato dal vivo, se c'e'
  function palInCorso(m) {
    var v = liveDi(m);
    if (v) return LIVE_IN_CORSO.indexOf(v.s) >= 0;
    var t = data(m.inizio).getTime(), ora = Date.now();
    return !m.risultato && t <= ora && ora < t + 135 * 60000;
  }
  // v36.9 (richiesta dell'utente): risultati dal vivo (live.json, da ~/archivio_quote/live.py ogni minuto dalle 9 all'una)
  var LIVE_IN_CORSO = ["1H", "HT", "2H", "ET", "BT", "P", "LIVE", "INT", "SUSP"];
  var LIVE_FINITA = ["FT", "AET", "PEN"];
  function liveDi(m) {
    var l = stato.live;
    if (!l || !l.partite || !l.partite[m.id] || Date.now() - data(l.generato).getTime() > 20 * 60000) return null;
    var v = l.partite[m.id];
    return LIVE_IN_CORSO.indexOf(v.s) >= 0 || LIVE_FINITA.indexOf(v.s) >= 0 ? v : null;
  }
  function liveTesto(v) {
    var g = v.g[0] + "-" + v.g[1];
    if (v.s === "HT") return "INTERVALLO " + g;
    if (v.s === "BT") return "PAUSA SUPPL. " + g;
    if (v.s === "P") return "RIGORI " + g;
    if (v.s === "SUSP" || v.s === "INT") return "SOSPESA " + g;
    if (LIVE_FINITA.indexOf(v.s) >= 0) return "FINITA " + g;
    return g + " · " + (v.m != null ? v.m + (v.x ? "+" + v.x : "") + "'" : "in corso");
  }
  function liveBadge(m) {
    var v = liveDi(m);
    if (!v) return palInCorso(m) ? '<span class="badge">IN CORSO</span>' : "";
    return '<span class="badge ' + (LIVE_FINITA.indexOf(v.s) >= 0 ? "uff" : "vivo") + '">' + esc(liveTesto(v)) + "</span>";
  }
  function liveGol(v) {
    return (v.gol || []).map(function (x) { return x[0] + "' " + (x[1] ? "ospite" : "casa"); }).join(" · ");
  }
  // un menu a tendina dei filtri (v28.2, richiesta dell'utente al posto delle righe di pulsanti)
  function tendina(campo, etichetta, opzioni, largo) {
    return '<label class="tendina' + (largo ? " larga" : "") + '"><span>' + etichetta + "</span>" + selectP(campo, opzioni) + "</label>";
  }
  function selectP(campo, opzioni, cls, nome) {
    var attuale = campo === "pLega" && legheScelte().length > 1 ? "__piu" : stato[campo];
    var html = '<select data-psel="' + campo + '" data-agg="sel-' + campo + '"' + (cls ? ' class="' + cls + '"' : "") +
               (nome ? ' aria-label="' + nome + '"' : "") + ">";
    opzioni.forEach(function (o) {
      if (o.gruppo) {
        html += '<optgroup label="' + esc(o.gruppo) + '">' + o.voci.map(function (v) {
          return '<option value="' + esc(v[0]) + '"' + (attuale === v[0] ? " selected" : "") + ">" + esc(v[1]) + "</option>";
        }).join("") + "</optgroup>";
      } else {
        html += '<option value="' + esc(o[0]) + '"' + (attuale === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }
    });
    return html + "</select>";
  }
  // v28.4 (richiesta dell'utente): filtri a scelta, combinabili: mercato, quota da-a e probabilità da-a con le barre,
  // e l'ordine (orario, probabilità, quota più bassa o più alta). Un esito passa se rispetta tutti i filtri insieme.
  // Gradini della barra della quota; l'ultimo vuol dire "nessun limite".
  var Q_PASSI = [1.01, 1.10, 1.20, 1.30, 1.40, 1.50, 1.60, 1.70, 1.80, 1.90, 2.00, 2.20, 2.40, 2.60, 2.80, 3.00,
                 3.50, 4.00, 5.00, 6.00, 8.00, 10, 15, 20, 0];
  var Q_ULTIMO = Q_PASSI.length - 1;
  var P_ORDINI = [["ora", "Per orario"], ["prob", "Dalla più probabile"], ["qbassa", "Dalla quota più bassa"],
                  ["qalta", "Dalla quota più alta"],
                  ["fin36", "Più gol nel finale del 1° tempo"], ["fin76", "Più gol nel finale della partita"]];   // v37.2: al posto della sezione
  function testoQuotaPasso(i) { return i >= Q_ULTIMO ? "nessun limite" : quota(Q_PASSI[i]); }
  function filtroAttivo() {
    return stato.pMercato !== "tutti" || stato.pEsito !== "tutti" || stato.pQmin > 0 || stato.pQmax < Q_ULTIMO || stato.pPmin > 0 || stato.pPmax < 100;
  }
  // la doppia chance non ha la quota di Pinnacle: per il filtro conta la quota giusta
  function quotaEsito(e) { return e[1] || (e[2] ? 1 / e[2] : null); }
  // v28.7 (richiesta dell'utente): il mercato può essere un gruppo (tutte le linee) o uno preciso ("k:ou_1.5"),
  // e si può scegliere l'esito (1, X, 2, Over, Under, Gol...)
  function tipoEsito(nome) { return String(nome).split(" ")[0]; }
  // f: i campi del filtro (di solito stato; v33.7 anche un filtro pronto o salvato, per le etichette)
  function mercatoPassa(mk, f) {
    f = f || stato;
    if (f.pMercato === "tutti") return true;
    if (f.pMercato.indexOf("k:") === 0) return mk.k === f.pMercato.slice(2);
    return mk.gruppo === f.pMercato;
  }
  function esitoPassa(mk, e, f) {
    f = f || stato;
    if (!mercatoPassa(mk, f)) return false;
    if (f.pEsito !== "tutti" && tipoEsito(e[0]) !== f.pEsito) return false;
    var p = e[2] * 100, q = quotaEsito(e);
    if (p < f.pPmin - 1e-9 || p > f.pPmax + 1e-9) return false;
    if (f.pQmin > 0 && !(q >= Q_PASSI[f.pQmin] - 1e-9)) return false;
    if (f.pQmax < Q_ULTIMO && !(q <= Q_PASSI[f.pQmax] + 1e-9)) return false;
    return true;
  }
  // gli esiti della partita che passano i filtri, nell'ordine scelto (di solito dal più probabile)
  function esitiScelti(m) {
    var v = [];
    (m.mercati || []).forEach(function (mk) {
      mk.esiti.forEach(function (e) {
        if (esitoPassa(mk, e)) v.push({ mercato: mk.nome, k: mk.k, nome: e[0], q: e[1], qf: quotaEsito(e), p: e[2] });
      });
    });
    if (stato.pOrdine === "qbassa") v.sort(function (a, b) { return a.qf - b.qf; });
    else if (stato.pOrdine === "qalta") v.sort(function (a, b) { return b.qf - a.qf; });
    else v.sort(function (a, b) { return b.p - a.p; });
    return v;
  }
  function nomeEsito(e) {
    // "1", "X", "1X" da soli non dicono di che mercato sono; l'Over del primo tempo va distinto da quello finale
    if (/^(1|X|2|1X|12|X2)$/.test(e.nome)) return e.mercato + ": " + e.nome;
    return e.nome + (e.k.indexOf("pt_") === 0 ? " 1° tempo" : "");
  }
  function nomeOpzione(lista, k) {
    for (var i = 0; i < lista.length; i++) if (lista[i][0] === k) return lista[i][1];
    return k;
  }
  // i filtri accesi, come etichette che si tolgono con un tocco
  function filtriAccesi() {
    var v = [];
    if (stato.pOra !== "tutte") v.push(["pOra", nomeFasciaOra(stato.pOra)]);
    legheScelte().forEach(function (l, i) { v.push(["pLega:" + i, nomeLega(l).nome]); });
    if (stato.pMaschili) v.push(["pMaschili", "Senza femminili e coppe"]);   // v35.4
    if (stato.pMercato !== "tutti") v.push(["pMercato", nomeMercatoFiltro(stato.pMercato)]);
    if (stato.pEsito !== "tutti") v.push(["pEsito", "Esito " + stato.pEsito]);
    if (stato.pQmin > 0 || stato.pQmax < Q_ULTIMO) {
      v.push(["quota", stato.pQmax >= Q_ULTIMO ? "Quota da " + quota(Q_PASSI[stato.pQmin]) :
        stato.pQmin === 0 ? "Quota fino a " + quota(Q_PASSI[stato.pQmax]) :
        "Quota " + quota(Q_PASSI[stato.pQmin]) + "–" + quota(Q_PASSI[stato.pQmax])]);
    }
    if (stato.pPmin > 0 || stato.pPmax < 100) {
      v.push(["prob", stato.pPmax >= 100 ? "Prob. da " + stato.pPmin + "%" : stato.pPmin === 0 ? "Prob. fino a " + stato.pPmax + "%" :
        "Prob. " + stato.pPmin + "–" + stato.pPmax + "%"]);
    }
    if (stato.pOrdine !== "ora") v.push(["pOrdine", nomeOpzione(P_ORDINI, stato.pOrdine)]);
    stoCriteri().forEach(function (c, i) { v.push(["sto:" + i, stoEtichetta(c)]); });   // v30.2
    quoteCriteri().forEach(function (c, i) { v.push(["q:" + i, etichettaQuota(c)]); });   // v31.8
    return v;
  }
  function togliFiltro(k) {
    if (k === "quota") { stato.pQmin = 0; stato.pQmax = Q_ULTIMO; }
    else if (k === "prob") { stato.pPmin = 0; stato.pPmax = 100; }
    else if (k === "pOra" || k === "pLega") stato[k] = "tutte";
    else if (k === "pMercato") { stato.pMercato = "tutti"; stato.pEsito = "tutti"; }
    else if (k === "pEsito") stato.pEsito = "tutti";
    else if (k === "pOrdine") stato.pOrdine = "ora";
    else if (k === "pMaschili") stato.pMaschili = 0;
    else if (k.indexOf("pLega:") === 0) {
      var ll = legheScelte();
      ll.splice(Number(k.slice(6)), 1);
      scriviLeghe(ll);
    }
    else if (k.indexOf("q:") === 0) {
      var qq = quoteCriteri();
      qq.splice(Number(k.slice(2)), 1);
      stato.pQuote = JSON.stringify(qq);
      stato.qModifica = null;
    }
    else if (k.indexOf("sto:") === 0) {
      var cr = stoCriteri();
      cr.splice(Number(k.slice(4)), 1);
      stato.pSto = JSON.stringify(cr);
      stato.stoModifica = null;
    }
  }
  var nomiMercati = {};   // "ou_1.5" -> "Under/Over 1,5", dai dati del palinsesto
  function nomeMercatoFiltro(v) {
    if (v.indexOf("k:") === 0) return nomiMercati[v.slice(2)] || v.slice(2);
    return nomeOpzione(P_MERCATI, v) + (v === "ou" ? " (tutte le linee)" : v === "pt" ? " (tutto)" : "");
  }
  function linea(k) { return parseFloat(k.split("_").pop()) || 0; }
  function opMercati(partite) {
    var visti = {};
    partite.forEach(function (m) { (m.mercati || []).forEach(function (mk) { visti[mk.k] = mk.nome; }); });
    nomiMercati = visti;
    function voci(filtro) {
      return Object.keys(visti).filter(filtro).sort(function (a, b) { return linea(a) - linea(b); })
        .map(function (k) { return ["k:" + k, visti[k]]; });
    }
    return [["tutti", "Tutti i mercati"]].concat([
      { gruppo: "Partita", voci: [["1x2", "1X2"], ["dc", "Doppia chance"], ["gng", "Gol/NoGol"], ["ou", "Under/Over, tutte le linee"]] },
      { gruppo: "Under/Over, una linea", voci: voci(function (k) { return k.indexOf("ou_") === 0; }) },
      { gruppo: "Primo tempo", voci: [["pt", "Primo tempo, tutti i mercati"]].concat(voci(function (k) { return k === "pt_1x2"; }))
        .concat(voci(function (k) { return k.indexOf("pt_ou_") === 0; })) }
    ]).filter(function (o) { return !o.gruppo || o.voci.length; });
  }
  // gli esiti che hanno senso per il mercato scelto
  function esitiDelMercato() {
    var v = stato.pMercato, k = v.indexOf("k:") === 0 ? v.slice(2) : v;
    if (k === "1x2" || k === "pt_1x2") return ["1", "X", "2"];
    if (k === "dc") return ["1X", "12", "X2"];
    if (k === "gng") return ["Gol", "NoGol"];
    if (k === "ou" || k.indexOf("ou_") === 0 || k.indexOf("pt_ou_") === 0) return ["Over", "Under"];
    if (k === "pt") return ["1", "X", "2", "Over", "Under"];
    return ["1", "X", "2", "1X", "12", "X2", "Gol", "NoGol", "Over", "Under"];
  }
  // v28.9 (sul modello di OddAlerts): filtri pronti da un tocco e filtri salvati dall'utente (in questo telefono)
  var CAMPI_FILTRO = ["pOra", "pLega", "pMercato", "pEsito", "pQmin", "pQmax", "pPmin", "pPmax", "pOrdine", "pSto", "pQuote", "pMaschili"];
  var FILTRO_VUOTO = { pOra: "tutte", pLega: "tutte", pMercato: "tutti", pEsito: "tutti", pQmin: 0, pQmax: 24,
                       pPmin: 0, pPmax: 100, pOrdine: "ora", pSto: "[]", pQuote: "[]", pMaschili: 0 };
  // v35.4 (scelta dell'utente): femminili e coppe, che il filtro "over 1,5 2T quota" lascia fuori (stesse espressioni di
  // femm_coppa in ~/archivio_quote/avvisi.py)
  var FEMM_CAMP = /\b(women|woman|femenil|femenin[oa]?|f[eé]minine?|femminile|frauen|damallsvenskan|vrouwen|kvinner|naisten|wsl|ladies|liga f)\b/i;
  var FEMM_SQ = /(\sW|\s\(W\)|\s[Ww]omen|\s[Ll]adies)$/;
  var COPPA = /\b(cup|copa|coppa|coupe|pokal|ta[çc]a|beker|kupa|puchar|trophy|troph[ée]e|trofeo|shield|supercopa|supercoppa|supercup)\b/i;
  function femmCoppa(m) {
    var c = m.campionato || "";
    return FEMM_CAMP.test(c) || COPPA.test(c) || FEMM_SQ.test(m.casa || "") || FEMM_SQ.test(m.fuori || "");
  }
  // v31.8 (richiesta dell'utente): più campionati insieme. pLega resta "tutte" o un nome (come prima, anche nei filtri
  // salvati); con due o più campionati diventa la lista in JSON
  function legheScelte(v) {
    if (v === undefined) v = stato.pLega;
    if (!v || v === "tutte") return [];
    if (v.charAt(0) === "[") { try { var l = JSON.parse(v); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
    return [v];
  }
  function scriviLeghe(l) { stato.pLega = !l.length ? "tutte" : l.length === 1 ? l[0] : JSON.stringify(l); }
  function scegliLega(v) {
    if (v === "tutte") { stato.pLega = "tutte"; return; }
    if (v === "__piu") return;
    var l = legheScelte();
    if (l.indexOf(v) < 0) l.push(v);
    scriviLeghe(l);
  }
  // v31.8 (richiesta dell'utente): la quota di Pinnacle di un esito qualsiasi (es. Over 2,5 al massimo 1,90),
  // anche se si gioca un altro mercato
  function quoteCriteri() {
    try { var v = JSON.parse(stato.pQuote || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function etichettaQuota(c) {
    var mk = nomiMercati[c.k] || c.k;
    return "Quota " + (/^(1|X|2|1X|12|X2)$/.test(c.nome) ? mk + ": " + c.nome : c.nome + (c.k.indexOf("pt_") === 0 ? " 1° tempo" : "")) +
      (c.op === "max" ? " fino a " : " da ") + quota(c.val);
  }
  function quotePassano(m, criteri) {
    for (var i = 0; i < criteri.length; i++) {
      var c = criteri[i], q = null;
      (m.mercati || []).forEach(function (mk) {
        if (mk.k === c.k) mk.esiti.forEach(function (e) { if (e[0] === c.nome) q = quotaEsito(e); });
      });
      // v33.6 (richiesta dell'utente): se la partita non ha quell'esito su Pinnacle il criterio non la scarta
      if (q && (c.op === "max" ? q > c.val + 1e-9 : q < c.val - 1e-9)) return false;
    }
    return true;
  }
  function quotePannello(partite) {
    var visti = {}, ordine = [];
    partite.forEach(function (m) {
      (m.mercati || []).forEach(function (mk) {
        if (!visti[mk.k]) { visti[mk.k] = { nome: mk.nome, esiti: [] }; ordine.push(mk.k); }
        mk.esiti.forEach(function (e) { if (visti[mk.k].esiti.indexOf(e[0]) < 0) visti[mk.k].esiti.push(e[0]); });
      });
    });
    ordine.sort(function (a, b) { return (a.indexOf("pt_") === 0) - (b.indexOf("pt_") === 0) || (a.indexOf("ou_") >= 0) - (b.indexOf("ou_") >= 0) || linea(a) - linea(b); });
    var nv = stato.qNuovo;
    var trovato = false;
    var opz = ordine.map(function (k) {
      return '<optgroup label="' + esc(visti[k].nome) + '">' + visti[k].esiti.map(function (n) {
        var v = k + "|" + n;
        if (nv.sel === v) trovato = true;
        return '<option value="' + esc(v) + '"' + (nv.sel === v ? " selected" : "") + ">" + esc(n) +
          (k.indexOf("pt_") === 0 ? " 1° tempo" : "") + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
    if (!trovato) {   // v32.9: l'esito del criterio che si corregge, anche se oggi non c'è nel palinsesto
      var pz = String(nv.sel).split("|");
      opz = '<option value="' + esc(nv.sel) + '" selected>' + esc(pz.slice(1).join("|")) + (pz[0].indexOf("pt_") === 0 ? " 1° tempo" : "") +
        "</option>" + opz;
    }
    var criteri = quoteCriteri();
    var h = '<div class="pal-barre-titolo">Quota di un esito</div>';
    h += criteri.length ? '<div class="sto-criteri">' + criteri.map(function (c, i) {
      return '<div class="sto-criterio' + (stato.qModifica === i ? " in-modifica" : "") + '"><button data-pquotatogli="' + i +
        '" aria-label="Togli il criterio">×</button><button class="sto-testo" data-pquotamodifica="' + i + '">' +
        esc(etichettaQuota(c)) + "</button></div>";
    }).join("") + "</div>" : "";
    h += '<div class="tendine sto-nuovo">' +
      '<label class="tendina"><span>Esito</span><select data-pqnuovo="sel">' + opz + "</select></label>" +
      '<label class="tendina"><span>Condizione</span><select data-pqnuovo="op"><option value="max"' + (nv.op === "max" ? " selected" : "") +
      '>Al massimo</option><option value="min"' + (nv.op === "min" ? " selected" : "") + ">Almeno</option></select></label>" +
      '<label class="tendina"><span>Quota</span><input type="text" inputmode="decimal" data-pqval="1" value="' +
      esc(String(nv.val).replace(".", ",")) + '"></label></div>' +
      bottoniCriterio("pquota", stato.qModifica) +
      '<p class="pal-spiega">Quota di Pinnacle di quell\'esito, anche se giochi un altro mercato. Esempio: Over 2,5 al massimo 1,90 ' +
      "e, come mercato, Over 0,5 1° tempo. Le partite senza quell'esito su Pinnacle restano.</p>";
    return h;
  }
  // v32.9 (richiesta dell'utente): toccando un criterio si corregge al suo posto
  function bottoniCriterio(pre, modifica) {
    if (modifica == null) return '<button class="chip leggero sto-aggiungi" data-' + pre + 'aggiungi="1">+ Aggiungi criterio</button>' +
      '<p class="pal-spiega">Tocca un criterio per correggerlo.</p>';
    return '<div class="sto-bottoni"><button class="chip attivo sto-aggiungi" data-' + pre + 'aggiungi="1">Salva modifica</button>' +
      '<button class="chip leggero sto-aggiungi" data-' + pre + 'annulla="1">Annulla</button></div>';
  }
  // v32.1 (scelta dell'utente): al posto dei 7 filtri pronti di prima, i tre provati sull'archivio per i gol in ritardo
  function sto(chi, cosa, val, n) { return { chi: chi, cosa: cosa, op: "min", val: val, n: n }; }
  function stoMax(chi, cosa, val, n) { return { chi: chi, cosa: cosa, op: "max", val: val, n: n }; }
  function qmax(k, nome, val) { return { k: k, nome: nome, op: "max", val: val }; }
  function qmin(k, nome, val) { return { k: k, nome: nome, op: "min", val: val }; }   // v35.3
  var FILTRI_PRONTI = [
    // v33.4 (scelta dell'utente): tolti i tre filtri pronti della v32.1 (casa gol, ospite gol, over 0,5 su 0-0)
    // v33.0 (richiesta dell'utente): il suo filtro per il gol dal 76' più il filtro A dell'analisi del 18/12/2026
    // (archivio, partite con i minuti dei gol, come lo calcola l'app: 2026 60,5% su 3.315, 2025 59,6% su 1.946)
    { id: "gol75", nome: "gol 75'", quasi: [["s", 2, 1], ["s", 5, 0.1]], quasiPiu: 5, f: {
      pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]),
      pSto: JSON.stringify([sto("ct", "m2t", 1.5, 8), sto("ot", "m2t", 1.5, 8), sto("ct", "o05", 8, 8), sto("ot", "o05", 8, 8),
                            sto("ct", "mt", 3.4, 10), sto("ot", "mt", 4, 10), sto("cl", "mt", 3.2, 10),   // v33.8: campionato
                            sto("cl", "g76", 53, 10)]) },   // v35.1: 53% invece di 57% (più partite, −0,2/−0,6 punti)   // v33.9: campionato con tanti gol dopo il 75'
      nota: "Al 75': almeno un altro gol (esce 6 volte su 10).\nQuota minima: avanti di 2+ → 1,56 · pari con gol → 1,63 · avanti di 1 → 1,70 · 0-0 → meglio saltare" },
    // v33.2 (scelta dell'utente): gol fra il 31' e la fine del 1° tempo; analisi del 18/12/2026 sull'archivio (2026 53,0% su 2.064,
    // 2025 54,0% su 1.163, base 39%); quote minime prudenti, dall'anno peggiore
    { id: "gol30", nome: "gol 30'", f: { pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]),
      pSto: JSON.stringify([sto("ct", "mt", 4.1, 10), sto("ot", "mt", 4, 10), sto("cl", "p1t", 81, 10)]) },   // v33.9: campionato
      nota: "Al 30': almeno un altro gol nel 1° tempo (esce più di 1 volta su 2).\nQuota minima: avanti di 2+ → 1,78 · avanti di 1 → 1,82 · pari con gol → 1,90 · 0-0 → meglio saltare" },
    // v33.3 (scelta dell'utente): Over 0,5 1° tempo sullo 0-0; analisi del 18/12/2026 (0-0 al 10': 2026 74,8% su 2.740, 2025 76,2%,
    // base 62%); quote minime dall'anno peggiore. Le quote live dell'archivio (22/11-4/12) pagavano in media ~1,27: di rado sopra
    { id: "over05_1t", nome: "over 0,5 1T", quasi: [["s", 1, 0.1], ["s", 2, 0.1], ["q", 0, 0.05]], quasiPiu: 7, f: { pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]), pSto: JSON.stringify([sto("ct", "mt", 3.8, 10), sto("ot", "mt", 3.8, 10), sto("cl", "mt", 3.2, 10)]) },   // v33.8: campionato
      nota: "Sullo 0-0: Over 0,5 1° tempo (prima del via esce 8 volte su 10).\nQuota minima: 5' → 1,26 · 8' → 1,30 · 10' → 1,34 · 12' → 1,37 · 15' → 1,43 · 20' → 1,58\nDal vivo spesso pagano meno: gioca solo se la trovi." },
    // v33.5 (scelta dell'utente): pareggio finale dal vivo; analisi del 18/12/2026. Storico (233.000 partite): 0-0 al 75' 70-71%;
    // quota X di Pinnacle ≤3,20 (9.200 partite 2026 dei campionati maggiori): 0-0 al 75' 76/64%. Insieme non giudicabile (poche
    // partite): quote minime prudenti, dal semestre peggiore con la sola quota
    { id: "pareggio", nome: "pareggio", quasi: [["s", 0, 0.1], ["s", 1, 0.1], ["q", 0, 0.1]], quasiPiu: 5, f: {
      pQuote: JSON.stringify([qmax("1x2", "X", 3.2)]),
      pSto: JSON.stringify([stoMax("ct", "mt", 2, 10), stoMax("ot", "mt", 2, 10), stoMax("cl", "mt", 2.4, 10),   // v33.8: campionato (v35.0: 2,4 invece di 2,2)
                            stoMax("cl", "g76", 36, 10)]) },   // v35.0: 36% invece di 33% (più partite, −1-2 punti)   // v33.9: campionato con pochi gol dopo il 75'
      nota: "Dal vivo, con la partita in parità: X finale.\nQuota minima sullo 0-0: 70' → 1,42 · 75' → 1,32 · 80' → 1,24\nQuota minima pari con gol: 70' → 1,54 · 75' → 1,41 · 80' → 1,31\nSe una squadra è avanti di un gol: non giocarlo." },
    // v33.9 (scelta dell'utente): due filtri nuovi dall'analisi del 18/12/2026 (archivio, 204.673 partite, scelto sul 2025 e
    // controllato sul 2026); quota di Pinnacle dalle quote tipo Pinnacle di football-data 2026 (campionati maggiori), da sola:
    // con il campionato non giudicabile (lì i campionati con così pochi o tanti gol quasi non ci sono). Quote minime dall'anno peggiore
    { id: "pochi_gol", nome: "pochi gol", quasi: [["s", 0, 0.1], ["q", 0, 0.05]], quasiPiu: 7, f: {
      pQuote: JSON.stringify([qmax("ou_2.5", "Under 2,5", 1.8)]),
      pSto: JSON.stringify([stoMax("cl", "mt", 2, 10)]) },   // v35.0: 2,0 invece di 1,9
      nota: "NoGol prima della partita: quota minima 1,66.\nDal vivo, «nessun altro gol» fino alla fine. Quota minima:\n0-0: 60' → 1,83 · 65' → 1,65 · 70' → 1,53\n1-0, 0-1 o 1-1 al 70' → 1,86" },
    { id: "gol", nome: "gol", quasi: [["s", 0, 0.1], ["q", 0, 0.05]], quasiPiu: 3, f: {
      pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]),
      pSto: JSON.stringify([sto("cl", "mt", 3.7, 10), sto("ot", "mt", 3.1, 5)]) },   // v35.0: 3,7 invece di 3,9
      nota: "Gol (segnano tutte e due) prima della partita: quota minima 1,61.\nAll'intervallo, se ha segnato una squadra sola: 1-0 → 1,97 · 0-1 → 1,83" },
    // v34.3 (scelta dell'utente): Over 1,5 1° tempo; analisi del 18/12/2026 (archivio, 2025→2026): 54,4/55,4% (base 35/36%);
    // dal vivo con 1 gol al 15'/20'/25'/30' un altro nel 1T 75/69/62/53% (anno peggiore). Over 2,5 Pinnacle ≤1,60 (scelta
    // dell'utente al posto di 1,50): da solo Over 1,5 1T 47/46% contro 36/37% (football-data 2026, campionati maggiori)
    { id: "over15_1t", nome: "over 1,5 1T", quasi: [["s", 0, 0.1], ["q", 0, 0.05]], quasiPiu: 6, f: {
      pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]),
      pSto: JSON.stringify([sto("cl", "mt", 3.8, 10), sto("ot", "mt", 2.5, 5)]) },   // v35.1: 3,8 invece di 4,0
      nota: "Over 1,5 1° tempo. Prima del via: quota minima 1,91.\nDal vivo, con 1 gol già fatto, un altro nel 1° tempo. Quota minima: 15' → 1,34 · 20' → 1,45 · 25' → 1,66 · 30' → 1,98\nSullo 0-0 meglio aspettare il primo gol (al 10' servono quote da 2,49)." },
    // v34.4 (scelta dell'utente, dopo un video su YouTube): almeno 2 gol nel 2° tempo, da giocare all'intervallo; analisi del
    // 18/12/2026 (archivio, 2025→2026): campionato ≥4,0 gol 63,9/63,1% (base 45/46%); per punteggio all'intervallo quote minime
    // dall'anno peggiore. Over 2,5 Pinnacle ≤1,60 da solo: 57/60% contro 47/49% (football-data 2026, campionati maggiori)
    { id: "over15_2t", nome: "over 1,5 2T", quasi: [["s", 0, 0.1], ["q", 0, 0.05]], quasiPiu: 8, f: {
      pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]),
      pSto: JSON.stringify([sto("cl", "mt", 3.8, 10)]) },   // v35.0: 3,8 invece di 4,0
      nota: "All'intervallo: almeno altri 2 gol nella partita (= Over 1,5 2° tempo).\nQuota minima, con l'Over della partita intera da giocare:\n" +
        // v35.7 (richiesta dell'utente): quote minime ricalcolate col filtro di adesso (campionato ≥3,8), anno peggiore fra 2025 e
        // 2026: 0-0 56,8/58,8% · 1 gol 62,6/61,1 · 1-1 60,9/61,7 · 2-0 67,1/65,6 · 3+ 70,2/71,4 (prima 2,06/1,68/1,71/1,58/1,46)
        "0-0 → Over 1,5: 1,76 · 1-0 o 0-1 → Over 2,5: 1,64 · 1-1 → Over 3,5: 1,64 · 2-0 o 0-2 → Over 3,5: 1,52 · 3 o più gol → Over (gol fatti + 1,5): 1,42" },   // v34.5
    // v35.6 (scelta dell'utente): over 1,5 2T con in più casa e ospite da tanti gol (tutte, gol totali ≥4,0 nelle ultime 10).
    // Archivio, scelto sul 2025 e controllato sul 2026: 69,4/69,2% contro 64,1/64,3% (2.516 partite nel 2026, ~7 al giorno);
    // all'intervallo 0-0 65,1/63,5 · 1 gol 67,5/67,1 · 2 gol 68,2/69,4 · 3+ 73,5/73,1. Quote minime dall'anno peggiore
    { id: "over15_2t_f", nome: "over 1,5 2T forte", f: {
      pQuote: JSON.stringify([qmax("ou_2.5", "Over 2,5", 1.6)]),
      pSto: JSON.stringify([sto("cl", "mt", 3.8, 10), sto("ct", "mt", 4, 10), sto("ot", "mt", 4, 10)]) },
      nota: "All'intervallo: almeno altri 2 gol nella partita (= Over 1,5 2° tempo), con campionato e squadre da tanti gol (esce 7 volte su 10).\n" +
        "Quota minima, con l'Over della partita intera da giocare:\n" +
        // v35.7: come l'app (10 partite a squadra), 1-1 e 2-0 separati: 0-0 69,8/64,1 · 1 gol 68,9/66,8 · 1-1 62,7/68,9 · 2-0 73,7/71,3 · 3+ 73,9/72,3
        "0-0 → Over 1,5: 1,56 · 1-0 o 0-1 → Over 2,5: 1,50 · 1-1 → Over 3,5: 1,59 · 2-0 o 0-2 → Over 3,5: 1,40 · 3 o più gol → Over (gol fatti + 1,5): 1,38" },
    // v35.2 (scelta dell'utente): la stessa giocata per i campionati importanti, con la sola quota di Pinnacle: Over 2,5 fino a
    // 1,50 (pQmax 5 = 1,50 in Q_PASSI), come filtro sul mercato, così entrano solo le partite che hanno quella quota.
    // football-data 2026, campionati maggiori: Over 1,5 2T 60/64% (tutte 47/49%); lo storico delle squadre in più non aiuta
    // v35.3 (scelta dell'utente): + X di Pinnacle almeno 4,50 (c'è una favorita): 62,7/66,5% contro 60,3/64,1%, ~7 partite su 10
    // v35.4 (scelta dell'utente, dopo il 19/12: femminili 0 su 3, coppa 0 su 1): senza femminili e coppe, mai provate
    { id: "over15_2t_q", nome: "over 1,5 2T quota", f: { pMercato: "k:ou_2.5", pEsito: "Over", pQmax: 5, pMaschili: 1,
      pQuote: JSON.stringify([qmin("1x2", "X", 4.5)]) },
      nota: "All'intervallo: almeno altri 2 gol nella partita (= Over 1,5 2° tempo), nelle partite con Over 2,5 di Pinnacle fino a 1,50 e una favorita (X almeno 4,50). Senza femminili e coppe.\nQuota minima, con l'Over della partita intera da giocare:\n" +
        // v35.8 (richiesta dell'utente): Betfair chiusura + football-data 2020-24 e football-data 2026, ~1.700 partite; periodo peggiore:
        // 0-0 61,8/65,3% · 1 gol 55,2/66,0 · 1-1 59,5/67,6 · 2-0 61,4/59,8 · 3+ 63,2/59,6 (prima 1,75 / 1,55 / 1,80)
        "0-0 → Over 1,5: 1,62 · 1-0 o 0-1 → Over 2,5: 1,81 · 1-1 → Over 3,5: 1,68 · 2-0 o 0-2 → Over 3,5: 1,67 · 3 o più gol → Over (gol fatti + 1,5): 1,68" },
    // v36.3 (scelta dell'utente, filtro A): Over 3,5 della partita prima del via. Archivio (204.673 partite, scelto sul 2025 e
    // controllato sul 2026): 63,8/61,2% contro 30,4/31,6% di tutte, ~4 partite al giorno; quota minima dall'anno peggiore.
    // Pinnacle dal 7/12 (16 partite): uscite 75%, Pinnacle 56% (quota ~1,69): troppo poche per dire che batte il mercato
    { id: "over35", nome: "over 3,5", f: {
      pSto: JSON.stringify([sto("cl", "mt", 3.8, 10), sto("ct", "mt", 4, 10), sto("ot", "mt", 4, 10)]) },
      nota: "Over 3,5 della partita, prima del via (esce 6 volte su 10).\nQuota minima 1,63.\nSpesso le quote sono già intorno a 1,65-1,70: gioca solo se la trovi sopra la minima." },
    // v36.4 (scelta dell'utente): tre filtri nuovi su esiti che nessun filtro copriva, dalla ricerca del 20/12/2026 (archivio,
    // 3.391 criteri, scelto sul 2025 e controllato sul 2026; con 3 criteri si perdevano 8-12 punti, con 2 reggono). Prima del via.
    // Quote minime dall'anno peggiore. Pinnacle dal 7/12: 2-13 partite a filtro, non si può dire se battono il mercato
    { id: "casa", nome: "vince la casa", f: {   // 79,7/78,4% (base 43/44%), 607 partite nel 2026
      pSto: JSON.stringify([stoMax("ct", "ms2t", 0.5, 10), sto("ot", "ms", 2.6, 10)]) },
      nota: "1 (vince la casa), prima del via: una casa che nel 2° tempo non subisce quasi mai contro un'ospite che prende tanti gol (esce 8 volte su 10).\nQuota minima 1,28." },
    { id: "ospite", nome: "vince l'ospite", f: {   // 72,0/69,7% (base 31%), 554 partite nel 2026
      pSto: JSON.stringify([sto("ct", "ms", 2.4, 10), sto("ot", "v", 6, 8)]) },
      nota: "2 (vince l'ospite), prima del via: una casa che subisce tanti gol contro un'ospite che ha vinto almeno 6 delle ultime 8 (esce 7 volte su 10).\nQuota minima 1,43." },
    { id: "under25", nome: "under 2,5", f: {   // 78,8/74,7% (base 48/47%), 367 partite nel 2026
      pSto: JSON.stringify([sto("cc", "x", 3, 5), stoMax("cl", "mt", 1.8, 10)]) },
      nota: "Under 2,5 della partita, prima del via: campionato da pochissimi gol e una casa che pareggia spesso in casa (esce 3 volte su 4).\nQuota minima 1,34." },
    // v36.5 (scelta dell'utente): filtri per il live dalla ricerca del 21/12/2026 (archivio, ~30 situazioni live, 2 criteri,
    // scelto sul 2025 e controllato sul 2026; tenuti solo quelli che reggono). Quote minime dall'anno peggiore. Il mercato live
    // non si è potuto controllare (Betfair senza minuti dei gol affidabili)
    { id: "pareggio_f", nome: "pareggio forte", f: {   // X al 75' 81,1/80,8% (base 59%), al 70' 72,8/77,6%
      pSto: JSON.stringify([stoMax("ot", "ms", 0.6, 10), stoMax("cl", "g76", 34, 10)]) },
      nota: "Dal vivo, con la partita in parità: X finale. Ospite che subisce pochissimo e campionato con pochi gol dopo il 75'.\nQuota minima X: 70' → 1,37 · 75' → 1,24\nNessun altro gol, in parità al 75' → 1,32\nSe una squadra è avanti: non giocarlo." },
    { id: "o25_10", nome: "over 2,5 dal 10'", f: {   // 0-0 al 10': Over 2,5 75,1/70,4% (base 46%)
      pSto: JSON.stringify([sto("ct", "m2t", 2.5, 8), sto("ot", "mt", 4.1, 10)]) },
      nota: "Dal vivo, sullo 0-0 al 10': Over 2,5 della partita (esce 7 volte su 10).\nQuota minima 1,42." },
    { id: "int_casa", nome: "casa avanti all'intervallo", f: {   // 1-0 (avanti di 1) all'intervallo: vince la casa 91,7/87,5% (base 73%)
      pSto: JSON.stringify([sto("ct", "v", 6, 8), sto("ot", "p", 6, 10)]) },
      nota: "All'intervallo, se la casa è avanti di un gol: 1 finale (esce quasi 9 volte su 10).\nQuota minima 1,14.\nSe non è avanti di uno: non giocarlo." },
    { id: "int_ospite", nome: "ospite avanti all'intervallo", f: {   // ospite avanti di 1 all'intervallo: vince l'ospite 86,6/81,3% (base 65%)
      pSto: JSON.stringify([sto("ct", "p", 4, 5), sto("ot", "mf", 2.25, 8)]) },
      nota: "All'intervallo, se l'ospite è avanti di un gol: 2 finale (esce 8 volte su 10).\nQuota minima 1,23.\nSe non è avanti di uno: non giocarlo." },
    { id: "casa60", nome: "casa avanti al 60'", f: {   // casa avanti di 1 al 60': vince la casa 91,2/87,1% (base 76%)
      pSto: JSON.stringify([sto("of", "p", 4, 5), sto("ct", "v", 7, 10)]) },
      nota: "Dal vivo, se al 60' la casa è avanti di un gol: 1 finale (esce quasi 9 volte su 10).\nQuota minima 1,15." },
    { id: "ospite70", nome: "ospite avanti al 70'", f: {   // ospite avanti di 1 al 70': vince l'ospite 81,2/80,7% (base 73%), ~6 al giorno
      pSto: JSON.stringify([sto("ot", "v", 7, 10)]) },
      nota: "Dal vivo, se al 70' l'ospite è avanti di un gol: 2 finale (esce 8 volte su 10).\nQuota minima 1,24." },
    // v36.7 (scelta dell'utente): risultato esatto 0-0 prima del via. Ricerca del 21/12/2026 (archivio, scelto sul 2025 e
    // controllato sul 2026, solo criteri che l'app ha): 20,4/21,3% (base 8,9/8,5%), 2.686 partite nel 2026 (~7 al giorno).
    // Gli altri risultati esatti non reggono sul 2026 (1-0 17,3 → 13,5%, 1-1 15,8 → 11,4%). Senza quote dei bookmaker sugli esatti
    // nell'archivio: non si sa quanto spesso Bet365 paga sopra la minima
    { id: "esatto00", nome: "risultato esatto 0-0", f: { pMaschili: 1,
      pSto: JSON.stringify([stoMax("cl", "mt", 1.9, 10), sto("ct", "x", 2, 10), stoMax("ct", "mf", 1.6, 10)]) },
      nota: "Risultato esatto 0-0, prima del via: campionato da pochi gol e una casa che segna poco e pareggia (esce 1 volta su 5).\n" +
        "Quota minima 4,90.\nÈ un colpo raro per natura: anche quando il filtro funziona se ne perdono 4 su 5. Senza femminili e coppe." }
  ];
  function filtriSalvati() {
    try { var v = JSON.parse(localStorage.getItem("palFiltri") || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function scriviFiltriSalvati(v) { try { localStorage.setItem("palFiltri", JSON.stringify(v)); } catch (e) {} }
  function valoreFiltro(f, c) { return f[c] !== undefined ? f[c] : FILTRO_VUOTO[c]; }
  function applicaFiltro(f) { CAMPI_FILTRO.forEach(function (c) { stato[c] = valoreFiltro(f, c); }); }
  function filtroUguale(f) { return CAMPI_FILTRO.every(function (c) { return valoreFiltro(f, c) === stato[c]; }); }
  // v33.7 (richiesta dell'utente): sotto ogni partita i nomi dei filtri pronti e salvati a cui appartiene,
  // con le stesse regole di quando il filtro si sceglie (tranne giorno, ricerca e ordine, che non sono criteri)
  function listaJson(t) { try { var v = JSON.parse(t || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function nelFiltro(m, x) {
    var f = {};
    CAMPI_FILTRO.forEach(function (c) { f[c] = valoreFiltro(x.f, c); });
    var leghe = legheScelte(f.pLega), cq = listaJson(f.pQuote), cs = listaJson(f.pSto);
    var esiti = f.pMercato !== "tutti" || f.pEsito !== "tutti" || f.pQmin > 0 || f.pQmax < Q_ULTIMO || f.pPmin > 0 || f.pPmax < 100;
    if (!leghe.length && !cq.length && !cs.length && !esiti && f.pOra === "tutte") return false;   // nessun criterio
    if (m.senza_pin && (!cs.length || esiti)) return false;   // v33.9: come nella ricerca
    if (leghe.length && leghe.indexOf(m.campionato) < 0) return false;
    if (f.pMaschili && femmCoppa(m)) return false;   // v35.4
    if (f.pOra !== "tutte" && fasciaOra(data(m.inizio)) !== f.pOra) return false;
    if (cq.length && !quotePassano(m, cq)) return false;
    if (esiti && !(m.mercati || []).some(function (mk) { return mk.esiti.some(function (e) { return esitoPassa(mk, e, f); }); })) return false;
    if (cs.length) { var r = stoPassa(m, cs); if (!r || r === "senza") return false; }
    return true;
  }
  // v35.9 (richiesta dell'utente): "quasi dentro", le partite che restano fuori da un filtro pronto per pochissimo su UN solo
  // criterio, fra quelli ammessi dalla prova sull'archivio del 20/12/2026 (x.quasi: ["s" storico / "q" quota, posizione nel
  // filtro, di quanto]: un gol in 10 partite, 0,1 gol del campionato, una partita su 8, 0,05-0,10 di quota). Ammessi solo i
  // tipi con almeno 100 partite per anno e quota minima al massimo +8%; x.quasiPiu = di quanto salgono le quote minime
  function filtroAllargato(x, q) {
    var f = {}, k = q[0] === "s" ? "pSto" : "pQuote";
    Object.keys(x.f).forEach(function (c) { f[c] = x.f[c]; });
    var lista = listaJson(f[k]), c = lista[q[1]];
    if (!c) return null;
    var nuovo = {};
    Object.keys(c).forEach(function (j) { nuovo[j] = c[j]; });
    nuovo.val = c.op === "max" ? c.val + q[2] : c.val - q[2];
    lista[q[1]] = nuovo;
    f[k] = JSON.stringify(lista);
    return { f: f, c: c };
  }
  function testoQuasi(m, tipo, c) {
    if (tipo === "q") {
      var q = null;
      (m.mercati || []).forEach(function (mk) {
        if (mk.k === c.k) mk.esiti.forEach(function (e) { if (e[0] === c.nome) q = quotaEsito(e); });
      });
      return etichettaQuota(c) + " · ha " + quota(q);
    }
    var s = stato.sto && stato.sto.partite && stato.sto.partite[m.id], v = s ? stoValore(s, c) : null;
    return stoEtichetta(c) + " · ha " + (stoClPerc(c) ? String(v).replace(".", ",") + "%" :
      STO_MEDIE[c.cosa] || c.chi === "cl" ? numSto(v) : v + " su " + c.n);
  }
  function quasiNelFiltro(m, x) {
    if (!x.quasi || nelFiltro(m, x)) return null;
    for (var i = 0; i < x.quasi.length; i++) {
      var a = filtroAllargato(x, x.quasi[i]);
      if (a && nelFiltro(m, a)) return testoQuasi(m, x.quasi[i][0], a.c);
    }
    return null;
  }
  function filtriDellaPartita(m) {
    return FILTRI_PRONTI.concat(filtriSalvati().map(function (x) {
      return { nome: "★ " + x.nome, f: x.f };
    })).filter(function (x) { return nelFiltro(m, x); }).map(function (x) { return x.nome; });
  }
  // v36.2 (richiesta dell'utente): con "solo partite con un filtro" si scelgono quali filtri mostrare (tendina); la scelta resta
  // nel telefono (palEtichScelta: {nomi: null = tutti o [nomi], quasi: false = senza i quasi dentro})
  function etichScelta() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem("palEtichScelta") || "null"); } catch (e) {}
    if (!v || typeof v !== "object") v = {};
    return { nomi: Array.isArray(v.nomi) ? v.nomi : null, quasi: v.quasi !== false };
  }
  function scriviEtichScelta(v) { try { localStorage.setItem("palEtichScelta", JSON.stringify(v)); } catch (e) {} }
  function nomiFiltriTutti() {
    return FILTRI_PRONTI.map(function (x) { return x.nome; }).concat(filtriSalvati().map(function (x) { return "★ " + x.nome; }));
  }
  function etichMostrata(sc, nome) { return !sc.nomi || sc.nomi.indexOf(nome) >= 0; }
  function tendinaEtich(sc) {
    var tutti = nomiFiltriTutti(), scelti = tutti.filter(function (n) { return etichMostrata(sc, n); });
    var sunto = scelti.length === tutti.length ? "tutti" : scelti.length ? scelti.length + " di " + tutti.length : "nessuno";
    var h = '<div class="pal-etich-scelta carta"><button class="pal-etich-testa" data-petichapri="1" aria-expanded="' + !!stato.pEtichAperta + '">' +
      "<span>Filtri mostrati: <b>" + esc(sunto) + "</b>" + (sc.quasi ? "" : " · senza quasi dentro") + "</span>" +
      icona(stato.pEtichAperta ? "su" : "giu") + "</button>";
    if (stato.pEtichAperta) {
      h += '<div class="pal-pronti">' + tutti.map(function (n) {
        var on = etichMostrata(sc, n);
        return '<button class="chip' + (on ? " attivo" : "") + '" data-petichnome="' + esc(n) + '" aria-pressed="' + on + '">' + esc(n) + "</button>";
      }).join("") + "</div>" +
        '<div class="pal-pronti pal-etich-bottoni"><button class="chip leggero" data-petichtutti="1">Tutti</button>' +
        '<button class="chip leggero" data-petichnessuno="1">Nessuno</button>' +
        '<button class="chip leggero' + (sc.quasi ? " attivo" : "") + '" data-petichquasi="1" aria-pressed="' + sc.quasi + '">≈ Anche i quasi dentro</button></div>' +
        '<p class="pal-spiega">Tocca un filtro per mostrarlo o nasconderlo. La scelta resta salvata nel telefono.</p>';
    }
    return h + "</div>";
  }
  // v36.0 (richiesta dell'utente): i filtri pronti in cui la partita è "quasi dentro" [{nome, piu, t}]
  function quasiDellaPartita(m) {
    var v = [];
    FILTRI_PRONTI.forEach(function (x) {
      var t = x.quasi ? quasiNelFiltro(m, x) : null;
      if (t) v.push({ nome: x.nome, piu: x.quasiPiu, t: t });
    });
    return v;
  }
  function filtroCorrente() { var f = {}; CAMPI_FILTRO.forEach(function (c) { f[c] = stato[c]; }); return f; }
  // v37.5: i filtri pronti divisi per momento della giocata
  var GRUPPI_PRONTI = [["Prima del via", ["pochi_gol", "gol", "over05_1t", "over15_1t", "over35", "casa", "ospite", "under25", "esatto00"]],
                       ["All'intervallo", ["over15_2t", "over15_2t_f", "over15_2t_q", "int_casa", "int_ospite"]],
                       ["Dal vivo", ["gol30", "o25_10", "casa60", "ospite70", "gol75", "pareggio", "pareggio_f"]]];
  function suntoSezione(k) {
    var acc = filtriAccesi();
    function di(re) { return acc.filter(function (a) { return re.test(a[0]); }).map(function (a) { return a[1]; }); }
    var v;
    if (k === "pronti") {
      var sc = filtroScelto();
      return sc ? esc(sc.nome) : acc.length ? "combinazione tua" : "nessuno";
    }
    if (k === "partite") v = di(/^(pOra|pLega|pMaschili)/);
    else if (k === "quote") v = di(/^(pMercato|pEsito|quota|prob|q:)/);
    else if (k === "sto") { v = di(/^sto:/); return v.length ? v.length + (v.length === 1 ? " criterio" : " criteri") : "nessuno"; }
    else if (k === "ordine") return esc(nomeOpzione(P_ORDINI, stato.pOrdine).toLowerCase());
    return v.length ? esc(v.length > 2 ? v.length + " filtri" : v.join(" · ")) : "nessuno";
  }
  function rigaPronti() {
    var salvati = filtriSalvati(), messi = {};
    var h = GRUPPI_PRONTI.map(function (g) {
      var voci = FILTRI_PRONTI.filter(function (x) { return g[1].indexOf(x.id) >= 0; });
      voci.forEach(function (x) { messi[x.id] = 1; });
      return voci.length ? '<div class="pronti-gruppo">' + esc(g[0]) + "</div>" + voci.map(function (x) {
        return '<button class="chip' + (filtroUguale(x.f) ? " attivo" : "") + '" data-ppreset="' + x.id + '">' + esc(x.nome) + "</button>";
      }).join("") : "";
    }).join("");
    var altri = FILTRI_PRONTI.filter(function (x) { return !messi[x.id]; });   // filtri nuovi non ancora in un gruppo
    if (altri.length) h += '<div class="pronti-gruppo">Altri</div>' + altri.map(function (x) {
      return '<button class="chip' + (filtroUguale(x.f) ? " attivo" : "") + '" data-ppreset="' + x.id + '">' + esc(x.nome) + "</button>";
    }).join("");
    if (salvati.length) h += '<div class="pronti-gruppo">I miei filtri</div>';
    h += salvati.map(function (x) {
      return '<span class="pal-salvato' + (filtroUguale(x.f) ? " attivo" : "") + '"><button data-ppreset="' + esc(x.id) + '">★ ' + esc(x.nome) +
        '</button><button class="pal-avvisa' + (x.avvisa ? " acceso" : "") + '" data-pavvisa="' + esc(x.id) + '" aria-pressed="' + !!x.avvisa +
        '" aria-label="Avvisami quando entrano partite nel filtro ' + esc(x.nome) + '">' + (x.avvisa ? "🔔" : "🔕") + "</button>" +
        '<button class="pal-elimina" data-pelimina="' + esc(x.id) + '" aria-label="Elimina il filtro ' + esc(x.nome) + '">×</button></span>';
    }).join("");
    FILTRI_PRONTI.forEach(function (x) {   // v33.0: la didascalia del filtro pronto scelto
      if (x.nota && filtroUguale(x.f)) h += '<p class="pal-spiega pal-nota-pronto">' + esc(x.nota) +
        "\nSotto la quota minima in media si perde.</p>";   // v34.0: didascalie corte (richiesta dell'utente)
    });
    return h;
  }
  function trovaFiltro(id) {
    var tutti = FILTRI_PRONTI.concat(filtriSalvati());
    for (var i = 0; i < tutti.length; i++) if (tutti[i].id === id) return tutti[i];
    return null;
  }
  function salvaFiltro() {
    var proposta = filtriAccesi().map(function (a) { return a[1]; }).join(", ");
    if (!proposta) { avviso("Prima scegli almeno un filtro (mercato, quota, probabilità...)."); return; }
    var v = filtriSalvati(), vecchio = -1;
    v.forEach(function (x, i) { if (x.id === stato.pCaricato) vecchio = i; });
    // v32.9: se è caricato un filtro salvato, si può aggiornare quello (stesso posto, stessa campanella)
    if (vecchio >= 0 && !window.confirm("Aggiornare il filtro «" + v[vecchio].nome + "» con questi criteri?\n\nOK: aggiorna il filtro.\n" +
      "Annulla: salvalo come filtro nuovo.")) vecchio = -1;
    var nome = window.prompt("Nome del filtro", vecchio >= 0 ? v[vecchio].nome : proposta.slice(0, 40));
    if (!nome || !nome.trim()) return;
    if (vecchio >= 0) {
      v[vecchio].nome = nome.trim().slice(0, 40);
      v[vecchio].f = filtroCorrente();
      scriviFiltriSalvati(v);
      if (v[vecchio].avvisa) sincronizzaAvvisi(true);
      avviso("Filtro aggiornato" + (v[vecchio].avvisa ? ": anche gli avvisi usano i criteri nuovi." : "."));
      return;
    }
    var nuovo = { id: "s" + Date.now(), nome: nome.trim().slice(0, 40), f: filtroCorrente() };
    v.push(nuovo);
    scriviFiltriSalvati(v);
    stato.pCaricato = nuovo.id;
    avviso("Filtro salvato: lo trovi fra i filtri pronti.");
  }
  // v29.0 (sul modello di OddAlerts): avvisi. I filtri salvati con la campanella e le quote da raggiungere vanno al
  // servizio delle notifiche; il server li controlla ogni 15 minuti dalle 8 alle 23 (~/archivio_quote/avvisi.py)
  function avvisiQuote() {
    var adesso = Date.now();
    try {
      var v = JSON.parse(localStorage.getItem("palAvvisiQuote") || "[]");
      return (Array.isArray(v) ? v : []).filter(function (a) { return data(a.inizio).getTime() > adesso; });
    } catch (e) { return []; }
  }
  function scriviAvvisiQuote(v) { try { localStorage.setItem("palAvvisiQuote", JSON.stringify(v)); } catch (e) {} }
  function sincronizzaAvvisi(silenzioso) {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return Promise.resolve(false);
    return navigator.serviceWorker.ready
      .then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (iscr) {
        if (!iscr) {
          if (!silenzioso) avviso("Per gli avvisi attiva prima le notifiche con la campanella in alto nella pagina Oggi.");
          return false;
        }
        return fetch("/api/notifiche/avvisi", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: iscr.endpoint, filtri: filtriSalvati().filter(function (x) { return x.avvisa; }),
                                 quote: avvisiQuote() })
        }).then(function (r) { if (!r.ok) throw new Error(r.status); return true; });
      })
      .catch(function () {
        if (!silenzioso) avviso("Non sono riuscito a salvare l'avviso sul server. Controlla la connessione e riprova.");
        return false;
      });
  }
  function cambiaAvvisoFiltro(id) {
    var v = filtriSalvati(), x = null;
    v.forEach(function (f) { if (f.id === id) x = f; });
    if (!x) return;
    if (!x.avvisa && stato.notifiche !== "attive") {
      avviso("Per gli avvisi attiva prima le notifiche con la campanella in alto nella pagina Oggi.");
      return;
    }
    x.avvisa = !x.avvisa;
    scriviFiltriSalvati(v);
    aggiornaPalinsesto();
    sincronizzaAvvisi().then(function (ok) {
      if (ok) avviso(x.avvisa ? "Avviso attivo: ti scrivo quando entrano partite nuove in «" + x.nome + "» (dalle 8 alle 23, partite delle prossime 8 ore)."
                              : "Avviso spento per «" + x.nome + "».");
    });
  }
  // il riquadro nella pagina della partita: avvisami quando la quota di Pinnacle di un esito arriva a ...
  function sezioneAvvisoQuota(m) {
    var mie = avvisiQuote().filter(function (a) { return a.pid === m.id; });
    var sunto = mie.length ? mie.length + (mie.length === 1 ? " avviso attivo" : " avvisi attivi") : "Quando una quota arriva dove vuoi tu";
    return sezione("sez|" + m.id + "|avviso", false, "Avvisami sulla quota", esc(sunto), function () {
      var opzioni = "";
      (m.mercati || []).forEach(function (mk) {
        mk.esiti.forEach(function (e) {
          if (e[1]) opzioni += '<option value="' + esc(mk.k + "|" + e[0]) + '" data-q="' + e[1] + '">' + esc(mk.nome + ": " + e[0] + " (" + quota(e[1]) + ")") + "</option>";
        });
      });
      var h = mie.map(function (a) {
        return '<div class="avviso-quota"><span><b>' + esc(a.nome) + "</b> " + (a.verso === "su" ? "sale a " : "scende a ") + quota(a.soglia) +
          '</span><button class="pal-elimina" data-qelimina="' + esc(a.id) + '" aria-label="Togli questo avviso">×</button></div>';
      }).join("");
      h += '<div class="avviso-form"><label class="tendina larga"><span>Esito</span><select data-qesito="1">' + opzioni + "</select></label>" +
        '<label class="tendina"><span>Quota</span><input type="number" inputmode="decimal" step="0.01" min="1.01" data-qsoglia="1" placeholder="es. 2.00"></label>' +
        '<button class="chip attivo" data-qnuovo="' + esc(m.id) + '">Avvisami</button></div>' +
        '<p class="testo fioco">Quote di Pinnacle, controllate ogni 15 minuti dalle 8 alle 23. Se scrivi una quota più alta di adesso ti ' +
        "avviso quando sale fin lì, se più bassa quando scende. Una notifica sola. Servono le notifiche attive.</p>";
      return h;
    });
  }
  function nuovoAvvisoQuota(id, bottone) {
    var m = null;
    ((stato.pal && stato.pal.partite) || []).forEach(function (x) { if (x.id === id) m = x; });
    var box = bottone.closest(".sezione-corpo");
    if (!m || !box) return;
    var sel = box.querySelector("[data-qesito]"), inp = box.querySelector("[data-qsoglia]");
    var soglia = parseFloat(String(inp.value).replace(",", "."));
    var opt = sel.options[sel.selectedIndex];
    if (!opt || !(soglia > 1)) { avviso("Scrivi la quota a cui vuoi l'avviso, per esempio 2,00."); return; }
    if (stato.notifiche !== "attive") { avviso("Per gli avvisi attiva prima le notifiche con la campanella in alto nella pagina Oggi."); return; }
    var pezzi = opt.value.split("|"), attuale = parseFloat(opt.getAttribute("data-q"));
    var v = avvisiQuote();
    v.push({ id: "q" + Date.now(), pid: m.id, k: pezzi[0], nome: pezzi.slice(1).join("|"), soglia: soglia,
             verso: soglia >= attuale ? "su" : "giu", partita: m.casa + " - " + m.fuori, inizio: m.inizio });
    scriviAvvisiQuote(v);
    ridisegnaFermo();
    sincronizzaAvvisi().then(function (ok) { if (ok) avviso("Avviso salvato: ti scrivo quando " + pezzi.slice(1).join("|") + " arriva a " + quota(soglia) + "."); });
  }
  function barra(campo, min, max, testo) {
    return '<label class="barra-filtro"><span>' + testo + ' <b data-agg="lab-' + campo + '">' + testoBarra(campo) + "</b></span>" +
      '<input type="range" min="' + min + '" max="' + max + '" step="1" value="' + stato[campo] + '" data-prange="' + campo + '"></label>';
  }
  function testoBarra(campo) {
    if (campo === "pQmin") return stato.pQmin === 0 ? "nessun limite" : quota(Q_PASSI[stato.pQmin]);
    if (campo === "pQmax") return testoQuotaPasso(stato.pQmax);
    if (campo === "pPmin") return stato.pPmin === 0 ? "nessun limite" : stato.pPmin + "%";
    return stato.pPmax >= 100 ? "nessun limite" : stato.pPmax + "%";
  }
  // v30.6 (richiesta dell'utente): partite preferite, salvate sul telefono (localStorage "palPreferiti",
  // id -> {casa, fuori, inizio, campionato}); si tolgono da sole 3 giorni dopo il via
  function preferiti() {
    var v = {};
    try { v = JSON.parse(localStorage.getItem("palPreferiti") || "{}") || {}; } catch (e) { v = {}; }
    var limite = Date.now() - 3 * 864e5, tolte = false;
    Object.keys(v).forEach(function (id) { if (!v[id] || data(v[id].inizio).getTime() < limite) { delete v[id]; tolte = true; } });
    if (tolte) { try { localStorage.setItem("palPreferiti", JSON.stringify(v)); } catch (e) {} }
    return v;
  }
  function preferitoCambia(id) {
    var v = preferiti();
    if (v[id]) delete v[id];
    else {
      var m = palTrova(id);
      if (!m) return;
      v[id] = { casa: m.casa, fuori: m.fuori, inizio: m.inizio, campionato: m.campionato };
    }
    try { localStorage.setItem("palPreferiti", JSON.stringify(v)); } catch (e) {}
  }
  function stellina(id, pref) {
    var si = !!pref[id];
    return '<button class="stella' + (si ? " attiva" : "") + '" data-pref="' + esc(id) + '" aria-pressed="' + si +
      '" aria-label="' + (si ? "Togli dai preferiti" : "Aggiungi ai preferiti") + '">' + (si ? "★" : "☆") + "</button>";
  }
  // la barra in cima: ricerca, giorno e il pulsante del pannello; sotto i filtri accesi; il pannello quando è aperto
  function barraPalinsesto(giorni, opLeghe, cerca, opMerc) {
    var opGiorni = [["tutti", "Tutti i giorni"]].concat(giorni.map(function (k) {
      var d = daChiave(k);
      return [k, relativo(k) || GIORNI[d.getDay()] + " " + d.getDate()];
    }));
    var accesi = filtriAccesi(), pannello = "";
    var html = '<div class="filtri pal-barra"><div class="pal-riga">' +
      '<input type="search" class="pal-cerca" data-pcerca="1" value="' + esc(stato.pCerca) +
      '" placeholder="Cerca squadra o campionato" aria-label="Cerca squadra o campionato, in tutti i giorni" autocomplete="off" autocorrect="off" spellcheck="false">' +
      selectP("pGiorno", cerca ? [[stato.pGiorno, "Tutti"]] : opGiorni, "pal-giorno", "Giorno") +
      '<button class="pal-bottone pal-stelle' + (stato.pPref ? " aperto" : "") + '" data-psolopref="1" aria-pressed="' + !!stato.pPref +
      '" aria-label="Solo le preferite">' + (stato.pPref ? "★" : "☆") + "</button>" +
      // v34.2 (richiesta dell'utente): solo le partite con l'etichetta di almeno un filtro, in tutti i giorni
      '<button class="pal-bottone pal-stelle pal-etich' + (stato.pEtich ? " aperto" : "") + '" data-psoloetich="1" aria-pressed="' + !!stato.pEtich +
      '" aria-label="Solo le partite con un filtro">' + icona("etichetta") + "</button>" +
      '<button class="pal-bottone' + (stato.pPannello ? " aperto" : "") + '" data-ppannello="1" aria-expanded="' + stato.pPannello + '">' +
      "Filtri" + '<span class="pal-conta" data-agg="conta">' + (accesi.length ? accesi.length : "") + "</span>" +
      icona(stato.pPannello ? "su" : "giu") + "</button></div>";
    var chip = '<div class="pal-attivi" data-agg="attivi">' + chipAccesi(accesi, filtroScelto()) + "</div>";
    html = html.replace('<div class="pal-riga">', function (x) { return chip + x; });
    if (stato.pPannello) {
      var opEsiti = [["tutti", "Tutti gli esiti"]].concat(esitiDelMercato().map(function (x) { return [x, x]; }));
      // v37.5 (richiesta dell'utente, pannello meno incasinato): sezioni chiuse con scritto cosa è acceso, una aperta alla volta
      var aperta = stato.pSez === undefined ? "pronti" : stato.pSez;
      var sezP = function (k, titolo, corpo) {
        var on = aperta === k;
        return '<div class="psez' + (on ? " aperta" : "") + '"><button class="psez-testa" data-psez="' + k + '" aria-expanded="' + on + '">' +
          '<span class="psez-nome">' + titolo + '</span><span class="psez-sunto" data-agg="sunto-' + k + '">' + suntoSezione(k) + "</span>" +
          icona(on ? "su" : "giu") + "</button>" + (on ? '<div class="psez-corpo">' + corpo() + "</div>" : "") + "</div>";
      };
      pannello = '<div class="pal-pannello"><div class="pal-scorre">' +
        sezP("pronti", "Filtri pronti", function () { return '<div class="pal-pronti" data-agg="pronti">' + rigaPronti() + "</div>"; }) +
        sezP("partite", "Orario e campionati", function () {
          return '<div class="tendine">' + tendina("pOra", "Orario", P_ORE) +
            tendina("pLega", "Campionati (se ne possono scegliere più, uno alla volta)", opLeghe, true) + "</div>";
        }) +
        sezP("quote", "Quote e mercati", function () {
          return '<div class="tendine">' + tendina("pMercato", "Mercato", opMerc) + tendina("pEsito", "Esito", opEsiti) + "</div>" +
            '<div class="pal-barre"><div class="pal-barre-titolo">Quota</div>' + barra("pQmin", 0, Q_ULTIMO - 1, "Minima") +
            barra("pQmax", 1, Q_ULTIMO, "Massima") +
            '<div class="pal-barre-titolo">Probabilità</div>' + barra("pPmin", 0, 95, "Minima") + barra("pPmax", 5, 100, "Massima") +
            "</div>" + '<p class="pal-spiega">Restano le partite con almeno un esito che rispetta tutti i filtri insieme; sotto ogni ' +
            "partita gli esiti che passano. Per la doppia chance conta la quota giusta.</p>" +
            '<div class="pal-barre" data-agg="quote">' + (stato.pQuoteHtml || "") + "</div>";
        }) +
        sezP("sto", "Storico delle squadre", function () { return '<div class="pal-barre" data-agg="sto">' + stoPannello() + "</div>"; }) +
        sezP("ordine", "Ordina per", function () { return '<div class="tendine">' + tendina("pOrdine", "Ordina per", P_ORDINI, true) + "</div>"; }) +
        "</div>" +
        '<div class="pal-azioni"><button class="chip leggero" data-psalva="1">Salva come mio filtro</button>' +
        '<button class="chip leggero" data-pazzera="1">Azzera</button>' +
        '<button class="chip attivo" data-ppannello="1">Fatto</button></div></div>';
    }
    // v28.7: la barra sta in basso, sopra quella delle sezioni (in alto l'iPhone la sfocava); il pannello si apre verso l'alto
    html = html.replace('<div class="filtri pal-barra">', function (x) { return x + pannello; });
    // v28.5: la barra è fissa (position: fixed); questo spazio in fondo all'elenco tiene il suo posto
    return html + '</div><div class="pal-spazio"></div>';
  }
  // v28.7: la barra fissa sta subito sopra quella delle sezioni; lo spazio in fondo è alto quanto lei senza pannello
  function sistemaBarra() {
    var nav = document.getElementById("barra");
    if (nav) document.documentElement.style.setProperty("--alt-nav", nav.offsetHeight + "px");
    var b = schermo.querySelector(".pal-barra"), sp = schermo.querySelector(".pal-spazio");
    if (!b || !sp) return 0;
    var pan = b.querySelector(".pal-pannello");
    // v33.0: con tanti criteri accesi il pannello usciva dallo schermo in alto: la parte che scorre si accorcia
    var sc = b.querySelector(".pal-scorre");
    if (sc) {
      sc.style.maxHeight = "";
      var cima = (parseFloat(getComputedStyle(document.body).paddingTop) || 0) + 8, fuori = cima - b.getBoundingClientRect().top;
      if (fuori > 0) sc.style.maxHeight = Math.max(160, sc.offsetHeight - fuori) + "px";
    }
    var h = b.offsetHeight - (pan ? pan.offsetHeight : 0);
    sp.style.height = h + "px";
    return 0;
  }
  // v33.1 (richiesta dell'utente): se i filtri accesi sono proprio un filtro pronto o salvato, sotto c'è solo il suo nome;
  // i criteri uno per uno solo quando si sta provando una combinazione nuova
  function filtroScelto() {
    if (!filtriAccesi().length) return null;
    var tutti = FILTRI_PRONTI.concat(filtriSalvati());
    for (var i = 0; i < tutti.length; i++) if (filtroUguale(tutti[i].f)) return tutti[i];
    return null;
  }
  function chipAccesi(accesi, scelto) {
    if (scelto) return '<button class="pal-chip" data-ptoglifiltro="1" aria-label="Togli il filtro ' + esc(scelto.nome) + '">Filtro: ' +
      esc(scelto.nome) + ' <span aria-hidden="true">×</span></button>';
    return accesi.map(function (a) {
      return '<button class="pal-chip" data-ptogli="' + a[0] + '" aria-label="Togli il filtro ' + esc(a[1]) + '">' + esc(a[1]) +
        ' <span aria-hidden="true">×</span></button>';
    }).join("");
  }
  // ---------------------------------------------------------------
  //  OGGI (v28.8, richiesta dell'utente sul modello di OddAlerts): la pagina iniziale con le partite in corso,
  //  le prossime e, a linguette, le liste più nette del giorno dalle quote di Pinnacle senza margine
  // ---------------------------------------------------------------
  var OGGI_SCHEDE = [["sicure", "Più sicure"], ["over", "Gol (Over 2,5)"], ["under", "Pochi gol (Under 2,5)"],
                     ["gng", "Gol/NoGol"], ["vb", "Value bet"]];   // v29.9: tolta "Movimenti"
  function etichettaLega(c) {
    var n = nomeLega(c), b = bandiera(n.paese);
    return b ? b + " " + n.nome : (n.paese ? n.nome + " · " + n.paese : n.nome);
  }
  // una riga della classifica: posizione, ora e campionato, squadre, e a destra l'esito con quota e probabilità
  function rigaOggi(i, m, esito, q, p, href) {
    var d = data(m.inizio);
    return '<a class="oggi-riga" href="' + href + '"><span class="oggi-n">' + i + "</span>" +
      '<span class="oggi-partita"><small>' + (liveDi(m) ? '<span class="vivo-testo">' + esc(liveTesto(liveDi(m))) + "</span> · " : oraConGiorno(d) + " · ") +   // v36.9
      esc(etichettaLega(m.campionato)) + "</small>" +
      "<b>" + esc(m.casa) + "</b><b>" + esc(m.fuori) + "</b></span>" +
      '<span class="oggi-esito"><small>' + esc(esito) + "</small><b>" + (q ? quota(q) : "–") + "</b>" +
      (p != null ? "<i>" + pct(p) + "</i>" : "") + "</span></a>";
  }
  function esitoDi(m, k, nome) {
    var mk = null;
    (m.mercati || []).forEach(function (x) { if (x.k === k) mk = x; });
    if (!mk) return null;
    for (var i = 0; i < mk.esiti.length; i++) if (mk.esiti[i][0] === nome) return { nome: nome, q: mk.esiti[i][1], p: mk.esiti[i][2] };
    return null;
  }
  function vistaInizio() {
    var adesso = Date.now(), oggi = giornataDi(new Date());
    var tutte = (stato.pal && stato.pal.partite) || [];
    var inCorso = tutte.filter(palInCorso);
    // da giocare: non ancora iniziate, della giornata di oggi (dalle 7 alle 7)
    var future = tutte.filter(function (m) { return data(m.inizio).getTime() > adesso && giornataDi(data(m.inizio)) === oggi; });
    var agg = stato.pal && stato.pal.generato ? oraDi(data(stato.pal.generato)) : "";
    var dOggi = daChiave(oggi);
    var html = testa("Oggi", GIORNI_LUNGHI[dOggi.getDay()] + " " + dOggi.getDate() + " " + MESI[dOggi.getMonth()] +
                     (agg ? " · quote Pinnacle delle " + agg : ""), campana());
    if (!stato.pal) return html + senzaPalinsesto();
    html += '<div class="corpo">';
    function link(m) { return "#/palinsesto/" + encodeURIComponent(m.id); }
    function favorito(m) {
      var p = m.pin, k = p["1"] >= p["X"] && p["1"] >= p["2"] ? "1" : p["2"] >= p["X"] ? "2" : "X";
      return { nome: "Favorito " + k, q: p["q" + k], p: p[k] };
    }
    if (inCorso.length) {
      html += '<div class="gruppo-testa"><h2>In corso</h2><span>' + inCorso.length + "</span></div>" +
        '<section class="carta oggi-lista">' + inCorso.slice(0, 8).map(function (m, i) {
          var f = favorito(m);
          return rigaOggi(i + 1, m, f.nome, f.q, f.p, link(m));
        }).join("") + "</section>";
      if (inCorso.length > 8) html += '<a class="oggi-tutte" href="#/palinsesto">Tutte le ' + inCorso.length + " in corso nel Palinsesto</a>";
    }
    // v30.6: le preferite non ancora finite, in ordine di orario
    var pref = preferiti();
    var preferite = tutte.filter(function (m) { return pref[m.id] && !m.risultato; })
      .sort(function (a, b) { return a.inizio < b.inizio ? -1 : 1; });
    if (preferite.length) {
      html += '<div class="gruppo-testa"><h2>★ Preferite</h2><span>' + preferite.length + "</span></div>" +
        '<section class="carta oggi-lista">' + preferite.map(function (m, i) {
          var f = favorito(m);
          return rigaOggi(i + 1, m, f.nome, f.q, f.p, link(m));
        }).join("") + "</section>";
    }
    var prossime = future.slice().sort(function (a, b) { return a.inizio < b.inizio ? -1 : 1; }).slice(0, 3);
    html += '<div class="gruppo-testa"><h2>Prossime</h2><span>' + future.length + " oggi da giocare</span></div>";
    html += prossime.length ? '<section class="carta oggi-lista">' + prossime.map(function (m, i) {
      var f = favorito(m);
      return rigaOggi(i + 1, m, f.nome, f.q, f.p, link(m));
    }).join("") + "</section>" : '<div class="vuoto piccolo">Per oggi non ci sono altre partite con le quote di Pinnacle.</div>';

    // le linguette
    var scheda = stato.oggiScheda || "sicure";
    html += '<div class="gruppo-testa"><h2>I numeri del giorno</h2></div>' +
      '<div class="riga-chip stretta oggi-schede">' + OGGI_SCHEDE.map(function (s) {
        return '<button class="chip' + (s[0] === scheda ? " attivo" : "") + '" data-oggischeda="' + s[0] + '">' + esc(s[1]) + "</button>";
      }).join("") + "</div>";
    var righe = [], spiega = "";
    if (scheda === "sicure") {
      future.forEach(function (m) {
        var c = [];
        ["1", "X", "2"].forEach(function (k) { c.push({ nome: k, q: m.pin["q" + k], p: m.pin[k] }); });
        [esitoDi(m, "ou_2.5", "Over 2,5"), esitoDi(m, "ou_2.5", "Under 2,5"), esitoDi(m, "gng", "Gol"), esitoDi(m, "gng", "NoGol")]
          .forEach(function (e) { if (e) c.push(e); });
        c.sort(function (a, b) { return b.p - a.p; });
        if (c.length) righe.push({ m: m, e: c[0] });
      });
      spiega = "L'esito più probabile di ogni partita fra 1X2, Under/Over 2,5 e Gol/NoGol (senza la doppia chance).";
    } else if (scheda === "over" || scheda === "under" || scheda === "gng") {
      var k = scheda === "gng" ? "gng" : "ou_2.5", nome = scheda === "over" ? "Over 2,5" : scheda === "under" ? "Under 2,5" : "Gol";
      future.forEach(function (m) { var e = esitoDi(m, k, nome); if (e) righe.push({ m: m, e: e }); });
      spiega = scheda === "gng" ? "Le partite dove è più probabile che segnino tutte e due le squadre." :
        "Le partite con la probabilità più alta di " + (scheda === "over" ? "almeno 3 gol." : "al massimo 2 gol.");
    }
    if (righe.length || spiega) {
      righe.sort(function (a, b) { return b.e.p - a.e.p; });
      html += '<p class="nota">' + spiega + " Solo partite di oggi non ancora iniziate.</p>";
      html += righe.length ? '<section class="carta oggi-lista">' + righe.slice(0, 10).map(function (r, i) {
        return rigaOggi(i + 1, r.m, r.e.nome, r.e.q, r.e.p, link(r.m));
      }).join("") + "</section>" : '<div class="vuoto piccolo">Nessuna partita.</div>';
      html += '<a class="oggi-tutte" href="#/palinsesto">Tutte le partite nel Palinsesto</a>';
    } else if (scheda === "vb") {
      var vb = stato.vb || {};
      // v29.7: senza la prova sulla carta, la più recente in cima
      var lista = vbOrdina(vbVoci(vb).filter(function (x) { return giornataDi(data(x.inizio)) === oggi; })).map(function (x) { return x.g; });
      html += '<p class="nota">Le value bet di oggi: segnali, siti in ritardo e altri mercati.</p>';
      html += lista.length ? '<section class="carta oggi-lista">' + lista.map(function (g, i) {
        var nomi = String(g.partita || "").split(" - ");
        return rigaOggi(i + 1, { inizio: g.inizio, campionato: g.campionato, casa: nomi[0] || g.partita, fuori: nomi.slice(1).join(" - ") },
          g.giocata + " su " + g.sito, g.quota, g.p_pinnacle, "#/valuebet");
      }).join("") + "</section>" : '<div class="vuoto piccolo">Nessuna value bet oggi per ora.</div>';
      html += '<a class="oggi-tutte" href="#/valuebet">Apri Value bet</a>';
    } else if (scheda === "mov") {
      var mv = ((stato.mov && stato.mov.partite) || []).filter(function (m) { return giornataDi(data(m.inizio)) >= oggi; });
      html += '<p class="nota">Le partite in cui Pinnacle ha spostato molto un esito nelle 8 ore prima del via.</p>';
      html += mv.length ? '<section class="carta oggi-lista">' + mv.map(function (m, i) {
        var pt = Math.round(m.punti * 100);
        return rigaOggi(i + 1, m, m.nome_mercato + " " + m.giocata + " " + (pt > 0 ? "+" : "−") + Math.abs(pt) + " punti", m.q_ora, m.p_ora,
          "#/palinsesto/" + encodeURIComponent(m.id));
      }).join("") + "</section>" : '<div class="vuoto piccolo">Nessun movimento forte oggi per ora.</div>';
      html += '<a class="oggi-tutte" href="#/movimenti">Apri Movimenti</a>';
    }
    return html + "</div>";
  }

  function vistaPalinsesto() {
    // v33.9 (richiesta dell'utente): con un criterio sullo storico anche le partite di oggi e domani senza Pinnacle
    var conPin = stato.pal.partite || [];
    var tutte = (stoCriteri().length || stato.pEtich) && (stato.pal.senza_pinnacle || []).length ? conPin.concat(stato.pal.senza_pinnacle)
      .sort(function (a, b) { return data(a.inizio) - data(b.inizio); }) : conPin;
    var giorni = [];
    tutte.forEach(function (m) {
      var k = chiaveGiorno(data(m.inizio));
      if (giorni.indexOf(k) < 0) giorni.push(k);
    });
    if (stato.pGiorno == null || (stato.pGiorno !== "tutti" && giorni.indexOf(stato.pGiorno) < 0)) {
      stato.pGiorno = giorni.length ? giorni[0] : "tutti";
    }
    var cerca = senzaAccenti(stato.pCerca).trim(), pref = preferiti();
    var etichette = {};   // v34.2: i nomi dei filtri di ogni partita, calcolati una volta per disegno
    function etichetteDi(m) { if (!etichette.hasOwnProperty(m.id)) etichette[m.id] = filtriDellaPartita(m); return etichette[m.id]; }
    var quasiCache = {}, sc = etichScelta();   // v36.0; v36.2 sc: i filtri scelti per "solo partite con un filtro"
    function quasiDi(m) { if (!quasiCache.hasOwnProperty(m.id)) quasiCache[m.id] = stato.sto ? quasiDellaPartita(m) : []; return quasiCache[m.id]; }
    var delGiorno = tutte.filter(function (m) {
      if (stato.pEtich && !etichetteDi(m).some(function (n) { return etichMostrata(sc, n); }) &&
          !(sc.quasi && quasiDi(m).some(function (q) { return etichMostrata(sc, q.nome); }))) return false;   // v36.2: i filtri scelti   // v34.2: in tutti i giorni (v36.0: anche i quasi dentro)
      // v30.6: con la stella accesa solo le preferite, in tutti i giorni
      if (stato.pPref) return !!pref[m.id] && (!cerca || senzaAccenti(m.casa + " " + m.fuori + " " + m.campionato).indexOf(cerca) >= 0);
      // v28.3: con la ricerca si guarda in tutti i giorni
      if (cerca) return senzaAccenti(m.casa + " " + m.fuori + " " + m.campionato).indexOf(cerca) >= 0;
      if (stato.pEtich) return true;
      return stato.pGiorno === "tutti" || chiaveGiorno(data(m.inizio)) === stato.pGiorno;
    });
    var conteggio = {};
    delGiorno.forEach(function (m) { conteggio[m.campionato] = (conteggio[m.campionato] || 0) + 1; });
    var leghe = Object.keys(conteggio).sort(function (a, b) { return conteggio[b] - conteggio[a] || (a < b ? -1 : 1); });
    if (legheScelte().length === 1 && !conteggio[stato.pLega]) stato.pLega = "tutte";
    var scelteL = legheScelte(), criteriQ = quoteCriteri();
    function etichetta(c) {
      var n = nomeLega(c), b = bandiera(n.paese);
      return b ? b + " " + n.nome : (n.paese ? n.nome + " · " + n.paese : n.nome);
    }
    var filtro = filtroAttivo();
    // v30.2: i criteri sullo storico (storico.json si scarica la prima volta che servono)
    var criteri = stoCriteri(), senzaSto = 0, senzaPin = 0;
    if (!stato.sto) caricaStorico();   // v33.7: serve anche alle etichette dei filtri
    var filtrate = delGiorno.filter(function (m) { return !scelteL.length || scelteL.indexOf(m.campionato) >= 0; })
      .filter(function (m) { return !stato.pMaschili || !femmCoppa(m); })   // v35.4
      .filter(function (m) { return !criteriQ.length || quotePassano(m, criteriQ); })
      .filter(function (m) { return stato.pOra === "tutte" || fasciaOra(data(m.inizio)) === stato.pOra; })
      .map(function (m) { return { m: m, scelti: filtro ? esitiScelti(m) : [] }; })
      .filter(function (x) { return !filtro || x.scelti.length; })
      .filter(function (x) {
        if (!criteri.length) return true;
        var r = stoPassa(x.m, criteri);
        if (r === "senza") { if (!x.m.senza_pin) senzaSto++; return false; }
        x.sto = r;
        if (r && x.m.senza_pin) senzaPin++;
        return !!r;
      });
    // v35.9: con un filtro pronto scelto, le partite del giorno che restano fuori per pochissimo
    var pronto = null, quasi = [];
    FILTRI_PRONTI.forEach(function (x) { if (x.quasi && filtroUguale(x.f)) pronto = x; });
    if (pronto && stato.sto && !stato.pPref && !stato.pEtich) {
      var gia = {};
      filtrate.forEach(function (x) { gia[x.m.id] = 1; });
      delGiorno.forEach(function (m) {
        if (gia[m.id]) return;
        var t = quasiNelFiltro(m, pronto);
        if (t) quasi.push({ m: m, scelti: [], quasi: "Fuori di poco (quote minime +" + pronto.quasiPiu + "%): " + t });
      });
      if (quasi.length) {   // v36.0 (richiesta dell'utente): in ordine di ora insieme alle altre, non in fondo
        filtrate = filtrate.concat(quasi);
        filtrate.sort(function (a, b) { return data(a.m.inizio) - data(b.m.inizio); });
      }
    }
    if (stato.pEtich && !criteri.length) senzaPin = filtrate.filter(function (x) { return x.m.senza_pin; }).length;   // v34.2
    var ordinato = stato.pOrdine !== "ora";
    var finale = stato.pOrdine === "fin36" ? 0 : stato.pOrdine === "fin76" ? 1 : -1;   // v37.2
    function chiaveOrdine(x) {
      if (finale >= 0) { var v = valoreFinale(x.m, finale); return v ? v.v : -1; }
      var p = x.m.pin;
      if (!p) return stato.pOrdine === "qbassa" ? 99 : -1;   // v33.9: senza Pinnacle in fondo
      if (stato.pOrdine === "prob") return x.scelti.length ? x.scelti[0].p : Math.max(p["1"], p["X"], p["2"]);
      if (stato.pOrdine === "qbassa") return x.scelti.length ? x.scelti[0].qf : Math.min(p.q1 || 99, p.qX || 99, p.q2 || 99);
      return x.scelti.length ? x.scelti[0].qf : Math.max(p.q1 || 0, p.qX || 0, p.q2 || 0);
    }
    // v37.2: nella classifica dei gol nel finale solo le partite non iniziate con i dati delle due squadre
    if (finale >= 0 && stato.sto) filtrate = filtrate.filter(function (x) { return valoreFinale(x.m, finale); });
    if (ordinato) {
      var cresc = stato.pOrdine === "qbassa";
      filtrate.sort(function (a, b) { return cresc ? chiaveOrdine(a) - chiaveOrdine(b) : chiaveOrdine(b) - chiaveOrdine(a); });
    }
    var gruppi = [];
    filtrate.forEach(function (x) {
      var k = ordinato ? "ordine" : chiaveGiorno(data(x.m.inizio));
      var g = gruppi.length && gruppi[gruppi.length - 1].k === k ? gruppi[gruppi.length - 1] : null;
      if (!g) { g = { k: k, partite: [] }; gruppi.push(g); }
      g.partite.push(x);
    });

    var agg = stato.pal.generato ? oraDi(data(stato.pal.generato)) : "";
    var n = filtrate.length - quasi.length;
    var html = testa("Partite", "Quote Pinnacle · aggiornato alle " + agg + " · " + n + (n === 1 ? " partita" : " partite") +
                     (quasi.length ? " + " + quasi.length + " quasi dentro" : "") +
                     (senzaPin ? " (" + senzaPin + " senza Pinnacle)" : "") +
                     (criteri.length && stato.sto && senzaSto ? " · " + senzaSto + " senza storico escluse" : ""));
    // v28.2: campionati divisi per paese, con la bandiera
    var perPaese = {}, paesi = [];
    leghe.forEach(function (c) {
      var nl = nomeLega(c), p = nl.paese || "Altri";
      if (!perPaese[p]) { perPaese[p] = { n: 0, voci: [] }; paesi.push(p); }
      perPaese[p].n += conteggio[c];
      perPaese[p].voci.push([c, nl.nome + " (" + conteggio[c] + ")"]);
    });
    paesi.sort(function (a, b) {
      return (a === "Altri") - (b === "Altri") || perPaese[b].n - perPaese[a].n || (a < b ? -1 : 1);
    });
    var opLeghe = [["tutte", "Tutti i campionati"]].concat(scelteL.length > 1 ? [["__piu", scelteL.length + " campionati scelti"]] : [], paesi.map(function (p) {
      var b = bandiera(p);
      return { gruppo: (b ? b + " " : "") + p.replace(/-/g, " "), voci: perPaese[p].voci.map(function (v) {
        return [v[0], (b ? b + " " : "") + v[1]];
      }) };
    }));
    // v28.4: in alto solo ricerca, giorno e "Filtri"; il resto nel pannello che si apre
    var opMerc = opMercati(conPin);
    if (stato.pMercato !== "tutti" && JSON.stringify(opMerc).indexOf('"' + stato.pMercato + '"') < 0) stato.pMercato = "tutti";
    if (esitiDelMercato().indexOf(stato.pEsito) < 0) stato.pEsito = "tutti";
    stato.pQuoteHtml = quotePannello(conPin);
    var barraHtml = barraPalinsesto(giorni, opLeghe, cerca, opMerc);
    html += '<div class="corpo">';
    if (criteri.length && !stato.sto) {
      html += '<div class="vuoto piccolo">' + (stato.stoStato === "fatto" ? "Storico non disponibile: i criteri sullo storico non si possono usare adesso." :
        "Carico lo storico delle squadre…") + "</div>";
    } else if (!filtrate.length && stato.pEtich) {
      html += tendinaEtich(sc) + '<div class="vuoto"><h3>' + (stato.sto ? "Nessuna partita con un filtro" : "Carico lo storico…") + "</h3>" +
              (stato.sto ? "Nessuna partita entra adesso nei filtri pronti o salvati." : "") +
              '<br><button data-psoloetich="1">Mostra tutte le partite</button></div>';
    } else if (!filtrate.length && stato.pPref) {
      html += '<div class="vuoto"><h3>Nessuna preferita</h3>Tocca la stellina ☆ accanto a una partita per metterla nei preferiti.' +
              '<br><button data-psolopref="1">Mostra tutte le partite</button></div>';
    } else if (!filtrate.length) {
      html += '<div class="vuoto"><h3>Nessuna partita</h3>Con questi filtri non ci sono partite con le quote di Pinnacle.' +
              '<br><button data-pazzera="1">Mostra tutto</button></div>';
    }
    html += sezioneInCorso(conPin.concat(stato.pal.senza_pinnacle || []), etichetteDi);   // v36.9
    if (stato.pEtich && filtrate.length) html += tendinaEtich(sc);   // v36.2 (senza partite è sopra il messaggio)
    // v36.1 (richiesta dell'utente): con "solo partite con un filtro", finché lo storico non è arrivato si vedono solo i filtri sulle quote
    if (stato.pEtich && !stato.sto && filtrate.length) {
      html += '<div class="vuoto piccolo">' + (stato.stoStato === "fatto" ?
        "Storico delle squadre non disponibile: adesso si vedono solo i filtri sulle quote (over 1,5 2T quota)." :
        "Carico lo storico delle squadre… Le partite degli altri filtri arrivano fra poco.") + "</div>";
    }
    var adessoTrovato = false;
    gruppi.forEach(function (g) {
      html += '<section class="gruppo"><div class="gruppo-testa"><h2>' + (g.k === "ordine" ? esc(nomeOpzione(P_ORDINI, stato.pOrdine)) : esc(titoloGiorno(g.k))) +
              "</h2><span>" + g.partite.length + (g.partite.length === 1 ? " partita" : " partite") + "</span></div>";
      var fasciaPrima = null;
      // v37.2 (richiesta dell'utente, meno confusione): le partite finite del giorno raccolte in una riga che si apre
      var visibili = g.partite;
      if (!ordinato && !cerca) {
        var finite = g.partite.filter(function (y) { return y.m.risultato; }).length, kf = "pal-finite-" + g.k;
        if (finite) {
          var af = aperto(kf, false);
          html += '<button class="pal-finite" data-tog="' + esc(kf) + '" aria-expanded="' + af + '">' + (af ? "Nascondi le " : "Mostra le ") +
            finite + (finite === 1 ? " partita finita" : " partite finite") + icona(af ? "su" : "giu") + "</button>";
          if (!af) visibili = g.partite.filter(function (y) { return !y.m.risultato; });
        }
      }
      visibili.forEach(function (x) {
        var segna = !ordinato && !adessoTrovato && !x.m.risultato && (palInCorso(x.m) || data(x.m.inizio).getTime() > Date.now());
        if (segna) adessoTrovato = true;
        var m = x.m, p = m.pin || {}, r = m.risultato;
        // v28.2: l'elenco per orario è diviso in fasce orarie
        if (!ordinato) {
          var f = fasciaOra(data(m.inizio));
          if (f !== fasciaPrima) {
            var quante = visibili.filter(function (y) { return fasciaOra(data(y.m.inizio)) === f; }).length;
            html += '<div class="fascia-ora"><span>' + esc(nomeFasciaOra(f)) + "</span><span>" + quante + "</span></div>";
            fasciaPrima = f;
          }
        }
        var max = Math.max(p["1"], p["X"], p["2"]);
        var sotto, nomiF = etichetteDi(m);
        if (filtro) {
          sotto = x.scelti.slice(0, 3).map(function (e) {
            return '<span class="pal-esito"><b>' + esc(nomeEsito(e)) + "</b> " + pct(e.p) + " · " +
              (e.q ? quota(e.q) : "giusta " + quota(e.qf)) + "</span>";
          }).join("") + (x.scelti.length > 3 ? '<span class="pal-altri">+' + (x.scelti.length - 3) + "</span>" : "");
        } else sotto = "";   // v37.3: Over/Under 2,5 solo nella pagina della partita (scheda più corta)
        var qd = quasiDi(m);   // v36.0
        // v37.3: al massimo 2 etichette dei filtri, le altre come "+n"
        var piuF = Math.max(0, nomiF.length + qd.length - 2);
        if (piuF) { nomiF = nomiF.slice(0, 2); qd = qd.slice(0, Math.max(0, 2 - nomiF.length)); }
        html += '<a class="partita compatta carta' + (x.quasi || (stato.pEtich && !nomiF.length && qd.length) ? " pal-quasi" : "") + '" ' + (segna ? 'id="pal-adesso" ' : "") + 'href="#/palinsesto/' + encodeURIComponent(m.id) + '">' +
          '<div class="riga"><div class="ora"><b>' + (ordinato ? esc(dataBreve(data(m.inizio))) + " " : "") + oraDi(data(m.inizio)) +
          "</b><span>" + esc(etichetta(m.campionato)) + "</span></div>" +
          '<div class="etichette">' + (r ? '<span class="badge uff">FINITA ' + r[0] + "-" + r[1] + "</span>" : liveBadge(m)) +
          (m.value_bet ? '<span class="tag-valore">VALUE BET</span>' : "") + stellina(m.id, pref) + "</div></div>" +
          '<div class="riga"><div class="squadre"><span>' + esc(m.casa) + "</span><span>" + esc(m.fuori) + "</span></div>" +
          (m.senza_pin ? "" : '<div class="pillole">' + ["1", "X", "2"].map(function (k) {
            return '<div class="pillola quota' + (p[k] === max ? " forte" : "") + '"><small>' + k + "</small><b>" +
              quota(p["q" + k]) + "</b><i>" + pct(p[k]) + "</i></div>";
          }).join("") + "</div>") + "</div>" +
          (sotto ? '<div class="pal-sotto">' + sotto + "</div>" : "") +
          (x.quasi ? '<div class="pal-sotto"><span class="pal-esito sto-val">' + esc(x.quasi) + "</span></div>" : "") +
          (x.sto && x.sto.length ? '<div class="pal-sotto">' + x.sto.map(function (t) { return '<span class="pal-esito sto-val">' + esc(t) + "</span>"; }).join("") + "</div>" : "") +
          (finale >= 0 && valoreFinale(m, finale) ? (function (vf) {   // v37.2
            return '<div class="pal-sotto"><span class="pal-esito sto-val">Gol ' + (finale ? "dal 76'" : "dal 36' al 45'") + " <b>" + Math.round(vf.v) +
              "%</b> · casa " + vf.a + "% · ospite " + vf.b + "%" + (vf.l != null ? " · camp. " + Math.round(vf.l) + "%" : "") + "</span></div>";
          })(valoreFinale(m, finale)) : "") +
          (nomiF.length || qd.length || m.senza_pin ? '<div class="pal-sotto pal-filtri">' + nomiF.map(function (t) { return '<span class="pal-filtro">' + esc(t) + "</span>"; }).join("") +
            qd.map(function (q) { return '<span class="pal-filtro quasi" title="' + esc(q.t) + '">≈ ' + esc(q.nome) + " (quasi, +" + q.piu + "%)</span>"; }).join("") +
            (piuF ? '<span class="pal-filtro piu">+' + piuF + "</span>" : "") +
            (m.senza_pin ? '<span class="pal-filtro senza">senza quota Pinnacle</span>' : "") + "</div>" : "") +
          "</a>";
      });
      html += "</section>";
    });
    return html + "</div>" + barraHtml;
  }

  // v36.9 (richiesta dell'utente): in cima al Palinsesto le partite dei filtri che si stanno giocando, col risultato dal vivo
  function sezioneInCorso(tutte, etichetteDi) {
    if (!stato.sto || !stato.live) return "";
    var vive = tutte.filter(function (m) {
      var v = liveDi(m);
      return v && LIVE_IN_CORSO.indexOf(v.s) >= 0 && etichetteDi(m).length;
    }).sort(function (a, b) { return data(a.inizio) - data(b.inizio); });
    if (!vive.length) return "";
    var aperta = aperto("pal-incorso", true);
    var html = '<section class="sezione carta pal-incorso' + (aperta ? " aperta" : "") + '"><button class="sezione-testa" data-tog="pal-incorso" aria-expanded="' +
      aperta + '"><span class="sezione-nome">In corso, partite dei filtri</span><span class="sezione-sunto">' + vive.length +
      (vive.length === 1 ? " partita" : " partite") + " · aggiornato alle " + oraDi(data(stato.live.generato)) + "</span>" +
      icona(aperta ? "su" : "giu", "freccia") + "</button>";
    if (aperta) {
      html += '<div class="sezione-corpo">' + vive.map(function (m) {
        var v = liveDi(m);
        return '<a class="incorso-riga" href="#/palinsesto/' + encodeURIComponent(m.id) + '"><span class="badge vivo">' + esc(liveTesto(v)) +
          '</span><span class="incorso-sq"><b>' + esc(m.casa) + " – " + esc(m.fuori) + "</b><small>" +
          etichetteDi(m).map(esc).join(" · ") + (v.gol && v.gol.length ? " · gol " + esc(liveGol(v)) : "") + "</small></span></a>";
      }).join("") + "</div>";
    }
    return html + "</section>";
  }

  // v37.0 (richiesta dell'utente): classifica delle partite non iniziate con più gol nel finale del 1° tempo (dal 36') o della
  // partita (dal 76'): media delle % delle due squadre (ultime 10 con i minuti dei gol, tutte le competizioni), almeno 6 a testa
  var FINALI_MIN = 6, FINALI_QUANTE = 20;
  // v37.2: gol nel finale di una partita non iniziata (null se mancano i dati): media delle due squadre, % del campionato
  function valoreFinale(m, i) {
    var s = stato.sto && stato.sto.partite && stato.sto.partite[m.id];
    if (!s || m.risultato || data(m.inizio).getTime() <= Date.now()) return null;
    if ((s.casa.tm || []).length < FINALI_MIN || (s.fuori.tm || []).length < FINALI_MIN) return null;
    var a = percFinali(s.casa.tm, i), b = percFinali(s.fuori.tm, i), l = s.campionato || {};
    return { a: a, b: b, v: (a + b) / 2, l: i ? (l.nm >= STO_CAMP_MIN ? l.g76 : null) : (l.nf >= STO_CAMP_MIN ? l.g36 : null) };
  }
  function sezioneFinali(tutte) {   // v37.0, non più mostrata dalla v37.2 (la classifica è l'ordine "più gol nel finale")
    if (!stato.sto || !stato.sto.partite) return "";
    var i = stato.pFinale === "f76" ? 1 : 0, adesso = Date.now(), visti = {};
    var righe = [];
    tutte.forEach(function (m) {
      var s = stato.sto.partite[m.id];
      if (visti[m.id] || !s || m.risultato || data(m.inizio).getTime() <= adesso) return;
      visti[m.id] = 1;
      if ((s.casa.tm || []).length < FINALI_MIN || (s.fuori.tm || []).length < FINALI_MIN) return;
      var a = percFinali(s.casa.tm, i), b = percFinali(s.fuori.tm, i), l = s.campionato || {};
      var lc = i ? (l.nm >= STO_CAMP_MIN ? l.g76 : null) : (l.nf >= STO_CAMP_MIN ? l.g36 : null);
      righe.push({ m: m, a: a, b: b, l: lc, v: (a + b) / 2 });
    });
    if (!righe.length) return "";
    righe.sort(function (x, y) { return y.v - x.v || (x.l == null ? 0 : -x.l) - (y.l == null ? 0 : -y.l) || data(x.m.inizio) - data(y.m.inizio); });
    var aperta = aperto("pal-finali", false);
    var html = '<section class="sezione carta pal-finali' + (aperta ? " aperta" : "") + '"><button class="sezione-testa" data-tog="pal-finali" aria-expanded="' +
      aperta + '"><span class="sezione-nome">Gol nel finale</span><span class="sezione-sunto">' +
      (i ? "dal 76' alla fine" : "dal 36' alla fine del 1° tempo") + " · " + righe.length + " partite</span>" +
      icona(aperta ? "su" : "giu", "freccia") + "</button>";
    if (aperta) {
      html += '<div class="sezione-corpo"><div class="finali-scelta"><button data-pfinale="f36"' + (i ? "" : ' class="attivo"') +
        ">Finale 1° tempo (35'-45')</button><button data-pfinale=\"f76\"" + (i ? ' class="attivo"' : "") + ">Finale partita (75'-90')</button></div>" +
        righe.slice(0, FINALI_QUANTE).map(function (x) {
          var d = data(x.m.inizio);
          return '<a class="incorso-riga" href="#/palinsesto/' + encodeURIComponent(x.m.id) + '"><span class="badge finali">' + Math.round(x.v) +
            '%</span><span class="incorso-sq"><b>' + esc(x.m.casa) + " – " + esc(x.m.fuori) + "</b><small>" +
            (chiaveGiorno(d) !== chiaveGiorno(new Date()) ? esc(dataBreve(d)) + " " : "") + oraDi(d) + " · casa " + x.a + "% · ospite " + x.b + "%" +
            (x.l != null ? " · camp. " + Math.round(x.l) + "%" : "") + "</small></span></a>";
        }).join("") +
        '<p class="pal-spiega">Partite non ancora iniziate, dalla più alta: % di partite con un gol (segnato o subito) ' +
        (i ? "dal 76' alla fine, recupero compreso" : "dal 36' alla fine del 1° tempo, recupero compreso") +
        ", media delle due squadre sulle ultime 10 partite di cui si conoscono i minuti dei gol (tutte le competizioni). " +
        "Solo informazione: non dice se la quota conviene.</p></div>";
    }
    return html + "</section>";
  }

  // ---------------------------------------------------------------
  //  PAGINA DELLA PARTITA DEL PALINSESTO (v28.4, richiesta dell'utente): mercati in sezioni che si aprono, e per
  //  ognuno l'andamento delle quote di Pinnacle (andamento.json, scaricato alla prima partita aperta) col grafico
  // ---------------------------------------------------------------
  var COLORI_SERIE = ["#3987e5", "#d95926", "#199e70"];   // tre tinte separabili anche per chi non distingue i colori
  var grafAnd = {};                                       // i dati dei grafici disegnati, per il dito
  function aperto(k, inizio) { return stato.tog[k] === undefined ? inizio : stato.tog[k]; }
  // una sezione che si apre e si chiude; il contenuto si costruisce solo quando è aperta
  function sezione(k, inizio, titolo, sunto, corpo) {
    var a = aperto(k, inizio);
    return '<section class="sezione carta' + (a ? " aperta" : "") + '"><button class="sezione-testa" data-tog="' + esc(k) +
      '" aria-expanded="' + a + '"><span class="sezione-nome">' + titolo + '</span><span class="sezione-sunto">' + sunto + "</span>" +
      icona(a ? "su" : "giu", "freccia") + "</button>" + (a ? '<div class="sezione-corpo">' + corpo() + "</div>" : "") + "</section>";
  }
  function caricaAndamento() {
    if (stato.andStato) return;
    stato.andStato = "carica";
    caricaJson("andamento.json", "and").then(function () { stato.andStato = "fatto"; ridisegnaFermo(); });
  }
  // ---------------------------------------------------------------
  //  STORICO DELLE SQUADRE (v30.0, richiesta dell'utente): da storico.json (palinsesto.py, archivio dei risultati)
  // ---------------------------------------------------------------
  function caricaStorico() {
    if (stato.stoStato) return;
    stato.stoStato = "carica";
    caricaJson("storico.json", "sto").then(function () { stato.stoStato = "fatto"; ridisegnaFermo(); });
  }
  function numSto(v) { return v == null ? "–" : v.toFixed(2).replace(".", ","); }
  function bloccoStorico(m) {
    if (!stato.sto) {
      caricaStorico();
      return '<p class="testo fioco">' + (stato.stoStato === "fatto" ? "Storico non disponibile." : "Carico lo storico…") + "</p>";
    }
    var s = stato.sto.partite && stato.sto.partite[m.id];
    if (!s) return '<p class="testo fioco">Storico non ancora disponibile: la partita si collega all\'archivio dei risultati ' +
      "di solito il giorno prima.</p>";
    var c = s.casa.stagione || {}, f = s.fuori.stagione || {}, l = s.campionato || {};
    function riga(nome, a, b, x) {
      return '<span class="c nome">' + nome + '</span><span class="c dx forte">' + a + '</span><span class="c dx forte">' + b +
        '</span><span class="c dx">' + x + "</span>";
    }
    function pc(v) { return v == null ? "–" : v + "%"; }
    var html = '<div class="tabella"><span class="ti">Stagione</span><span class="ti dx">Casa</span><span class="ti dx">Ospite</span>' +
      '<span class="ti dx">Camp.</span>' +
      riga("Partite", c.n || 0, f.n || 0, l.n || 0) +
      riga("Gol fatti a partita", numSto(c.fatti), numSto(f.fatti), numSto(l.fatti)) +
      riga("Gol subiti a partita", numSto(c.subiti), numSto(f.subiti), numSto(l.subiti)) +
      riga("Vinte", pc(c.v), pc(f.v), pc(l.v)) + riga("Pari", pc(c.x), pc(f.x), pc(l.x)) + riga("Perse", pc(c.p), pc(f.p), pc(l.p)) +
      riga("Over 2,5", pc(c.over25), pc(f.over25), pc(l.over25)) + riga("Gol", pc(c.gol), pc(f.gol), pc(l.gol)) +
      riga("Over 0,5 1° tempo", pc(c.over05_1t), pc(f.over05_1t), pc(l.over05_1t)) +
      (l.g76 != null ? riga("Gol dopo il 75'", "–", "–", pc(Math.round(l.g76))) : "") + "</div>" +   // v33.9
      '<p class="testo fioco">Casa = la squadra di casa nelle partite in casa; ospite = l\'ospite nelle partite fuori; solo questo ' +
      "campionato, stagione in corso. Per il campionato: fatti = gol di casa, subiti = gol dell'ospite, vinte/pari/perse = 1/X/2." +
      // v36.6 (richiesta dell'utente): senza partite in questo campionato, la stagione dove la squadra ha giocato di più
      (s.casa.stagione_lega ? " <b>Casa: nessuna partita in questo campionato, numeri della stagione in " + esc(s.casa.stagione_lega) + ".</b>" : "") +
      (s.fuori.stagione_lega ? " <b>Ospite: nessuna partita in questo campionato, numeri della stagione in " + esc(s.fuori.stagione_lega) + ".</b>" : "") +
      ((c.n || 0) < 10 || (f.n || 0) < 10 ? " Con meno di 10 partite i numeri dicono poco." : "") +
      " Solo informazione: lo storico non prevede meglio di Pinnacle.</p>";
    function ultime(titolo, sq) {
      var u = sq.ultime || [];
      return '<div class="and-titolo">' + esc(titolo) + "</div>" + (u.length ? '<div class="sto-lista">' + u.map(function (r) {
        var esito = r[2] > r[3] ? "V" : r[2] === r[3] ? "P" : "S";
        return '<div class="sto-riga"><span class="sto-esito sto-' + esito + '">' + esito + "</span>" +
          '<span class="sto-nome"><b>' + esc(r[1]) + "</b><small>" + esc(dataBreve(new Date(r[0] + "T12:00:00"))) +
          (r[6] ? " · " + esc(r[6]) : "") + "</small></span>" +
          '<span class="sto-ris"><b>' + r[2] + "-" + r[3] + "</b>" + (r[4] != null ? "<small>1T " + r[4] + "-" + r[5] + "</small>" : "") +
          "</span></div>";
      }).join("") + "</div>" : '<p class="testo fioco">Nessuna partita nell\'archivio (dal 1° gennaio 2026).</p>');
    }
    html += bloccoFinali(s);   // v37.0
    html += ultime(m.casa + ": ultime in casa", s.casa) + ultime(m.fuori + ": ultime fuori", s.fuori) +
      '<p class="testo fioco">Risultati dalla parte della squadra (gol fatti-subiti). V vinta, P pari, S sconfitta. ' +
      "Il nome della competizione compare quando non è questo campionato.</p>";
    return html;
  }
  // v37.0 (richiesta dell'utente): % di partite con un gol (segnato o subito) nel finale del 1° tempo e della partita
  function percFinali(rr, i) {
    rr = rr || [];
    return rr.length ? Math.round(100 * rr.filter(function (r) { return r[i]; }).length / rr.length) : null;
  }
  function bloccoFinali(s) {
    var c = s.casa, f = s.fuori, l = s.campionato || {};
    if (!c.tm && !f.tm) return "";
    function cella(rr, i) { var v = percFinali(rr, i); return v == null ? "–" : v + "%"; }
    function riga(nome, i, kl, kn) {
      return '<span class="c nome">' + nome + '</span><span class="c dx forte">' + cella(c.tm, i) + '</span><span class="c dx forte">' +
        cella(f.tm, i) + '</span><span class="c dx">' + (l[kl] != null && l[kn] >= STO_CAMP_MIN ? Math.round(l[kl]) + "%" : "–") + "</span>";
    }
    return '<div class="and-titolo">Gol nel finale</div><div class="tabella"><span class="ti">Partite con un gol</span><span class="ti dx">Casa</span>' +
      '<span class="ti dx">Ospite</span><span class="ti dx">Camp.</span>' +
      riga("Dal 36' alla fine del 1° tempo", 0, "g36", "nf") + riga("Dal 76' alla fine", 1, "g76", "nm") + "</div>" +
      '<p class="testo fioco">Gol segnati o subiti, recupero compreso. Squadre: ultime ' + Math.max((c.tm || []).length, (f.tm || []).length) +
      " partite di cui si conoscono i minuti dei gol (" + (c.tm || []).length + " casa, " + (f.tm || []).length +
      " ospite), tutte le competizioni. Campionato: la stagione.</p>";
  }
  // v30.2 (richiesta dell'utente, sul modello della "Criteria List"): criteri sullo storico per filtrare il Palinsesto.
  // Ogni criterio: chi (cc casa in casa, of ospite fuori, ct/ot casa/ospite in tutte), cosa (conteggio o media),
  // op (min almeno, max al massimo), val, n (ultime 5, 8 o 10). Dati: storico.json -> casa/fuori -> u (stesso campo), t (tutte)
  // v33.8 (richiesta dell'utente): cl = il campionato nella stagione, solo gol totali a partita, con almeno 20 partite
  var STO_CHI = [["cc", "Casa in casa"], ["of", "Ospite fuori"], ["ct", "Casa, tutte le partite"], ["ot", "Ospite, tutte le partite"],
                 ["cl", "Campionato (stagione)"]];
  var STO_CHI_BREVE = { cc: "Casa", of: "Ospite", ct: "Casa (tutte)", ot: "Ospite (tutte)", cl: "Campionato" };
  var STO_CAMP_MIN = 20;
  // v33.9 (richiesta dell'utente): anche % di partite del campionato con gol nel 1° tempo e con gol dopo il 75'
  var STO_CL_COSA = [["mt", "Gol totali a partita"], ["p1t", "% partite con gol nel 1° tempo"], ["g36", "% partite con gol dopo il 35' (1° tempo)"],
                     ["g76", "% partite con gol dopo il 75'"]];   // v37.0: g36
  function stoClPerc(c) { return c.chi === "cl" && (c.cosa === "p1t" || c.cosa === "g36" || c.cosa === "g76"); }
  function stoClNome(k) { return k === "p1t" ? "nel 1° tempo " : k === "g36" ? "dopo il 35' (1° tempo) " : "dopo il 75' "; }   // v37.0
  // v37.0 (richiesta dell'utente): gol nel finale del 1° tempo (dal 36') e della partita (dal 76'), segnati o subiti, sulle ultime
  // partite con i minuti dei gol (storico.json -> um stesso campo, tm tutte: [1° tempo, partita])
  var STO_FINALI = { f36: 0, f76: 1 };
  var STO_COSA = [
    { gruppo: "Quante partite", voci: [["o05", "Over 0,5"], ["o15", "Over 1,5"], ["o25", "Over 2,5"], ["o35", "Over 3,5"],
      ["u05", "Under 0,5"], ["u15", "Under 1,5"], ["u25", "Under 2,5"], ["u35", "Under 3,5"],
      ["p05", "Over 0,5 1° tempo"], ["p15", "Over 1,5 1° tempo"], ["q05", "Under 0,5 1° tempo"], ["q15", "Under 1,5 1° tempo"],
      ["o05_2t", "Over 0,5 2° tempo"], ["o15_2t", "Over 1,5 2° tempo"], ["u05_2t", "Under 0,5 2° tempo"],
      ["u15_2t", "Under 1,5 2° tempo"],   // v32.8: conteggi del 2° tempo (finale meno 1° tempo)
      ["gol", "Gol (segnano tutte e due)"], ["segna", "Ha segnato"],
      ["cs", "Non ha subito gol"], ["v", "Vinte"], ["x", "Pari"], ["p", "Perse"]] },
    { gruppo: "Gol nel finale (minuti dei gol)", voci: [["f36", "Gol dopo il 35' (1° tempo)"], ["f76", "Gol dopo il 75'"]] },   // v37.0
    { gruppo: "Media a partita", voci: [["mf", "Gol fatti"], ["ms", "Gol subiti"], ["mt", "Gol totali"], ["m1t", "Gol nel 1° tempo"],
      ["mf1t", "Gol fatti nel 1° tempo"], ["ms1t", "Gol subiti nel 1° tempo"],
      ["m2t", "Gol nel 2° tempo"], ["mf2t", "Gol fatti nel 2° tempo"], ["ms2t", "Gol subiti nel 2° tempo"]] }
  ];
  var STO_MEDIE = { mf: 1, ms: 1, mt: 1, m1t: 1, mf1t: 1, ms1t: 1, m2t: 1, mf2t: 1, ms2t: 1 };   // v31.8-31.9: 1° e 2° tempo
  var STO_PRIMO_TEMPO = { p05: 1, p15: 1, q05: 1, q15: 1, o05_2t: 1, o15_2t: 1, u05_2t: 1, u15_2t: 1, m1t: 1, mf1t: 1, ms1t: 1, m2t: 1, mf2t: 1, ms2t: 1 };
  function stoCriteri() {
    try { var v = JSON.parse(stato.pSto || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function stoNomeCosa(k) { return nomeOpzione(STO_COSA[0].voci.concat(STO_COSA[1].voci, STO_COSA[2].voci), k); }
  function stoEtichetta(c) {
    var chi = nomeOpzione(STO_CHI, c.chi), op = c.op === "max" ? "al massimo " : "almeno ";
    if (stoClPerc(c)) return "Campionato: partite con gol " + stoClNome(c.cosa) + op +
      String(c.val).replace(".", ",") + "% (stagione)";
    if (c.chi === "cl") return "Campionato: gol a partita " + op + numSto(c.val).replace(/,00$/, "") + " (stagione)";
    if (STO_MEDIE[c.cosa]) return chi + ": " + stoNomeCosa(c.cosa).toLowerCase() + " a partita " + op + numSto(c.val).replace(/,00$/, "") +
      " (ultime " + c.n + ")";
    return chi + ": " + stoNomeCosa(c.cosa) + " " + op + c.val + " su " + c.n;
  }
  // il valore del criterio per una partita (conteggio o media), null se mancano partite
  function stoValore(s, c) {
    if (c.chi === "cl") {   // v33.8: media gol del campionato nella stagione; con meno di 20 partite non vale
      var l = s.campionato;
      if (!l) return null;
      if (c.cosa === "p1t") return l.n1t >= STO_CAMP_MIN && l.over05_1t != null ? l.over05_1t : null;   // v33.9
      if (c.cosa === "g76") return l.nm >= STO_CAMP_MIN && l.g76 != null ? l.g76 : null;
      if (c.cosa === "g36") return l.nf >= STO_CAMP_MIN && l.g36 != null ? l.g36 : null;   // v37.0
      return l.n >= STO_CAMP_MIN && l.fatti != null && l.subiti != null ? l.fatti + l.subiti : null;
    }
    var sq = c.chi === "cc" || c.chi === "ct" ? s.casa : s.fuori;
    if (STO_FINALI[c.cosa] != null) {   // v37.0: conteggio sulle ultime partite con i minuti dei gol
      var fin = ((c.chi === "cc" || c.chi === "of" ? sq.um : sq.tm) || []).slice(0, c.n);
      return fin.length < c.n ? null : fin.filter(function (r) { return r[STO_FINALI[c.cosa]]; }).length;
    }
    var righe = ((c.chi === "cc" || c.chi === "of" ? sq.u : sq.t) || []).slice(0, c.n);
    if (STO_PRIMO_TEMPO[c.cosa]) righe = righe.filter(function (r) { return r[2] != null && r[3] != null; });
    if (righe.length < c.n) return null;
    function conta(f) { return righe.filter(f).length; }
    function media(f) { return righe.reduce(function (a, r) { return a + f(r); }, 0) / righe.length; }
    switch (c.cosa) {
      case "o05": return conta(function (r) { return r[0] + r[1] >= 1; });
      case "o15": return conta(function (r) { return r[0] + r[1] >= 2; });
      case "o25": return conta(function (r) { return r[0] + r[1] >= 3; });
      case "o35": return conta(function (r) { return r[0] + r[1] >= 4; });
      case "u05": return conta(function (r) { return r[0] + r[1] < 1; });   // v30.3: gli Under
      case "u15": return conta(function (r) { return r[0] + r[1] < 2; });
      case "u25": return conta(function (r) { return r[0] + r[1] < 3; });
      case "u35": return conta(function (r) { return r[0] + r[1] < 4; });
      case "q05": return conta(function (r) { return r[2] + r[3] < 1; });
      case "q15": return conta(function (r) { return r[2] + r[3] < 2; });
      case "p05": return conta(function (r) { return r[2] + r[3] >= 1; });
      case "p15": return conta(function (r) { return r[2] + r[3] >= 2; });
      case "o05_2t": return conta(function (r) { return r[0] + r[1] - r[2] - r[3] >= 1; });
      case "o15_2t": return conta(function (r) { return r[0] + r[1] - r[2] - r[3] >= 2; });
      case "u05_2t": return conta(function (r) { return r[0] + r[1] - r[2] - r[3] < 1; });
      case "u15_2t": return conta(function (r) { return r[0] + r[1] - r[2] - r[3] < 2; });
      case "gol": return conta(function (r) { return r[0] > 0 && r[1] > 0; });
      case "segna": return conta(function (r) { return r[0] > 0; });
      case "cs": return conta(function (r) { return r[1] === 0; });
      case "v": return conta(function (r) { return r[0] > r[1]; });
      case "x": return conta(function (r) { return r[0] === r[1]; });
      case "p": return conta(function (r) { return r[0] < r[1]; });
      case "mf": return media(function (r) { return r[0]; });
      case "ms": return media(function (r) { return r[1]; });
      case "mt": return media(function (r) { return r[0] + r[1]; });
      case "m1t": return media(function (r) { return r[2] + r[3]; });
      case "mf1t": return media(function (r) { return r[2]; });
      case "ms1t": return media(function (r) { return r[3]; });
      case "m2t": return media(function (r) { return r[0] + r[1] - r[2] - r[3]; });   // v31.9: 2° tempo = finale meno 1° tempo
      case "mf2t": return media(function (r) { return r[0] - r[2]; });
      case "ms2t": return media(function (r) { return r[1] - r[3]; });
    }
    return null;
  }
  // i valori della partita se rispetta tutti i criteri, altrimenti null; "senza" se non ha lo storico
  function stoPassa(m, criteri) {
    var s = stato.sto && stato.sto.partite && stato.sto.partite[m.id];
    if (!s) return "senza";
    var valori = [];
    for (var i = 0; i < criteri.length; i++) {
      var c = criteri[i], v = stoValore(s, c);
      if (v == null || (c.op === "max" ? v > c.val + 1e-9 : v < c.val - 1e-9)) return null;
      if (c.chi === "cl") {
        valori.push(stoClPerc(c) ? "Campionato gol " + stoClNome(c.cosa) + String(v).replace(".", ",") + "%" :
          "Campionato gol a partita " + numSto(v));
        continue;
      }
      valori.push(STO_CHI_BREVE[c.chi] + " " + stoNomeCosa(c.cosa) + " " +
        (STO_MEDIE[c.cosa] ? numSto(v) : v + "/" + c.n));
    }
    return valori;
  }
  function stoPannello() {
    var criteri = stoCriteri(), nv = stato.stoNuovo, media = !!STO_MEDIE[nv.cosa], perc = stoClPerc(nv);
    function sel(campo, opzioni) {
      var h = '<select data-pstonuovo="' + campo + '">';
      opzioni.forEach(function (o) {
        if (o.gruppo) {
          h += '<optgroup label="' + esc(o.gruppo) + '">' + o.voci.map(function (v) {
            return '<option value="' + v[0] + '"' + (String(nv[campo]) === v[0] ? " selected" : "") + ">" + esc(v[1]) + "</option>";
          }).join("") + "</optgroup>";
        } else h += '<option value="' + o[0] + '"' + (String(nv[campo]) === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      });
      return h + "</select>";
    }
    var h = '<div class="pal-barre-titolo">Criteri sullo storico</div>';
    h += criteri.length ? '<div class="sto-criteri">' + criteri.map(function (c, i) {
      return '<div class="sto-criterio' + (stato.stoModifica === i ? " in-modifica" : "") + '"><button data-pstotogli="' + i +
        '" aria-label="Togli il criterio">×</button><button class="sto-testo" data-pstomodifica="' + i + '">' +
        esc(stoEtichetta(c)) + "</button></div>";
    }).join("") + "</div>" : '<p class="pal-spiega">Nessun criterio. Esempio: casa in casa, Over 1,5 almeno 8 su 10.</p>';
    h += '<div class="tendine sto-nuovo">' +
      '<label class="tendina"><span>Chi</span>' + sel("chi", STO_CHI) + "</label>" +
      '<label class="tendina"><span>Cosa</span>' + sel("cosa", nv.chi === "cl" ? STO_CL_COSA : STO_COSA) + "</label>" +
      '<label class="tendina"><span>Condizione</span>' + sel("op", [["min", "Almeno"], ["max", "Al massimo"]]) + "</label>" +
      '<label class="tendina"><span>' + (perc ? "Percentuale" : media ? "Gol a partita" : "Partite") + '</span><input type="number" inputmode="decimal" data-pstoval="1" min="0" max="' +
      (perc ? 100 : media ? 10 : nv.n) + '" step="' + (media && !perc ? "0.1" : "1") + '" value="' + nv.val + '"></label>' +
      (nv.chi === "cl" ? "" : '<label class="tendina"><span>Su quante</span>' + sel("n", [["5", "Ultime 5"], ["8", "Ultime 8"], ["10", "Ultime 10"]]) + "</label>") +
      "</div>" + bottoniCriterio("psto", stato.stoModifica) +
      '<p class="pal-spiega">Restano le partite che rispettano tutti i criteri. Le partite senza storico (di solito quelle oltre ' +
      "domani) non compaiono. Casa in casa e ospite fuori contano tutte le competizioni. Gol nel finale: gol segnati o subiti dal 36' " +
      "alla fine del 1° tempo o dal 76' alla fine, sulle ultime partite di cui si conoscono i minuti dei gol. " +
      "Campionato: gol a partita e percentuali in tutta la stagione; con meno di 20 partite giocate la partita non passa " +
      "(gol dopo il 75': solo le partite con i minuti dei gol). Con un criterio sullo storico compaiono anche le partite " +
      "di oggi e domani senza quote Pinnacle, segnate così.</p>";
    return h;
  }
  function puntiAndamento(id, k) {
    var a = stato.and && stato.and.partite && stato.and.partite[id];
    return (a && a[k]) || null;
  }
  function quandoMin(t) {
    var d = new Date(t * 60000);
    return (chiaveGiorno(d) !== chiaveGiorno(new Date()) ? GIORNI[d.getDay()].toLowerCase() + " " + d.getDate() + " " : "") + oraDi(d);
  }
  // il grafico delle quote: a gradini (la quota resta quella fino alla lettura dopo), scala logaritmica
  function graficoQuote(m, k, nomi) {
    if (!stato.and) {
      caricaAndamento();
      return '<p class="testo fioco">' + (stato.andStato === "fatto" ? "Andamento delle quote non disponibile." : "Carico l'andamento delle quote…") + "</p>";
    }
    var punti = puntiAndamento(m.id, k);
    if (!punti || !punti.length) return '<p class="testo fioco">Nessuna lettura salvata per questo mercato.</p>';
    var via = Math.floor(data(m.inizio).getTime() / 60000);
    var t0 = punti[0][0], tFine = Math.max(punti[punti.length - 1][0], Math.min(Math.floor(Date.now() / 60000), via));
    if (punti.length === 1) {
      return '<p class="testo fioco">La quota non si è mossa da quando la registriamo (' + quandoMin(t0) + ").</p>";
    }
    if (tFine <= t0) tFine = t0 + 1;
    var W = 340, H = 170, sx = 8, dx = 268, su = 12, giu = 140;
    var lmin = Infinity, lmax = -Infinity;
    punti.forEach(function (r) { for (var i = 1; i < r.length; i++) { lmin = Math.min(lmin, Math.log(r[i])); lmax = Math.max(lmax, Math.log(r[i])); } });
    var marg = Math.max((lmax - lmin) * 0.08, 0.02);
    lmin -= marg; lmax += marg;
    function X(t) { return sx + (t - t0) / (tFine - t0) * (dx - sx); }
    function Y(q) { return giu - (Math.log(q) - lmin) / (lmax - lmin) * (giu - su); }
    var svg = '<svg class="and-grafico" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Andamento delle quote di ' + esc(nomi.join(", ")) + '">';
    // linee guida: alcune quote "tonde" dentro la scala
    var tonde = [1.05, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2, 2.2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30, 50]
      .filter(function (q) { var l = Math.log(q); return l > lmin && l < lmax; });
    var passo = Math.max(1, Math.ceil(tonde.length / 4));
    tonde.filter(function (q, i) { return i % passo === 0; }).forEach(function (q) {
      var y = Y(q).toFixed(1);
      svg += '<line class="and-guida" x1="' + sx + '" x2="' + dx + '" y1="' + y + '" y2="' + y + '"></line>' +
             '<text class="and-asse" x="' + sx + '" y="' + (y - 3) + '">' + quota(q) + "</text>";
    });
    // una linea per esito
    var fine = [];
    for (var s = 1; s < punti[0].length; s++) {
      var d = "M" + X(punti[0][0]).toFixed(1) + " " + Y(punti[0][s]).toFixed(1);
      for (var i = 1; i < punti.length; i++) d += "H" + X(punti[i][0]).toFixed(1) + "V" + Y(punti[i][s]).toFixed(1);
      d += "H" + X(tFine).toFixed(1);
      svg += '<path class="and-linea" d="' + d + '" stroke="' + COLORI_SERIE[s - 1] + '"></path>';
      fine.push({ s: s, y: Y(punti[punti.length - 1][s]), q: punti[punti.length - 1][s] });
    }
    // le quote di adesso scritte in fondo a destra, senza sovrapporsi
    fine.sort(function (a, b) { return a.y - b.y; });
    for (var j = 1; j < fine.length; j++) if (fine[j].y - fine[j - 1].y < 13) fine[j].y = fine[j - 1].y + 13;
    fine.forEach(function (f) {
      svg += '<circle cx="' + X(tFine).toFixed(1) + '" cy="' + Y(f.q).toFixed(1) + '" r="3" fill="' + COLORI_SERIE[f.s - 1] + '"></circle>' +
             '<text class="and-valore" x="' + (dx + 8) + '" y="' + (f.y + 4).toFixed(1) + '">' + esc(nomi[f.s - 1]) + " " + quota(f.q) + "</text>";
    });
    svg += '<text class="and-asse" x="' + sx + '" y="' + (H - 6) + '">' + esc(quandoMin(t0)) + "</text>" +
           '<text class="and-asse" x="' + dx + '" y="' + (H - 6) + '" text-anchor="end">' + esc(quandoMin(tFine)) + "</text>";
    var chiave = m.id + "|" + k;
    grafAnd[chiave] = { punti: punti, nomi: nomi, t0: t0, tFine: tFine, sx: sx, dx: dx, W: W, su: su, giu: giu };
    svg += '<line class="and-cursore" x1="0" x2="0" y1="' + su + '" y2="' + giu + '" style="display:none"></line>' +
           '<rect class="and-tocco" data-andgraf="' + esc(chiave) + '" x="0" y="0" width="' + W + '" height="' + H + '"></rect></svg>';
    var legenda = '<div class="and-legenda">' + nomi.map(function (n, i) {
      return '<span><i style="background:' + COLORI_SERIE[i] + '"></i>' + esc(n) + "</span>";
    }).join("") + "</div>";
    return '<div class="and-box">' + legenda + '<div class="and-tip" aria-live="polite">Tocca il grafico per vedere le quote di ogni momento</div>' +
      svg + "</div>" + variazioni(m, k, punti, nomi);
  }
  // l'elenco delle letture in cui la quota è cambiata, dalla più recente (tendina)
  function variazioni(m, k, punti, nomi) {
    var tk = "var|" + m.id + "|" + k, a = aperto(tk, false);
    var primo = punti[0], ultimo = punti[punti.length - 1];
    var sunto = nomi.map(function (n, i) { return n + " " + quota(primo[i + 1]) + "→" + quota(ultimo[i + 1]); }).join(" · ");
    var h = '<button class="and-variazioni" data-tog="' + esc(tk) + '" aria-expanded="' + a + '"><span>' + (punti.length - 1) +
      (punti.length === 2 ? " variazione" : " variazioni") + " · " + esc(sunto) + "</span>" + icona(a ? "su" : "giu", "freccia") + "</button>";
    if (!a) return h;
    h += '<div class="tabella and-tabella" style="grid-template-columns:minmax(0,1.6fr) repeat(' + nomi.length + ',minmax(0,1fr))">' +
      '<span class="ti">Lettura</span>' + nomi.map(function (n) { return '<span class="ti dx">' + esc(n) + "</span>"; }).join("");
    for (var i = punti.length - 1; i >= 0; i--) {
      h += '<span class="c">' + esc(quandoMin(punti[i][0])) + "</span>";
      for (var s = 1; s < punti[i].length; s++) {
        var prima = i > 0 ? punti[i - 1][s] : null, q = punti[i][s];
        var segnoV = prima == null || q === prima ? "" : q < prima ? ' <small aria-label="scesa">▼</small>' : ' <small aria-label="salita">▲</small>';
        h += '<span class="c dx' + (i === punti.length - 1 ? " forte" : "") + '">' + quota(q) + segnoV + "</span>";
      }
    }
    return h + "</div>";
  }
  // il dito sul grafico: linea verticale e quote di quel momento
  function toccoAndamento(ev) {
    var el = ev.target;
    if (!el || !el.getAttribute || !el.getAttribute("data-andgraf")) return;
    var g = grafAnd[el.getAttribute("data-andgraf")];
    var svg = el.ownerSVGElement, box = svg && svg.parentNode;
    if (!g || !svg) return;
    var r = svg.getBoundingClientRect();
    var x = (ev.clientX - r.left) / r.width * g.W;
    x = Math.max(g.sx, Math.min(g.dx, x));
    var t = g.t0 + (x - g.sx) / (g.dx - g.sx) * (g.tFine - g.t0);
    var p = g.punti[0];
    for (var i = 0; i < g.punti.length && g.punti[i][0] <= t; i++) p = g.punti[i];
    var linea = svg.querySelector(".and-cursore");
    linea.setAttribute("x1", x); linea.setAttribute("x2", x); linea.style.display = "";
    box.querySelector(".and-tip").innerHTML = "<b>" + esc(quandoMin(Math.round(t))) + "</b> · " + g.nomi.map(function (n, j) {
      return esc(n) + " <b>" + quota(p[j + 1]) + "</b>";
    }).join(" · ");
  }
  function tabellaMercato(mk, filtro) {
    var h = '<div class="pal-mercato"><div class="pal-mercato-testa"><span class="etichetta">' + esc(mk.nome) + "</span>" +
      (mk.ora ? "<span>ore " + oraDi(data(mk.ora)) + "</span>" : "") + "</div>" +
      '<div class="tabella"><span class="ti">Esito</span><span class="ti dx">Quota</span><span class="ti dx">Giusta</span><span class="ti dx">Prob.</span>';
    mk.esiti.forEach(function (e) {
      var acceso = filtro && esitoPassa(mk, e);
      h += '<span class="c nome">' + esc(e[0]) + '</span><span class="c dx forte">' + (e[1] ? quota(e[1]) : "–") +
        '</span><span class="c dx">' + quota(1 / e[2]) + '</span><span class="c dx' + (acceso ? " turchese" : " forte") + '">' + pct(e[2]) + "</span>";
    });
    return h + "</div></div>";
  }
  // tutte le linee di Under/Over in una tabella
  function tabellaLinee(linee, filtro) {
    var h = '<div class="tabella"><span class="ti">Linea</span><span class="ti dx">Over</span><span class="ti dx">Under</span><span class="ti dx">Prob. Over</span>';
    linee.forEach(function (mk) {
      var o = mk.esiti[0], u = mk.esiti[1];
      var acc = function (e) { return filtro && esitoPassa(mk, e) ? " turchese" : " forte"; };
      h += '<span class="c nome">' + esc(o[0].replace(/^Over /, "")) + '</span><span class="c dx' + acc(o) + '">' + quota(o[1]) +
        '</span><span class="c dx' + acc(u) + '">' + quota(u[1]) + '</span><span class="c dx">' + pct(o[2]) + "</span>";
    });
    return h + "</div>";
  }
  function suntoQuote(mk) {
    return mk.esiti.map(function (e) { return esc(e[0]) + " <b>" + (e[1] ? quota(e[1]) : pct(e[2])) + "</b>"; }).join(" · ");
  }
  // la linea più equilibrata (Over vicino al 50%) è quella del grafico, se l'utente non ne sceglie un'altra
  function lineaPrincipale(linee) {
    var m = linee[0];
    linee.forEach(function (x) { if (Math.abs(x.esiti[0][2] - 0.5) < Math.abs(m.esiti[0][2] - 0.5)) m = x; });
    return m;
  }
  function sezioneLinee(m, k, titolo, linee, filtro) {
    var princ = lineaPrincipale(linee);
    var scelta = null;
    linee.forEach(function (x) { if (x.k === stato.andLinea[m.id + "|" + k]) scelta = x; });
    scelta = scelta || princ;
    var sunto = esc(scelta.esiti[0][0].replace(/^Over /, "")) + ": Over <b>" + quota(scelta.esiti[0][1]) + "</b> · Under <b>" +
      quota(scelta.esiti[1][1]) + "</b>";
    return sezione("sez|" + m.id + "|" + k, false, titolo, sunto, function () {
      return tabellaLinee(linee, filtro) + '<div class="and-titolo">Andamento della linea</div><div class="riga-chip stretta and-linee">' +
        linee.map(function (x) {
          return '<button class="chip' + (x === scelta ? " attivo" : "") + '" data-andlinea="' + esc(m.id + "|" + k + "|" + x.k) + '">' +
            esc(x.esiti[0][0].replace(/^Over /, "")) + "</button>";
        }).join("") + "</div>" + graficoQuote(m, scelta.k, ["Over", "Under"]);
    });
  }
  // v33.9: la partita del palinsesto, anche fra quelle senza Pinnacle
  function palTrova(id) {
    var m = null;
    ((stato.pal && stato.pal.partite) || []).concat((stato.pal && stato.pal.senza_pinnacle) || []).forEach(function (x) { if (x.id === id) m = x; });
    return m;
  }
  // v37.4 (richiesta dell'utente): in cima alla partita le probabilità principali e i filtri, il resto nelle tendine sotto
  function riassuntoPartita(m) {
    var mercati = m.mercati || [];
    function esito(k, nome) {
      for (var i = 0; i < mercati.length; i++) if (mercati[i].k === k) {
        for (var j = 0; j < mercati[i].esiti.length; j++) if (mercati[i].esiti[j][0] === nome) return mercati[i].esiti[j];
      }
      return null;
    }
    var voci = [["1x2", "1", "1"], ["1x2", "X", "X"], ["1x2", "2", "2"], ["ou_2.5", "Over 2,5", "Over 2,5"], ["gng", "Gol", "Gol"],
                ["pt_ou_0.5", "Over 0,5", "Over 0,5 1T"]];
    var celle = voci.map(function (v) {
      var e = esito(v[0], v[1]);
      if (!e) return "";
      return '<div class="rias-cella"><small>' + esc(v[2]) + "</small><b>" + pct(e[2]) + "</b><i>" + (e[1] ? quota(e[1]) : "") + "</i></div>";
    }).join("");
    var f = filtriDellaPartita(m);
    if (!celle && !f.length) return "";
    return '<section class="carta riassunto">' + (celle ? '<div class="rias-griglia">' + celle + "</div>" : "") +
      (f.length ? '<div class="rias-filtri">' + f.map(function (t) { return '<span class="pal-filtro">' + esc(t) + "</span>"; }).join("") + "</div>" : "") +
      '<p class="rias-nota">Probabilità senza margine e quota di Pinnacle</p></section>';
  }
  function vistaPalPartita(id) {
    var m = palTrova(id);
    var torna = stato.indietroPal, nomeTorna = !torna ? "Partite" : torna.indexOf("#/valuebet") === 0 ? "Value bet" : torna.indexOf("#/livevb") === 0 ? "Live value bet" :
      torna.indexOf("#/movimenti") === 0 ? "Movimenti" : torna === "#/" || torna === "#/oggi" ? "Oggi" : "Indietro";
    var indietro = '<a class="indietro" href="' + esc(torna || "#/palinsesto") + '">' + icona("sinistra") + esc(nomeTorna) + "</a>";
    if (!m) return indietro + '<div class="vuoto"><h3>Partita non trovata</h3>Forse è già passata o Pinnacle non la quota più.</div>';
    var d = data(m.inizio), r = m.risultato;
    var n = nomeLega(m.campionato), b = bandiera(n.paese);
    var siPref = !!preferiti()[m.id];
    // v37.4: la stellina dei preferiti nel titolo invece di una riga a parte
    var html = indietro + testa(m.casa + " – " + m.fuori,
      esc((b ? b + " " : "") + n.nome + (n.paese && !b ? " · " + n.paese : "")) + " · " + esc(dataBreve(d)) + " " + oraDi(d),
      '<button class="stella-titolo' + (siPref ? " attiva" : "") + '" data-pref="' + esc(m.id) + '" aria-label="' +
      (siPref ? "Togli dai preferiti" : "Aggiungi ai preferiti") + '">' + (siPref ? "★" : "☆") + "</button>");
    html += '<div class="corpo">';
    if (r) {
      html += '<section class="riquadro carta"><span class="etichetta">Finita</span><div class="verdetto">' + r[0] + " – " + r[1] + "</div>" +
        (r[2] != null ? '<p class="testo fioco">Primo tempo ' + r[2] + " – " + r[3] + "</p>" : "") + "</section>";
    } else if (liveDi(m)) {   // v36.9
      var lv = liveDi(m);
      html += '<section class="riquadro carta"><span class="etichetta">' + (LIVE_FINITA.indexOf(lv.s) >= 0 ? "Finita" : "Dal vivo") +
        '</span><div class="verdetto">' + esc(liveTesto(lv)) + "</div>" +
        (lv.ht && lv.s !== "1H" && lv.s !== "HT" ? '<p class="testo fioco">Primo tempo ' + lv.ht[0] + " – " + lv.ht[1] + "</p>" : "") +
        (lv.gol && lv.gol.length ? '<p class="testo fioco">Gol: ' + esc(liveGol(lv)) + "</p>" : "") +
        '<p class="testo fioco">Aggiornato alle ' + oraDi(data(lv.agg)) + " (circa 1-2 minuti di ritardo)</p></section>";
    } else if (palInCorso(m)) {
      html += '<div class="riga-chip stretta"><span class="badge">IN CORSO</span></div>';
    }
    if (m.value_bet) {
      html += '<a class="link-gol carta" href="#/valuebet"><span><b>Value bet: ' + esc(m.value_bet) + "</b>" +
              "<small>Dettagli nella pagina Value bet</small></span>" + icona("destra", "freccia") + "</a>";
    }
    // v28.4: se Pinnacle ha spostato molto un esito nelle 8 ore prima del via, si dice subito (spento dalla v29.9:
    // movimenti.json non si scarica più)
    ((stato.mov && stato.mov.partite) || []).forEach(function (x) {
      if (x.id !== id) return;
      var su = x.punti > 0;
      html += '<a class="link-gol carta" href="#/movimenti"><span><b>Movimento forte: ' + esc(x.nome_mercato) + " " + esc(x.giocata) +
        " da " + quota(x.q_prima) + " a " + quota(x.q_ora) + "</b><small>" + (su ? "+" : "−") + Math.round(Math.abs(x.punti) * 100) +
        " punti di probabilità · dettagli in Movimenti</small></span>" + icona("destra", "freccia") + "</a>";
    });
    if (m.senza_pin) {   // v33.9: niente quote, solo lo storico
      return html + '<p class="testo fioco">Questa partita non ha quote Pinnacle: compare solo nella ricerca con i criteri sullo storico.</p>' +
        '<h2 class="titoletto">Storico</h2>' + sezione("sto|" + m.id, true, "Storico delle squadre", "casa in casa, ospite fuori",
        function () { return bloccoStorico(m); }) + "</div>";
    }
    var mercati = m.mercati || [];
    var filtro = filtroAttivo();
    html += riassuntoPartita(m);   // v37.4
    function trova(k) { for (var i = 0; i < mercati.length; i++) if (mercati[i].k === k) return mercati[i]; return null; }
    function semplice(k, titolo, inizio, nomi) {
      var mk = trova(k);
      if (!mk) return "";
      return sezione("sez|" + m.id + "|" + k, inizio, titolo, suntoQuote(mk), function () {
        return tabellaMercato(mk, filtro) + (nomi ? '<div class="and-titolo">Andamento</div>' + graficoQuote(m, k, nomi) :
          '<p class="testo fioco">Ricavata dall\'1X2: Pinnacle non la quota, quindi niente andamento.</p>');
      });
    }
    var ou = mercati.filter(function (mk) { return mk.k.indexOf("ou_") === 0; });
    var ptou = mercati.filter(function (mk) { return mk.k.indexOf("pt_ou_") === 0; });
    html += '<h2 class="titoletto">Partita</h2>' + semplice("1x2", "1X2", false, ["1", "X", "2"]) +   // v37.4: chiuso, c'è il riassunto
      semplice("dc", "Doppia chance", false, null) + semplice("gng", "Gol/NoGol", false, ["Gol", "NoGol"]) +
      (ou.length ? sezioneLinee(m, "ou", "Under/Over", ou, filtro) : "");
    var pt = semplice("pt_1x2", "1X2 primo tempo", false, ["1", "X", "2"]) +
      (ptou.length ? sezioneLinee(m, "pt_ou", "Under/Over primo tempo", ptou, filtro) : "");
    html += '<h2 class="titoletto">Primo tempo</h2>' + (pt || '<p class="testo fioco">Pinnacle non quota il primo tempo di questa partita.</p>');
    // v30.0 (richiesta dell'utente): lo storico delle squadre
    html += '<h2 class="titoletto">Storico</h2>' + sezione("sto|" + m.id, false, "Storico delle squadre",
      "casa in casa, ospite fuori", function () { return bloccoStorico(m); });
    if (!r && data(m.inizio).getTime() > Date.now()) html += '<h2 class="titoletto">Avvisi</h2>' + sezioneAvvisoQuota(m);
    html += '<p class="nota">Quota = Pinnacle. Giusta e probabilità = senza il margine di Pinnacle. Nel grafico le quote di Pinnacle ' +
      "a ogni lettura in cui sono cambiate (più spesso nelle ultime 8 ore prima del via). La doppia chance è ricavata dall'1X2." +
      (filtro ? " In turchese gli esiti che passano i filtri del Palinsesto." : "") + "</p>";
    return html + "</div>";
  }

  // ---------------------------------------------------------------
  //  VALUE BET (v26.5): le giocate trovate dalla prova sulla carta
  //  (~/prova-quote), con risultato e CLV (valuebet.json)
  //  v27.0: in cima i segnali con notifica (~/segnali: Sisal, Eurobet,
  //  Betflag, dalla v27.4 anche bwin e William Hill, almeno 7% sopra Pinnacle, quota fino a 3; dalla v27.3 fino a
  //  8 ore prima del via), conteggi senza euro
  //  (la puntata la decide l'utente) e il tasto "L'ho giocata"
  // ---------------------------------------------------------------
  // le giocate segnate restano solo in questo telefono
  function vbMie() {
    try { return JSON.parse(localStorage.getItem("vbGiocate") || "{}") || {}; } catch (e) { return {}; }
  }
  function vbSegna(id) {
    var m = vbMie();
    if (m[id]) { delete m[id]; if (stato.vbMod === id) stato.vbMod = null; }
    else { m[id] = { t: Date.now() }; stato.vbMod = id; }
    try { localStorage.setItem("vbGiocate", JSON.stringify(m)); } catch (e) {}
  }
  // v31.5 (richiesta dell'utente): con "L'ho giocata" anche la quota presa e il sito; prima era solo l'ora
  // (un numero), e quelle vecchie valgono con la quota e il sito del segnale
  function vbSalvaMia(id, scheda) {
    var q = parseFloat(String((scheda.querySelector("[data-mia=q]") || {}).value || "").replace(",", "."));
    var sito = String((scheda.querySelector("[data-mia=s]") || {}).value || "").trim().slice(0, 40);
    if (!(q > 1 && q < 1000)) { avviso("Scrivi la quota che hai preso, per esempio 2,10."); return; }
    if (!sito) { avviso("Scrivi il sito dove l'hai giocata."); return; }
    var m = vbMie(), v = m[id];
    m[id] = { t: v && v.t || (typeof v === "number" ? v : Date.now()), q: q, s: sito };
    try { localStorage.setItem("vbGiocate", JSON.stringify(m)); } catch (e) {}
    stato.vbMod = null;
    avviso("Salvata: quota " + quota(q) + " su " + sito + ".");
  }
  // la giocata come l'hai fatta tu: quota e sito tuoi, guadagno ricalcolato (vinta = quota − 1, persa = −1)
  function vbComeMia(g, mie) {
    var v = mie[g.id];
    if (!v || !v.q) return g;
    var c = {};
    for (var k in g) c[k] = g[k];
    c.quota = v.q; c.sito = v.s || g.sito;
    if (g.guadagno != null) c.guadagno = g.vinta ? v.q - 1 : -1;
    return c;
  }
  function vbMine(gg, mie) {
    return gg.filter(function (g) { return g.id && mie[g.id]; }).map(function (g) { return vbComeMia(g, mie); });
  }
  function vbMiaForm(g, mie) {
    var v = mie[g.id];
    if (!v || stato.vbMod !== g.id) return "";
    var siti = {};
    var vb = stato.vb || {};
    ["segnali", "ritardi", "altri_segnali", "altri_ritardi", "live"].forEach(function (k) {
      (vb[k] || []).forEach(function (x) {
        if (x.sito) siti[x.sito] = 1;
        (x.siti_valore || []).forEach(function (y) { if (y && y[0]) siti[y[0]] = 1; });
      });
    });
    var nomi = Object.keys(siti).sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
    return '<div class="vb-ris tendina"><small>La quota che hai preso e il sito</small><div class="vb-ris-riga">' +
      '<input type="text" inputmode="decimal" data-mia="q" value="' + esc(String(v.q || g.quota || "").replace(".", ",")) + '" placeholder="quota">' +
      '<input type="text" data-mia="s" list="vb-siti" value="' + esc(v.s || g.sito || "") + '" placeholder="sito">' +
      '<datalist id="vb-siti">' + nomi.map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + "</datalist></div>" +
      '<button class="chip attivo" data-vbmiasalva="' + esc(g.id) + '">Salva</button></div>';
  }
  function vbMiaNota(g, mie) {
    var v = g.id && mie[g.id];
    if (!v || !v.q || stato.vbMod === g.id) return "";
    var c = vbComeMia(g, mie);
    return '<p class="testo">Giocata da te a <b>' + quota(v.q) + "</b> su " + esc(v.s || g.sito) +
      (c.guadagno != null && !g.annullata ? " · " + punti(c.guadagno) : "") + "</p>";
  }
  function vbRiga(nome, gg) {
    var valide = gg.filter(function (g) { return !g.annullata; });
    var chiuse = valide.filter(function (g) { return g.guadagno != null; });
    var vinte = chiuse.filter(function (g) { return g.vinta; }).length;
    var somma = chiuse.reduce(function (a, g) { return a + g.guadagno; }, 0);
    return '<span class="c nome">' + nome + '</span><span class="c dx forte">' + valide.length +
      '</span><span class="c dx">' + (chiuse.length ? vinte + " su " + chiuse.length : "–") +
      '</span><span class="c dx turchese">' + (chiuse.length ? pctSegno(somma / chiuse.length) : "–") + "</span>";
  }
  function vbConti(gg, mie, tipi) {
    var mine = vbMine(gg, mie);
    var conClv = gg.filter(function (g) { return g.clv != null; });
    var clv = conClv.length ? conClv.reduce(function (a, g) { return a + g.clv; }, 0) / conClv.length : null;
    return '<div class="tabella"><span class="ti"></span><span class="ti dx">Giocate</span><span class="ti dx">Vinte</span>' +
      '<span class="ti dx">Rend.</span>' + vbRiga("Tutte", gg) +
      (tipi || []).map(function (t) { return vbRiga(t[0], t[1]); }).join("") + vbRiga("Giocate da me", mine) + "</div>" +
      '<p class="testo fioco">Rendimento = guadagno medio per 1 € giocato su ogni giocata finita. Contro l\'ultima quota di ' +
      "Pinnacle prima del via (CLV): <b>" + (clv == null ? "–" : pctSegno(clv)) + "</b>" +
      (conClv.length ? " su " + conClv.length : "") + ".</p>";
  }
  function vbEsito(g) {
    var d = data(g.inizio);
    // v30.7: rinviata a un altro giorno, o partita senza risultato (il fornitore dei risultati non la segue)
    return g.annullata ? '<span class="badge">' + (g.rinviata ? "RINVIATA" : "ANNULLATA") + "</span>" :
      g.senza_risultato ? '<span class="badge">SENZA RISULTATO</span>' :
      g.guadagno != null ? '<span class="badge' + (g.vinta ? " uff" : "") + '">' + (g.vinta ? "VINTA " : "PERSA ") + esc(g.risultato) + "</span>" :
      d.getTime() > Date.now() ? '<span class="tag-valore">DA GIOCARE</span>' : '<span class="badge">IN CORSO</span>';
  }
  function vbBottone(g, mie) {
    if (!g.id) return "";
    var si = !!mie[g.id];
    return '<button class="chip leggero' + (si ? " attivo" : "") + '" data-vbflag="' + esc(g.id) + '">' +
      (si ? "✓ L'ho giocata" : "L'ho giocata") + "</button>" +
      (si && stato.vbMod !== g.id ? '<button class="chip leggero" data-vbmia="' + esc(g.id) + '">' +
        (mie[g.id].q ? "Cambia quota e sito" : "Scrivi quota e sito") + "</button>" : "");
  }
  // v29.4 (richiesta dell'utente): tutti i siti italiani che pagano almeno il 3% sopra il giusto, dal migliore.
  // Voci [sito, quota, vantaggio] nelle value bet, [giocata, sito, quota, vantaggio] nei movimenti
  function sitiValore(lista, titolo) {
    if (!lista || !lista.length) return "";
    return '<div class="siti-valore"><small>' + esc(titolo) + "</small>" + lista.map(function (x) {
      var conGiocata = x.length > 3, v = x[x.length - 1], q = x[x.length - 2];
      return "<span>" + (conGiocata ? esc(x[0]) + " su " : "") + esc(x[conGiocata ? 1 : 0]) + " <b>" + quota(q) +
        '</b> <i class="turchese">' + pctSegno(v) + "</i></span>";
    }).join("") + "</div>";
  }
  // v29.5 (richiesta dell'utente): dalle schede si apre la partita del Palinsesto (quote e grafico), se c'è ancora
  function palEsiste(id) {
    if (!id || !stato.pal) return false;
    return (stato.pal.partite || []).some(function (x) { return x.id === id; });
  }
  function nomePartita(testo, id) {
    return palEsiste(id) ? '<a class="verdetto nome-partita link-partita" href="#/palinsesto/' + encodeURIComponent(id) + '">' +
      esc(testo) + ' <span class="apri">quote e grafico ›</span></a>' : '<div class="verdetto nome-partita">' + esc(testo) + "</div>";
  }
  function vbScheda(g, mie, vant, nota, tipo) {
    var d = data(g.inizio);
    return '<section class="riquadro carta"><div class="riga"><div class="ora"><b>' + esc(dataBreve(d)) + " " + oraDi(d) +
      "</b><span>" + esc(g.campionato) + "</span></div><div class=\"etichette\">" +
      (tipo ? '<span class="badge">' + esc(tipo) + "</span>" : "") + vbEsito(g) + "</div></div>" +
      nomePartita(g.partita, g.pid) +
      '<div class="tabella"><span class="ti">Giocata</span><span class="ti dx">Quota</span><span class="ti dx">Giusta</span><span class="ti dx">Vant.</span>' +
      '<span class="c nome">' + esc(g.giocata) + " su " + esc(g.sito) + '</span><span class="c dx forte">' + quota(g.quota) +
      '</span><span class="c dx">' + quota(g.p_pinnacle ? 1 / g.p_pinnacle : null) + '</span><span class="c dx turchese">' +
      pctSegno(vant) + "</span></div>" +
      sitiValore(g.siti_valore, "Siti italiani dal +3%, quando è stata trovata") +
      '<p class="testo fioco">' + nota + (g.clv != null ? " · CLV " + pctSegno(g.clv) : "") + "</p>" +
      (g.senza_risultato ? '<p class="testo fioco">Il risultato non arriva: api-football non segue questa partita. ' +
        "Non conta nel rendimento finché non lo inserisci tu con il pulsante qui sotto.</p>" :
        g.a_mano && g.guadagno == null && !g.annullata ? '<p class="testo fioco">Hai inserito il finale, ma per questa giocata serve anche ' +
          "il risultato del 1° tempo: toccando «Correggi risultato» aggiungilo.</p>" :
        g.a_mano ? '<p class="testo fioco">Risultato inserito a mano (api-football non segue questa partita).</p>' : g.rinviata ? '<p class="testo fioco">Spostata al ' + esc(dataBreve(data(g.rinviata))) +
        ": per i siti di solito è annullata. Non conta nel rendimento.</p>" : "") +
      vbMiaNota(g, mie) + vbMiaForm(g, mie) + vbRisultatoForm(g) + '<div class="riga-chip stretta">' + vbBottone(g, mie) + vbRisultatoBottone(g) + "</div></section>";
  }
  // v30.9 (richiesta dell'utente): il risultato delle partite che api-football non segue si inserisce dall'app;
  // lo salva il servizio delle notifiche (solo da un telefono iscritto) e valuebet.json si riscrive in un secondo
  function vbChiaveRis(g) { return g.partita + "|" + String(g.inizio).slice(0, 10); }
  function vbRisultatoBottone(g) {
    if (!g.senza_risultato && !g.a_mano) return "";
    var aperto = stato.vbRis === vbChiaveRis(g);
    return '<button class="chip leggero' + (aperto ? " attivo" : "") + '" data-vbris="' + esc(vbChiaveRis(g)) + '">' +
      (aperto ? "Chiudi" : g.a_mano ? "Correggi risultato" : "Inserisci risultato") + "</button>";
  }
  function vbRisultatoForm(g) {
    if (!(g.senza_risultato || g.a_mano) || stato.vbRis !== vbChiaveRis(g)) return "";
    var squadre = String(g.partita).split(" - ");
    function casella(k, nome) {
      return '<input type="number" inputmode="numeric" min="0" max="20" data-r="' + k + '" placeholder="' + esc(nome) + '">';
    }
    return '<div class="vb-ris tendina"><small>Finale</small><div class="vb-ris-riga">' + casella("fc", squadre[0] || "casa") +
      "<span>-</span>" + casella("ff", squadre[1] || "ospite") + "</div>" +
      "<small>1° tempo (serve per le giocate sul 1° e sul 2° tempo)</small><div class=\"vb-ris-riga\">" +
      casella("hc", "casa") + "<span>-</span>" + casella("hf", "ospite") + "</div>" +
      '<button class="chip attivo" data-vbrissalva="' + esc(vbChiaveRis(g)) + '">Salva risultato</button></div>';
  }
  function vbSalvaRisultato(chiave, scheda) {
    var v = {};
    Array.prototype.forEach.call(scheda.querySelectorAll("[data-r]"), function (x) { v[x.getAttribute("data-r")] = x.value.trim(); });
    function gol(x) { return /^\d{1,2}$/.test(x) && +x <= 20 ? +x : null; }
    var fc = gol(v.fc), ff = gol(v.ff), hc = gol(v.hc), hf = gol(v.hf);
    if (fc == null || ff == null) { avviso("Scrivi i gol finali di tutte e due le squadre."); return; }
    var conHt = v.hc !== "" || v.hf !== "";
    if (conHt && (hc == null || hf == null)) { avviso("Il 1° tempo: scrivi i gol di tutte e due le squadre, o lascialo vuoto."); return; }
    if (conHt && (hc > fc || hf > ff)) { avviso("Nel 1° tempo non possono esserci più gol che nel finale."); return; }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) { avviso("Questo telefono non può salvare il risultato."); return; }
    navigator.serviceWorker.ready
      .then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (iscr) {
        if (!iscr) { avviso("Per salvare il risultato attiva prima le notifiche con la campanella in alto nella pagina Oggi."); return; }
        return fetch("/api/notifiche/risultato", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: iscr.endpoint, chiave: chiave, ft: [fc, ff], ht: conHt ? [hc, hf] : null })
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) throw new Error(d.errore || r.status);
          });
        }).then(function () {
          stato.vbRis = null;
          return caricaJson("valuebet.json", "vb").then(function () {
            ridisegnaFermo();
            avviso("Risultato salvato: " + fc + "-" + ff + ". La giocata ora conta nel rendimento.");
          });
        });
      })
      .catch(function (e) { avviso("Non sono riuscito a salvare il risultato (" + e.message + "). Riprova."); });
  }
  function vistaValueBet() {
    var vb = stato.vb;
    if (!vb) return testa("Value bet", "") + senzaPalinsesto();
    var mie = vbMie();
    // v29.7 (richiesta dell'utente): segnali, siti in ritardo e altri mercati in una lista sola; la prova sulla carta
    // non si mostra più (gira ancora e resta in valuebet.json -> giocate)
    var voci = vbVoci(vb), tutte = voci.map(function (x) { return x.g; });
    // v28.4 (richiesta dell'utente): in pagina solo la giornata di oggi (dalle 7 alle 7), le altre nel registro;
    // i conteggi in cima restano su tutto
    var oggi = giornataDi(new Date());
    var diOggi = vbOrdina(voci.filter(function (x) { return giornataDi(data(x.inizio)) === oggi; }));
    var passate = voci.length - diOggi.length;
    var html = testa("Value bet", "Oggi " + diOggi.length + (diOggi.length === 1 ? " giocata" : " giocate") + ", la più recente in cima");
    html += '<div class="corpo"><section class="riquadro carta">' +
      vbConti(tutte, mie) +
      '<p class="testo fioco">Regole: un sito italiano qualsiasi paga dal 7% al 40% sopra il prezzo giusto di Pinnacle, quota fino a 4,00, ' +
      "partita fra 15 minuti e 8 ore. 1X2, Under/Over 2,5 e Gol/NoGol si controllano ogni 15 minuti dalle 8 alle 23; " +
      "Under/Over delle altre linee, 1° tempo e doppia chance ogni 2 ore, sulle quote già scaricate (possono essere già cambiate). " +
      "Se Pinnacle ha appena spostato la quota, il sito di solito si adegua in 15-20 minuti: gioca subito. Gioca solo se il sito paga ancora almeno la quota minima.</p></section>";
    if (!diOggi.length) html += '<div class="vuoto piccolo">Nessuna value bet oggi per ora. La ricerca gira ogni 15 minuti dalle 8 alle 23.</div>';
    diOggi.forEach(function (x) { html += vbVoce(x, mie); });
    html += linkRegistro("#/valuebet/registro", passate ? passate + (passate === 1 ? " giocata" : " giocate") +
      " dei giorni passati, con il risultato" : "Ancora niente: le giocate passano qui finita la giornata");
    return html + "</div>";
  }
  function vbSegnaleScheda(g, mie, tipo) {
    var prima = g.minuti_al_via < 90 ? g.minuti_al_via + " minuti" : Math.round(g.minuti_al_via / 60) + " ore";
    return vbScheda(g, mie, g.vantaggio, "Trovata alle " + oraDi(data(g.trovato)) + ", " + prima +
      " prima del via · gioca solo da <b>" + quota(g.quota_minima) + "</b> in su", tipo);
  }
  function vbRitardoScheda(g, mie, tipo) {
    var prima = g.minuti_al_via < 90 ? g.minuti_al_via + " minuti" : Math.round(g.minuti_al_via / 60) + " ore";
    return vbScheda(g, mie, g.vantaggio, "Pinnacle da " + quota(g.quota_pinnacle_prima) + " a " + quota(g.quota_pinnacle) +
      " · trovata alle " + oraDi(data(g.trovato)) + ", " + prima + " prima del via · gioca solo da <b>" +
      quota(g.quota_minima) + "</b> in su", tipo);
  }
  // v30.4 (richiesta dell'utente): live value bet all'intervallo, pagina a parte (#/livevb)
  function vbLiveScheda(g, mie) {
    return vbScheda(g, mie, g.vantaggio, "Intervallo <b>" + esc(g.punteggio || "") + "</b> · trovata alle " + oraDi(data(g.trovato)) +
      " · gioca solo da <b>" + quota(g.quota_minima) + "</b> in su, prima della ripresa" +
      (g.ricavata ? " · giusta ricavata dall'Under/Over finale di Pinnacle" : ""));
  }
  function liveVoci(vb) {
    return (vb.live || []).filter(function (g) { return !(g.quota > VB_QUOTA_MAX + 1e-9); })
      .map(function (g) { return { tipo: "l", g: g, inizio: g.inizio }; });
  }
  function vistaLiveVb() {
    var vb = stato.vb;
    if (!vb) return testa("Live value bet", "") + senzaPalinsesto();
    var mie = vbMie(), voci = liveVoci(vb), oggi = giornataDi(new Date());
    var diOggi = vbOrdina(voci.filter(function (x) { return giornataDi(data(x.inizio)) === oggi; }));
    var passate = voci.length - diOggi.length;
    var html = testa("Live value bet", "All'intervallo · oggi " + diOggi.length + (diOggi.length === 1 ? " giocata" : " giocate"));
    html += '<div class="corpo"><section class="riquadro carta">' +
      vbConti(voci.map(function (x) { return x.g; }), mie).replace(/<p class="testo fioco">Rendimento[\s\S]*$/, "") +
      '<p class="testo fioco">Rendimento = guadagno medio per 1 € giocato su ogni giocata finita.</p>' +
      '<p class="testo fioco">Regole delle value bet: un sito italiano paga dal 7% al 40% sopra il prezzo giusto di Pinnacle, quota fino a 4,00. ' +
      "Solo partite all'intervallo, controllate ogni 5 minuti dalle 8 alle 23: 1X2 e Under/Over del 2° tempo, Under/Over finali. " +
      "Pinnacle nel live non quota il 2° tempo: il suo Under/Over del 2° tempo si ricava da quello finale (a 0-1, Over 1,5 finale = Over 0,5 del 2° tempo). " +
      "Le quote live cambiano in fretta: gioca subito e solo se il sito paga ancora almeno la quota minima.</p></section>";
    if (!diOggi.length) html += '<div class="vuoto piccolo">Nessuna live value bet oggi per ora.</div>';
    diOggi.forEach(function (x) { html += vbLiveScheda(x.g, mie); });
    html += linkRegistro("#/livevb/registro", passate ? passate + (passate === 1 ? " giocata" : " giocate") +
      " dei giorni passati, con il risultato" : "Ancora niente: le giocate passano qui finita la giornata");
    return html + "</div>";
  }
  function vistaLiveRegistro() {
    var indietro = '<a class="indietro" href="#/livevb">' + icona("sinistra") + "Live value bet</a>";
    var vb = stato.vb;
    if (!vb) return indietro + senzaPalinsesto();
    var mie = vbMie(), giorni = perGiornata(liveVoci(vb));
    var html = indietro + testa("Registro live value bet", "Le giornate passate, dalle 7 alle 7 del giorno dopo") + '<div class="corpo">';
    if (!giorni.length) html += '<div class="vuoto piccolo">Ancora nessuna giornata passata.</div>';
    giorni.forEach(function (gr, i) {
      var tutte = gr.voci.map(function (x) { return x.g; });
      var chiuse = tutte.filter(function (g) { return g.guadagno != null && !g.annullata; });
      var vinte = chiuse.filter(function (g) { return g.vinta; }).length;
      var sunto = [tutte.length + (tutte.length === 1 ? " giocata" : " giocate"),
                   chiuse.length ? "vinte " + vinte + " su " + chiuse.length : ""].filter(Boolean).join(" · ");
      html += sezione("lvr|" + gr.k, i === 0, esc(titoloGiornata(gr.k)), esc(sunto), function () {
        return vbOrdina(gr.voci).map(function (x) { return vbLiveScheda(x.g, mie); }).join("");
      });
    });
    return html + "</div>";
  }
  function vbAltroScheda(g, mie, tipo) {
    return g.quota_pinnacle_prima != null ? vbRitardoScheda(g, mie, tipo && tipo + " · ritardo") : vbSegnaleScheda(g, mie, tipo);
  }
  // v29.7 (richiesta dell'utente): una lista sola, ogni giocata con l'etichetta del tipo, la più recente in cima
  // v29.9 (scelta dell'utente): niente distinzioni e niente doppioni; la stessa giocata trovata sia come segnale sia
  // come sito in ritardo conta una volta, quella trovata prima
  var VB_QUOTA_MAX = 4;   // v30.3, scelta dell'utente: le value bet solo fino a quota 4 (anche quelle già trovate)
  function vbVoci(vb) {
    function tipo(t) { return function (g) { return { tipo: t, g: g, inizio: g.inizio }; }; }
    var tutte = (vb.segnali || []).map(tipo("s")).concat((vb.ritardi || []).map(tipo("r")),
      (vb.altri_segnali || []).concat(vb.altri_ritardi || []).map(tipo("a")))
      .filter(function (x) { return !(x.g.quota > VB_QUOTA_MAX + 1e-9); });
    var scelte = {};
    tutte.forEach(function (x) {
      var k = String(x.g.id || "").replace(/^(a?)[sr]\|/, "$1") || x.g.partita + "|" + x.g.inizio + "|" + x.g.giocata;
      var y = scelte[k];
      if (!y || (x.g.trovato || "") < (y.g.trovato || "")) scelte[k] = x;
    });
    return tutte.filter(function (x) {
      var k = String(x.g.id || "").replace(/^(a?)[sr]\|/, "$1") || x.g.partita + "|" + x.g.inizio + "|" + x.g.giocata;
      return scelte[k] === x;
    });
  }
  function vbOrdina(voci) {
    return voci.slice().sort(function (a, b) {
      var x = a.g.trovato || a.g.inizio || "", y = b.g.trovato || b.g.inizio || "";
      return x < y ? 1 : x > y ? -1 : 0;
    });
  }
  function vbVoce(x, mie) {
    return x.tipo === "s" ? vbSegnaleScheda(x.g, mie) : x.tipo === "r" ? vbRitardoScheda(x.g, mie) : vbAltroScheda(x.g, mie);
  }
  function vbSchedaProva(g, mie) {
    return vbScheda(g, mie, g.vantaggio_pinnacle, "Trovata alle " + oraDi(data(g.trovata)) + " del " + dataBreve(data(g.trovata)) +
      (g.dopo_10_minuti != null ? " · dopo 10 minuti il sito pagava " + quota(g.dopo_10_minuti) : ""));
  }
  function linkRegistro(href, testo) {
    return '<a class="link-gol carta" href="' + href + '"><span><b>Registro</b><small>' + esc(testo) + "</small></span>" +
      icona("destra", "freccia") + "</a>";
  }
  // le giornate passate (dalla più recente), ognuna in una sezione che si apre
  function perGiornata(lista) {
    var oggi = giornataDi(new Date()), giorni = {}, chiavi = [];
    lista.forEach(function (x) {
      var k = giornataDi(data(x.inizio));
      if (k >= oggi) return;
      if (!giorni[k]) { giorni[k] = []; chiavi.push(k); }
      giorni[k].push(x);
    });
    chiavi.sort().reverse();
    return chiavi.map(function (k) { return { k: k, voci: giorni[k] }; });
  }
  function titoloGiornata(k) {
    var d = daChiave(k);
    return GIORNI_LUNGHI[d.getDay()] + " " + d.getDate() + " " + MESI[d.getMonth()];
  }
  // v31.0 (richiesta dell'utente): andamento giocata per giocata accanto a quello atteso dal prezzo giusto di Pinnacle
  // (quota × probabilità − 1); uno per tutte e uno per le "L'ho giocata". v31.1: in punti come i tipster, senza euro
  // (vinta = quota − 1, persa = −1)
  function punti(v) {
    var s = Math.abs(v).toFixed(2).replace(".", ",");
    return (v < -0.004 ? "−" : v > 0.004 ? "+" : "") + s + (Math.abs(Math.abs(v) - 1) < 0.005 ? " punto" : " punti");
  }
  function vbAndamento(gg, id, titolo, vuoto) {
    var chiuse = gg.filter(function (g) { return g.guadagno != null && !g.annullata; })
      .sort(function (a, b) { return a.inizio < b.inizio ? -1 : a.inizio > b.inizio ? 1 : 0; });
    var html = '<section class="riquadro carta"><h3 class="vb-and-titolo">' + esc(titolo) + "</h3>";
    if (chiuse.length < 2) return html + '<p class="testo fioco">' + vuoto + "</p></section>";
    var reale = [0], atteso = [0];
    chiuse.forEach(function (g) {
      reale.push(reale[reale.length - 1] + g.guadagno);
      atteso.push(atteso[atteso.length - 1] + (g.p_pinnacle ? g.p_pinnacle * g.quota - 1 : 0));
    });
    var n = chiuse.length, vinte = chiuse.filter(function (g) { return g.vinta; }).length;
    var W = 326, H = 140, sx = 18, dx = 10, su = 10, giu = 10;
    var tutti = reale.concat(atteso);
    var min = Math.min(0, Math.min.apply(null, tutti)), max = Math.max(0, Math.max.apply(null, tutti));
    var margine = (max - min) * 0.08 || 1;
    min -= margine; max += margine;
    function X(i) { return sx + (W - sx - dx) * i / n; }
    function Y(v) { return su + (H - su - giu) * (1 - (v - min) / (max - min)); }
    function linea(pp) { return pp.map(function (v, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1); }).join(" "); }
    stato.graficiVb = stato.graficiVb || {};
    stato.graficiVb[id] = { reale: reale, atteso: atteso, chiuse: chiuse, W: W, X: X, Y: Y };
    var y0 = Y(0).toFixed(1), giu2 = reale[n] < 0;
    html += '<div class="soldi-testa"><div class="soldi' + (giu2 ? " arancio" : " turchese") + '">' + punti(reale[n]) + "</div>" +
      '<div class="soldi-ieri">atteso ' + punti(atteso[n]) + "</div></div>" +
      '<p class="testo fioco">' + n + " giocate finite, vinte " + vinte + " · vinta = quota − 1 punti, persa = −1</p>" +
      '<div class="grafico-box" data-graficovb="' + id + '"><svg class="grafico" viewBox="0 0 ' + W + " " + H +
      '" role="img" aria-label="' + esc(titolo) + ': punteggio giocata per giocata e punteggio atteso">' +
      '<line class="g-zero" x1="14" x2="' + W + '" y1="' + y0 + '" y2="' + y0 + '"></line>' +
      '<text class="g-asse" x="0" y="' + (Y(0) + 3.5).toFixed(1) + '">0</text>' +
      '<path class="g-atteso" d="' + linea(atteso) + '"></path>' +
      '<path class="g-linea' + (giu2 ? " giu" : "") + '" d="' + linea(reale) + '"></path>' +
      '<line class="g-croce" data-gv="croce" x1="0" x2="0" y1="' + su + '" y2="' + (H - giu) + '" style="display:none"></line>' +
      '<circle class="g-punto' + (giu2 ? " giu" : "") + '" cx="' + X(n).toFixed(1) + '" cy="' + Y(reale[n]).toFixed(1) + '" r="4.5"></circle>' +
      '<circle class="g-punto mobile" data-gv="dito" cx="0" cy="0" r="4.5" style="display:none"></circle></svg>' +
      '<div class="g-etichetta" data-gv="etichetta" hidden><b></b><small></small></div></div>' +
      '<div class="asse"><span>' + esc(dataBreve(data(chiuse[0].inizio))) + "</span><span>" + esc(dataBreve(data(chiuse[n - 1].inizio))) + "</span></div>" +
      '<div class="vb-and-legenda"><span><i class="reale' + (giu2 ? " giu" : "") + '"></i>Punteggio reale</span>' +
      '<span><i class="atteso"></i>Atteso dal prezzo di Pinnacle</span></div>' +
      '<p class="testo fioco">Tocca il grafico per vedere giocata per giocata. Con poche giocate il reale oscilla molto attorno all\'atteso: conta la tendenza.</p></section>';
    return html;
  }
  function toccoVb(ev) {
    var box = ev.target.closest && ev.target.closest("[data-graficovb]");
    var g = box && stato.graficiVb && stato.graficiVb[box.getAttribute("data-graficovb")];
    if (!g) return;
    var r = box.querySelector("svg").getBoundingClientRect();
    if (!r.width) return;
    var x = (ev.clientX - r.left) / r.width * g.W, n = g.chiuse.length, i = 1, meglio = Infinity;
    for (var k = 1; k <= n; k++) { var dd = Math.abs(g.X(k) - x); if (dd < meglio) { meglio = dd; i = k; } }
    var croce = box.querySelector('[data-gv="croce"]'), dito = box.querySelector('[data-gv="dito"]'), et = box.querySelector('[data-gv="etichetta"]');
    croce.setAttribute("x1", g.X(i).toFixed(1)); croce.setAttribute("x2", g.X(i).toFixed(1)); croce.style.display = "";
    dito.setAttribute("cx", g.X(i).toFixed(1)); dito.setAttribute("cy", g.Y(g.reale[i]).toFixed(1)); dito.style.display = "";
    var c = g.chiuse[i - 1];
    et.querySelector("b").textContent = punti(g.reale[i]) + " (atteso " + punti(g.atteso[i]) + ")";
    et.querySelector("small").textContent = "dopo " + i + (i === 1 ? " giocata" : " giocate") + " · " + dataBreve(data(c.inizio)) + " " +
      c.partita + ": " + c.giocata + " " + (c.vinta ? "vinta" : "persa") + " " + (c.risultato || "");
    et.hidden = false;
    var sinistra = g.X(i) / g.W * r.width;
    et.style.left = Math.max(0, Math.min(r.width - et.offsetWidth, sinistra - et.offsetWidth / 2)) + "px";
  }
  // v31.2 (richiesta dell'utente): filtri del registro (quota da/fino a, mercato), per grafici e giornate;
  // restano su questo telefono
  var VB_QDA = [["0", "Tutte"], ["1.3", "1,30"], ["1.5", "1,50"], ["1.8", "1,80"], ["2", "2,00"], ["2.5", "2,50"], ["3", "3,00"]];
  var VB_QFINO = [["0", "Tutte"], ["1.5", "1,50"], ["1.8", "1,80"], ["2", "2,00"], ["2.5", "2,50"], ["3", "3,00"], ["3.5", "3,50"]];
  var VB_MERCATI = [["tutti", "Tutti"], ["1x2", "1X2"], ["uo", "Under/Over"], ["gg", "Gol/NoGol"], ["altri", "1° tempo e altri"]];
  function vbFiltro() {
    var f = {};
    try { f = JSON.parse(localStorage.getItem("vbFiltro") || "{}") || {}; } catch (e) {}
    return { da: Number(f.da) || 0, fino: Number(f.fino) || 0, mercato: f.mercato || "tutti" };
  }
  function vbMercato(g) {
    var x = String(g.giocata || "");
    if (/tempo/i.test(x)) return "altri";
    if (x === "1" || x === "X" || x === "2") return "1x2";
    if (/^(Over|Under) /.test(x)) return "uo";
    if (x === "Gol" || x === "NoGol") return "gg";
    return "altri";
  }
  function vbPassa(g, f) {
    return !(f.da && g.quota < f.da - 1e-9) && !(f.fino && g.quota > f.fino + 1e-9) &&
      (f.mercato === "tutti" || vbMercato(g) === f.mercato);
  }
  function vbFiltriHtml(f) {
    function sel(campo, opzioni, val) {
      return '<select data-vbfiltro="' + campo + '">' + opzioni.map(function (o) {
        return '<option value="' + o[0] + '"' + (String(val) === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select>";
    }
    var acceso = f.da || f.fino || f.mercato !== "tutti";
    return '<div class="vb-filtri">' +
      '<label class="tendina"><span>Quota da</span>' + sel("da", VB_QDA, f.da) + "</label>" +
      '<label class="tendina"><span>Quota fino a</span>' + sel("fino", VB_QFINO, f.fino) + "</label>" +
      '<label class="tendina"><span>Mercato</span>' + sel("mercato", VB_MERCATI, f.mercato) + "</label></div>" +
      (acceso ? '<button class="chip leggero vb-filtri-via" data-vbfiltrivia="1">Togli i filtri</button>' : "");
  }
  function vistaVbRegistro() {
    var indietro = '<a class="indietro" href="#/valuebet">' + icona("sinistra") + "Value bet</a>";
    var vb = stato.vb;
    if (!vb) return indietro + senzaPalinsesto();
    var mie = vbMie();
    // v29.7: una lista sola per giornata, senza la prova sulla carta (come la pagina Value bet)
    var f = vbFiltro();
    var voci = vbVoci(vb).filter(function (x) { return vbPassa(x.g, f); });
    var giorni = perGiornata(voci);
    var html = indietro + testa("Registro value bet", "Le giornate passate, dalle 7 alle 7 del giorno dopo");
    html += '<div class="corpo">' + vbFiltriHtml(f);
    var tutteVb = voci.map(function (x) { return x.g; });
    html += vbAndamento(tutteVb, "tutte", "Andamento del registro", "Il grafico compare con almeno 2 giocate finite.");
    html += vbAndamento(vbMine(tutteVb, mie), "mie", "Andamento delle giocate da me",
      "Tocca «L'ho giocata» sulle value bet che giochi: quando ne avrai almeno 2 finite, qui vedi il tuo andamento.");
    if (!giorni.length) html += '<div class="vuoto piccolo">' + (f.da || f.fino || f.mercato !== "tutti" ?
      "Nessuna giocata passata con questi filtri." : "Ancora nessuna giornata passata.") + "</div>";
    giorni.forEach(function (gr, i) {
      var tutte = gr.voci.map(function (x) { return x.g; });
      var chiuse = tutte.filter(function (g) { return g.guadagno != null && !g.annullata; });
      var vinte = chiuse.filter(function (g) { return g.vinta; }).length;
      var sunto = [tutte.length + (tutte.length === 1 ? " giocata" : " giocate"),
                   chiuse.length ? "vinte " + vinte + " su " + chiuse.length : ""].filter(Boolean).join(" · ");
      html += sezione("vbr|" + gr.k, i === 0, esc(titoloGiornata(gr.k)), esc(sunto), function () {
        return vbOrdina(gr.voci).map(function (x) { return vbVoce(x, mie); }).join("");
      });
    });
    return html + "</div>";
  }

  // ---------------------------------------------------------------
  //  disegno e navigazione
  // ---------------------------------------------------------------
  function sostituisci(hash) {
    if (history.replaceState) history.replaceState(null, "", hash);
    return hash;
  }

  // ---------------------------------------------------------------
  //  MOVIMENTI (v27.9, richiesta dell'utente dopo Al-Rayyan - Al-Taawoun):
  //  partite in cui Pinnacle si e' spostato di almeno 8 punti di probabilita' nelle 8 ore prima del via
  //  (movimenti.json, da ~/archivio_quote/movimenti.py); la notifica apre qui
  // ---------------------------------------------------------------
  function movScheda(m) {
    var d = data(m.inizio), n = nomeLega(m.campionato), b = bandiera(n.paese);
    var lega = b ? b + " " + n.nome : (n.paese ? n.nome + " · " + n.paese : n.nome);
    var su = m.punti > 0;
    var punti = Math.round(Math.abs(m.punti) * 100);
    var stato_ = m.risultato ? '<span class="badge uff">FINITA ' + m.risultato[0] + "-" + m.risultato[1] + "</span>" :
      palInCorso(m) ? '<span class="badge">IN CORSO</span>' : "";
    var adesso = ["HOME", "DRAW", "AWAY", "OVER", "UNDER", "YES", "NO"].filter(function (k) { return m.esiti && m.esiti[k]; })
      .map(function (k) {
        var nomi = { HOME: "1", DRAW: "X", AWAY: "2", OVER: "Over", UNDER: "Under", YES: "Gol", NO: "NoGol" };
        return nomi[k] + " <b>" + quota(m.esiti[k][0]) + "</b>";
      }).join(" · ");
    var ultimaOra = Math.round(m.punti_ultima_ora * 100);
    return '<section class="riquadro carta"><div class="riga"><div class="ora"><b>' + esc(dataBreve(d)) + " " + oraDi(d) +
      "</b><span>" + esc(lega) + '</span></div><div class="etichette">' + stato_ + "</div></div>" +
      nomePartita(m.casa + " – " + m.fuori, m.id) +
      '<div class="mov-riga"><div><small>' + esc(m.nome_mercato) + "</small><b>" + esc(m.giocata) + "</b></div>" +
      '<div class="mov-quote"><span>' + quota(m.q_prima) + '</span><span class="mov-freccia">→</span><b>' + quota(m.q_ora) +
      "</b></div>" + '<div class="mov-punti ' + (su ? "turchese" : "arancio") + '"><b>' + (su ? "+" : "−") + punti +
      "</b><small>punti</small></div></div>" +
      '<p class="testo fioco">Probabilità ' + pct(m.p_prima) + " → <b>" + pct(m.p_ora) + "</b> " +
      (su ? "(Pinnacle la crede più probabile)" : "(Pinnacle la crede meno probabile)") +
      ". Dalle " + oraDi(data(m.da)) + ", soglia superata alle " + oraDi(data(m.superata)) +
      (ultimaOra ? "; nell'ultima ora " + (ultimaOra > 0 ? "+" : "−") + Math.abs(ultimaOra) + " punti" : "") + ".</p>" +
      '<p class="testo fioco">Pinnacle ' + (d.getTime() <= Date.now() ? "all'ultima lettura prima del via" : "adesso") +
      " (" + oraDi(data(m.letta)) + "): " + adesso +
      (m.q_sito ? "<br>Miglior sito italiano su " + esc(m.giocata) + ": <b>" + quota(m.q_sito) + "</b> su " + esc(m.sito) +
        " (" + pctSegno(m.v_sito) + " sul giusto)" : "") + "</p>" +
      (m.siti_valore && d.getTime() > Date.now() ? (m.siti_valore.length ?
        sitiValore(m.siti_valore, "Siti italiani in ritardo, dal +3% sul nuovo giusto") :
        '<p class="testo fioco">Nessun sito italiano in ritardo (dal +3%).</p>') : "") + "</section>";
  }
  function vistaMovimenti() {
    var mv = stato.mov;
    if (!mv) return testa("Movimenti", "") + senzaPalinsesto();
    // v28.4: solo la giornata di oggi (dalle 7 alle 7); le altre nel registro
    var oggi = giornataDi(new Date());
    var tutte = (mv.partite || []).filter(function (m) { return giornataDi(data(m.inizio)) >= oggi; });
    var prossime = tutte.filter(function (m) { return !m.iniziata && data(m.inizio).getTime() > Date.now(); });
    var giocate = tutte.filter(function (m) { return prossime.indexOf(m) < 0; });
    var html = testa("Movimenti", prossime.length + (prossime.length === 1 ? " partita in arrivo" : " partite in arrivo") +
                     " · " + giocate.length + " già iniziate oggi");
    html += '<div class="corpo"><p class="testo fioco">Partite in cui Pinnacle ha spostato la probabilità di un esito di almeno ' +
      Math.round((mv.soglia || 0.08) * 100) + " punti nelle 8 ore prima del via (1X2, Under/Over 2,5, Gol/NoGol): " +
      "di solito una notizia, come formazioni o assenze. Arriva una notifica per partita e mercato, dalle 8 alle 23.</p>";
    html += '<h2 class="titoletto">In arrivo</h2>';
    if (!prossime.length) html += '<div class="vuoto piccolo">Nessun movimento forte per ora.</div>';
    prossime.forEach(function (m) { html += movScheda(m); });
    if (giocate.length) {
      html += '<h2 class="titoletto">Già iniziate oggi</h2>';
      giocate.forEach(function (m) { html += movScheda(m); });
    }
    html += linkRegistro("#/movimenti/registro", "I movimenti delle giornate passate, con il risultato finale");
    return html + "</div>";
  }
  function vistaMovRegistro() {
    var indietro = '<a class="indietro" href="#/movimenti">' + icona("sinistra") + "Movimenti</a>";
    if (!stato.movReg) {
      if (!stato.movRegStato) {
        stato.movRegStato = "carica";
        caricaJson("movimenti_registro.json", "movReg").then(function () { stato.movRegStato = "fatto"; ridisegnaFermo(); });
      }
      return indietro + (stato.movRegStato === "fatto" ?
        '<div class="vuoto"><h3>Nessun dato</h3>Non riesco a scaricare il registro. Controlla la connessione e riprova.</div>' :
        '<div class="caricamento">Caricamento…</div>');
    }
    var giorni = perGiornata(stato.movReg.partite || []);
    var html = indietro + testa("Registro movimenti", "Le giornate passate, dalle 7 alle 7 del giorno dopo");
    html += '<div class="corpo">';
    if (!giorni.length) html += '<div class="vuoto piccolo">Ancora nessuna giornata passata.</div>';
    giorni.forEach(function (gr, i) {
      var voci = gr.voci.slice().sort(function (a, b) { return a.inizio < b.inizio ? -1 : 1; });
      var finite = voci.filter(function (m) { return m.risultato; }).length;
      var sunto = voci.length + (voci.length === 1 ? " movimento" : " movimenti") + (finite < voci.length ? " · " + finite + " con risultato" : "");
      html += sezione("movr|" + gr.k, i === 0, esc(titoloGiornata(gr.k)), esc(sunto), function () {
        return voci.map(movScheda).join("");
      });
    });
    return html + "</div>";
  }

  function disegna() {
    var h = location.hash || "#/";
    // indirizzi delle versioni prima della 18, anche dentro le notifiche
    // v29.9: la pagina Movimenti non c'è più (scelta dell'utente); le vecchie notifiche aprono Value bet
    if (h === "#/movimenti" || h === "#/movimenti/registro") h = sostituisci("#/valuebet");
    if (h === "#/valore" || h === "#/mie" || h === "#/nuova" || h.indexOf("#/nuova/") === 0) h = sostituisci("#/");
    else if (h === "#/esatti") { stato.scheda = "esatti"; h = sostituisci("#/giocate"); }
    else if (h === "#/verifica") { stato.risultati = "modello"; h = sostituisci("#/risultati"); }
    else if (h === "#/filtri") { stato.risultati = "filtri"; h = sostituisci("#/risultati"); }   // v34.8

    var vista = "partite", html;
    // v29.5: la partita del Palinsesto aperta da Value bet, Movimenti o Oggi torna indietro lì
    if (h.indexOf("#/palinsesto/") === 0 && h.indexOf("#/palinsesto/filtro/") !== 0) {
      if (stato.hashPrima !== h) {   // ridisegnando la stessa pagina (dati nuovi) si tiene quello che c'era
        stato.indietroPal = stato.hashPrima && stato.hashPrima.indexOf("#/palinsesto") !== 0 ? stato.hashPrima : null;
      }
    } else stato.indietroPal = null;
    stato.hashPrima = h;
    // v26.5: si apre sul Palinsesto; Partite, Live, Giocate e Risultati sono
    // fuori dalla barra (sistema in pausa) ma i loro indirizzi funzionano ancora
    if (h === "#/" || h === "#") {
      // v37.1 (richiesta dell'utente): l'app si apre sulle partite (il Palinsesto); Oggi è in Altro
      vista = "palinsesto"; html = stato.pal ? vistaPalinsesto() : senzaPalinsesto();
    } else if (h === "#/altro") {
      vista = "altro"; html = vistaAltro();
    } else if (h === "#/oggi") {
      vista = "oggi"; html = vistaInizio();
    } else if (h.indexOf("#/palinsesto/filtro/") === 0) {
      // v29.0: dalla notifica di un filtro salvato: si applica il filtro e si va al Palinsesto
      var fn = trovaFiltro(decodeURIComponent(h.slice(20)));
      if (fn) { applicaFiltro(fn.f); stato.pGiorno = "tutti"; stato.pCerca = ""; }
      h = sostituisci("#/palinsesto");
      vista = "palinsesto"; html = stato.pal ? vistaPalinsesto() : senzaPalinsesto();
    } else if (h === "#/palinsesto") {
      vista = "palinsesto"; html = stato.pal ? vistaPalinsesto() : senzaPalinsesto();
    } else if (h.indexOf("#/palinsesto/") === 0) {
      vista = "palinsesto"; html = stato.pal ? vistaPalPartita(decodeURIComponent(h.slice(13))) : senzaPalinsesto();
    } else if (h === "#/valuebet") {
      vista = "valuebet"; html = vistaValueBet();
    } else if (h === "#/valuebet/registro") {
      vista = "valuebet"; html = vistaVbRegistro();
    } else if (h === "#/livevb") {
      vista = "livevb"; html = vistaLiveVb();
    } else if (h === "#/livevb/registro") {
      vista = "livevb"; html = vistaLiveRegistro();
    } else if (h.indexOf("#/partita/") === 0) {
      vista = "partite"; html = stato.dati ? vistaDettaglio(decodeURIComponent(h.slice(10))) : senzaDati();
    } else if (h === "#/live" || h === "#/live/analisi") {
      // v22.3: Live e' solo l'analisi dell'intervallo (giocate di valore tolte)
      vista = "live"; html = vistaLive(true);
    } else if (h.indexOf("#/live/analisi/") === 0) {
      vista = "live"; html = stato.valore ? vistaAnalisi(decodeURIComponent(h.slice(15))) : vistaLive(true);
    } else if (h === "#/partite/gol") {
      vista = "partite"; html = stato.dati ? vistaCampionatiGol() : senzaDati();
    } else if (h === "#/partite") {
      vista = "partite"; html = stato.dati ? vistaPartite() : senzaDati();
    } else if (h === "#/giocate") {
      vista = "giocate"; html = stato.dati ? vistaGiocate() : senzaDati();
    } else if (h === "#/risultati") {
      vista = "risultati"; html = vistaRisultati();
    } else {
      // v22.3: senza le giocate di valore l'app si apre su Partite
      vista = "partite"; html = stato.dati ? vistaPartite() : senzaDati();
    }
    schermo.innerHTML = html;
    raccogliSpiegazioni(schermo);   // v37.3
    var altezzaBarra = sistemaBarra();
    // v28.3: aprendo il Palinsesto si parte dalle partite in corso (o dalla prossima), sotto i filtri fissi
    var scorso = false;
    if (vista === "palinsesto" && stato.palScorri && stato.pal && h.indexOf("#/palinsesto/") !== 0) {
      stato.palScorri = false;
      var el = document.getElementById("pal-adesso");
      if (el && schermo.querySelector(".partita") !== el) {
        window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - altezzaBarra - 12));
        scorso = true;
      }
    }
    // v37.1: nella barra solo Partite, Filtri e Altro; le altre pagine accendono Altro
    var evid = vista === "palinsesto" || (vista === "risultati" && stato.risultati === "filtri") ? vista : "altro";
    document.querySelectorAll("#barra a").forEach(function (a) {
      var attiva = a.getAttribute("data-vista") === evid;
      a.classList.toggle("attiva", attiva);
      if (attiva) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    // pallino su Live quando c'e' una partita all'intervallo adesso (v22.3)
    var live = document.querySelector('#barra a[data-vista="live"]');
    if (live) live.classList.toggle("con-avviso", inPausaAdesso().length > 0);
    return scorso;
  }
  // v37.3 (richiesta dell'utente, meno testo): le spiegazioni lunghe si chiudono dietro una "i" che si tocca per leggerle.
  // Non quelle dentro i riquadri dei numeri (sono dati, non spiegazioni).
  function raccogliSpiegazioni(radice) {
    var pp = radice.querySelectorAll("p.pal-spiega, p.testo.fioco, p.nota-piccola, p.nota");
    for (var i = 0; i < pp.length; i++) {
      var p = pp[i];
      if ((p.textContent || "").length < 110 || p.closest("details.info, .riquadro, .incorso-riga")) continue;
      var d = document.createElement("details");
      d.className = "info";
      d.innerHTML = '<summary>' + icona("info") + "<span>Spiegazione</span></summary>";
      p.parentNode.insertBefore(d, p);
      d.appendChild(p);
    }
  }
  function ridisegnaFermo() {
    // v34.1: nel Palinsesto si resta sulla stessa partita anche se sopra cambiano le righe (etichette dei filtri arrivate
    // dopo, partite nuove o finite)
    var y = window.scrollY, ancora = null, alto = 0, carte = schermo.querySelectorAll("a.partita[href]");
    for (var i = 0; i < carte.length && y > 0; i++) {
      var t = carte[i].getBoundingClientRect().top;
      if (t >= 0) { ancora = carte[i].getAttribute("href"); alto = t; break; }
    }
    if (disegna()) return;
    var nuova = ancora ? schermo.querySelector('a.partita[href="' + ancora + '"]') : null;
    window.scrollTo(0, nuova ? Math.max(0, nuova.getBoundingClientRect().top + window.scrollY - alto) : y);
  }
  // v28.3: la ricerca riscrive solo l'elenco, così la tastiera resta aperta
  function aggiornaPalinsesto() {
    var tmp = document.createElement("div");
    tmp.innerHTML = vistaPalinsesto();
    var vecchio = schermo.querySelector(".corpo"), nuovo = tmp.querySelector(".corpo");
    if (!vecchio || !nuovo) { disegna(); return; }
    vecchio.innerHTML = nuovo.innerHTML;
    raccogliSpiegazioni(vecchio);   // v37.3
    var s1 = schermo.querySelector(".sottotitolo"), s2 = tmp.querySelector(".sottotitolo");
    if (s1 && s2) s1.innerHTML = s2.innerHTML;
    // v28.4: si riscrivono i pezzi segnati con data-agg (menu, filtri accesi, conteggio, valori delle barre)
    var nuovi = tmp.querySelectorAll("[data-agg]");
    for (var i = 0; i < nuovi.length; i++) {
      var v = schermo.querySelector('[data-agg="' + nuovi[i].getAttribute("data-agg") + '"]');
      if (v) v.innerHTML = nuovi[i].innerHTML;
    }
    var barre = schermo.querySelectorAll("[data-prange]");
    for (var j = 0; j < barre.length; j++) barre[j].value = stato[barre[j].getAttribute("data-prange")];
    sistemaBarra();
  }
  // v28.4: le barre di quota e probabilità; il minimo non supera il massimo (e viceversa)
  function muoviBarra(el) {
    var campo = el.getAttribute("data-prange"), v = Number(el.value);
    stato[campo] = v;
    if (campo === "pQmin" && stato.pQmax <= v) stato.pQmax = v + 1;
    if (campo === "pQmax" && stato.pQmin >= v) stato.pQmin = v - 1;
    if (campo === "pPmin" && stato.pPmax <= v) stato.pPmax = v + 5;
    if (campo === "pPmax" && stato.pPmin >= v) stato.pPmin = v - 5;
    ["pQmin", "pQmax", "pPmin", "pPmax"].forEach(function (c) {
      var l = schermo.querySelector('[data-agg="lab-' + c + '"]');
      if (l) l.textContent = testoBarra(c);
    });
  }

  schermo.addEventListener("input", function (ev) {
    var el = ev.target;
    if (el && el.getAttribute && el.getAttribute("data-prange")) { muoviBarra(el); return; }
    if (!el || !el.getAttribute || !el.getAttribute("data-pcerca")) return;
    stato.pCerca = el.value;
    aggiornaPalinsesto();
  });
  // v28.2: i menu a tendina del Palinsesto
  schermo.addEventListener("change", function (ev) {
    var el = ev.target;
    if (el && el.getAttribute && el.getAttribute("data-prange")) { muoviBarra(el); aggiornaPalinsesto(); return; }
    if (el && el.getAttribute && el.getAttribute("data-pstonuovo")) {   // v30.2: il criterio che si prepara
      var cs = el.getAttribute("data-pstonuovo"), nv = stato.stoNuovo;
      nv[cs] = cs === "n" ? Number(el.value) : el.value;
      if (cs === "chi" && nv.chi === "cl") { nv.cosa = "mt"; nv.n = 10; nv.val = 2.5; }   // v33.8
      else if (cs === "chi" && (nv.cosa === "p1t" || nv.cosa === "g36" || nv.cosa === "g76")) { nv.cosa = "mt"; nv.val = 2.5; }   // v33.9, v37.0
      if (cs === "cosa") nv.val = nv.chi === "cl" ? (nv.cosa === "p1t" ? 75 : nv.cosa === "g76" ? 50 : nv.cosa === "g36" ? 40 : 2.5) :
        STO_MEDIE[nv.cosa] ? 2.5 : Math.min(8, nv.n);
      if (!STO_MEDIE[nv.cosa] && !stoClPerc(nv) && nv.val > nv.n) nv.val = nv.n;
      var pan = schermo.querySelector('[data-agg="sto"]');
      if (pan) pan.innerHTML = stoPannello();
      return;
    }
    if (el && el.getAttribute && el.getAttribute("data-vbfiltro")) {   // v31.2: filtri del registro delle value bet
      var vf = vbFiltro();
      vf[el.getAttribute("data-vbfiltro")] = el.value;
      try { localStorage.setItem("vbFiltro", JSON.stringify(vf)); } catch (e) {}
      ridisegnaFermo();
      return;
    }
    if (el && el.getAttribute && el.getAttribute("data-pqnuovo")) { stato.qNuovo[el.getAttribute("data-pqnuovo")] = el.value; return; }
    if (el && el.getAttribute && el.getAttribute("data-pqval")) { stato.qNuovo.val = Number(String(el.value).replace(",", ".")) || 0; return; }
    if (el && el.getAttribute && el.getAttribute("data-pstoval")) { stato.stoNuovo.val = Number(String(el.value).replace(",", ".")) || 0; return; }
    if (!el || !el.getAttribute || !el.getAttribute("data-psel")) return;
    var campo = el.getAttribute("data-psel");
    if (["pGiorno", "pLega", "pOra", "pMercato", "pEsito", "pOrdine"].indexOf(campo) < 0) return;
    if (campo === "pLega") { scegliLega(el.value); aggiornaPalinsesto(); return; }
    stato[campo] = el.value;
    if (campo === "pOrdine" && /^fin/.test(el.value)) stato.pGiorno = "tutti";   // v37.2: la classifica guarda tutti i giorni
    aggiornaPalinsesto();
  });

  schermo.addEventListener("click", function (ev) {
    var el = ev.target.closest("button");
    if (!el) return;
    if (el.hasAttribute("data-pref")) {   // v30.6: la stellina sta dentro il link della partita
      ev.preventDefault(); ev.stopPropagation();
      preferitoCambia(el.getAttribute("data-pref")); ridisegnaFermo(); return;
    }
    if (el.hasAttribute("data-psolopref")) { stato.pPref = !stato.pPref; ridisegnaFermo(); return; }
    if (el.hasAttribute("data-petichapri")) { stato.pEtichAperta = !stato.pEtichAperta; ridisegnaFermo(); return; }   // v36.2
    if (el.hasAttribute("data-petichnome") || el.hasAttribute("data-petichtutti") || el.hasAttribute("data-petichnessuno") ||
        el.hasAttribute("data-petichquasi")) {
      var es = etichScelta(), tuttiN = nomiFiltriTutti();
      if (el.hasAttribute("data-petichtutti")) es.nomi = null;
      else if (el.hasAttribute("data-petichnessuno")) es.nomi = [];
      else if (el.hasAttribute("data-petichquasi")) es.quasi = !es.quasi;
      else {
        var nn = el.getAttribute("data-petichnome"), lista = (es.nomi || tuttiN).filter(function (n) { return tuttiN.indexOf(n) >= 0; });
        lista = lista.indexOf(nn) >= 0 ? lista.filter(function (n) { return n !== nn; }) : lista.concat([nn]);
        es.nomi = lista.length === tuttiN.length ? null : lista;
      }
      scriviEtichScelta(es); ridisegnaFermo(); return;
    }
    if (el.hasAttribute("data-psoloetich")) {   // v34.2: si riparte dalla prima partita in corso
      stato.pEtich = !stato.pEtich; stato.palScorri = true; window.scrollTo(0, 0); disegna(); return;
    }
    if (el.hasAttribute("data-giorno")) { stato.giorno = el.getAttribute("data-giorno"); disegna(); }
    else if (el.hasAttribute("data-lega")) { stato.lega = el.getAttribute("data-lega"); disegna(); }
    else if (el.hasAttribute("data-gol-scheda")) { stato.golScheda = el.getAttribute("data-gol-scheda"); disegna(); }
    else if (el.hasAttribute("data-scheda")) { stato.scheda = el.getAttribute("data-scheda"); disegna(); }
    else if (el.hasAttribute("data-risultati")) { stato.risultati = el.getAttribute("data-risultati"); disegna(); }
    else if (el.hasAttribute("data-apri")) { stato.aperta = !stato.aperta; ridisegnaFermo(); }
    else if (el.hasAttribute("data-apri-oggi")) {
      var k = el.getAttribute("data-apri-oggi");
      stato.oggiAperto[k] = !stato.oggiAperto[k];
      ridisegnaFermo();
    }
    else if (el.hasAttribute("data-mercato")) {
      var g = el.getAttribute("data-mercato");
      stato.mercati[g] = !stato.mercati[g];
      ridisegnaFermo();          // si riapre dove si era rimasti
    }
    else if (el.hasAttribute("data-pgiorno")) { stato.pGiorno = el.getAttribute("data-pgiorno"); disegna(); }
    else if (el.hasAttribute("data-plega")) { stato.pLega = el.getAttribute("data-plega"); disegna(); }
    else if (el.hasAttribute("data-pmercato")) { stato.pMercato = el.getAttribute("data-pmercato"); disegna(); }
    else if (el.hasAttribute("data-pordine")) { stato.pOrdine = el.getAttribute("data-pordine"); disegna(); }
    else if (el.hasAttribute("data-pazzera")) {
      stato.pGiorno = "tutti"; stato.pLega = "tutte"; stato.pMercato = "tutti"; stato.pEsito = "tutti"; stato.pOra = "tutte"; stato.pCerca = "";
      stato.pOrdine = "ora"; stato.pQmin = 0; stato.pQmax = Q_ULTIMO; stato.pPmin = 0; stato.pPmax = 100; stato.pSto = "[]"; stato.pQuote = "[]"; stato.pMaschili = 0;
      stato.stoModifica = null; stato.qModifica = null; stato.pCaricato = null;
      disegna();
    }
    else if (el.hasAttribute("data-oggischeda")) { stato.oggiScheda = el.getAttribute("data-oggischeda"); ridisegnaFermo(); }
    else if (el.hasAttribute("data-ppreset")) {
      var fp = trovaFiltro(el.getAttribute("data-ppreset"));
      if (fp) {
        applicaFiltro(fp.f);
        stato.stoModifica = null; stato.qModifica = null;
        stato.pCaricato = fp.id.charAt(0) === "s" ? fp.id : null;   // v32.9: solo i filtri salvati si aggiornano
        aggiornaPalinsesto();
      }
    }
    else if (el.hasAttribute("data-pavvisa")) { cambiaAvvisoFiltro(el.getAttribute("data-pavvisa")); }
    else if (el.hasAttribute("data-qnuovo")) { nuovoAvvisoQuota(el.getAttribute("data-qnuovo"), el); }
    else if (el.hasAttribute("data-qelimina")) {
      var idq = el.getAttribute("data-qelimina");
      scriviAvvisiQuote(avvisiQuote().filter(function (a) { return a.id !== idq; }));
      ridisegnaFermo();
      sincronizzaAvvisi(true);
    }
    else if (el.hasAttribute("data-psalva")) { salvaFiltro(); aggiornaPalinsesto(); }
    else if (el.hasAttribute("data-pstoaggiungi")) {   // v30.2
      var inp = schermo.querySelector("[data-pstoval]"), nc = stato.stoNuovo;
      if (inp) nc.val = Number(String(inp.value).replace(",", ".")) || 0;
      if (stoClPerc(nc)) nc.val = Math.max(0, Math.min(100, nc.val));   // v33.9: percentuale del campionato
      else if (!STO_MEDIE[nc.cosa]) nc.val = Math.max(0, Math.min(nc.n, Math.round(nc.val)));
      var lista = stoCriteri(), nuovoSto = { chi: nc.chi, cosa: nc.cosa, op: nc.op, val: nc.val, n: nc.n };
      if (stato.stoModifica != null && lista[stato.stoModifica]) lista[stato.stoModifica] = nuovoSto;   // v32.9
      else lista.push(nuovoSto);
      stato.stoModifica = null;
      stato.pSto = JSON.stringify(lista);
      aggiornaPalinsesto();
    }
    else if (el.hasAttribute("data-pquotaaggiungi")) {   // v31.8
      var qi = schermo.querySelector("[data-pqval]"), qn = stato.qNuovo;
      if (qi) qn.val = Number(String(qi.value).replace(",", ".")) || 0;
      var qs = schermo.querySelector('[data-pqnuovo="sel"]');
      if (qs) qn.sel = qs.value;
      if (!(qn.val > 1)) { avviso("Scrivi una quota, per esempio 1,90."); return; }
      var parti = String(qn.sel).split("|"), lq = quoteCriteri();
      var nuovoQ = { k: parti[0], nome: parti.slice(1).join("|"), op: qn.op, val: Math.round(qn.val * 100) / 100 };
      if (stato.qModifica != null && lq[stato.qModifica]) lq[stato.qModifica] = nuovoQ;   // v32.9
      else lq.push(nuovoQ);
      stato.qModifica = null;
      stato.pQuote = JSON.stringify(lq);
      aggiornaPalinsesto();
    }
    else if (el.hasAttribute("data-pstomodifica")) {   // v32.9: il criterio torna nelle caselle per correggerlo
      var ic = Number(el.getAttribute("data-pstomodifica")), cm = stoCriteri()[ic];
      if (cm) {
        stato.stoNuovo = { chi: cm.chi, cosa: cm.cosa, op: cm.op, val: cm.val, n: Number(cm.n) };
        stato.stoModifica = ic;
        aggiornaPalinsesto();
      }
    }
    else if (el.hasAttribute("data-pquotamodifica")) {
      var iq = Number(el.getAttribute("data-pquotamodifica")), qm = quoteCriteri()[iq];
      if (qm) {
        stato.qNuovo = { sel: qm.k + "|" + qm.nome, op: qm.op, val: qm.val };
        stato.qModifica = iq;
        aggiornaPalinsesto();
      }
    }
    else if (el.hasAttribute("data-pstoannulla")) { stato.stoModifica = null; aggiornaPalinsesto(); }
    else if (el.hasAttribute("data-pquotaannulla")) { stato.qModifica = null; aggiornaPalinsesto(); }
    else if (el.hasAttribute("data-pquotatogli")) { togliFiltro("q:" + el.getAttribute("data-pquotatogli")); aggiornaPalinsesto(); }
    else if (el.hasAttribute("data-pstotogli")) { togliFiltro("sto:" + el.getAttribute("data-pstotogli")); aggiornaPalinsesto(); }
    else if (el.hasAttribute("data-pelimina")) {
      var idf = el.getAttribute("data-pelimina"), sf = trovaFiltro(idf);
      if (sf && window.confirm("Eliminare il filtro «" + sf.nome + "»?")) {
        scriviFiltriSalvati(filtriSalvati().filter(function (x) { return x.id !== idf; }));
        aggiornaPalinsesto();
        if (sf.avvisa) sincronizzaAvvisi(true);
      }
    }
    else if (el.hasAttribute("data-ppannello")) { stato.pPannello = !stato.pPannello; ridisegnaFermo(); }
    else if (el.hasAttribute("data-ptoglifiltro")) {   // v33.1: toglie tutto il filtro (giorno e ricerca restano)
      applicaFiltro({});
      stato.stoModifica = null; stato.qModifica = null; stato.pCaricato = null;
      aggiornaPalinsesto();
    }
    else if (el.hasAttribute("data-ptogli")) { togliFiltro(el.getAttribute("data-ptogli")); aggiornaPalinsesto(); }
    else if (el.hasAttribute("data-psez")) {   // v37.5: una sezione del pannello alla volta
      var ks = el.getAttribute("data-psez"), ap = stato.pSez === undefined ? "pronti" : stato.pSez;
      stato.pSez = ap === ks ? null : ks;
      ridisegnaFermo();
    }
    else if (el.hasAttribute("data-pfinale")) { stato.pFinale = el.getAttribute("data-pfinale"); ridisegnaFermo(); }   // v37.0
    else if (el.hasAttribute("data-tog")) {
      var tk = el.getAttribute("data-tog");
      stato.tog[tk] = !el.getAttribute("aria-expanded") || el.getAttribute("aria-expanded") === "false";
      ridisegnaFermo();
    }
    else if (el.hasAttribute("data-andlinea")) {
      var pz = el.getAttribute("data-andlinea").split("|");
      stato.andLinea[pz.slice(0, -1).join("|")] = pz[pz.length - 1];
      ridisegnaFermo();
    }
    else if (el.hasAttribute("data-azzera")) { stato.giorno = "tutti"; stato.lega = "tutte"; disegna(); }
    else if (el.hasAttribute("data-ricarica")) { carica(); }
    else if (el.hasAttribute("data-campana")) { gestisciCampana(); }
    else if (el.hasAttribute("data-vbflag")) { vbSegna(el.getAttribute("data-vbflag")); ridisegnaFermo(); }
    else if (el.hasAttribute("data-vbris")) {
      var kr = el.getAttribute("data-vbris");
      stato.vbRis = stato.vbRis === kr ? null : kr;
      ridisegnaFermo();
    }
    else if (el.hasAttribute("data-vbfiltrivia")) { try { localStorage.removeItem("vbFiltro"); } catch (e) {} ridisegnaFermo(); }
    else if (el.hasAttribute("data-vbmia")) { stato.vbMod = el.getAttribute("data-vbmia"); ridisegnaFermo(); }
    else if (el.hasAttribute("data-vbmiasalva")) { vbSalvaMia(el.getAttribute("data-vbmiasalva"), el.closest("section")); ridisegnaFermo(); }
    else if (el.hasAttribute("data-vbrissalva")) { vbSalvaRisultato(el.getAttribute("data-vbrissalva"), el.closest("section")); }
  });

  // il dito sul grafico della prova mostra il saldo giocata per giocata
  schermo.addEventListener("pointerdown", mostraPunto);
  // v28.4: il dito sul grafico delle quote di una partita del palinsesto
  schermo.addEventListener("pointerdown", toccoAndamento);
  schermo.addEventListener("pointermove", toccoAndamento);
  schermo.addEventListener("pointermove", mostraPunto);
  schermo.addEventListener("pointerdown", toccoVb);   // v31.0
  schermo.addEventListener("pointermove", toccoVb);
  schermo.addEventListener("pointerleave", function (ev) {
    if (ev.target.hasAttribute && ev.target.hasAttribute("data-grafico")) nascondiPunto();
  }, true);

  window.addEventListener("resize", sistemaBarra);
  window.addEventListener("hashchange", function () { stato.palScorri = true; window.scrollTo(0, 0); disegna(); });

  // ---------------------------------------------------------------
  //  dati
  // ---------------------------------------------------------------
  // valore.json si scarica a parte: se manca o non arriva, il resto
  // dell'app funziona lo stesso
  function caricaValore() {
    return fetch("valore.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { stato.valore = d; })
      .catch(function () {
        if (typeof caches === "undefined") return;
        return caches.match("valore.json").then(function (r) {
          if (r) return r.json().then(function (d) { stato.valore = d; });
        });
      })
      .catch(function () {})
      .then(function () {
        stato.valoreCaricato = true;
        ridisegnaFermo();
      });
  }

  // v26.5: palinsesto e value bet, ognuno per conto suo come valore.json
  function caricaJson(nome, campo) {
    return fetch(nome + "?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { stato[campo] = d; })
      .catch(function () {
        if (typeof caches === "undefined") return;
        return caches.match(nome).then(function (r) {
          if (r) return r.json().then(function (d) { stato[campo] = d; });
        });
      })
      .catch(function () {});
  }
  function caricaPalinsesto(apertura) {
    var lista = [caricaJson("palinsesto.json", "pal"), caricaJson("valuebet.json", "vb"), caricaJson("live.json", "live")];   // v29.9: niente movimenti.json; v36.9 live
    // v28.4: andamento e registro si scaricano solo quando servono, poi si tengono aggiornati
    if (stato.and) lista.push(caricaJson("andamento.json", "and"));
    if (stato.verF) lista.push(caricaJson("verifica_filtri.json", "verF"));   // v34.7
    // v34.1 (richiesta dell'utente): lo storico, che serve alle etichette dei filtri sotto le partite, si riscarica a ogni
    // apertura dell'app (e ogni mezz'ora se resta aperta), per conto suo: il palinsesto non lo aspetta
    if (apertura || !stato.stoOra || Date.now() - stato.stoOra > 30 * 60000) {
      stato.stoOra = Date.now();
      if (!stato.sto) stato.stoStato = "carica";
      caricaJson("storico.json", "sto").then(function () { stato.stoStato = "fatto"; ridisegnaFermo(); });
    }
    if (stato.movReg) lista.push(caricaJson("movimenti_registro.json", "movReg"));
    Promise.all(lista).then(function () {
      stato.palCaricato = true;
      ridisegnaFermo();
    });
  }

  function carica(apertura) {
    caricaPalinsesto(apertura);
    caricaValore();
    return fetch("app.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { stato.dati = d; stato.fuoriLinea = false; stato.datiCaricati = true; ridisegnaFermo(); })
      .catch(function () {
        // senza rete: il componente offline restituisce l'ultima copia salvata
        var fine = function () { stato.datiCaricati = true; ridisegnaFermo(); };
        return typeof caches !== "undefined" ? caches.match("app.json").then(function (r) {
          if (r) return r.json().then(function (d) { stato.dati = d; stato.fuoriLinea = true; fine(); });
          fine();
        }).catch(fine) : fine();
      });
  }

  // aggiornamento: quando si riapre l'app e ogni cinque minuti
  // v34.1 (richiesta dell'utente): riaprendo l'app il Palinsesto torna alla prima partita in corso; v34.6 (richiesta
  // dell'utente): solo se l'app è rimasta in secondo piano più di un'ora, altrimenti si resta dove si era
  var nascostaDa = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") { nascostaDa = Date.now(); return; }
    if (nascostaDa && Date.now() - nascostaDa > 60 * 60000) stato.palScorri = true;
    carica(true);
  });
  setInterval(function () { if (document.visibilityState === "visible") carica(); }, 5 * 60 * 1000);
  // v36.9: nel Palinsesto il risultato dal vivo si riscarica ogni minuto (solo se c'e' una partita in corso)
  setInterval(function () {
    var h = location.hash || "#/";
    if (document.visibilityState !== "visible" || !stato.pal || !(h === "#/" || h.indexOf("#/palinsesto") === 0)) return;
    var conta = 0;
    (stato.pal.partite || []).concat(stato.pal.senza_pinnacle || []).forEach(function (m) {
      var t = data(m.inizio).getTime();
      if (!m.risultato && t <= Date.now() && Date.now() < t + 150 * 60000) conta++;
    });
    if (!conta) return;
    caricaJson("live.json", "live").then(function () {
      var h2 = location.hash || "#/";
      if (h2 === "#/palinsesto") aggiornaPalinsesto(); else ridisegnaFermo();
    });
  }, 60 * 1000);
  // in Live le partite passano da "all'intervallo adesso" a "analizzate prima"
  // col tempo: si ridisegna ogni mezzo minuto mentre c'e' una partita in pausa
  setInterval(function () {
    var h = location.hash || "#/";
    if (document.visibilityState !== "visible" || h.indexOf("#/live") !== 0 || !stato.valore) return;
    if (inPausaAdesso().length) ridisegnaFermo();
  }, 30 * 1000);

  // ---------------------------------------------------------------
  //  notifiche
  // ---------------------------------------------------------------
  function avviso(testo) {
    var vecchio = document.getElementById("avviso-app");
    if (vecchio) vecchio.remove();
    var d = document.createElement("div");
    d.id = "avviso-app";
    d.setAttribute("role", "status");
    d.textContent = testo;
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.remove(); }, 5000);
  }

  function suIPhone() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
           (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function installata() {
    return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  }

  function controllaNotifiche() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      stato.notifiche = suIPhone() && !installata() ? "installa" : "non-supportate";
      return ridisegnaFermo();
    }
    if (Notification.permission === "denied") { stato.notifiche = "negate"; return ridisegnaFermo(); }
    navigator.serviceWorker.ready
      .then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (s) {
        stato.notifiche = s ? "attive" : "spente"; ridisegnaFermo();
        if (s && (filtriSalvati().some(function (x) { return x.avvisa; }) || avvisiQuote().length)) sincronizzaAvvisi(true);
      })
      .catch(function () { stato.notifiche = "spente"; ridisegnaFermo(); });
  }

  function chiaveInByte(testo) {
    var b = atob((testo + "===".slice((testo.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }

  function attivaNotifiche() {
    // il permesso va chiesto subito, dentro il tocco: iPhone lo esige
    Notification.requestPermission().then(function (permesso) {
      if (permesso !== "granted") {
        stato.notifiche = permesso === "denied" ? "negate" : "spente";
        ridisegnaFermo();
        if (permesso === "denied") avviso("Hai negato il permesso. Si riattiva dalle impostazioni del telefono, alla voce di questa app.");
        return;
      }
      return Promise.all([
        navigator.serviceWorker.ready,
        fetch("/api/notifiche/chiave", { cache: "no-store" }).then(function (r) {
          if (!r.ok) throw new Error("chiave");
          return r.json();
        })
      ]).then(function (v) {
        return v[0].pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiaveInByte(v[1].chiave) });
      }).then(function (iscrizione) {
        return fetch("/api/notifiche/iscrivi", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(iscrizione)
        }).then(function (r) { if (!r.ok) throw new Error("iscrizione"); });
      }).then(function () {
        stato.notifiche = "attive";
        ridisegnaFermo();
        avviso("Notifiche attivate: le partite che cambiano molto con le formazioni ufficiali.");
      });
    }).catch(function () {
      avviso("Non sono riuscito ad attivare le notifiche. Controlla la connessione e riprova.");
    });
  }

  function disattivaNotifiche() {
    navigator.serviceWorker.ready
      .then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (s) {
        if (!s) return;
        var endpoint = s.endpoint;
        return s.unsubscribe().then(function () {
          return fetch("/api/notifiche/disiscrivi", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: endpoint })
          }).catch(function () {});
        });
      })
      .then(function () { stato.notifiche = "spente"; ridisegnaFermo(); avviso("Notifiche disattivate."); })
      .catch(function () { avviso("Non sono riuscito a disattivare le notifiche. Riprova."); });
  }

  function gestisciCampana() {
    if (stato.notifiche === "attive") {
      if (window.confirm("Disattivare le notifiche?")) disattivaNotifiche();
    } else if (stato.notifiche === "spente" || stato.notifiche === "sconosciuto") {
      attivaNotifiche();
    } else if (stato.notifiche === "negate") {
      avviso("Le notifiche sono bloccate. Si riattivano dalle impostazioni del telefono, alla voce di questa app.");
    } else if (stato.notifiche === "installa") {
      avviso("Su iPhone le notifiche funzionano solo dall'app installata: aggiungila alla schermata Home e aprila da lì.");
    } else {
      avviso("Questo browser non supporta le notifiche.");
    }
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
  carica();
  controllaNotifiche();
})();
