/* Email Address Validation Using DFA - the automaton.
 *
 * M = (Q, Sigma, delta, q0, F). Validation is done only by the table DELTA
 * below: no regular expression is used anywhere in this file.
 */

// Input symbols are grouped into classes, because every letter behaves alike.
const CLASSES = ["L", "D", ".", "-", "S", "@", "O"];

const CLASS_INFO = {
  L: "letter A-Z a-z",
  D: "digit 0-9",
  ".": "dot",
  "-": "hyphen",
  S: "one of _ % +",
  "@": "at sign",
  O: "any other character",
};

const STATE_INFO = {
  q0: "Start, nothing read yet",
  q1: "Local part, last symbol is a letter or digit",
  q2: "Local part, last symbol is a special character",
  q3: "Just read @",
  q4: "Domain label that cannot be the ending",
  q5: "Domain label, last symbol is a hyphen",
  q6: "Just read a dot in the domain",
  q7: "One letter read after a dot",
  q8: "Two or more letters after a dot (accepting)",
  qd: "Dead state, the string can no longer be valid",
};

const START = "q0";
const DEAD = "qd";
const ACCEPT = new Set(["q8"]);

// The transition function. Each row lists the next state for the classes
//        L     D     .     -     S     @     O
const DELTA = {
  q0: ["q1", "q1", "qd", "qd", "qd", "qd", "qd"],
  q1: ["q1", "q1", "q2", "q2", "q2", "q3", "qd"],
  q2: ["q1", "q1", "qd", "qd", "qd", "qd", "qd"],
  q3: ["q4", "q4", "qd", "qd", "qd", "qd", "qd"],
  q4: ["q4", "q4", "q6", "q5", "qd", "qd", "qd"],
  q5: ["q4", "q4", "qd", "q5", "qd", "qd", "qd"],
  q6: ["q7", "q4", "qd", "qd", "qd", "qd", "qd"],
  q7: ["q8", "q4", "q6", "q5", "qd", "qd", "qd"],
  q8: ["q8", "q4", "q6", "q5", "qd", "qd", "qd"],
  qd: ["qd", "qd", "qd", "qd", "qd", "qd", "qd"],
};

function classify(ch) {
  if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) return "L";
  if (ch >= "0" && ch <= "9") return "D";
  if (ch === "." || ch === "-" || ch === "@") return ch;
  if (ch === "_" || ch === "%" || ch === "+") return "S";
  return "O";
}

function delta(state, cls) {
  return DELTA[state][CLASSES.indexOf(cls)];
}

// Runs the DFA over the whole string, one symbol at a time.
function run(input) {
  let state = START;
  const trace = [];
  for (const ch of input) {
    const cls = classify(ch);
    const next = delta(state, cls);
    trace.push({ from: state, ch, cls, to: next });
    state = next;
  }
  const accepted = ACCEPT.has(state);
  return { accepted, finalState: state, trace, reason: explain(trace, state) };
}

// Turns the point of failure into a sentence for the user.
function explain(trace, finalState) {
  if (ACCEPT.has(finalState)) return "The input ended in the accepting state q8.";

  const i = trace.findIndex((t) => t.to === DEAD);
  if (i === -1) {
    return {
      q0: "The input is empty.",
      q1: "There is no @ sign.",
      q2: "There is no @ sign, and the local part ends with a special character.",
      q3: "There is no domain after @.",
      q4: "The domain must end with a dot and at least two letters.",
      q5: "The domain ends with a hyphen.",
      q6: "The domain ends with a dot.",
      q7: "The ending after the last dot has only one letter.",
    }[finalState];
  }

  const { from, ch, cls } = trace[i];
  const at = `Position ${i + 1}: `;
  if (cls === "O") {
    return at + (ch === " " ? "spaces are not allowed." : `the character ${ch} is not allowed.`);
  }
  if (cls === "@") {
    if (from === "q0") return at + "there is nothing before @.";
    if (from === "q2") return at + "the local part ends with a special character.";
    return at + "a second @ is not allowed.";
  }
  if (from === "q0") return at + "the address must start with a letter or digit.";
  if (from === "q2") return at + "two special characters in a row are not allowed.";
  if (cls === "S") return at + `the character ${ch} is not allowed in the domain.`;
  if (from === "q3") return at + "the domain must start with a letter or digit.";
  if (from === "q5") return at + "a domain label cannot end with a hyphen.";
  return at + (cls === "." ? "two dots in a row are not allowed." : "a domain label cannot start with a hyphen.");
}

if (typeof module !== "undefined") {
  module.exports = { CLASSES, CLASS_INFO, STATE_INFO, START, DEAD, ACCEPT, DELTA, classify, delta, run };
}
