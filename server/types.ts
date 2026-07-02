export type Category = "Water" | "Roads" | "Electricity" | "Waste" | "Health" | "Safety" | "Other";
export type Severity = "Low" | "Medium" | "High" | "Critical";
export type Status = "Open" | "In Progress" | "Resolved" | "Rejected";

export interface Complaint {
  id: string;
  title: string;
  description: string;
  location: string;
  lat: number;
  lng: number;
  name?: string;
  contact?: string;
  category: Category;
  department: string;
  severity: Severity;
  status: Status;
  priorityScore: number;
  duplicateOf?: string;
  spamRisk: "Low" | "Medium" | "High";
  evidenceVerdict: string;
  photoUrl?: string;
  createdAt: string;
  updatedAt: string;
  timeline: Array<{ at: string; label: string; note: string }>;
}

export interface ComplaintInput {
  title: string;
  description: string;
  location: string;
  lat?: number;
  lng?: number;
  name?: string;
  contact?: string;
  photoUrl?: string;
}
