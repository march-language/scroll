// scroll-chart.js — render ScrollChart output with Vega-Lite.
//
// A cell that calls ScrollChart.show prints a blob of type
// application/vnd.scroll.chart+json whose data is a Vega-Lite spec.
// renderScrollChart(blob) returns a placeholder and embeds the chart once the
// renderer is loaded (ensureVega, scroll.js). Each embedded view is kept so
// HTML export can replace the chart with a static SVG (scrollChartSvgs).

(function () {
  let nextId = 1;
  const views = {};     // container id -> vega View

  function theme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? undefined : "dark";
  }

  function embed(id, spec) {
    const el = document.getElementById(id);
    if (!el) return;
    window.ensureVega(() => {
      const target = document.getElementById(id);
      if (!target) return;
      const opts = {actions: {export: true, source: false, compiled: false, editor: false}, renderer: "svg"};
      const t = theme();
      if (t) opts.theme = t;
      // Transparent background so the chart sits on the cell's own colour.
      const full = Object.assign({background: null}, spec);
      vegaEmbed(target, full, opts)
        .then(res => { views[id] = res.view; })
        .catch(e => { target.textContent = "Chart error: " + e.message; });
    }, el);
  }

  function render(blob) {
    let spec;
    try { spec = JSON.parse(blob.data); }
    catch (e) { return `<div class="cell-err">Could not read chart spec: ${e.message}</div>`; }
    const id = "sc-" + (nextId++);
    setTimeout(() => embed(id, spec), 0);
    return `<div class="scroll-chart"><div id="${id}" class="vg-embed sc-embed"></div></div>`;
  }

  // Static SVG for every chart on the page, keyed by container id.
  async function svgs() {
    const out = {};
    for (const id of Object.keys(views)) {
      if (!document.getElementById(id)) { delete views[id]; continue; }
      try { out[id] = await views[id].toSVG(); } catch (e) { /* leave it out */ }
    }
    return out;
  }

  window.renderScrollChart = render;
  window.scrollChartSvgs = svgs;
})();
