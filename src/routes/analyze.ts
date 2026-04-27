import { Router, Request, Response } from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { loadSettings } from "../utils/settingsManager";
import { analyzeScreenshot } from "../services/groqService";
import { createIssue, addAttachment } from "../services/jiraService";

const router = Router();

// Configure multer for temporary file storage
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}. Please upload an image.`));
    }
  },
});

/**
 * POST /api/analyze
 * Receives a screenshot + additional notes.
 * 1. Analyzes the screenshot with GROQ Llama 4 Scout
 * 2. Creates a JIRA issue with the analysis
 * 3. Attaches the screenshot to the JIRA issue
 */
router.post("/", upload.single("screenshot"), async (req: Request, res: Response) => {
  let filePath: string | null = null;

  try {
    const settings = loadSettings();

    // Validate settings
    if (!settings.groq.apiKey) {
      res.status(400).json({ error: "GROQ API Key is not configured. Please go to Settings." });
      return;
    }
    if (!settings.jira.email || !settings.jira.apiToken || !settings.jira.baseUrl) {
      res.status(400).json({ error: "JIRA settings are incomplete. Please go to Settings." });
      return;
    }

    // Validate uploaded file
    if (!req.file) {
      res.status(400).json({ error: "No screenshot uploaded. Please drop an image." });
      return;
    }

    filePath = req.file.path;
    const additionalNotes = req.body.notes || "";

    console.log(`📸 Processing screenshot: ${req.file.originalname}`);

    // Step 1: Read the image and convert to base64
    const imageBuffer = fs.readFileSync(filePath);
    const imageBase64 = imageBuffer.toString("base64");
    const mimeType = req.file.mimetype;

    console.log("🤖 Analyzing screenshot with GROQ Llama 4 Scout...");

    // Step 2: Analyze with GROQ
    const analysis = await analyzeScreenshot(settings.groq, imageBase64, mimeType, additionalNotes);

    console.log(`✅ Analysis complete. Summary: ${analysis.summary}`);
    console.log("📝 Creating JIRA issue...");

    // Step 3: Create JIRA issue
    const { issueKey, issueUrl } = await createIssue(
      settings.jira,
      analysis.summary,
      analysis.description
    );

    console.log(`✅ JIRA issue created: ${issueKey}`);
    console.log("📎 Attaching screenshot...");

    // Step 4: Attach screenshot to the issue
    await addAttachment(settings.jira, issueKey, imageBuffer, req.file.originalname);

    console.log(`✅ Screenshot attached to ${issueKey}`);

    // Clean up temp file
    fs.unlinkSync(filePath);
    filePath = null;

    // Return success response
    res.json({
      success: true,
      issueKey,
      issueUrl,
      summary: analysis.summary,
      description: analysis.description,
      message: `Bug ticket ${issueKey} created successfully!`,
    });
  } catch (err: any) {
    console.error("❌ Error during analysis:", err.message);

    // Clean up temp file on error
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.status(500).json({ error: err.message });
  }
});

export default router;
