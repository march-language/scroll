// scroll-deps.js — which cells depend on which, from their source.
//
// A cell depends on an earlier cell when it uses a name that cell defines.
// Definitions are top-level `let` bindings (including tuple patterns),
// `fn`/`pfn`, `mod` and `type` declarations; uses are every identifier in
// the cell outside strings and comments. The analysis over-approximates (a
// local variable that happens to share a name counts as a use), so it may
// re-run a cell needlessly but never skips one that reads a changed name.
// Exposed as window.ScrollDeps (and module.exports for the unit tests).

(function (root) {
  const IDENT = /[A-Za-z_][A-Za-z0-9_']*/g;

  // Source with string literals and `--` comments blanked out.
  function stripCode(src) {
    let out = "", i = 0;
    while (i < src.length) {
      if (src.startsWith('"""', i)) {
        const end = src.indexOf('"""', i + 3);
        i = end === -1 ? src.length : end + 3;
        out += " ";
      } else if (src[i] === '"') {
        let j = i + 1;
        while (j < src.length && src[j] !== '"') { if (src[j] === "\\") j++; j++; }
        i = j + 1;
        out += " ";
      } else if (src.startsWith("--", i)) {
        const end = src.indexOf("\n", i);
        i = end === -1 ? src.length : end;
      } else {
        out += src[i++];
      }
    }
    return out;
  }

  // Names a cell defines at its top level (lines with no indentation).
  function defines(src) {
    const names = new Set();
    for (const line of stripCode(src).split("\n")) {
      let m;
      if ((m = line.match(/^let\s+\(([^)]*)\)/))) {
        for (const n of m[1].match(IDENT) || []) if (n !== "_") names.add(n);
      } else if ((m = line.match(/^let\s+([a-z_][A-Za-z0-9_']*)/))) {
        if (m[1] !== "_") names.add(m[1]);
      } else if ((m = line.match(/^p?fn\s+([a-z_][A-Za-z0-9_']*)/))) {
        names.add(m[1]);
      } else if ((m = line.match(/^(?:mod|type|ptype|actor)\s+([A-Z][A-Za-z0-9_]*)/))) {
        names.add(m[1]);
      }
    }
    return names;
  }

  // Every identifier the cell mentions.
  function uses(src) {
    return new Set(stripCode(src).match(IDENT) || []);
  }

  // Indices of `idx` and every later code cell that depends on it, directly or
  // through another dependent. `cells` is [{kind, source}].
  function affected(cells, idx) {
    const out = [idx];
    const changed = new Set(defines(cells[idx].source || ""));
    for (let k = idx + 1; k < cells.length; k++) {
      if (cells[k].kind !== "code") continue;
      const u = uses(cells[k].source || "");
      let hit = false;
      for (const n of changed) if (u.has(n)) { hit = true; break; }
      if (hit) {
        out.push(k);
        for (const n of defines(cells[k].source || "")) changed.add(n);
      }
    }
    return out;
  }

  // The name a control is bound to in `src`: the `x` of
  // `let x = ScrollInput.<kind>("<label>", ...)`, or null.
  function controlBinding(src, label) {
    const want = JSON.stringify(label);
    for (const line of src.split("\n")) {
      const m = line.match(/^\s*let\s+([a-z_][A-Za-z0-9_']*)\s*=\s*ScrollInput\.[a-z_]+\(\s*("(?:[^"\\]|\\.)*")/);
      if (m && m[2] === want) return m[1];
    }
    return null;
  }

  // Like `affected`, but starting from the given names only: `idx` itself
  // (it re-reads the control) and the later cells that use one of `names`,
  // directly or through what those cells define.  Changing one control in a
  // cell that defines several then leaves the users of the others alone.
  function affectedByNames(cells, idx, names) {
    const out = [idx];
    const changed = new Set(names);
    for (let k = idx + 1; k < cells.length; k++) {
      if (cells[k].kind !== "code") continue;
      const u = uses(cells[k].source || "");
      let hit = false;
      for (const n of changed) if (u.has(n)) { hit = true; break; }
      if (hit) {
        out.push(k);
        for (const n of defines(cells[k].source || "")) changed.add(n);
      }
    }
    return out;
  }

  const api = {stripCode, defines, uses, affected, controlBinding, affectedByNames};
  root.ScrollDeps = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
