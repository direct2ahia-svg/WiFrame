import type { CanvasNode, Screen } from "./types";

const SESSION_KEY = "wiframe-session-v2";

export interface SessionData {
  nodes: Record<string, CanvasNode>;
  rootIds: string[];
  screens: Screen[];
  projectName: string;
  zoom: number;
  pan: { x: number; y: number };
  savedAt: number;
}

export function saveSession(data: Omit<SessionData, "savedAt">): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
  } catch { /* storage full or unavailable */ }
}

export function loadSession(): SessionData | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionData;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

/** Download the current session as a .wiframe JSON file */
export function exportSessionFile(data: Omit<SessionData, "savedAt">, projectName: string): void {
  const payload = JSON.stringify({ ...data, savedAt: Date.now() }, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${projectName.replace(/\s+/g, "-").toLowerCase()}.wiframe`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Read a .wiframe file from a FileList input */
export function importSessionFile(file: File): Promise<SessionData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string) as SessionData;
        resolve(data);
      } catch (err) {
        reject(new Error("Invalid .wiframe file"));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

// ---------------- AI usage tracking and prompt history ----------------
const AI_USAGE_KEY = "wiframe-ai-usage-v1";
const PROMPT_HISTORY_KEY = "wiframe-prompt-history-v1";

export interface AIEvent {
  id: string;
  ts: number;
  prompt?: string;
  model?: string;
  endpoint?: string;
  status: "started" | "succeeded" | "failed";
  durationMs?: number;
  httpStatus?: number;
  error?: string;
}

export function recordAIEvent(evt: AIEvent) {
  try {
    const raw = localStorage.getItem(AI_USAGE_KEY);
    const arr: AIEvent[] = raw ? JSON.parse(raw) : [];
    arr.push(evt);
    localStorage.setItem(AI_USAGE_KEY, JSON.stringify(arr.slice(-500)));
  } catch { /* ignore storage errors */ }
}

export function getAIEvents(): AIEvent[] {
  try {
    const raw = localStorage.getItem(AI_USAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function clearAIEvents() {
  try { localStorage.removeItem(AI_USAGE_KEY); } catch {}
}

export interface PromptHistoryEntry {
  id: string;
  ts: number;
  prompt: string;
  model?: string;
  endpoint?: string;
  meta?: Record<string, unknown>;
}

export function savePromptHistory(entry: PromptHistoryEntry) {
  try {
    const raw = localStorage.getItem(PROMPT_HISTORY_KEY);
    const arr: PromptHistoryEntry[] = raw ? JSON.parse(raw) : [];
    arr.push(entry);
    localStorage.setItem(PROMPT_HISTORY_KEY, JSON.stringify(arr.slice(-200)));
  } catch { }
}

export function getPromptHistory(): PromptHistoryEntry[] {
  try { const raw = localStorage.getItem(PROMPT_HISTORY_KEY); return raw ? JSON.parse(raw) : []; } catch { return []; }
}

export function clearPromptHistory() { try { localStorage.removeItem(PROMPT_HISTORY_KEY); } catch {} }

