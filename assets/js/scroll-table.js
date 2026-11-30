// scroll-table.js — interactive tables for ScrollTable output.
//
// A cell that calls ScrollTable.csv/json/rows/data_frame prints a blob of type
// application/vnd.scroll.table+json whose data is one line of JSON:
//   {columns:[{name,type,missing}], rows:[[cell|null,...]], total, source}
// renderScrollTable(blob) returns the table's HTML. Sorting, filtering and
// paging re-render only the table, through one delegated listener, and the
// view state lives on the blob object so a cell re-render keeps it.

(function () {
  const PAGE = 100;
  const NUMERIC = new Set(["int", "float"]);
  let nextId = 1;
  const byId = {};

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }

  function parse(blob) {
    if (blob._table) return blob._table;
    let payload;
    try { payload = JSON.parse(blob.data); }
    catch (e) { return null; }
    const st = {id: "st-" + (nextId++), payload, sortCol: -1, sortDir: 1, filter: "", page: 0};
    blob._table = st;
    byId[st.id] = st;
    return st;
  }

  function compare(a, b, numeric) {
    if (a === null && b === null) return 0;
    if (a === null) return 1;          // missing values sort last either way
    if (b === null) return -1;
    if (numeric) return Number(a) - Number(b);
    return a.localeCompare(b, undefined, {numeric: true, sensitivity: "base"});
  }

  function visibleRows(st) {
    const cols = st.payload.columns;
    let rows = st.payload.rows.map((r, i) => ({r, i}));
    const f = st.filter.trim().toLowerCase();
    if (f) rows = rows.filter(({r}) => r.some(c => c !== null && c.toLowerCase().includes(f)));
    if (st.sortCol >= 0) {
      const numeric = NUMERIC.has(cols[st.sortCol].type);
      const k = st.sortCol, d = st.sortDir;
      rows.sort((x, y) => {
        const c = compare(x.r[k], y.r[k], numeric);
        // missing stays last regardless of direction; ties keep input order
        if (x.r[k] === null || y.r[k] === null) return c || x.i - y.i;
        return d * c || x.i - y.i;
      });
    }
    return rows;
  }

  function fmt(n) { return Number(n).toLocaleString(); }

  function bodyHtml(st) {
    const cols = st.payload.columns;
    const rows = visibleRows(st);
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (st.page >= pages) st.page = pages - 1;
    const start = st.page * PAGE;
    const slice = rows.slice(start, start + PAGE);
    const head = cols.map((c, i) => {
      const arrow = st.sortCol === i ? (st.sortDir > 0 ? " ▲" : " ▼") : "";
      const miss = c.missing > 0
        ? `<span class="st-missing" title="${fmt(c.missing)} missing of ${fmt(st.payload.total)}">${fmt(c.missing)} missing</span>`
        : `<span class="st-missing st-none">no missing</span>`;
      return `<th class="st-th${NUMERIC.has(c.type) ? " st-num" : ""}" data-st-sort="${i}" title="Sort by ${esc(c.name)}">` +
        `<div class="st-name">${esc(c.name)}${arrow}</div>` +
        `<div class="st-meta"><span class="st-type st-type-${esc(c.type)}">${esc(c.type)}</span>${miss}</div></th>`;
    }).join("");
    const body = slice.map(({r}) => "<tr>" + cols.map((c, i) => {
      const v = r[i];
      return v === null
        ? `<td class="st-null${NUMERIC.has(c.type) ? " st-num" : ""}">—</td>`
        : `<td${NUMERIC.has(c.type) ? ' class="st-num"' : ""}>${esc(v)}</td>`;
    }).join("") + "</tr>").join("");
    const sent = st.payload.rows.length, total = st.payload.total;
    const range = rows.length === 0 ? "no matching rows"
      : `rows ${fmt(start + 1)}–${fmt(start + slice.length)} of ${fmt(rows.length)}` +
        (st.filter.trim() ? " matching" : "");
    const capped = sent < total ? ` · first ${fmt(sent)} of ${fmt(total)} rows loaded` : "";
    const pager = pages > 1
      ? `<button class="st-page" data-st-page="-1"${st.page === 0 ? " disabled" : ""} aria-label="Previous page">‹</button>` +
        `<span class="st-pageno">${st.page + 1} / ${pages}</span>` +
        `<button class="st-page" data-st-page="1"${st.page >= pages - 1 ? " disabled" : ""} aria-label="Next page">›</button>`
      : "";
    return `<div class="st-scroll"><table class="st-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>` +
      `<div class="st-foot"><span>${range}${capped}</span><span class="st-pager">${pager}</span></div>`;
  }

  function render(blob) {
    const st = parse(blob);
    if (!st) return `<div class="cell-err">Could not read table data</div>`;
    const p = st.payload;
    const src = p.source ? `<span class="st-source" title="${esc(p.source)}">${esc(p.source)}</span>` : "";
    const summary = `<span class="st-summary">${fmt(p.total)} rows × ${fmt(p.columns.length)} columns</span>`;
    return `<div class="scroll-table" data-st-id="${st.id}">` +
      `<div class="st-bar">${src}${summary}` +
      `<input class="st-filter" type="search" placeholder="Filter rows" aria-label="Filter rows" value="${esc(st.filter)}" data-st-filter></div>` +
      `<div class="st-body">${bodyHtml(st)}</div></div>`;
  }

  function refresh(root, st) {
    const body = root.querySelector(".st-body");
    if (body) body.innerHTML = bodyHtml(st);
  }

  document.addEventListener("click", e => {
    const root = e.target.closest(".scroll-table");
    if (!root) return;
    const st = byId[root.dataset.stId];
    if (!st) return;
    const th = e.target.closest("[data-st-sort]");
    if (th) {
      const k = Number(th.dataset.stSort);
      if (st.sortCol === k) {
        if (st.sortDir > 0) st.sortDir = -1; else { st.sortCol = -1; st.sortDir = 1; }
      } else { st.sortCol = k; st.sortDir = 1; }
      st.page = 0;
      refresh(root, st);
      e.stopPropagation();
      return;
    }
    const pg = e.target.closest("[data-st-page]");
    if (pg && !pg.disabled) {
      st.page += Number(pg.dataset.stPage);
      refresh(root, st);
      e.stopPropagation();
    }
  });

  document.addEventListener("input", e => {
    if (!e.target.matches("[data-st-filter]")) return;
    const root = e.target.closest(".scroll-table");
    const st = root && byId[root.dataset.stId];
    if (!st) return;
    st.filter = e.target.value;
    st.page = 0;
    refresh(root, st);
  });

  // Keyboard shortcuts in the notebook must not fire while typing a filter.
  document.addEventListener("keydown", e => {
    if (e.target.matches && e.target.matches("[data-st-filter]")) e.stopPropagation();
  }, true);

  window.renderScrollTable = render;
  window.SCROLL_TABLE_MIME = "application/vnd.scroll.table+json";
})();
