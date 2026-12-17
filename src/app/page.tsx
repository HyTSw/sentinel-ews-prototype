"use client";

import { borrowers, formatBorrowerRecord } from "@/data/borrowers";
import { formatAuditMemo, memoFileName } from "@/lib/memo";
import { ratingStyle, severityBadge, severityStyle } from "@/lib/risk-style";
import type { Borrower, RiskRating, TriageResult } from "@/types/triage";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  Download,
  FileJson,
  Landmark,
  Loader2,
  Scale,
  Shield,
  ShieldCheck,
  Siren,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

type Step = 1 | 2 | 3;
type Selection = string | "custom";

const STEPS: { id: Step; title: string; caption: string }[] = [
  {
    id: 1,
    title: "Portfolio Risk Ingestion",
    caption: "Select a file or paste a credit note",
  },
  {
    id: 2,
    title: "AI EWS Triage & Covenant Analysis",
    caption: "Rating, triggers, and cited evidence",
  },
  {
    id: 3,
    title: "RBIA Audit & Credit Committee Memo + Evals",
    caption: "Action plan and groundedness scorecard",
  },
];

const LOADING_PHASES = [
  "Reading the borrower file",
  "Testing covenant arithmetic against the record",
  "Drafting containment steps and the field checklist",
  "Scoring groundedness and the hallucination check",
];

const CUSTOM_PLACEHOLDER = `{
  "legalName": "Example Steel Pvt Ltd",
  "revenueCr": 240,
  "dscr": 1.05,
  "dscrCovenantMin": 1.25,
  "notes": "GST-3B for August filed 20 days late. One cheque bounce of ₹35 lakh, since cleared."
}`;

function inrCr(value: number) {
  return `₹${value.toLocaleString("en-IN")} Cr`;
}

function RatingBadge({ rating, label }: { rating: RiskRating; label?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide ${ratingStyle[rating].badge}`}
    >
      {rating}
      {label ? <span className="ml-1.5 font-medium opacity-90">{label}</span> : null}
    </span>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-sm font-semibold text-slate-900">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-slate-500">{hint}</div> : null}
    </div>
  );
}

function ScoreGauge({ score, rating }: { score: number; rating: RiskRating }) {
  const turn = Math.max(0, Math.min(100, score)) * 3.6;
  const color = ratingStyle[rating].arc;
  return (
    <div
      className="grid h-40 w-40 place-items-center rounded-full"
      style={{ background: `conic-gradient(${color} ${turn}deg, #e2e8f0 0deg)` }}
      aria-label={`EWS score ${score} out of 100`}
    >
      <div className="grid h-[7.6rem] w-[7.6rem] place-items-center rounded-full bg-white shadow-inner">
        <div className="text-center">
          <div className="text-4xl font-semibold tabular-nums tracking-tight text-slate-950">
            {score}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            EWS / 100
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [step, setStep] = useState<Step>(1);
  const [selection, setSelection] = useState<Selection>(borrowers[0].id);
  const [customText, setCustomText] = useState("");
  const [customName, setCustomName] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TriageResult | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedBorrower: Borrower | undefined =
    selection === "custom" ? undefined : borrowers.find((item) => item.id === selection);

  const activeName = useMemo(() => {
    if (selection === "custom") {
      return customName.trim() || "Custom borrower";
    }
    return selectedBorrower?.legalName ?? "Borrower";
  }, [customName, selectedBorrower, selection]);

  useEffect(() => {
    if (!loading) {
      setPhase(0);
      return;
    }
    const timer = window.setInterval(() => {
      setPhase((current) => (current + 1) % LOADING_PHASES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [loading]);

  async function runTriage() {
    const record =
      selection === "custom" ? customText.trim() : selectedBorrower ? formatBorrowerRecord(selectedBorrower) : "";
    if (record.length < 40) {
      setError("Add a borrower file, or paste credit notes of at least a few lines.");
      setStep(1);
      return;
    }

    setLoading(true);
    setError(null);
    setCopied(false);

    try {
      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ borrowerName: activeName, record }),
      });
      const payload = (await response.json()) as TriageResult | { error?: string };
      if (!response.ok || !("overallRiskRating" in payload)) {
        const message =
          "error" in payload && payload.error
            ? payload.error
            : "The triage request failed.";
        throw new Error(message);
      }
      setResult(payload);
      setStep(2);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The triage request failed.");
      setStep(1);
    } finally {
      setLoading(false);
    }
  }

  async function copyMemo() {
    if (!result) return;
    await navigator.clipboard.writeText(formatAuditMemo(result));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function downloadMemo() {
    if (!result) return;
    const blob = new Blob([formatAuditMemo(result)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = memoFileName(result.borrowerName);
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-full">
      <header className="border-b border-[#071526] bg-[#0B1F3A] text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15">
              <Shield className="h-5 w-5 text-emerald-300" aria-hidden />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-snug tracking-tight sm:text-lg">
                SentinelEWS | AI Corporate Credit & RBIA Triage Platform
              </h1>
              <p className="mt-1.5 inline-flex rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-medium text-emerald-100 ring-1 ring-emerald-300/30">
                Enterprise BFSI Prototype • Powered by Gemini
              </p>
            </div>
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-300">
            Synthetic portfolio · Confidential
          </p>
        </div>
      </header>

      <nav className="border-b border-slate-200 bg-white" aria-label="Workflow">
        <ol className="mx-auto grid max-w-7xl gap-px bg-slate-200 md:grid-cols-3">
          {STEPS.map((item) => {
            const locked = item.id > 1 && !result;
            const active = step === item.id;
            return (
              <li key={item.id} className="bg-white">
                <button
                  type="button"
                  disabled={locked || loading}
                  onClick={() => setStep(item.id)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 sm:px-6 ${
                    active ? "bg-slate-50" : "hover:bg-slate-50"
                  }`}
                  aria-current={active ? "step" : undefined}
                >
                  <span
                    className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                      active
                        ? "bg-[#0B1F3A] text-white"
                        : result && item.id < step
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.id}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">{item.title}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{item.caption}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>{error}</p>
          </div>
        ) : null}

        {loading ? (
          <section className="mb-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-[#0B1F3A]" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Running AI EWS triage and RBIA analysis
                </p>
                <p className="text-sm text-slate-600" aria-live="polite">
                  {LOADING_PHASES[phase]}…
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {step === 1 ? (
          <section className="space-y-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">Portfolio risk ingestion</h2>
                <p className="text-sm text-slate-600">
                  Four synthetic Indian corporate files. Case colours are the portfolio labels, not the model output.
                </p>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {borrowers.map((borrower) => {
                const selected = selection === borrower.id;
                const ratios = borrower.financials;
                return (
                  <button
                    key={borrower.id}
                    type="button"
                    onClick={() => setSelection(borrower.id)}
                    className={`rounded-xl border bg-white p-4 text-left shadow-sm transition ${
                      selected
                        ? "border-[#0B1F3A] ring-2 ring-[#0B1F3A]"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Building2 className="h-4 w-4 text-slate-400" aria-hidden />
                      <RatingBadge rating={borrower.caseSeverity} />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold leading-snug text-slate-950">
                      {borrower.legalName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">{borrower.caseLabel}</p>
                    <dl className="mt-3 space-y-1 text-xs text-slate-600">
                      <div className="flex justify-between gap-3">
                        <dt>Revenue</dt>
                        <dd className="font-medium text-slate-900">{inrCr(ratios.revenueCr)}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>DSCR</dt>
                        <dd className="font-medium text-slate-900">
                          {ratios.dscr.toFixed(2)}x
                          <span className="font-normal text-slate-500">
                            {" "}
                            / {ratios.dscrCovenantMin.toFixed(2)}x
                          </span>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>Exposure</dt>
                        <dd className="font-medium text-slate-900">{inrCr(borrower.totalExposureCr)}</dd>
                      </div>
                    </dl>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSelection("custom")}
              className={`flex w-full items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left shadow-sm ${
                selection === "custom"
                  ? "border-[#0B1F3A] ring-2 ring-[#0B1F3A]"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <FileJson className="h-4 w-4 text-slate-500" aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-slate-950">Custom borrower input</span>
                <span className="block text-xs text-slate-500">
                  Paste JSON or free-text credit notes. The model may cite only what you paste.
                </span>
              </span>
            </button>

            {selectedBorrower ? (
              <BorrowerDossier borrower={selectedBorrower} />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <label htmlFor="custom-name" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Borrower name
                </label>
                <input
                  id="custom-name"
                  value={customName}
                  onChange={(event) => setCustomName(event.target.value)}
                  placeholder="Legal name for the memo header"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-[#0B1F3A] focus:ring-2"
                />
                <label htmlFor="custom-record" className="mt-4 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Credit file, JSON, or notes
                </label>
                <textarea
                  id="custom-record"
                  value={customText}
                  onChange={(event) => setCustomText(event.target.value)}
                  placeholder={CUSTOM_PLACEHOLDER}
                  rows={12}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs leading-relaxed outline-none ring-[#0B1F3A] focus:ring-2"
                />
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                Analysis uses Gemini on the server. The API key stays in the environment and is not sent to the browser.
              </p>
              <button
                type="button"
                onClick={runTriage}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#132c4e] disabled:cursor-wait disabled:opacity-70"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Scale className="h-4 w-4" aria-hidden />}
                Run AI EWS Triage & RBIA Analysis
              </button>
            </div>
          </section>
        ) : null}

        {step === 2 && result ? <TriagePanel result={result} onOpenMemo={() => setStep(3)} /> : null}

        {step === 3 && result ? (
          <AuditPanel
            result={result}
            copied={copied}
            onCopy={copyMemo}
            onDownload={downloadMemo}
          />
        ) : null}

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
          SentinelEWS is an enterprise prototype for credit-committee preparation. Ratings and memos are model output grounded in the file you submit. They are not a sanctioned credit decision, a rating-agency opinion, or regulatory capital.
        </footer>
      </main>
    </div>
  );
}

function BorrowerDossier({ borrower }: { borrower: Borrower }) {
  const ratios = borrower.financials;
  const dscrBreach = ratios.dscr < ratios.dscrCovenantMin;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Source file</p>
            <h3 className="mt-1 text-lg font-semibold text-slate-950">{borrower.legalName}</h3>
            <p className="mt-1 text-sm text-slate-600">
              {borrower.sector} · {borrower.headquarters}
            </p>
          </div>
          <RatingBadge rating={borrower.caseSeverity} label={borrower.caseLabel} />
        </div>
        <dl className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">CIN</dt>
            <dd className="font-medium text-slate-800">{borrower.cin}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Review date</dt>
            <dd className="font-medium text-slate-800">{borrower.reviewDate}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase tracking-wide text-slate-400">Facilities</dt>
            <dd className="font-medium text-slate-800">{borrower.facility}</dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h4 className="text-sm font-semibold text-slate-950">Financial ratios</h4>
          <div className="mt-3 grid gap-2">
            <Metric label="Revenue" value={inrCr(ratios.revenueCr)} hint={`Prior year ${inrCr(ratios.revenuePriorCr)}`} />
            <Metric
              label="EBITDA margin"
              value={`${ratios.ebitdaMarginPct}%`}
              hint={`Prior year ${ratios.ebitdaMarginPriorPct}%`}
            />
            <Metric
              label="DSCR"
              value={`${ratios.dscr.toFixed(2)}x`}
              hint={`Prior ${ratios.dscrPrior.toFixed(2)}x · covenant min ${ratios.dscrCovenantMin.toFixed(2)}x${dscrBreach ? " · below covenant" : " · inside covenant"}`}
            />
            <Metric label="Debt / equity" value={`${ratios.debtEquity.toFixed(2)}x`} />
            <Metric label="Interest coverage" value={`${ratios.interestCoverage.toFixed(2)}x`} />
            <Metric label="Current ratio" value={`${ratios.currentRatio.toFixed(2)}x`} />
            <Metric label="WC utilization" value={`${ratios.workingCapitalUtilizationPct}%`} />
            <Metric
              label="Receivable days"
              value={`${ratios.receivableDays}`}
              hint={`Prior year ${ratios.receivableDaysPrior}`}
            />
            <Metric
              label="Promoter pledge"
              value={`${ratios.promoterPledgePct}%`}
              hint={`Prior ${ratios.promoterPledgePriorPct}%`}
            />
          </div>
        </article>

        <SignalCard title="GST and banking behaviour" items={borrower.gstAndBanking} />
        <SignalCard title="Governance and market signals" items={borrower.governanceAndMarket} />
      </div>

      <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 shadow-sm">
        {borrower.narrative}
      </p>
    </div>
  );
}

function SignalCard({ title, items }: { title: string; items: string[] }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h4 className="text-sm font-semibold text-slate-950">{title}</h4>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="border-l-2 border-slate-200 pl-3 text-sm leading-relaxed text-slate-700">
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}

function TriagePanel({ result, onOpenMemo }: { result: TriageResult; onOpenMemo: () => void }) {
  const tone = ratingStyle[result.overallRiskRating];
  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
          <ScoreGauge score={result.ewsScore} rating={result.overallRiskRating} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <RatingBadge rating={result.overallRiskRating} label={tone.label} />
              <span className="text-xs text-slate-500">
                {result.borrowerName} · {new Date(result.analyzedAt).toLocaleString("en-IN")}
              </span>
            </div>
            <h2 className="mt-3 text-lg font-semibold text-slate-950">Executive summary</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{result.executiveSummary}</p>
            <p className="mt-3 text-xs text-slate-500">
              Score scale: 0 is healthiest and 100 is highest distress. The colour follows the model rating.
            </p>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-950">Early-warning triggers</h3>
        {result.triggeredIndicators.length === 0 ? (
          <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            No early-warning trigger was cited from this file.
          </p>
        ) : (
          <div className="mt-2 grid gap-3 lg:grid-cols-2">
            {result.triggeredIndicators.map((item) => (
              <article
                key={`${item.category}-${item.signal}`}
                className={`rounded-xl border border-slate-200 border-l-4 p-4 shadow-sm ${severityStyle[item.severity]}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {item.category}
                  </p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${severityBadge[item.severity]}`}>
                    {item.severity}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-semibold text-slate-950">{item.signal}</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  <span className="font-medium text-slate-900">Evidence. </span>
                  {item.evidenceCited}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-950">Covenant breaches</h3>
        {result.covenantBreaches.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No covenant breach was identified from the source record.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {result.covenantBreaches.map((breach) => (
              <li key={breach} className="flex gap-2 text-sm text-slate-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9F1239]" aria-hidden />
                <span>{breach}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenMemo}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
      >
        Open RBIA memo and eval scorecard
      </button>
    </section>
  );
}

function AuditPanel({
  result,
  copied,
  onCopy,
  onDownload,
}: {
  result: TriageResult;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
}) {
  const memo = result.rbiaAuditMemo;
  const evals = result.evalMetrics;
  const passed = evals.hallucinationCheck === "PASSED";

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-950">RBIA audit and Credit Committee memo</h2>
          <p className="mt-1 text-sm text-slate-600">
            {result.borrowerName} · {result.overallRiskRating} · EWS {result.ewsScore}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          >
            {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> : <ClipboardCopy className="h-4 w-4" aria-hidden />}
            {copied ? "Copied" : "Copy Memo"}
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-3 py-2 text-sm font-semibold text-white hover:bg-[#132c4e]"
          >
            <Download className="h-4 w-4" aria-hidden />
            Download Audit Report (.txt/.md)
          </button>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <MemoBlock
          icon={<Siren className="h-4 w-4 text-[#9F1239]" aria-hidden />}
          title="Immediate containment"
          items={memo.immediateContainment}
        />
        <MemoBlock
          icon={<ClipboardCheck className="h-4 w-4 text-[#0B1F3A]" aria-hidden />}
          title="Field audit verification checklist"
          items={memo.fieldAuditChecklist}
        />
      </div>

      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Landmark className="h-4 w-4 text-[#0B1F3A]" aria-hidden />
          <h3 className="text-sm font-semibold text-slate-950">Credit Committee recommendation</h3>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{memo.creditCommitteeRecommendation}</p>
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden />
          <h3 className="text-sm font-semibold text-slate-950">AI Governance & Eval Scorecard</h3>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-[180px_1fr]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Groundedness score</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-950">
              {evals.groundednessScore}
              <span className="text-base font-medium text-slate-400"> / 100</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${evals.groundednessScore}%` }}
              />
            </div>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Hallucination check
            </p>
            <p
              className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                passed ? "bg-emerald-600 text-white" : "bg-amber-500 text-amber-950"
              }`}
            >
              {evals.hallucinationCheck}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Reasoning trace</p>
            <p className="mt-2 rounded-lg bg-slate-50 px-3 py-3 font-mono text-xs leading-relaxed text-slate-800">
              {evals.reasoningTrace}
            </p>
          </div>
        </div>
      </article>
    </section>
  );
}

function MemoBlock({
  icon,
  title,
  items,
}: {
  icon: ReactNode;
  title: string;
  items: string[];
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="text-sm font-semibold text-slate-950">{title}</h3>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">None specified.</p>
      ) : (
        <ol className="mt-3 list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-700">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      )}
    </article>
  );
}
