// User interface. All decisions come from run() and delta() in dfa.js.
const $ = (id) => document.getElementById(id);
const make = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const visible = (ch) => (ch === " " ? "\u2423" : ch);

let result = run("");
let pos = 0; // number of symbols consumed so far
let timer = null;

/* ---------- state diagram ---------- */
const R = 27;
const NODES = {
  q0: [60, 270], q1: [205, 270], q2: [205, 425], q3: [355, 270], q4: [510, 270],
  q7: [710, 270], q8: [910, 270], q6: [710, 135], q5: [710, 410], qd: [355, 425],
};
// from, to, label, bend (sideways curve), optional label position
const EDGES = [
  ["q0", "q1", "L, D", 0], ["q1", "q2", "dot, hyphen, S", 22], ["q2", "q1", "L, D", 22],
  ["q1", "q3", "@", 0], ["q3", "q4", "L, D", 0],
  ["q4", "q5", "hyphen", 20, 658, 314], ["q5", "q4", "L, D", 20], ["q4", "q6", "dot", 20], ["q6", "q4", "D", 20],
  ["q6", "q7", "L", 20], ["q7", "q6", "dot", 20, 669, 226], ["q7", "q4", "D", 0], ["q7", "q5", "hyphen", 0],
  ["q7", "q8", "L", 0], ["q8", "q6", "dot", 0], ["q8", "q5", "hyphen", 0],
];
const LOOPS = [["q1", "L, D", -90], ["q4", "L, D", 90], ["q5", "hyphen", 90], ["q8", "L", 0]];

function svg(tag, attrs, parent, text) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text) e.textContent = text;
  parent.append(e);
  return e;
}

function drawGraph() {
  const g = $("graph");
  const defs = svg("defs", {}, g);
  const m = svg("marker", { id: "arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: "userSpaceOnUse", orient: "auto" }, defs);
  svg("path", { d: "M0 0L10 5L0 10z", fill: "#5b6b64" }, m);
  const labels = [];
  const edge = (a, b, d, x, y, text) => {
    svg("path", { d, class: "edge", id: `e-${a}-${b}` }, g);
    labels.push([x, y, text]);
  };

  svg("path", { d: `M5 270H${60 - R - 1}`, class: "edge" }, g);
  for (const [a, b, text, bend, lx, ly] of EDGES) {
    const [x1, y1] = NODES[a], [x2, y2] = NODES[b];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const nx = (y2 - y1) / len, ny = -(x2 - x1) / len; // unit normal
    const cx = (x1 + x2) / 2 + nx * bend * 2, cy = (y1 + y2) / 2 + ny * bend * 2;
    const cut = (x, y) => {
      const d = Math.hypot(cx - x, cy - y);
      return [x + ((cx - x) / d) * (R + 2), y + ((cy - y) / d) * (R + 2)];
    };
    const [sx, sy] = cut(x1, y1), [ex, ey] = cut(x2, y2);
    const off = bend + 13 + Math.abs(nx) * text.length * 3.8; // clear the line
    edge(a, b, `M${sx} ${sy}Q${cx} ${cy} ${ex} ${ey}`, lx ?? (x1 + x2) / 2 + nx * off, ly ?? (y1 + y2) / 2 + ny * off, text);
  }
  edge("q8", "q4", `M905 ${270 - R - 2}C880 0 540 0 515 ${270 - R - 2}`, 710, 53, "D");
  for (const [q, text, deg] of LOOPS) {
    const [x, y] = NODES[q];
    const p = (a, r) => [x + r * Math.cos(((deg + a) * Math.PI) / 180), y + r * Math.sin(((deg + a) * Math.PI) / 180)].join(" ");
    const [lx, ly] = p(0, 76).split(" ");
    edge(q, q, `M${p(-28, R + 1)}C${p(-32, 78)} ${p(32, 78)} ${p(28, R + 2)}`, +lx, +ly, text);
  }
  for (const [x, y, text] of labels) svg("text", { x, y, class: "lab" }, g, text);
  for (const q in NODES) {
    const [cx, cy] = NODES[q];
    const n = svg("g", { id: "n-" + q, class: q === DEAD ? "dead" : "" }, g);
    svg("title", {}, n, STATE_INFO[q]);
    svg("circle", { cx, cy, r: R, class: "body" }, n);
    if (ACCEPT.has(q)) svg("circle", { cx, cy, r: R - 5, style: "fill:none" }, n);
    svg("text", { x: cx, y: cy }, n, q);
  }
}

function drawTable() {
  const head = make("tr");
  head.append(make("th", "State"), ...CLASSES.map((c) => {
    const th = make("th", c === "O" ? "Other" : c);
    th.title = CLASS_INFO[c];
    return th;
  }));
  $("delta").append(head);
  for (const q in DELTA) {
    const tr = make("tr");
    const mark = (q === START ? "\u2192" : "") + (ACCEPT.has(q) ? "*" : "");
    tr.append(make("th", mark + q));
    DELTA[q].forEach((r, i) => {
      const td = make("td", r, r === DEAD ? "dead" : "");
      td.id = `d-${q}-${CLASSES[i]}`;
      tr.append(td);
    });
    $("delta").append(tr);
  }
}

/* ---------- current position ---------- */
function show() {
  const { trace, accepted, reason } = result;
  const ended = pos === trace.length;
  const last = pos ? trace[pos - 1] : null;
  const state = last ? last.to : START;

  $("tape").replaceChildren(...trace.map((t, i) =>
    make("span", visible(t.ch), i >= pos ? "" : t.to === DEAD ? "bad" : i === pos - 1 ? "now" : "done")));

  document.querySelectorAll("#graph .active, #graph .good, #graph .fail, #graph .taken")
    .forEach((e) => e.classList.remove("active", "good", "fail", "taken"));
  $("n-" + state).classList.add(ended ? (accepted ? "good" : "fail") : "active");
  if (last) document.getElementById(`e-${last.from}-${last.to}`)?.classList.add("taken");

  document.querySelectorAll("#delta td.now").forEach((e) => e.classList.remove("now"));
  if (last) document.getElementById(`d-${last.from}-${last.cls}`).classList.add("now");
  $("meaning").textContent = `${state}: ${STATE_INFO[state]}.`;

  $("trace").replaceChildren(...trace.slice(0, pos).map((t, i) => {
    const tr = make("tr", undefined, i === pos - 1 ? "now" : "");
    tr.append(make("td", i + 1), make("td", t.from), make("td", visible(t.ch), "mono"),
      make("td", t.cls === "O" ? "Other" : t.cls), make("td", t.to));
    return tr;
  }));
  const box = $("trace").closest(".scroll");
  box.scrollTop = box.scrollHeight;

  const out = $("result");
  if (ended) {
    out.replaceChildren(make("b", accepted ? "Valid." : "Invalid.", accepted ? "ok" : "no"), reason);
  } else {
    out.textContent = pos ? `Read ${pos} of ${trace.length} symbols. Current state: ${state}.` : "Ready. Current state: q0.";
  }
  $("step").disabled = ended;
}

function stop() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "Play";
}
function load(at) {
  stop();
  result = run($("email").value);
  pos = at === "end" ? result.trace.length : 0;
  show();
}
function step() {
  if (pos < result.trace.length) pos++;
  show();
  if (pos === result.trace.length) stop();
}

$("form").addEventListener("submit", (e) => { e.preventDefault(); load("end"); });
$("email").addEventListener("input", () => load("start"));
$("reset").addEventListener("click", () => load("start"));
$("step").addEventListener("click", () => { stop(); step(); });
$("play").addEventListener("click", () => {
  if (timer) return stop();
  if (pos === result.trace.length) load("start");
  if (!result.trace.length) return;
  timer = setInterval(step, 500);
  $("play").textContent = "Pause";
});

$("runtests").addEventListener("click", () => {
  let passed = 0;
  $("testrows").replaceChildren(...TEST_CASES.map((t, i) => {
    const r = run(t.input);
    const ok = r.accepted === t.valid;
    if (ok) passed++;
    const tr = make("tr");
    tr.append(make("td", i + 1), make("td", t.input || "(empty)", "mono"), make("td", t.checks),
      make("td", t.valid ? "Valid" : "Invalid"), make("td", r.accepted ? "Valid" : "Invalid"),
      make("td", r.finalState), make("td", ok ? "Pass" : "Fail", ok ? "ok" : "no"));
    return tr;
  }));
  $("summary").textContent = `${passed} of ${TEST_CASES.length} passed`;
});

drawGraph();
drawTable();
load("start");
