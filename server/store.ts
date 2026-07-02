import fs from "node:fs/promises";
import path from "node:path";
import { Complaint, Status } from "./types";

const DATA_DIR = path.resolve("data");
const DATA_FILE = path.join(DATA_DIR, "complaints.json");

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, "[]", "utf8");
  }
}

export async function readComplaints(): Promise<Complaint[]> {
  await ensureStore();
  const raw = await fs.readFile(DATA_FILE, "utf8");
  return JSON.parse(raw) as Complaint[];
}

export async function writeComplaints(complaints: Complaint[]) {
  await ensureStore();
  await fs.writeFile(DATA_FILE, JSON.stringify(complaints, null, 2), "utf8");
}

export async function addComplaint(complaint: Complaint) {
  const complaints = await readComplaints();
  complaints.unshift(complaint);
  await writeComplaints(complaints);
  return complaint;
}

export async function updateComplaintStatus(id: string, status: Status, note?: string) {
  const complaints = await readComplaints();
  const complaint = complaints.find((item) => item.id.toLowerCase() === id.toLowerCase());
  if (!complaint) return null;
  const now = new Date().toISOString();
  complaint.status = status;
  complaint.updatedAt = now;
  complaint.timeline.push({ at: now, label: status, note: note || `Marked ${status.toLowerCase()} by control room.` });
  await writeComplaints(complaints);
  return complaint;
}

export async function seedComplaints() {
  const now = Date.now();
  const seed: Complaint[] = [
    ["Water flood near sector 4", "Water", "Critical", "In Progress", 12.9716, 77.5946, "Hydraulic Main Road"],
    ["Broken street lamp", "Electricity", "Medium", "Open", 12.985, 77.61, "MG Road"],
    ["Open drain hazard", "Roads", "High", "Open", 12.961, 77.58, "Malleshwaram Main Road"],
    ["Garbage pile attracting dogs", "Waste", "Medium", "Resolved", 12.935, 77.62, "Koramangala 5th Block"],
    ["Pothole after rain", "Roads", "High", "In Progress", 12.978, 77.57, "Rajajinagar"],
    ["Mosquito breeding water", "Health", "High", "Open", 12.948, 77.64, "Indiranagar"],
    ["Leaning traffic signal pole", "Safety", "Critical", "Open", 12.99, 77.59, "Hebbal Junction"],
    ["Overflowing public bin", "Waste", "Low", "Resolved", 12.92, 77.61, "BTM Layout"]
  ].map(([title, category, severity, status, lat, lng, location], index) => ({
    id: `CC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    title: String(title),
    description: `${title}. Seeded municipal demo issue for dashboard validation.`,
    location: String(location),
    lat: Number(lat),
    lng: Number(lng),
    category: category as Complaint["category"],
    department: `${category} Department`,
    severity: severity as Complaint["severity"],
    status: status as Complaint["status"],
    priorityScore: severity === "Critical" ? 95 : severity === "High" ? 78 : severity === "Medium" ? 52 : 25,
    spamRisk: "Low" as const,
    evidenceVerdict: "Demo record; field verification pending.",
    createdAt: new Date(now - index * 36e5).toISOString(),
    updatedAt: new Date(now - index * 18e5).toISOString(),
    timeline: [
      { at: new Date(now - index * 36e5).toISOString(), label: "Filed", note: "Complaint received by CitizenCare AI." },
      { at: new Date(now - index * 35e5).toISOString(), label: "AI Triaged", note: `Routed to ${category} Department.` }
    ]
  }));
  await writeComplaints(seed);
  return seed;
}
