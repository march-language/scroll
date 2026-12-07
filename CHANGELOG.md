# Changelog

All notable changes to Scroll are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and Scroll adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.1] - 2026-12-06

### Changed
- Requires March 0.9.0; the repo pins it in `.march-version`.

### Fixed
- The runner that `generate_runner` emits compiles on March 0.9.0: its `main`
  asks for the console with `needs IO.Console` (the `Cap(IO.Console)` parameter
  form is an error in 0.9.0), and a cell whose last expression is a checked
  unit operation such as `println(...)` is not auto-printed as `Ok(())`.
- `Host.spawn_keep` starts a REPL process and registers it in one call, replacing
  the public `Host.proc_set`, which kept a `Process` handle it was only lent
  (`capture_borrow_escape`).

## [0.2.0] - 2026-11-30

### Added
- **Data tables.** `ScrollTable.csv`, `json`, `json_at`, `json_value`, `rows` and
  `data_frame` show data as a sortable, filterable, paged table with each column's
  inferred type and missing-value count. **Open Data…** adds a table cell for a file.
- **Charts.** `ScrollChart` builds line, point, band and bar charts with legends,
  tooltips and notebook-width sizing, rendered with Vega-Lite.
- **Controls.** `ScrollInput.select`, `slider`, `number`, `text` and `checkbox`
  return their current value; changing one re-runs only the cells that depend on it.
- **Run Stale.** Editing a cell marks it and the cells that use what it defines as
  stale; Run Stale re-runs just those in the live REPL.
- **Restart & Run All** runs every cell in a fresh March runtime.

### Changed
- Requires March 0.8.0. Scroll no longer depends on bastion (or depot): it serves
  notebooks with the standard library's `HttpServer`.
- Cells run in the March interpreter by default; set `MARCH_REPL_INTERP=0` in Env
  for the REPL JIT.
- Cells see the notebook project's `lib/`, dependencies and native code (its
  `[[ffi]]` C sources and libraries) when the server is started with
  `forge notebook serve`.
- Changing a control re-runs only the cells that use that control's value, not
  every cell that uses another control declared in the same cell.
- A pipeline whose continuation lines start with `|>` now runs as one statement.
- HTML export includes rich output: charts as static SVG, tables, controls.

### Fixed
- A blob printed last in a cell (an image, table or chart) was shown as raw
  text instead of being rendered.
- Run All could start a cell before the one above it had finished (a duplicate
  poll answer advanced it twice), after which every output appeared one cell late.
- Exported HTML squeezed every cell into one screen's height.

## [0.1.4] - 2026-07-31

### Changed

- **`bastion` is a plain registry dependency again**, pinned to 0.2.4:

  ```toml
  bastion = { registry = "forge", version = "0.2.4" }
  ```

  0.1.3 had to pin it by git commit (`36e85e04…`) because a registry
  dependency did not resolve for archive tasks — `forge scroll.serve` failed
  with `Unknown module Router` even though check/build/test passed. Fixed
  upstream in [march#133](https://github.com/march-language/march/pull/133),
  which also makes `forge deps` fetch a registry package's own dependencies,
  so the git rev pin and its explanatory comment are both gone.

  The dependency resolves to the same bastion 0.2.4 as before — this changes
  how it is fetched, not what is built.

### Notes

- Now requires a March toolchain containing march#133 in addition to march#127
  and march#129 — see [Requirements](README.md#requirements). On an older
  toolchain `forge scroll.serve` fails with `Unknown module Router`; 0.1.3 is
  the last release that works without it.

## [0.1.3] - 2026-07-30

### Fixed

- **`forge scroll.serve` works again.** 0.1.2 declared bastion as a
  `registry = "forge"` dependency, which resolves for `forge check`, `build`
  and `test` — but **not for archive tasks**. Running `forge scroll.serve`,
  the one command this tool exists to provide, failed with `Unknown module
  Router` / `Middleware` / `Static`. 0.1.2 was verified with check/build/test
  only, so the break went unnoticed; the release should be treated as broken.

  bastion is still pinned to exactly 0.2.4, now by **commit** over git
  (`36e85e04…`, the `chore(release): bastion 0.2.4` commit) rather than by
  registry version. A git dependency resolves on both paths and pinning the
  rev gives the same reproducibility the registry version was chosen for.

- **`depot` is no longer declared.** It was re-added in 0.1.2 only because a
  registry dependency does not pull its own transitive dependencies. A git
  dependency does, so bastion brings depot along again on its own.

## [0.1.2] - 2026-07-30 [BROKEN]

> Superseded by 0.1.3 — `forge scroll.serve` fails on this version. Do not use.

### Changed

- **`bastion` now comes from the forge registry, pinned to 0.2.4**, instead of
  tracking its `main` branch over git. 0.1.1 shipped
  `bastion = { git = …, branch = "main" }`, which meant every install picked up
  whatever bastion's `main` happened to be that day. The dependency is now the
  published [bastion 0.2.4](https://forgepm.org/packages/bastion?tab=versions) —
  the exact version this release was tested against.

- **`depot` is declared again** — reluctantly, and for a different reason than
  the one 0.1.1 removed. Scroll does not use depot; it is bastion's dependency.
  Forge does not resolve the transitive dependencies of a **registry**
  dependency: `forge deps` fetches bastion's tarball and stops, so bastion's own
  `Depot.Middleware` fails to compile with `Module Pool not found`. A **git**
  dependency does recurse, which is why 0.1.1 could drop the line. Verified by
  purging both from the CAS and re-resolving each way. The declaration can go
  once forge resolves registry deps transitively.

## [0.1.1] - 2026-07-30

### Fixed

- **`bastion` is fetched from git instead of a hard-coded local path.**
  `forge.toml` declared `bastion = { path = "/Users/…/code/bastion" }` — an
  absolute path on one maintainer's machine. Every other install resolved
  nothing, so `forge install https://github.com/march-language/scroll` (the
  command this README advertises) failed with `Unknown module Router` /
  `Middleware` / `Static`. Now declared as a git dependency, verified from a
  clean clone with no local checkout present.

- **Assets are located from `argv`, not the first `MARCH_LIB_PATH` entry.**
  `asset_root()` assumed the leading entry was scroll's own `lib/`, but forge
  puts dependency lib dirs first. With any dependency declared it resolved to
  the wrong directory and 404'd every CSS/JS file — which silently broke the
  WebSocket too, since the browser never loaded the JS that opens it. The
  notebook just sat at "connecting" forever with no error anywhere.

- **Module collision with `bastion`.** Scroll's `Session` module collided with
  `Bastion.Session` (which bastion aliases to `Session` internally), so the
  linker resolved `Session.ws_loop` to the wrong module and the build failed
  with an undefined symbol. Renamed to `WsSession`.

- **`File.write`'s `FileError` was concatenated as a raw `String`**, a
  typecheck error in `lib/scroll.march` and `test/test_scroll.march`.

- **Stale `start_run_proc` test** asserted end-to-end behaviour that moved to
  `session.march` several refactors ago; rewritten against the stub's actual
  contract.

### Changed

- **Dropped the direct `depot` dependency.** It was only ever declared to work
  around a forge bug where `forge test` resolved direct dependencies but not
  transitive ones, so `bastion`'s own `depot` dependency went missing under
  `test` while `check`/`build` were fine. Fixed upstream in
  [march#127](https://github.com/march-language/march/pull/127); scroll does
  not use `depot` itself.

- **Reverted the `()` → `None` stub workaround** in `lib/processes.march`.
  Those three no-op stubs returned `None` because returning unit crashed the
  compiled binary. The cause was never the "cross-module dispatch" bug the
  comments claimed — it was a parser bug that glued a line holding only `()`
  onto the previous line, turning `let _ = x` + `()` into a call of `x`. Fixed
  upstream in [march#129](https://github.com/march-language/march/pull/129),
  so the stubs return `()` again and the misleading comments are gone.

### Notes

- Requires a March toolchain containing march#127 and march#129 — see
  [Requirements](README.md#requirements).
- Two compiler bugs found while getting this release green were fixed upstream:
  [march#120](https://github.com/march-language/march/pull/120) (an ESeq
  codegen bug that discarded a tail call's result, crashing `BlobParser.parse`)
  and [march#125](https://github.com/march-language/march/pull/125) (an idle
  WebSocket blocking every other connection in the interpreter's event loop —
  one open notebook tab froze the whole dev server).

## [0.1.0]

Initial release.

[Unreleased]: https://github.com/march-language/scroll/compare/v0.1.4...HEAD
[0.1.4]: https://github.com/march-language/scroll/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/march-language/scroll/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/march-language/scroll/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/march-language/scroll/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/march-language/scroll/releases/tag/v0.1.0
