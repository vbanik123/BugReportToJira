// ═══════════════════════════════════════════
// Bug Report Enhancer — Frontend Application
// ═══════════════════════════════════════════

(function () {
  "use strict";

  // ── DOM Elements ──
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabEnhancer = document.getElementById("tab-enhancer");
  const tabSettings = document.getElementById("tab-settings");
  const dropZone = document.getElementById("drop-zone");
  const dropZoneContent = document.getElementById("drop-zone-content");
  const previewContainer = document.getElementById("preview-container");
  const previewImage = document.getElementById("preview-image");
  const previewFilename = document.getElementById("preview-filename");
  const removeBtn = document.getElementById("remove-btn");
  const fileInput = document.getElementById("file-input");
  const additionalNotes = document.getElementById("additional-notes");
  const analyzeBtn = document.getElementById("analyze-btn");
  const btnContent = document.getElementById("btn-content");
  const btnLoading = document.getElementById("btn-loading");
  const resultArea = document.getElementById("result-area");
  const resultIssueLink = document.getElementById("result-issue-link");
  const resultSummary = document.getElementById("result-summary");
  const resultDescription = document.getElementById("result-description");

  // Settings elements
  const jiraUrl = document.getElementById("jira-url");
  const jiraProject = document.getElementById("jira-project");
  const jiraEmail = document.getElementById("jira-email");
  const jiraToken = document.getElementById("jira-token");
  const jiraIssueType = document.getElementById("jira-issue-type");
  const groqApiKey = document.getElementById("groq-api-key");
  const saveSettingsBtn = document.getElementById("save-settings-btn");
  const testJiraBtn = document.getElementById("test-jira-btn");
  const testGroqBtn = document.getElementById("test-groq-btn");
  const jiraTestResult = document.getElementById("jira-test-result");
  const groqTestResult = document.getElementById("groq-test-result");
  const toastContainer = document.getElementById("toast-container");

  let selectedFile = null;

  // ── Tab Switching ──
  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const tab = btn.dataset.tab;
      tabEnhancer.classList.toggle("active", tab === "enhancer");
      tabSettings.classList.toggle("active", tab === "settings");
      if (tab === "settings") loadSettings();
    });
  });

  // ── Drag & Drop ──
  dropZone.addEventListener("click", (e) => {
    if (selectedFile) return;
    fileInput.click();
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFile(files[0]);
  });

  fileInput.addEventListener("change", () => {
    if (fileInput.files.length > 0) handleFile(fileInput.files[0]);
  });

  removeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    clearFile();
  });

  function handleFile(file) {
    if (!file.type.startsWith("image/")) {
      showToast("Please drop an image file (PNG, JPG, GIF, WebP).", "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast("File too large. Maximum size is 10MB.", "error");
      return;
    }
    selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      previewImage.src = e.target.result;
      previewFilename.textContent = file.name + " (" + formatSize(file.size) + ")";
      dropZoneContent.style.display = "none";
      previewContainer.style.display = "block";
      dropZone.classList.add("has-image");
    };
    reader.readAsDataURL(file);
  }

  function clearFile() {
    selectedFile = null;
    fileInput.value = "";
    previewImage.src = "";
    previewFilename.textContent = "";
    dropZoneContent.style.display = "block";
    previewContainer.style.display = "none";
    dropZone.classList.remove("has-image");
    resultArea.style.display = "none";
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(1) + " MB";
  }

  // ── Analyze & Push ──
  analyzeBtn.addEventListener("click", async () => {
    if (!selectedFile) {
      showToast("Please drop a screenshot first.", "error");
      return;
    }

    setLoading(true);
    resultArea.style.display = "none";

    try {
      const formData = new FormData();
      formData.append("screenshot", selectedFile);
      formData.append("notes", additionalNotes.value);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze screenshot.");
      }

      // Show result
      resultIssueLink.textContent = data.issueKey;
      resultIssueLink.href = data.issueUrl;
      resultSummary.textContent = data.summary;
      resultDescription.textContent = data.description;
      resultArea.style.display = "block";

      showToast("Bug ticket " + data.issueKey + " created successfully!", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  });

  function setLoading(loading) {
    analyzeBtn.disabled = loading;
    btnContent.style.display = loading ? "none" : "flex";
    btnLoading.style.display = loading ? "flex" : "none";
  }

  // ── Settings: Load ──
  async function loadSettings() {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      jiraUrl.value = data.jira?.baseUrl || "";
      jiraProject.value = data.jira?.projectKey || "";
      jiraEmail.value = data.jira?.email || "";
      jiraToken.value = data._hasSavedJiraToken ? "••••••••" : "";
      jiraIssueType.value = data.jira?.issueType || "Bug";
      groqApiKey.value = data._hasSavedGroqKey ? "••••••••" : "";
    } catch (err) {
      console.error("Failed to load settings:", err);
    }
  }

  // ── Settings: Save ──
  saveSettingsBtn.addEventListener("click", async () => {
    const settings = {
      jira: {
        baseUrl: jiraUrl.value.trim(),
        projectKey: jiraProject.value.trim(),
        email: jiraEmail.value.trim(),
        apiToken: jiraToken.value,
        issueType: jiraIssueType.value.trim() || "Bug",
      },
      groq: {
        apiKey: groqApiKey.value,
      },
    };

    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Settings saved successfully!", "success");
      } else {
        showToast(data.error || "Failed to save settings.", "error");
      }
    } catch (err) {
      showToast("Failed to save settings: " + err.message, "error");
    }
  });

  // ── Settings: Test JIRA ──
  testJiraBtn.addEventListener("click", async () => {
    // Auto-save before testing
    await saveSettingsBtn.click();
    testJiraBtn.disabled = true;
    jiraTestResult.textContent = "Testing...";
    jiraTestResult.className = "test-result";

    try {
      const res = await fetch("/api/settings/test-jira", { method: "POST" });
      const data = await res.json();
      jiraTestResult.textContent = data.message;
      jiraTestResult.className = "test-result " + (data.success ? "success" : "error");
    } catch (err) {
      jiraTestResult.textContent = "Connection test failed: " + err.message;
      jiraTestResult.className = "test-result error";
    } finally {
      testJiraBtn.disabled = false;
    }
  });

  // ── Settings: Test GROQ ──
  testGroqBtn.addEventListener("click", async () => {
    await saveSettingsBtn.click();
    testGroqBtn.disabled = true;
    groqTestResult.textContent = "Testing...";
    groqTestResult.className = "test-result";

    try {
      const res = await fetch("/api/settings/test-groq", { method: "POST" });
      const data = await res.json();
      groqTestResult.textContent = data.message;
      groqTestResult.className = "test-result " + (data.success ? "success" : "error");
    } catch (err) {
      groqTestResult.textContent = "Connection test failed: " + err.message;
      groqTestResult.className = "test-result error";
    } finally {
      testGroqBtn.disabled = false;
    }
  });

  // ── Toggle Password Visibility ──
  document.getElementById("toggle-jira-token").addEventListener("click", () => {
    const t = jiraToken.type === "password" ? "text" : "password";
    jiraToken.type = t;
  });

  document.getElementById("toggle-groq-key").addEventListener("click", () => {
    const t = groqApiKey.type === "password" ? "text" : "password";
    groqApiKey.type = t;
  });

  // ── Toast Notifications ──
  function showToast(message, type) {
    const toast = document.createElement("div");
    toast.className = "toast toast-" + type;
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("toast-exit");
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // ── Initial load ──
  loadSettings();
})();
