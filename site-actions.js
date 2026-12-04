import { auditPrices } from "./audit.mjs";

export function registerActions(actions) {
  actions.register({
    name: "audit_supplier_prices",
    description: "Audit supplier CSV text for invalid records, duplicates and material price changes. Only summarize verified findings from this action.",
    effect: "read",
    inputSchema: {
      type: "object",
      required: ["incoming"],
      additionalProperties: false,
      properties: {
        incoming: {type: "string", maxLength: 200000},
        baseline: {type: "string", maxLength: 200000},
        thresholdPercent: {type: "number", minimum: 0.1, maximum: 100},
      },
    },
    execute(args) {
      const {csv, ...report} = auditPrices(args);
      return {...report, issues: report.issues.slice(0, 20), changes: report.changes.slice(0, 20),
        issueCount: report.issues.length, changeCount: report.changes.length};
    },
  });
}
