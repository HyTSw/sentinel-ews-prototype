import type { TriageResult } from "@/types/triage";

export function formatAuditMemo(result: TriageResult): string {
  const indicators =
    result.triggeredIndicators.length === 0
      ? "- None cited from the source record."
      : result.triggeredIndicators
          .map(
            (item, index) =>
              `${index + 1}. [${item.severity}] ${item.category} — ${item.signal}\n   Evidence: ${item.evidenceCited}`,
          )
          .join("\n");

  const breaches =
    result.covenantBreaches.length === 0
      ? "- None identified from the source record."
      : result.covenantBreaches.map((item) => `- ${item}`).join("\n");

  const containment = result.rbiaAuditMemo.immediateContainment
    .map((item, index) => `${index + 1}. ${item}`)
    .join("\n");

  const checklist = result.rbiaAuditMemo.fieldAuditChecklist
    .map((item) => `- [ ] ${item}`)
    .join("\n");

  return [
    `# SentinelEWS — RBIA Audit & Credit Committee Memo`,
    ``,
    `Borrower: ${result.borrowerName}`,
    `Overall risk rating: ${result.overallRiskRating}`,
    `EWS score: ${result.ewsScore} / 100 (100 = highest distress)`,
    `Analyzed at: ${result.analyzedAt}`,
    ``,
    `## Executive summary`,
    result.executiveSummary,
    ``,
    `## Early-warning indicators`,
    indicators,
    ``,
    `## Covenant breaches`,
    breaches,
    ``,
    `## Immediate containment`,
    containment || "- None specified.",
    ``,
    `## Field audit verification checklist`,
    checklist || "- None specified.",
    ``,
    `## Credit Committee recommendation`,
    result.rbiaAuditMemo.creditCommitteeRecommendation,
    ``,
    `## AI governance & eval scorecard`,
    `- Groundedness score: ${result.evalMetrics.groundednessScore} / 100`,
    `- Hallucination check: ${result.evalMetrics.hallucinationCheck}`,
    `- Reasoning trace: ${result.evalMetrics.reasoningTrace}`,
    ``,
    `---`,
    `SentinelEWS enterprise prototype. This memo prepares a credit-committee discussion. It is not a sanctioned credit decision.`,
    ``,
  ].join("\n");
}
export function memoFileName(borrowerName?: string): string {
  const safeName = (borrowerName || "Borrower").trim();
  const slug = safeName
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 60);
  return `SentinelEWS_${slug || "Borrower"}_RBIA_Audit.md`;
}
