// Run with: node run_tests.js
const { CLASSES, ACCEPT, DELTA, START, run } = require("./dfa.js");
const { TEST_CASES } = require("./testcases.js");
let failures = 0;
const report = (name, ok, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${detail}`);
};

// 1. Listed test cases.
const wrong = TEST_CASES.filter((t) => run(t.input).accepted !== t.valid);
wrong.forEach((t) => console.log("   wrong result for", JSON.stringify(t.input)));
report("Test cases", wrong.length === 0, `${TEST_CASES.length - wrong.length} of ${TEST_CASES.length} correct`);

// 2. The table is total: one valid next state for every state and class.
const states = Object.keys(DELTA);
const total = states.every((q) => DELTA[q].length === CLASSES.length && DELTA[q].every((r) => r in DELTA));
report("Table is a complete DFA", total, `${states.length} states x ${CLASSES.length} classes`);

// 3. The DFA agrees with the regular expression in the report on every string
//    up to length 7 over one representative symbol per class.
//    The regular expression is used only here, as an independent check.
const RE = /^[A-Za-z0-9]+([._%+-][A-Za-z0-9]+)*@([A-Za-z0-9]+(-+[A-Za-z0-9]+)*\.)+[A-Za-z]{2,}$/;
const symbols = ["a", "1", ".", "-", "_", "@", " "];
let checked = 0, accepted = 0, mismatches = 0;
(function visit(s) {
  const got = run(s).accepted;
  checked++;
  if (got) accepted++;
  if (got !== RE.test(s)) mismatches++;
  if (s.length < 7) for (const c of symbols) visit(s + c);
})("");
report("DFA equals regular expression", mismatches === 0,
  `${checked} strings compared, ${accepted} accepted, ${mismatches} mismatches`);

// 4. Minimisation by partition refinement. q0 and q2 have identical rows, so they
//    are equivalent. They are kept apart on purpose, because "nothing before @" and
//    "local part ends with a special character" need different messages.
//    No other states may be equivalent.
const seen = new Set([START]);
for (const q of seen) DELTA[q].forEach((r) => seen.add(r));
let block = Object.fromEntries(states.map((q) => [q, ACCEPT.has(q) ? 1 : 0]));
let count = 2;
for (;;) {
  const ids = new Map(), next = {};
  for (const q of states) {
    const key = [block[q], ...DELTA[q].map((r) => block[r])].join();
    if (!ids.has(key)) ids.set(key, ids.size);
    next[q] = ids.get(key);
  }
  block = next;
  if (ids.size === count) break;
  count = ids.size;
}
const groups = {};
states.forEach((q) => (groups[block[q]] ??= []).push(q));
const merged = Object.values(groups).filter((g) => g.length > 1).map((g) => g.join(" = ")).join("; ");
report("Minimisation", seen.size === states.length && merged === "q0 = q2",
  `${seen.size} reachable states, ${count} after minimising, equivalent: ${merged}`);

process.exit(failures ? 1 : 0);
