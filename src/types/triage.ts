export type RiskRating = "RED" | "AMBER" | "GREEN";
export type Severity = "HIGH" | "MEDIUM" | "LOW";
export type HallucinationCheck = "PASSED" | "REVIEW_NEEDED";

export interface FinancialSnapshot {
  revenueCr: number;
  revenuePriorCr: number;
  ebitdaMarginPct: number;
  ebitdaMarginPriorPct: number;
  dscr: number;
  dscrPrior: number;
  dscrCovenantMin: number;
  debtEquity: number;
  interestCoverage: number;
  currentRatio: number;
  workingCapitalUtilizationPct: number;
  receivableDays: number;
  receivableDaysPrior: number;
  promoterPledgePct: number;
  promoterPledgePriorPct: number;
}

export interface Borrower {
  id: string;
  legalName: string;
  sector: string;
  headquarters: string;
  cin: string;
  relationshipVintage: string;
  facility: string;
  totalExposureCr: number;
  reviewDate: string;
  caseSeverity: RiskRating;
  caseLabel: string;
  financials: FinancialSnapshot;
  gstAndBanking: string[];
  governanceAndMarket: string[];
  narrative: string;
}

export interface TriggeredIndicator {
  category: string;
  signal: string;
  severity: Severity;
  evidenceCited: string;
}

export interface RbiaAuditMemo {
  immediateContainment: string[];
  fieldAuditChecklist: string[];
  creditCommitteeRecommendation: string;
}

export interface EvalMetrics {
  groundednessScore: number;
  hallucinationCheck: HallucinationCheck;
  reasoningTrace: string;
}

export interface TriageResult {
  overallRiskRating: RiskRating;
  ewsScore: number;
  executiveSummary: string;
  triggeredIndicators: TriggeredIndicator[];
  covenantBreaches: string[];
  rbiaAuditMemo: RbiaAuditMemo;
  evalMetrics: EvalMetrics;
  borrowerName: string;
  analyzedAt: string;
}
