import assert from "node:assert/strict";
import { analyzeComplaint } from "./ai";

const analysis = await analyzeComplaint({
  title: "Overflowing drain near school gate",
  description: "Dirty water is flooding the road and children cannot cross safely.",
  location: "MG Road school gate",
  lat: 12.9716,
  lng: 77.5946
}, []);

assert.equal(analysis.category, "Water");
assert.equal(analysis.severity, "Critical");
assert.ok(analysis.department.includes("Water"));
console.log("Smoke test passed: fallback AI routing classifies and prioritizes complaints.");
