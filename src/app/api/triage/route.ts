import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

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

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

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
