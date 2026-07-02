import { GoogleGenAI } from "@google/genai";
import { Complaint, ComplaintInput, Category, Severity } from "./types";

const CATEGORY_DEPARTMENTS: Record<Category, string> = {
  Water: "Water Supply & Drainage Department",
  Roads: "Roads and Public Works Department",
  Electricity: "Electricity & Street Lighting Department",
  Waste: "Solid Waste Management Department",
  Health: "Public Health Department",
  Safety: "Public Safety Response Cell",
  Other: "Municipal Grievance Cell"
};

const keywordRules: Array<{ category: Category; words: string[] }> = [
  { category: "Water", words: ["water", "drain", "sewer", "flood", "leak", "pipe", "overflow"] },
  { category: "Roads", words: ["road", "pothole", "footpath", "traffic", "signal", "bridge", "street"] },
  { category: "Electricity", words: ["light", "lamp", "electric", "wire", "power", "pole"] },
  { category: "Waste", words: ["garbage", "trash", "waste", "bin", "dump", "smell"] },
  { category: "Health", words: ["mosquito", "disease", "hospital", "toxic", "health", "sanitation"] },
  { category: "Safety", words: ["fire", "danger", "accident", "collapse", "unsafe", "crime"] }
];

function cleanText(input: string) {
  return input.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function scoreSeverity(text: string): Severity {
  const critical = ["fire", "collapse", "electrocution", "sewage", "injury", "danger", "flood", "main road", "school"];
  const high = ["blocked", "overflow", "open drain", "pothole", "wire", "mosquito", "leak"];
  const normalized = cleanText(text);
  if (critical.some((word) => normalized.includes(word))) return "Critical";
  if (high.some((word) => normalized.includes(word))) return "High";
  if (normalized.length > 120) return "Medium";
  return "Low";
}

function pickCategory(text: string): Category {
  const normalized = cleanText(text);
  const hit = keywordRules
    .map((rule) => ({ category: rule.category, score: rule.words.filter((word) => normalized.includes(word)).length }))
    .sort((a, b) => b.score - a.score)[0];
  return hit?.score ? hit.category : "Other";
}

function priorityFor(severity: Severity, duplicate: boolean, spamRisk: Complaint["spamRisk"]) {
  const base = { Low: 20, Medium: 45, High: 72, Critical: 94 }[severity];
  return Math.max(5, Math.min(100, base - (duplicate ? 20 : 0) - (spamRisk === "High" ? 35 : spamRisk === "Medium" ? 15 : 0)));
}

export function findDuplicate(input: ComplaintInput, complaints: Complaint[]) {
  const normalizedTitle = cleanText(`${input.title} ${input.location}`);
  return complaints.find((item) => {
    const sameArea = Math.abs(item.lat - Number(input.lat || 0)) < 0.008 && Math.abs(item.lng - Number(input.lng || 0)) < 0.008;
    const overlap = cleanText(`${item.title} ${item.location}`).split(" ").filter((word) => word.length > 3 && normalizedTitle.includes(word)).length;
    return sameArea && overlap >= 2 && item.status !== "Resolved";
  });
}

async function geminiClassify(input: ComplaintInput) {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key) return null;
  const ai = new GoogleGenAI({ apiKey: key });
  const prompt = `Classify this municipal complaint. Return only JSON with category, severity, spamRisk, evidenceVerdict. Categories: Water, Roads, Electricity, Waste, Health, Safety, Other. Severities: Low, Medium, High, Critical. Complaint: ${JSON.stringify(input)}`;
  const result = await ai.models.generateContent({ model: "gemini-2.5-flash", contents: prompt });
  const text = result.text?.replace(/```json|```/g, "").trim();
  if (!text) return null;
  return JSON.parse(text) as Pick<Complaint, "category" | "severity" | "spamRisk" | "evidenceVerdict">;
}

export async function analyzeComplaint(input: ComplaintInput, complaints: Complaint[]) {
  const text = `${input.title} ${input.description} ${input.location}`;
  const duplicate = findDuplicate(input, complaints);
  let aiResult: Pick<Complaint, "category" | "severity" | "spamRisk" | "evidenceVerdict"> | null = null;
  try {
    aiResult = await geminiClassify(input);
  } catch {
    aiResult = null;
  }
  const category = aiResult?.category || pickCategory(text);
  const severity = aiResult?.severity || scoreSeverity(text);
  const spamRisk = aiResult?.spamRisk || (input.description.length < 18 ? "Medium" : "Low");
  return {
    category,
    severity,
    department: CATEGORY_DEPARTMENTS[category],
    duplicateOf: duplicate?.id,
    spamRisk,
    evidenceVerdict: aiResult?.evidenceVerdict || (input.photoUrl ? "Photo received; Gemini vision can validate it when API key is configured." : "No photo attached; route based on citizen text and location."),
    priorityScore: priorityFor(severity, Boolean(duplicate), spamRisk)
  };
}

export function summarizeForQuestion(question: string, complaints: Complaint[]) {
  const lower = question.toLowerCase();
  const open = complaints.filter((item) => item.status !== "Resolved");
  const critical = complaints.filter((item) => item.severity === "Critical");
  const categoryCounts = complaints.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {});
  const topCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0];
  if (lower.includes("critical") || lower.includes("urgent")) {
    return critical.length ? `There are ${critical.length} critical complaints. Highest priority: ${critical[0].id} — ${critical[0].title} at ${critical[0].location}.` : "No critical complaints are currently logged.";
  }
  if (lower.includes("category") || lower.includes("most")) {
    return topCategory ? `${topCategory[0]} has the highest load with ${topCategory[1]} complaint(s).` : "No complaints available yet.";
  }
  if (lower.includes("open") || lower.includes("pending")) {
    return `${open.length} complaint(s) are still open or in progress out of ${complaints.length}.`;
  }
  return `CitizenCare currently has ${complaints.length} complaints, ${open.length} unresolved, and ${critical.length} critical. Top category: ${topCategory?.[0] || "none"}.`;
}
