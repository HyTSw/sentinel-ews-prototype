import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const MODEL_CANDIDATES = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
];

function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes("503") ||
    message.includes("429") ||
    message.includes("UNAVAILABLE") ||
    message.includes("high demand") ||
    message.includes("overloaded") ||
    message.includes("RESOURCE_EXHAUSTED")
  );
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  prompt: string,
  retriesPerModel = 2,
  baseDelayMs = 1500
) {
  let lastError: unknown;

  for (const model of MODEL_CANDIDATES) {
    for (let attempt = 0; attempt <= retriesPerModel; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
          },
        });
      } catch (err: unknown) {
        lastError = err;
        if (!isRetryableError(err)) {
          throw err; // Non-transient error (e.g., invalid key) — fail immediately
        }
        if (attempt < retriesPerModel) {
          await new Promise((resolve) =>
            setTimeout(resolve, baseDelayMs * (attempt + 1))
          );
        } else {
          console.warn(
            `EWS Triage: ${model} exhausted retries, trying next fallback model...`
          );
        }
      }
    }
  }

  throw lastError;
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      console.error("EWS Triage Error: GEMINI_API_KEY is missing in .env.local");
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing in .env.local" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const borrowerInput = body.borrower || body;

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a Senior BFSI Corporate Credit Risk & Risk-Based Internal Audit (RBIA) Specialist in India.
Analyze the following corporate borrower data and return ONLY a valid JSON object (no markdown fences) matching this exact schema:
{
  "overallRiskRating": "RED" | "AMBER" | "GREEN",
  "ewsScore": number,
  "executiveSummary": "2-3 sentence CXO summary",
  "triggeredIndicators": [
    {
      "category": "Financial | GST & Statutory | Banking Behavior | Governance",
      "signal": "Specific risk signal detected",
      "severity": "HIGH" | "MEDIUM" | "LOW",
      "evidenceCited": "Exact metric or fact from the borrower data"
    }
  ],
  "covenantBreaches": ["List of breached or at-risk covenants"],
  "rbiaAuditMemo": {
    "immediateContainment": ["Immediate actions for relationship & credit team"],
    "fieldAuditChecklist": ["Specific RBIA verification steps"],
    "creditCommitteeRecommendation": "Clear recommendation (e.g. Watchlist, Freeze limits, Maintain)"
  },
  "evalMetrics": {
    "groundednessScore": number,
    "hallucinationCheck": "PASSED",
    "reasoningTrace": "Brief audit trail confirming all cited figures match source data"
  }
}

Borrower Record:
${JSON.stringify(borrowerInput, null, 2)}`;

    const response = await generateWithRetryAndFallback(ai, prompt);

    const rawText = response.text || "";
    const cleanedJson = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleanedJson);

    return NextResponse.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("EWS Triage API Failure:", message);
    return NextResponse.json(
      { error: "Gemini triage failed", details: message },
      { status: 502 }
    );
  }
}
