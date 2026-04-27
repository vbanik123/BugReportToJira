import Groq from "groq-sdk";
import type { GroqSettings } from "../utils/settingsManager";

const MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

/**
 * Test the GROQ connection by sending a simple text prompt.
 */
export async function testGroqConnection(settings: GroqSettings): Promise<{ success: boolean; message: string }> {
  try {
    const client = new Groq({ apiKey: settings.apiKey });
    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "user", content: "Reply with exactly: CONNECTION_OK" },
      ],
      max_tokens: 20,
    });

    const reply = response.choices?.[0]?.message?.content || "";
    if (reply.includes("CONNECTION_OK")) {
      return { success: true, message: "GROQ connection successful!" };
    }
    return { success: true, message: `GROQ responded: ${reply}` };
  } catch (err: any) {
    return { success: false, message: `GROQ connection failed: ${err.message}` };
  }
}

/**
 * Analyze a screenshot using GROQ Llama 4 Scout vision model.
 * Returns a structured bug report analysis.
 */
export async function analyzeScreenshot(
  settings: GroqSettings,
  imageBase64: string,
  mimeType: string,
  additionalNotes: string
): Promise<{ summary: string; description: string }> {
  const client = new Groq({ apiKey: settings.apiKey });

  const systemPrompt = `You are an expert QA engineer with 15 years of experience. 
Analyze the provided screenshot and generate a structured bug report.

Your response MUST follow this exact format:

**Summary**: A concise one-line bug title (max 100 characters)

**Description**:

**Environment**: (Infer from the screenshot — browser, OS, app, resolution if visible)

**Steps to Reproduce**:
1. (Infer from what is visible in the screenshot)
2. ...

**Expected Behavior**: What should have happened

**Actual Behavior**: What the screenshot shows went wrong

**Severity**: Critical / Major / Minor / Trivial

**Additional Notes**: (Include any user-provided notes here)`;

  const userContent: any[] = [
    {
      type: "image_url",
      image_url: {
        url: `data:${mimeType};base64,${imageBase64}`,
      },
    },
    {
      type: "text",
      text: additionalNotes
        ? `Analyze this screenshot for bugs. Additional context from the tester: "${additionalNotes}"`
        : "Analyze this screenshot for bugs and issues.",
    },
  ];

  const response = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
    max_tokens: 1500,
    temperature: 0.3,
  });

  const fullText = response.choices?.[0]?.message?.content || "No analysis generated.";

  // Extract the summary line
  const summaryMatch = fullText.match(/\*\*Summary\*\*:\s*(.+)/);
  const summary = summaryMatch ? summaryMatch[1].trim() : "Bug Report from Screenshot";

  return {
    summary,
    description: fullText,
  };
}
