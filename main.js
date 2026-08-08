import { runFullPoc, runLoadWindowChain } from "./lib/poc.js";

const consoleEl = document.getElementById("console");
const uaEl = document.getElementById("ua");

function line(msg, cls = "") {
  const span = document.createElement("div");
  span.className = cls;
  span.textContent = msg;
  consoleEl.appendChild(span);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function renderLog(entries) {
  for (const e of entries) {
    const cls =
      e.level === "pass"
        ? "pass"
        : e.level === "fail"
          ? "fail"
          : e.level === "signal" || e.level === "hit"
            ? "hit"
            : e.level === "warn"
              ? "warn"
              : "dim";
    const prefix =
      e.level === "pass" ? "[PASS] " : e.level === "fail" ? "[FAIL] " : e.level === "hit" ? "[LEAK] " : e.level === "signal" ? "[SIGNAL] " : "[*] ";
    line(prefix + e.msg, cls);
  }
}

async function run(fn) {
  document.querySelectorAll("button").forEach((b) => {
    b.disabled = true;
  });
  consoleEl.textContent = "";

  try {
    const out = await fn();
    if (out.sections) {
      line("=== Full POC ===", "dim");
      for (const sec of out.sections) {
        line(`--- ${sec.name} ---`, "dim");
        renderLog(sec.result.log || []);
      }
      line("--- Summary ---", "dim");
      line(`load-window dangling: ${out.summary.entryA ? "YES" : "no"}`, out.summary.entryA ? "hit" : "dim");
      line(`pending-delete entry: ${out.summary.entryB ? "YES" : "no"}`, out.summary.entryB ? "pass" : "dim");
      line(`stage3 write gate: ${out.summary.stage3A || out.summary.stage3B ? "PASS" : "FAIL"}`, "pass");
      line(`read8 / RC13 leak: ${out.summary.readOk ? "HIT" : "blocked"}`, out.summary.readOk ? "hit" : "warn");
      if (!out.summary.readOk) {
        line("[*] Next for contributors: native overlap → fake MutableStyleProperties (Ghidra offsets + propbag reclaim)", "dim");
      }
    } else {
      renderLog(out.log || []);
      if (out.snap) line("[*] snap: " + JSON.stringify(out.snap).slice(0, 100) + "...", "dim");
    }
    line("=== Done ===", "dim");
  } catch (e) {
    line("[FAIL] " + e.message, "fail");
  }

  document.querySelectorAll("button").forEach((b) => {
    b.disabled = false;
  });
}

uaEl.textContent = navigator.userAgent;

document.getElementById("run-full").addEventListener("click", () => run(runFullPoc));
document.getElementById("run-load").addEventListener("click", () => run(() => runLoadWindowChain("nested-delete-mid")));

line("Ready — use fresh tab on PS4 if heap feels tight.", "dim");
