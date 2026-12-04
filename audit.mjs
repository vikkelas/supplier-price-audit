function parseCsv(source) {
  const csv = source.replace(/^\uFEFF/, "");
  const delimiter = csv.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  const rows = [];
  let row = [];
  let value = "";
  let state = "start";
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (state === "quoted") {
      if (char === '"' && csv[i + 1] === '"') {
        value += '"';
        i++;
      } else if (char === '"') {
        state = "closed";
      } else {
        value += char;
      }
    } else if (char === delimiter || char === "\n" || char === "\r") {
      row.push(value.trim());
      value = "";
      state = "start";
      if (char !== delimiter) {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (char === "\r" && csv[i + 1] === "\n") i++;
      }
    } else if (char === '"' && state === "start") {
      state = "quoted";
    } else {
      if (char === '"' || state === "closed") throw new Error("Unexpected text around a quoted CSV field.");
      value += char;
      state = "field";
    }
  }
  if (state === "quoted") throw new Error("A CSV field has an unclosed quote.");
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function readCatalog(csv) {
  const [header, ...records] = parseCsv(csv);
  const fields = ["sku", "name", "price_rub", "stock"];
  if (!header || header.length !== fields.length || !fields.every(field => header.includes(field))) {
    throw new Error("CSV must contain exactly the columns sku, name, price_rub, stock.");
  }
  const clean = new Map();
  const issues = [];
  const columns = fields.map(field => header.indexOf(field));
  records.forEach((row, index) => {
    const [sku, name, price, stock] = columns.map(column => row[column] ?? "");
    const decimal = price.replace(",", ".");
    const cents = Math.round(Number(decimal) * 100);
    const quantity = Number(stock);
    const reasons = [];
    if (row.length !== fields.length) reasons.push("wrong column count");
    if (!sku) reasons.push("missing SKU");
    if (!name) reasons.push("missing name");
    if (!/^\d+(?:\.\d{1,2})?$/.test(decimal) || !Number.isSafeInteger(cents)) reasons.push("invalid price");
    if (!/^\d+$/.test(stock) || !Number.isSafeInteger(quantity)) reasons.push("invalid stock");
    if (clean.has(sku)) reasons.push("duplicate SKU");
    if (reasons.length) issues.push({record: index + 2, sku, reasons});
    else clean.set(sku, {sku, name, cents, stock: quantity});
  });
  return {clean, issues, total: records.length};
}

function csvCell(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export function auditPrices({incoming, baseline = "", thresholdPercent = 20}) {
  if (typeof incoming !== "string" || typeof baseline !== "string" ||
      incoming.length > 200000 || baseline.length > 200000) {
    throw new Error("Supply CSV text of at most 200,000 characters per file.");
  }
  if (!Number.isFinite(thresholdPercent) || thresholdPercent <= 0 || thresholdPercent > 100) {
    throw new Error("Use a percentage greater than 0 and no greater than 100.");
  }
  const current = readCatalog(incoming);
  const previous = baseline.trim() ? readCatalog(baseline) : null;
  if (previous?.issues.length) throw new Error("Fix invalid or duplicate rows in the baseline first.");
  const changes = [];
  for (const [sku, row] of current.clean) {
    const old = previous?.clean.get(sku);
    if (!old || old.cents === row.cents) continue;
    const percent = old.cents === 0 ? null : 100 * (row.cents - old.cents) / old.cents;
    if (percent === null || Math.abs(percent) >= thresholdPercent) {
      changes.push({sku, previousRub: old.cents / 100, currentRub: row.cents / 100, percent});
    }
  }
  const held = new Set(changes.map(change => change.sku));
  const ready = [...current.clean.values()].filter(row => !held.has(row.sku));
  const csv = ["sku,name,price_rub,stock", ...ready.map(row =>
    [row.sku, row.name, (row.cents / 100).toFixed(2), row.stock].map(csvCell).join(","))].join("\r\n");
  return {total: current.total, ready: ready.length, issues: current.issues, changes, csv};
}
