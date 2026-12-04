import { auditPrices } from "./audit.mjs";

const form = document.querySelector("#audit");
const status = document.querySelector("#status");
const report = document.querySelector("#report");
const download = document.querySelector("#download");
const input = name => form.elements.namedItem(name);
let cleanCsv = "";
const sampleBaseline = "sku,name,price_rub,stock\nA-101,USB-C cable,300,12\nA-102,HDMI adapter,1290,0";

async function readSample() {
  const response = await fetch("./sample.csv");
  if (!response.ok) throw new Error("The sample file could not be loaded.");
  return response.text();
}

document.querySelector("#sample").addEventListener("click", async () => {
  try {
    input("incoming").value = await readSample();
    input("baseline").value = sampleBaseline;
    form.requestSubmit();
  } catch (error) {
    status.textContent = error.message;
  }
});

form.addEventListener("submit", event => {
  event.preventDefault();
  report.replaceChildren();
  download.hidden = true;
  try {
    const result = auditPrices({
      incoming: input("incoming").value, baseline: input("baseline").value,
      thresholdPercent: Number(input("threshold").value),
    });
    status.textContent = `${result.ready} of ${result.total} records ready · ${result.issues.length} invalid · ${result.changes.length} held for price review`;
    const rows = [
      ...result.issues.map(issue => [issue.sku || "Missing SKU", `Record ${issue.record}`, issue.reasons.join(", ")]),
      ...result.changes.map(change => [change.sku, "Price review",
        `RUB ${change.previousRub} → ${change.currentRub} (${change.percent === null ? "previous price was zero" : change.percent.toFixed(1) + "%"})`]),
    ];
    if (rows.length) {
      const table = document.createElement("table");
      const header = table.createTHead().insertRow();
      for (const label of ["SKU", "Status", "Details"]) {
        const cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = label;
        header.append(cell);
      }
      const body = table.createTBody();
      for (const fields of rows) {
        const row = body.insertRow();
        for (const field of fields) row.insertCell().textContent = field;
      }
      report.append(table);
    }
    cleanCsv = result.csv;
    download.hidden = !result.ready;
  } catch (error) {
    status.textContent = error.message;
  }
});

download.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([cleanCsv], {type: "text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "clean-catalog.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

try {
  const { boot } = await import("./runtime/index.js");
  await boot("#agent-app", {
    originUrl: new URL("./", import.meta.url).href,
    sandboxWorkerUrl: new URL("./runtime/sandbox-worker.js", import.meta.url).href,
  });
  const chatSample = document.querySelector("#sample-chat");
  const chatInput = document.querySelector("#ns-input");
  chatSample.disabled = false;
  chatSample.addEventListener("click", async () => {
    try {
      const incoming = await readSample();
      chatInput.value = [
        "Audit the new supplier CSV against the baseline. Use a 20% price alert threshold.",
        "New supplier CSV:", incoming.trim(),
        "Baseline CSV:", sampleBaseline,
      ].join("\n");
      chatInput.focus();
    } catch (error) {
      document.querySelector("#agent-status").textContent = error.message;
    }
  });
  document.querySelector("#agent-status").textContent =
    "Use sample data in chat. The direct CSV form above processes files in this tab.";
} catch (error) {
  document.querySelector("#agent-status").textContent = "The agent runtime could not load.";
  console.error(error);
}
