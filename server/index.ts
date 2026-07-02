import cors from "cors";
import express from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeComplaint, summarizeForQuestion } from "./ai";
import { addComplaint, readComplaints, seedComplaints, updateComplaintStatus } from "./store";
import { ComplaintInput, Status } from "./types";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const app = express();
const port = Number(process.env.PORT || 8787);

const upload = multer({
  dest: path.join(root, "public", "uploads"),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith("image/"))
});

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(root, "public", "uploads")));

function toNumber(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "CitizenCare AI", ai: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) });
});

app.post("/api/complaints", upload.single("photo"), async (req, res, next) => {
  try {
    const body = req.body as Record<string, string>;
    const input: ComplaintInput = {
      title: body.title?.trim(),
      description: body.description?.trim(),
      location: body.location?.trim(),
      lat: toNumber(body.lat, 12.9716),
      lng: toNumber(body.lng, 77.5946),
      name: body.name?.trim(),
      contact: body.contact?.trim(),
      photoUrl: req.file ? `/uploads/${req.file.filename}` : undefined
    };
    if (!input.title || !input.description || !input.location) {
      res.status(400).json({ error: "Title, description, and location are required." });
      return;
    }
    const existing = await readComplaints();
    const analysis = await analyzeComplaint(input, existing);
    const now = new Date().toISOString();
    const complaint = await addComplaint({
      id: `CC-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
      title: input.title,
      description: input.description,
      location: input.location,
      lat: Number(input.lat),
      lng: Number(input.lng),
      name: input.name,
      contact: input.contact,
      photoUrl: input.photoUrl,
      status: analysis.duplicateOf ? "In Progress" : "Open",
      createdAt: now,
      updatedAt: now,
      timeline: [
        { at: now, label: "Filed", note: "Complaint received from citizen portal." },
        { at: now, label: "AI Triaged", note: `${analysis.category} / ${analysis.severity}; routed to ${analysis.department}.` },
        ...(analysis.duplicateOf ? [{ at: now, label: "Duplicate Guard", note: `Linked with active ticket ${analysis.duplicateOf}.` }] : [])
      ],
      ...analysis
    });
    res.status(201).json(complaint);
  } catch (error) {
    next(error);
  }
});

app.get("/api/complaints/:id", async (req, res) => {
  const complaints = await readComplaints();
  const complaint = complaints.find((item) => item.id.toLowerCase() === req.params.id.toLowerCase());
  if (!complaint) {
    res.status(404).json({ error: "Ticket not found." });
    return;
  }
  res.json(complaint);
});

app.get("/api/admin/complaints", async (req, res) => {
  const { category = "All", severity = "All", status = "All", q = "" } = req.query as Record<string, string>;
  const complaints = await readComplaints();
  const filtered = complaints.filter((item) => {
    const haystack = `${item.id} ${item.title} ${item.description} ${item.location}`.toLowerCase();
    return (category === "All" || item.category === category) &&
      (severity === "All" || item.severity === severity) &&
      (status === "All" || item.status === status) &&
      (!q || haystack.includes(q.toLowerCase()));
  });
  const stats = {
    total: complaints.length,
    open: complaints.filter((item) => item.status === "Open").length,
    inProgress: complaints.filter((item) => item.status === "In Progress").length,
    resolved: complaints.filter((item) => item.status === "Resolved").length,
    resolutionRate: complaints.length ? Math.round((complaints.filter((item) => item.status === "Resolved").length / complaints.length) * 1000) / 10 : 0
  };
  res.json({ complaints: filtered, stats });
});

app.patch("/api/admin/complaints/:id/status", async (req, res) => {
  const status = req.body.status as Status;
  if (!["Open", "In Progress", "Resolved", "Rejected"].includes(status)) {
    res.status(400).json({ error: "Invalid status." });
    return;
  }
  const complaint = await updateComplaintStatus(req.params.id, status, req.body.note);
  if (!complaint) {
    res.status(404).json({ error: "Ticket not found." });
    return;
  }
  res.json(complaint);
});

app.post("/api/admin/seed", async (_req, res) => {
  res.json({ complaints: await seedComplaints() });
});

app.post("/api/admin/ask", async (req, res) => {
  const complaints = await readComplaints();
  res.json({ answer: summarizeForQuestion(String(req.body.question || ""), complaints) });
});

app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(500).json({ error: error.message || "Unexpected server error." });
});

if (process.env.NODE_ENV === "production") {
  const dist = path.join(root, "dist");
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(port, () => {
  console.log(`CitizenCare AI API listening on http://localhost:${port}`);
});
