import fs from "fs";
import path from "path";

export interface JiraSettings {
  projectKey: string;
  email: string;
  apiToken: string;
  baseUrl: string;
  issueType: string;
}

export interface GroqSettings {
  apiKey: string;
}

export interface AppSettings {
  jira: JiraSettings;
  groq: GroqSettings;
}

const SETTINGS_FILE = path.join(process.cwd(), "settings.json");

const DEFAULT_SETTINGS: AppSettings = {
  jira: {
    projectKey: "KAN",
    email: "",
    apiToken: "",
    baseUrl: "https://vijaykbanik.atlassian.net",
    issueType: "Bug",
  },
  groq: {
    apiKey: "",
  },
};

/**
 * Load settings from the local settings.json file.
 * Returns default settings if the file does not exist.
 */
export function loadSettings(): AppSettings {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, "utf-8");
      return JSON.parse(raw) as AppSettings;
    }
  } catch (err) {
    console.error("Failed to load settings, using defaults:", err);
  }
  return { ...DEFAULT_SETTINGS };
}

/**
 * Save settings to the local settings.json file.
 */
export function saveSettings(settings: AppSettings): void {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf-8");
}
