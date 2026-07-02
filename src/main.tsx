import React, { FormEvent, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { AlertTriangle, BarChart3, Camera, CheckCircle2, Download, FileText, MapPin, Mic, Search, ShieldCheck, Siren, Sparkles, Zap } from "lucide-react";
import "./styles.css";

type Category = "Water" | "Roads" | "Electricity" | "Waste" | "Health" | "Safety" | "Other";
type Severity = "Low" | "Medium" | "High" | "Critical";
type Status = "Open" | "In Progress" | "Resolved" | "Rejected";

type Complaint = {
  id: string;
  title: string;
  description: string;
  location: string;
  lat: number;
  lng: number;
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
};

type AdminResponse = {
  complaints: Complaint[];
  stats: { total: number; open: number; inProgress: number; resolved: number; resolutionRate: number };
};

const categories = ["All", "Water", "Roads", "Electricity", "Waste", "Health", "Safety", "Other"];
const severities = ["All", "Low", "Medium", "High", "Critical"];
const statuses = ["All", "Open", "In Progress", "Resolved", "Rejected"];
const severityRank: Record<Severity, number> = { Low: 1, Medium: 2, High: 3, Critical: 4 };

function api(path: string, init?: RequestInit) {
  return fetch(path, init).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  });
}

function App() {
  const [page, setPage] = useState(location.pathname.replace("/", "") || "home");
  useEffect(() => {
    const onPop = () => setPage(location.pathname.replace("/", "") || "home");
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  const navigate = (next: string) => {
    history.pushState(null, "", next === "home" ? "/" : `/${next}`);
    setPage(next);
    scrollTo({ top: 0, behavior: "smooth" });
  };
  return <>
    <Header page={page} navigate={navigate} />
    {page === "report" ? <ReportPage /> : page === "track" ? <TrackPage /> : page === "admin" ? <AdminPage /> : <HomePage navigate={navigate} />}
  </>;
}

function Header({ page, navigate }: { page: string; navigate: (page: string) => void }) {
  return <header className="topbar">
    <button className="brand" onClick={() => navigate("home")}><span /> CITIZENCARE·AI</button>
    <nav>
      {[["report", "Report"], ["track", "Track"], ["admin", "Admin"]].map(([key, label]) =>
        <button key={key} className={page === key ? "active" : ""} onClick={() => navigate(key)}>{label}</button>
      )}
    </nav>
  </header>;
}

function HomePage({ navigate }: { navigate: (page: string) => void }) {
  const pillars = [
    [Zap, "AI Triage", "Every complaint is auto-categorised, severity-scored, and routed in seconds."],
    [Camera, "Vision Evidence", "Uploaded photos are preserved and prepared for Gemini validation against the complaint."],
    [MapPin, "Hotspot Map", "See where the city hurts with live location markers and ward-level context."],
    [ShieldCheck, "Duplicate Guard", "Nearby similar reports are linked to prevent double dispatch and inflated queues."],
    [Sparkles, "Ask CityInsight", "Officers can query complaint trends in natural language without SQL."],
    [Mic, "Voice Reporting", "Citizens can dictate complaint details directly in supported browsers."]
  ] as const;
  return <main>
    <section className="hero grid-bg">
      <div>
        <p className="kicker">Bulletin · No. 001 · Municipal Grievance Bureau</p>
        <h1>A city that <mark>listens.</mark><br />A dashboard that acts.</h1>
        <p className="lede">CitizenCare AI converts public complaints into accountable tickets with routing, evidence, geolocation, duplicate detection, and officer workflows.</p>
        <div className="actions"><button onClick={() => navigate("report")}>File a complaint</button><button className="secondary" onClick={() => navigate("admin")}>Open control room</button></div>
      </div>
      <aside className="spec-card">
        <p>System Specimen</p>
        <div className="metric-grid"><b>02.4K<small>Tickets</small></b><b>99.9<small>Uptime</small></b><b>4.2h<small>Response</small></b><b>Gemini<small>AI Model</small></b></div>
      </aside>
    </section>
    <section className="pillars">{pillars.map(([Icon, title, text], index) => <article key={title} className="panel"><Icon /><small>Pillar 0{index + 1}</small><h3>{title}</h3><p>{text}</p></article>)}</section>
  </main>;
}

function ReportPage() {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Complaint | null>(null);
  const [error, setError] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [coords, setCoords] = useState({ lat: "12.9716", lng: "77.5946" });
  const useGps = () => navigator.geolocation?.getCurrentPosition((pos) => setCoords({ lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
  const startVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return setError("Voice input is not supported in this browser.");
    const recognition = new SpeechRecognition();
    recognition.onresult = (event: any) => {
      const target = document.querySelector<HTMLTextAreaElement>("textarea[name='description']");
      if (target) target.value = `${target.value} ${event.results[0][0].transcript}`.trim();
    };
    recognition.start();
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setSubmitting(true); setError(""); setResult(null);
    const form = new FormData(formElement);
    form.set("lat", coords.lat); form.set("lng", coords.lng);
    try { setResult(await api("/api/complaints", { method: "POST", body: form })); formElement.reset(); setPhotoName(""); }
    catch (err) { setError(err instanceof Error ? err.message : "Submission failed"); }
    finally { setSubmitting(false); }
  }
  return <main className="page two-col">
    <section>
      <p className="kicker">Form MG-01 · Citizen complaint filing</p><h1>File a complaint</h1><p>Describe the issue. Attach a photo if available. The AI routes it and generates a public ticket ID.</p>
      <form className="panel form" onSubmit={submit}>
        <label>Title<input required name="title" placeholder="e.g. Overflowing drain near school gate" /></label>
        <label>Description<div className="with-button"><textarea required name="description" placeholder="Describe what's happening, since when, and the impact on residents." /><button type="button" onClick={startVoice}><Mic size={16} /> Voice</button></div></label>
        <label>Location / landmark<div className="with-button"><input required name="location" placeholder="e.g. MG Road, near junction" /><button type="button" onClick={useGps}><MapPin size={16} /> Use GPS</button></div></label>
        <div className="split"><label>Latitude<input value={coords.lat} onChange={(e) => setCoords({ ...coords, lat: e.target.value })} /></label><label>Longitude<input value={coords.lng} onChange={(e) => setCoords({ ...coords, lng: e.target.value })} /></label></div>
        <div className="split"><label>Your name (optional)<input name="name" /></label><label>Contact (optional)<input name="contact" placeholder="phone or email" /></label></div>
        <label>Photo evidence (optional)<input hidden type="file" name="photo" accept="image/*" onChange={(e) => setPhotoName(e.target.files?.[0]?.name || "")} /><span className="file-button"><Camera size={16} /> {photoName || "Choose photo"}</span></label>
        <button disabled={submitting}><FileText size={16} /> {submitting ? "Filing..." : "File complaint"}</button>{error && <p className="error">{error}</p>}
      </form>
    </section>
    <aside>{result ? <TicketCard complaint={result} /> : <div className="panel"><h3>What happens next?</h3><ol><li>AI reads your complaint and photo.</li><li>It picks category, severity, and duplicate risk.</li><li>It routes to the correct department.</li><li>You get a public ticket ID.</li></ol></div>}</aside>
  </main>;
}

function TicketCard({ complaint }: { complaint: Complaint }) {
  return <div className="panel ticket"><CheckCircle2 /><p className="kicker">Ticket created</p><h2>{complaint.id}</h2><h3>{complaint.title}</h3><div className="tags"><span>{complaint.category}</span><span className={complaint.severity.toLowerCase()}>{complaint.severity}</span><span>{complaint.status}</span></div><p><b>Department:</b> {complaint.department}</p><p><b>Evidence:</b> {complaint.evidenceVerdict}</p>{complaint.duplicateOf && <p><b>Duplicate guard:</b> Linked with {complaint.duplicateOf}</p>}</div>;
}

function TrackPage() {
  const [ticket, setTicket] = useState(""); const [complaint, setComplaint] = useState<Complaint | null>(null); const [error, setError] = useState("");
  async function lookup(event: FormEvent) { event.preventDefault(); setError(""); setComplaint(null); try { setComplaint(await api(`/api/complaints/${ticket}`)); } catch (err) { setError(err instanceof Error ? err.message : "Ticket not found"); } }
  return <main className="page"><p className="kicker">Form MG-02 · Ticket lookup</p><h1>Track a complaint</h1><form className="lookup panel" onSubmit={lookup}><input value={ticket} onChange={(e) => setTicket(e.target.value)} placeholder="Enter ticket ID e.g. CC-ABCD1234" /><button><Search size={16} /> Lookup</button></form>{error && <p className="error">{error}</p>}{complaint && <div className="two-col"><TicketCard complaint={complaint} /><Timeline complaint={complaint} /></div>}</main>;
}

function Timeline({ complaint }: { complaint: Complaint }) {
  return <div className="panel"><h3>Public ledger</h3>{complaint.timeline.map((item) => <div className="timeline" key={`${item.at}-${item.label}`}><b>{item.label}</b><small>{new Date(item.at).toLocaleString()}</small><p>{item.note}</p></div>)}</div>;
}

function AdminPage() {
  const [data, setData] = useState<AdminResponse>({ complaints: [], stats: { total: 0, open: 0, inProgress: 0, resolved: 0, resolutionRate: 0 } });
  const [filters, setFilters] = useState({ category: "All", severity: "All", status: "All", q: "" });
  const [ask, setAsk] = useState("Which complaint is most urgent?"); const [answer, setAnswer] = useState("");
  const load = () => api(`/api/admin/complaints?${new URLSearchParams(filters)}`).then(setData);
  useEffect(() => { load(); }, [filters.category, filters.severity, filters.status]);
  const seed = async () => { await api("/api/admin/seed", { method: "POST" }); load(); };
  const updateStatus = async (id: string, status: Status) => { await api(`/api/admin/complaints/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); load(); };
  const csv = useMemo(() => ["id,title,category,severity,status,location,department", ...data.complaints.map((c) => [c.id, c.title, c.category, c.severity, c.status, c.location, c.department].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(","))].join("\n"), [data.complaints]);
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "citizencare-complaints.csv"; a.click(); };
  return <main className="page admin"><div className="admin-head"><div><p className="kicker">Officer console · Ward overview</p><h1>Control room</h1></div><div className="actions"><button onClick={seed}>Seed demo</button><button onClick={download}><Download size={16} /> CSV</button></div></div>
    <section className="stats"><Stat label="Total" value={data.stats.total} /><Stat label="Open" value={data.stats.open} hot /><Stat label="In progress" value={data.stats.inProgress} warn /><Stat label="Resolved" value={data.stats.resolved} ok /><Stat label="Resolution" value={`${data.stats.resolutionRate}%`} /></section>
    <section className="filters panel">{Object.entries({ category: categories, severity: severities, status: statuses }).map(([key, values]) => <label key={key}>{key}<select value={(filters as any)[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>{values.map((v) => <option key={v}>{v}</option>)}</select></label>)}<label>Search<input value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} onBlur={load} placeholder="ticket, area, keyword" /></label></section>
    <section className="dashboard-grid"><div className="ledger">{data.complaints.sort((a, b) => severityRank[b.severity] - severityRank[a.severity]).map((complaint) => <article className="panel ledger-card" key={complaint.id}><div><b>{complaint.id}</b><button className={complaint.status.replaceAll(" ", "-").toLowerCase()}>{complaint.status}</button></div><h3>{complaint.title}</h3><p>{complaint.location}</p><div className="tags"><span>{complaint.category}</span><span className={complaint.severity.toLowerCase()}>{complaint.severity}</span><span>{complaint.priorityScore}/100</span></div><select value={complaint.status} onChange={(e) => updateStatus(complaint.id, e.target.value as Status)}>{statuses.slice(1).map((s) => <option key={s}>{s}</option>)}</select></article>)}</div><div><HotspotMap complaints={data.complaints} /><Insights complaints={data.complaints} ask={ask} setAsk={setAsk} answer={answer} setAnswer={setAnswer} /></div></section>
  </main>;
}

function Stat({ label, value, hot, warn, ok }: { label: string; value: string | number; hot?: boolean; warn?: boolean; ok?: boolean }) { return <div className={`stat ${hot ? "hot" : warn ? "warn" : ok ? "ok" : ""}`}><small>{label}</small><b>{value}</b></div>; }
function HotspotMap({ complaints }: { complaints: Complaint[] }) { return <div className="panel map"><h3><MapPin size={18} /> Hotspot map</h3>{complaints.map((c) => <span key={c.id} className={c.severity.toLowerCase()} style={{ left: `${Math.abs(c.lng * 19) % 86 + 5}%`, top: `${Math.abs(c.lat * 23) % 72 + 12}%` }} title={`${c.id}: ${c.title}`} />)}</div>; }
function Insights({ complaints, ask, setAsk, answer, setAnswer }: { complaints: Complaint[]; ask: string; setAsk: (v: string) => void; answer: string; setAnswer: (v: string) => void }) { const counts = categories.slice(1).map((category) => ({ category, count: complaints.filter((c) => c.category === category).length })); async function query() { const res = await api("/api/admin/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: ask }) }); setAnswer(res.answer); } return <div className="panel insights"><h3><BarChart3 size={18} /> Analytics</h3><div className="bars">{counts.map((item) => <p key={item.category}><span>{item.category}</span><b style={{ width: `${Math.max(8, item.count * 24)}px` }}>{item.count}</b></p>)}</div><div className="ask"><input value={ask} onChange={(e) => setAsk(e.target.value)} /><button onClick={query}><Siren size={16} /> Ask</button></div>{answer && <p className="answer">{answer}</p>}</div>; }

createRoot(document.getElementById("root")!).render(<App />);
