/* ==========================================================
   VHHL × AHL Headless – drobná logika stránek
   - úvod: přepínač kategorií statistik (atribut category na <ahl-leaders>)
   - /tymy-2/: přehled týmů z AHL, s ?tym=<slug> detail týmu se soupiskou
   - /hrac/: jméno hráče do nadpisu stránky
   - barvy týmů ve všech komponentách přes ::part(team-<slug>)
   Načítá se s defer za ahl.js, takže window.AHL už existuje.
   ========================================================== */
(function () {
  "use strict";

  /* Barvy a Instagram týmů (z původní stránky Týmy), klíč = slug klubu na AHL. */
  var TEAM_EXTRA = {
    hchalenkov:   { color: "#149438", ig: "hc_halenkov" },
    hostalkova:   { color: "#DA121A", ig: "" },
    lions_zlin:   { color: "#CD343E", ig: "" },
    metropol:     { color: "#D6B169", ig: "" },
    hcrejnoci:    { color: "#3590C2", ig: "hcrejnoci" },
    hovezibulls:  { color: "#971016", ig: "hovezibulls" },
    lhsports:     { color: "#F1B134", ig: "" },
    cocks:        { color: "#953DC3", ig: "" },
    roznovbruins: { color: "#EEB302", ig: "roznov_bruins" },
    vegas:        { color: "#B4975A", ig: "" }
  };
  var IG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1.1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.7.1-1.1 0-1.6.2-2 .4-.5.2-.8.4-1.2.8-.4.4-.6.7-.8 1.2-.2.4-.3 1-.4 2C3 9.7 3 10 3 12s0 3.5.1 4.7c0 1.1.2 1.6.4 2 .2.5.4.8.8 1.2.4.4.7.6 1.2.8.4.2 1 .3 2 .4 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1.1 0 1.6-.2 2-.4.5-.2.8-.4 1.2-.8.4-.4.6-.7.8-1.2.2-.4.3-1 .4-2 .1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c0-1.1-.2-1.6-.4-2-.2-.5-.4-.8-.8-1.2-.4-.4-.7-.6-1.2-.8-.4-.2-1-.3-2-.4C15.5 4 15.1 4 12 4zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zM17.3 5.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4z"/></svg>';

  /* Barvy týmů do komponent: část team-<slug> je na každém týmu (AHL Headless, sekce 7) – proužek u názvu. */
  var teamCss = Object.keys(TEAM_EXTRA).map(function (slug) {
    return ":is(ahl-standings,ahl-results,ahl-schedule)::part(team-" + slug + "){box-shadow:inset 3px 0 0 " +
      TEAM_EXTRA[slug].color + ";padding-left:7px}";
  }).join("\n");
  document.head.appendChild(el("style", { id: "vx-team-colors" })).textContent = teamCss;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function setPageTitle(text) {
    var h = document.getElementById("vx-page-title");
    if (h) h.textContent = text;
    document.title = text + " - VALAŠSKÁ HOKEJOVÁ HOBBY LIGA";
  }

  /* ---------- úvod: přepínač kategorií statistik ---------- */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest(".vx-seg [data-category]");
    if (!btn) return;
    var seg = btn.parentNode;
    var target = document.getElementById(seg.getAttribute("data-target"));
    seg.querySelectorAll("[data-category]").forEach(function (b) {
      b.setAttribute("aria-selected", b === btn ? "true" : "false");
    });
    if (target) target.setAttribute("category", btn.getAttribute("data-category"));
  });

  /* ---------- /tymy-2/ ---------- */
  var teamsRoot = document.getElementById("vx-teams");
  if (teamsRoot && window.AHL) {
    var params = new URLSearchParams(location.search);
    var slug = params.get("tym");
    var teamId = params.get("tymid");

    Promise.all([AHL.fetch("competition"), AHL.fetch("standings").catch(function () { return null; })])
      .then(function (res) {
        var comp = res[0].data;
        var rows = {};
        var standings = (res[1] && res[1].data) || []; // data = pole fází
        if (!Array.isArray(standings)) standings = standings.standings || [];
        var table = standings.filter(function (p) { return p.type === "table" && p.current; })[0] ||
                    standings.filter(function (p) { return p.type === "table"; })[0];
        (table ? table.rows : []).forEach(function (r) { if (r.team) rows[r.team.id] = r; });

        if (slug || teamId) {
          var team = comp.teams.filter(function (t) {
            return slug ? t.slug === slug : String(t.id) === teamId;
          })[0];
          if (team) return showTeam(team);
          document.getElementById("vx-grid").insertAdjacentHTML("beforebegin",
            '<p class="vx-state">Tým „' + esc(slug || teamId) + '“ v aktuální sezóně nehraje. Vyberte z přehledu:</p>');
        }
        setPageTitle("Týmy " + comp.season.name.replace(/^Sezóna\s*/i, ""));
        renderGrid(comp.teams, rows);
      })
      .catch(function (err) {
        document.getElementById("vx-grid").innerHTML =
          '<p class="vx-state">Data se nepodařilo načíst.</p>';
        console.warn("[VHHL] týmy:", err);
      });
  }

  function renderGrid(teams, rows) {
    var sorted = teams.slice().sort(function (a, b) {
      var ra = rows[a.id], rb = rows[b.id];
      if (ra && rb) return ra.position - rb.position;
      return a.name.localeCompare(b.name, "cs");
    });
    document.getElementById("vx-grid").innerHTML = sorted.map(function (t) {
      var x = TEAM_EXTRA[t.slug] || {};
      var r = rows[t.id];
      var logo = t.logo
        ? '<img src="' + esc(t.logo) + '" alt="" loading="lazy" decoding="async">'
        : '<span class="vx-fallback">' + esc(t.abbr || "") + "</span>";
      var meta = r ? '<span class="vx-meta">' + r.position + ". místo · <b>" + r.points + " b.</b> · " + r.played + " z.</span>" : "";
      var ig = x.ig
        ? '<div class="vx-ig"><a href="https://www.instagram.com/' + esc(x.ig) + '/" target="_blank" rel="noopener">' + IG_SVG + esc(x.ig) + "</a></div>"
        : "";
      return '<div class="vx-card" style="--c:' + esc(x.color || "#999") + '">' +
        '<a class="vx-card-link" href="/tymy-2/?tym=' + encodeURIComponent(t.slug) + '">' +
        '<span class="vx-logo">' + logo + "</span>" +
        '<span class="vx-name">' + esc(t.name) + "</span>" + meta + "</a>" + ig + "</div>";
    }).join("");
  }

  function showTeam(team) {
    setPageTitle(team.name);
    document.getElementById("vx-teams-list").hidden = true;
    document.getElementById("vx-team-detail").hidden = false;
    var id = String(team.id);
    var main = document.getElementById("vx-team-main");
    var side = document.getElementById("vx-team-side");
    main.appendChild(el("ahl-team", { "team-id": id }));
    main.appendChild(el("ahl-leaders", { team: id, category: "players-points", view: "table", columns: "gp,g,a,p,pim", "team-display": "logo", heading: "Kanadské bodování týmu" }));
    main.appendChild(el("ahl-leaders", { team: id, category: "goalies-gaa", view: "table", columns: "gp,min,ga,gaa,svp,so", "team-display": "logo", heading: "Brankáři týmu" }));
    side.appendChild(el("ahl-schedule", { team: id, limit: "5", heading: "Nadcházející zápasy" }));
    side.appendChild(el("ahl-results", { team: id, limit: "5", heading: "Poslední výsledky" }));
    side.appendChild(el("ahl-standings", { compact: "", tabs: "none", "highlight-team": id }));
  }

  /* Naplní <select> týmy sezóny (value = id týmu, data-slug = slug do URL) a vybere tým z ?tym=. */
  function fillTeams(select) {
    var initial = new URLSearchParams(location.search).get("tym") || "";
    return AHL.fetch("competition").then(function (r) {
      r.data.teams.slice().sort(function (a, b) { return a.name.localeCompare(b.name, "cs"); }).forEach(function (t) {
        var o = el("option", { value: String(t.id), "data-slug": t.slug });
        o.textContent = t.name;
        if (t.slug === initial) o.selected = true;
        select.appendChild(o);
      });
    });
  }
  function selectedSlug(select) {
    return (select.selectedOptions[0] && select.selectedOptions[0].getAttribute("data-slug")) || "";
  }
  function setQuery(params) {
    var q = new URLSearchParams();
    Object.keys(params).forEach(function (k) { if (params[k]) q.set(k, params[k]); });
    var qs = q.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  }

  /* ---------- /statistiky/: výběr týmu (atribut team na tabulkách) ---------- */
  var filter = document.getElementById("vx-team-filter");
  if (filter && window.AHL) {
    var targets = filter.getAttribute("data-targets").split(" ").map(function (i) { return document.getElementById(i); });
    fillTeams(filter).then(function () { if (filter.value) apply(); });
    function apply() {
      targets.forEach(function (t) {
        // sloupec Tým má smysl jen pro všechny týmy (výchozí columns jsou v HTML); karty lídrů sloupce nemají
        var cols = t.getAttribute("data-columns") || t.getAttribute("columns");
        if (cols) {
          t.setAttribute("data-columns", cols);
          t.setAttribute("columns", filter.value ? cols.replace(/^team,/, "") : cols);
        }
        if (filter.value) t.setAttribute("team", filter.value); else t.removeAttribute("team");
      });
      setQuery({ tym: selectedSlug(filter) });
    }
    filter.addEventListener("change", apply);
  }

  /* ---------- /rozpis/: tým + Celou sezónu / Co je před námi / Odehrané ---------- */
  var rozpis = document.getElementById("vx-rozpis");
  if (rozpis && window.AHL) {
    var rTeam = document.getElementById("vx-rozpis-team");
    var rState = document.getElementById("vx-rozpis-state");
    var rList = document.getElementById("vx-rozpis-list");
    var rCount = document.getElementById("vx-rozpis-count");
    var STATES = { all: "Celou sezónu", next: "Co je před námi", done: "Odehrané" };
    var st = new URLSearchParams(location.search).get("zobrazit");
    if (STATES[st]) rState.value = st;

    var renderRozpis = function () {
      // limit 50 = maximum API pro upcoming/results; "all" vrací celou sezónu bez limitu
      var attrs = rState.value === "done" ? { limit: "50" } : rState.value === "next" ? { limit: "50" } : { all: "" };
      if (rTeam.value) attrs.team = rTeam.value;
      var c = el(rState.value === "done" ? "ahl-results" : "ahl-schedule", attrs);
      rList.replaceChildren(c);
      rCount.textContent = "";
      setQuery({ tym: selectedSlug(rTeam), zobrazit: rState.value === "all" ? "" : rState.value });
    };
    rList.addEventListener("ahl:load", function (e) {
      var n = Array.isArray(e.detail.data) ? e.detail.data.length : 0;
      rCount.textContent = n + (n === 1 ? " zápas" : n >= 2 && n <= 4 ? " zápasy" : " zápasů");
    });
    rTeam.addEventListener("change", renderRozpis);
    rState.addEventListener("change", renderRozpis);
    document.getElementById("vx-rozpis-print").addEventListener("click", function () { window.print(); });
    fillTeams(rTeam).then(renderRozpis, renderRozpis);
  }

  /* ---------- /zapas/: týmy do nadpisu stránky ---------- */
  var match = document.querySelector("#vx-match ahl-match");
  if (match) {
    match.addEventListener("ahl:load", function (e) {
      var m = e.detail && e.detail.data;
      if (m && m.home && m.away) setPageTitle(m.home.name + " – " + m.away.name);
    });
  }

  /* ---------- /hrac/ ---------- */
  var player = document.querySelector("#vx-player ahl-player");
  if (player) {
    player.addEventListener("ahl:load", function (e) {
      var d = e.detail && e.detail.data;
      if (d && d.player && d.player.name) setPageTitle(d.player.name);
    });
  }
})();
