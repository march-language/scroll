// Unit tests for assets/js/scroll-deps.js. Run: node --test test/js/
const test = require("node:test");
const assert = require("node:assert/strict");
// package.json makes .js files ES modules, so the script registers itself on
// globalThis (as it does on window in the browser) rather than module.exports.
require("../../assets/js/scroll-deps.js");
const D = globalThis.ScrollDeps;

const code = source => ({kind: "code", source});
const md = source => ({kind: "markdown", source});

test("defines: let, tuple let, fn, pfn, mod, type at top level only", () => {
  const src = [
    "let report = load()",
    "let (a, b) = pair",
    "let _ = ignored()",
    "fn helper(x) do x end",
    "pfn hidden() do 1 end",
    "mod Chart do",
    "  let inner = 1",
    "end",
    "type Shape = Circle | Square",
  ].join("\n");
  assert.deepEqual([...D.defines(src)].sort(),
    ["Chart", "Shape", "a", "b", "helper", "hidden", "report"].sort());
});

test("uses ignores strings and comments", () => {
  const u = D.uses('println("report is ready") -- report\nlet x = models');
  assert.ok(u.has("models"));
  assert.ok(u.has("println"));
  assert.ok(!u.has("report"));
  assert.ok(!u.has("ready"));
});

test("triple-quoted strings are ignored", () => {
  const u = D.uses('let s = """\nreport\n"""\nlet t = models');
  assert.ok(!u.has("report"));
  assert.ok(u.has("models"));
});

test("affected: data cell is not re-run when a control cell changes", () => {
  const cells = [
    md("# Title"),
    code("let report = load()\nlet models = parse(report)"),   // 1: data
    code("let model = ScrollInput.select(\"M\", [\"a\"], \"a\")"), // 2: control
    code("ScrollTable.json_value(models, \"\")"),               // 3: uses data only
    code("chart(models, model)"),                                // 4: uses control
  ];
  assert.deepEqual(D.affected(cells, 2), [2, 4]);
});

test("affected follows dependencies transitively", () => {
  const cells = [
    code("let a = 1"),
    code("let b = a + 1"),
    code("let c = b + 1"),
    code("let d = 5"),
  ];
  assert.deepEqual(D.affected(cells, 0), [0, 1, 2]);
});

test("affected of a cell with no dependents is just that cell", () => {
  const cells = [code("let a = 1"), code("let b = 2")];
  assert.deepEqual(D.affected(cells, 0), [0]);
});

test("a module definition makes its callers dependents", () => {
  const cells = [code("mod Report do\n  fn mae(x) do x end\nend"), code("Report.mae(3)")];
  assert.deepEqual(D.affected(cells, 0), [0, 1]);
});
