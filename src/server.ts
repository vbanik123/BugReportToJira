import express from "express";
import cors from "cors";
import path from "path";
import settingsRouter from "./routes/settings";
import analyzeRouter from "./routes/analyze";

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files from public/
app.use(express.static(path.join(process.cwd(), "public")));

// API Routes
app.use("/api/settings", settingsRouter);
app.use("/api/analyze", analyzeRouter);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Start server
app.listen(PORT, () => {
  console.log("");
  console.log("╔══════════════════════════════════════════════╗");
  console.log("║       🐛 Bug Report Enhancer v1.0.0         ║");
  console.log("║                                              ║");
  console.log(`║   Running at: http://localhost:${PORT}           ║`);
  console.log("║                                              ║");
  console.log("║   Drop a screenshot → Get a JIRA ticket! 🎯 ║");
  console.log("╚══════════════════════════════════════════════╝");
  console.log("");
});

export default app;
