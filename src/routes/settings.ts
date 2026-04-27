import { Router, Request, Response } from "express";
import { loadSettings, saveSettings } from "../utils/settingsManager";
import { testJiraConnection } from "../services/jiraService";
import { testGroqConnection } from "../services/groqService";

const router = Router();

/**
 * GET /api/settings — Load current settings (masks sensitive fields).
 */
router.get("/", (_req: Request, res: Response) => {
  try {
    const settings = loadSettings();

    // Mask sensitive values for frontend display
    const masked = {
      jira: {
        projectKey: settings.jira.projectKey,
        email: settings.jira.email,
        apiToken: settings.jira.apiToken ? "••••••••" : "",
        baseUrl: settings.jira.baseUrl,
        issueType: settings.jira.issueType,
      },
      groq: {
        apiKey: settings.groq.apiKey ? "••••••••" : "",
      },
      // Send a flag so the frontend knows if values are already saved
      _hasSavedJiraToken: !!settings.jira.apiToken,
      _hasSavedGroqKey: !!settings.groq.apiKey,
    };

    res.json(masked);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/settings — Save settings.
 * If masked values are sent back, keep the existing saved values.
 */
router.post("/", (req: Request, res: Response) => {
  try {
    const incoming = req.body;
    const existing = loadSettings();

    const settings = {
      jira: {
        projectKey: incoming.jira?.projectKey || existing.jira.projectKey,
        email: incoming.jira?.email || existing.jira.email,
        apiToken:
          incoming.jira?.apiToken && incoming.jira.apiToken !== "••••••••"
            ? incoming.jira.apiToken
            : existing.jira.apiToken,
        baseUrl: incoming.jira?.baseUrl || existing.jira.baseUrl,
        issueType: incoming.jira?.issueType || existing.jira.issueType,
      },
      groq: {
        apiKey:
          incoming.groq?.apiKey && incoming.groq.apiKey !== "••••••••"
            ? incoming.groq.apiKey
            : existing.groq.apiKey,
      },
    };

    saveSettings(settings);
    res.json({ success: true, message: "Settings saved successfully!" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/test-jira — Test the JIRA connection.
 */
router.post("/test-jira", async (_req: Request, res: Response) => {
  try {
    const settings = loadSettings();
    if (!settings.jira.email || !settings.jira.apiToken || !settings.jira.baseUrl) {
      res.status(400).json({
        success: false,
        message: "Please save your JIRA settings (Email, API Token, URL) before testing.",
      });
      return;
    }
    const result = await testJiraConnection(settings.jira);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/test-groq — Test the GROQ connection.
 */
router.post("/test-groq", async (_req: Request, res: Response) => {
  try {
    const settings = loadSettings();
    if (!settings.groq.apiKey) {
      res.status(400).json({
        success: false,
        message: "Please save your GROQ API Key before testing.",
      });
      return;
    }
    const result = await testGroqConnection(settings.groq);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
