export const SAMPLES = {
  hello: {
    title: "Hello Calls",
    filename: "main.js",
    code: `function greet(name) {
  return "Hello, " + name;
}

function run() {
  const msg = greet("World");
  console.log(msg);
}

run();`
  },

  calculator: {
    title: "Tiny Calculator",
    filename: "main.js",
    code: `function add(a, b) { return a + b; }
function sub(a, b) { return a - b; }

function main() {
  console.log(add(2, 3));
  console.log(sub(9, 4));
}

main();`
  },

  imports: {
    title: "Imports (single-file simulated)",
    filename: "main.js",
    code: `import { helper } from "./helper.js";

function main() {
  console.log(helper("Beta"));
}

main();`
  },

  robust: {
    title: "Robust Demo (imports + loops + arrays)",
    filename: "main.js",
    code: `// ===== Simulated imports (single-file Beta) =====
import utilsDefault, { clamp, formatName as fmt } from "./utils.js";
import * as math from "./math.js";

// ===== Constants + Arrays =====
const STUDENTS = [
  { id: 1, first: "Ada", last: "Lovelace", scores: [9, 10, 10] },
  { id: 2, first: "Alan", last: "Turing", scores: [8, 7, 9] },
  { id: 3, first: "Grace", last: "Hopper", scores: [10, 9, 10] }
];

const MAX_SCORE = 10;
const MIN_SCORE = 0;
const PASSING_AVG = 8.5;
const SCALE = [0, 2, 4, 6, 8, 10];

// ===== Helper Functions =====
function average(nums) {
  let sum = 0;
  for (const n of nums) sum += n;
  return nums.length ? sum / nums.length : 0;
}

function normalizeScores(scores) {
  // calls an imported function (clamp) — prune the import and watch usages go red
  return scores.map((s) => clamp(s, MIN_SCORE, MAX_SCORE));
}

function gradeStudent(student) {
  const norm = normalizeScores(student.scores);
  const avg = average(norm);

  // calls a namespace import (math.roundTo) — prune import and watch it go red
  const rounded = math.roundTo(avg, 1);

  const fullName = fmt(student.first + " " + student.last);
  return {
    id: student.id,
    name: fullName,
    avg: rounded,
    passed: rounded >= PASSING_AVG
  };
}

function buildReport(students) {
  const report = [];
  for (const s of students) {
    const row = gradeStudent(s); // prune gradeStudent() and this call should go red
    report.push(row);
  }
  return report;
}

function printReport(rows) {
  const header = "ID | Name | Avg | Status";
  console.log(header);
  console.log("-".repeat(header.length));

  for (const r of rows) {
    const status = r.passed ? "PASS" : "REVIEW";
    console.log(\`\${r.id} | \${r.name} | \${r.avg} | \${status}\`);
  }
}

// ===== Entry =====
function main() {
  const report = buildReport(STUDENTS);
  printReport(report);

  // uses default import name — prune default import and watch this go red too
  const note = utilsDefault("Done");
  console.log(note);

  // array + lookup
  const lastScale = SCALE[SCALE.length - 1];
  console.log("Scale max:", lastScale);
}

main();

// ===== (Optional) pretend module bodies — not used by analyzer, just present =====
// utils.js might export: default function utilsDefault(msg) { return "[UTIL] " + msg; }
// utils.js might export: function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
// math.js might export: function roundTo(n, d) { const p=10**d; return Math.round(n*p)/p; }`
  },

  maxSafe: {
  title: "Max Safe (deep chain + loops + imports)",
  filename: "main.js",
  code: `// ===== Simulated imports (single-file Beta) =====
import toolsDefault, { clamp, titleCase } from "./tools.js";
import * as math from "./math.js";

// ===== Constants =====
const MIN = 0;
const MAX = 100;
const PASS = 70;

const WEIGHTS = [0.2, 0.3, 0.5];
const COURSES = ["Theory", "Practice", "Creativity"];

const STUDENTS = [
  { id: 101, first: "Ada", last: "Lovelace", scores: [92, 88, 95] },
  { id: 102, first: "Alan", last: "Turing", scores: [65, 72, 69] },
  { id: 103, first: "Grace", last: "Hopper", scores: [99, 97, 100] },
  { id: 104, first: "Linus", last: "Torvalds", scores: [78, 81, 74] }
];

// ===== Small utilities =====
function sum(nums) {
  let s = 0;
  for (const n of nums) s += n;
  return s;
}

function average(nums) {
  return nums.length ? sum(nums) / nums.length : 0;
}

function normalize(nums) {
  // uses imported clamp (Identifier call) — pruning tools import should paint these red
  const out = [];
  for (const n of nums) out.push(clamp(n, MIN, MAX));
  return out;
}

function weightedScore(nums, weights) {
  let total = 0;
  for (let i = 0; i < nums.length; i++) {
    total += nums[i] * (weights[i] ?? 0);
  }
  return total;
}

function labelStatus(score) {
  return score >= PASS ? "PASS" : "REVIEW";
}

function formatStudentName(first, last) {
  // uses imported titleCase (Identifier call)
  const full = first + " " + last;
  return titleCase(full);
}

// ===== Core transformations =====
function buildRow(student) {
  const normalized = normalize(student.scores);
  const w = weightedScore(normalized, WEIGHTS);
  const avg = average(normalized);

  // NOTE: math.roundTo is a MemberExpression call; your analyzer won't add a call edge,
  // but the import-usage highlighter can still mark 'math' if the import is pruned.
  const roundedAvg = math.roundTo(avg, 1);

  return {
    id: student.id,
    name: formatStudentName(student.first, student.last),
    avg: roundedAvg,
    weighted: w,
    status: labelStatus(w)
  };
}

function buildReport(students) {
  const rows = [];
  for (const s of students) {
    const row = buildRow(s); // Identifier call → analyzer sees this edge
    rows.push(row);
  }
  return rows;
}

function computeClassStats(rows) {
  const avgs = [];
  const weights = [];

  for (const r of rows) {
    avgs.push(r.avg);
    weights.push(r.weighted);
  }

  return {
    classAvg: average(avgs),
    classWeightedAvg: average(weights),
    topWeighted: maxValue(weights),
    bottomWeighted: minValue(weights)
  };
}

function maxValue(nums) {
  let m = -Infinity;
  for (const n of nums) if (n > m) m = n;
  return m;
}

function minValue(nums) {
  let m = Infinity;
  for (const n of nums) if (n < m) m = n;
  return m;
}

function printReport(rows) {
  const header = "ID | Name | Avg | Weighted | Status";
  console.log(header);
  console.log("-".repeat(header.length));

  for (const r of rows) {
    console.log(\`\${r.id} | \${r.name} | \${r.avg} | \${r.weighted} | \${r.status}\`);
  }
}

function printStats(stats) {
  console.log("Class Avg:", stats.classAvg);
  console.log("Class Weighted Avg:", stats.classWeightedAvg);
  console.log("Top Weighted:", stats.topWeighted);
  console.log("Bottom Weighted:", stats.bottomWeighted);
}

// ===== Entry =====
function main() {
  const rows = buildReport(STUDENTS);
  printReport(rows);

  const stats = computeClassStats(rows);
  printStats(stats);

  // uses default import name — pruning tools import should paint this red too
  const footer = toolsDefault("Done generating report");
  console.log(footer);

  // keep some extra constants/arrays “alive” in code
  console.log("Courses:", COURSES.join(", "));
  console.log("Weight scale:", WEIGHTS.join(" / "));
}

main();

// ===== (Optional) pretend module bodies — not used by analyzer, just present =====
// tools.js might export: default function toolsDefault(msg){ return "[TOOLS] " + msg; }
// tools.js might export: function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }
// tools.js might export: function titleCase(s){ return s.split(" ").map(w=>w[0].toUpperCase()+w.slice(1)).join(" "); }
// math.js might export: function roundTo(n,d){ const p=10**d; return Math.round(n*p)/p; }`
}

};
