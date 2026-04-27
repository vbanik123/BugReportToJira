import type { JiraSettings } from "../utils/settingsManager";

/**
 * Build the Basic Auth header value for JIRA.
 */
function getAuthHeader(settings: JiraSettings): string {
  const credentials = Buffer.from(`${settings.email}:${settings.apiToken}`).toString("base64");
  return `Basic ${credentials}`;
}

/**
 * Normalize the JIRA base URL (remove trailing slash).
 */
function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * Test the JIRA connection by calling GET /rest/api/3/myself.
 */
export async function testJiraConnection(
  settings: JiraSettings
): Promise<{ success: boolean; message: string }> {
  try {
    const baseUrl = normalizeUrl(settings.baseUrl);
    const response = await fetch(`${baseUrl}/rest/api/3/myself`, {
      method: "GET",
      headers: {
        Authorization: getAuthHeader(settings),
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        message: `JIRA connection failed (${response.status}): ${errorText}`,
      };
    }

    const data = await response.json() as any;
    return {
      success: true,
      message: `JIRA connection successful! Logged in as: ${data.displayName} (${data.emailAddress})`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `JIRA connection failed: ${err.message}`,
    };
  }
}

/**
 * Create a JIRA issue and return the issue key and URL.
 */
export async function createIssue(
  settings: JiraSettings,
  summary: string,
  description: string
): Promise<{ issueKey: string; issueUrl: string }> {
  const baseUrl = normalizeUrl(settings.baseUrl);

  // Convert the markdown-style description to Atlassian Document Format (ADF)
  const adfDescription = {
    version: 1,
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: description,
          },
        ],
      },
    ],
  };

  const body = {
    fields: {
      project: { key: settings.projectKey },
      summary: summary,
      description: adfDescription,
      issuetype: { name: settings.issueType },
    },
  };

  const response = await fetch(`${baseUrl}/rest/api/3/issue`, {
    method: "POST",
    headers: {
      Authorization: getAuthHeader(settings),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create JIRA issue (${response.status}): ${errorText}`);
  }

  const data = await response.json() as any;
  const issueKey = data.key;
  const issueUrl = `${baseUrl}/browse/${issueKey}`;

  return { issueKey, issueUrl };
}

/**
 * Attach a file (screenshot) to an existing JIRA issue.
 */
export async function addAttachment(
  settings: JiraSettings,
  issueKey: string,
  imageBuffer: Buffer,
  filename: string
): Promise<void> {
  const baseUrl = normalizeUrl(settings.baseUrl);

  // Build multipart form data manually for Node.js
  const boundary = `----FormBoundary${Date.now()}`;
  const crlf = "\r\n";

  const header =
    `--${boundary}${crlf}` +
    `Content-Disposition: form-data; name="file"; filename="${filename}"${crlf}` +
    `Content-Type: application/octet-stream${crlf}${crlf}`;

  const footer = `${crlf}--${boundary}--${crlf}`;

  const headerBuffer = Buffer.from(header, "utf-8");
  const footerBuffer = Buffer.from(footer, "utf-8");
  const bodyBuffer = Buffer.concat([headerBuffer, imageBuffer, footerBuffer]);

  const response = await fetch(`${baseUrl}/rest/api/3/issue/${issueKey}/attachments`, {
    method: "POST",
    headers: {
      Authorization: getAuthHeader(settings),
      Accept: "application/json",
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "X-Atlassian-Token": "no-check",
    },
    body: bodyBuffer,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to attach file to ${issueKey} (${response.status}): ${errorText}`);
  }
}
