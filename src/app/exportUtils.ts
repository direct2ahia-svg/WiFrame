import type { CanvasNode, Screen } from "./types";
import { hexToRgbNorm } from "./nodeUtils";
import { renderSceneForExport } from "./canvasRenderer";

interface FigColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

interface FigFill {
  type: "SOLID" | "GRADIENT_LINEAR";
  opacity: number;
  color?: FigColor;
  gradientStops?: Array<{ position: number; color: FigColor }>;
}

interface FigNode {
  id: string;
  name: string;
  type: string;
  absoluteBoundingBox: { x: number; y: number; width: number; height: number };
  fills: FigFill[];
  strokes: FigFill[];
  strokeWeight?: number;
  cornerRadius?: number;
  opacity: number;
  rotation?: number;
  isMask: boolean;
  effects: unknown[];
  children?: FigNode[];
  characters?: string;
  style?: {
    fontFamily: string;
    fontPostScriptName?: string;
    fontWeight: number;
    fontSize: number;
    textAlignHorizontal: "LEFT" | "CENTER" | "RIGHT";
    lineHeightPercent?: number;
  };
  layoutMode?: string;
  itemSpacing?: number;
  paddingLeft?: number;
  clipsContent?: boolean;
}

const TYPE_MAP: Record<string, string> = {
  frame: "FRAME",
  rect: "RECTANGLE",
  ellipse: "ELLIPSE",
  line: "LINE",
  arrow: "LINE",
  text: "TEXT",
  image: "RECTANGLE",
  pen: "VECTOR",
  group: "GROUP",
};

function nodeToFig(
  node: CanvasNode,
  nodes: Record<string, CanvasNode>
): FigNode {
  const rgb = node.fill && node.fill !== "none" ? hexToRgbNorm(node.fill) : null;
  const strokeRgb =
    node.stroke && node.stroke !== "none"
      ? hexToRgbNorm(node.stroke)
      : null;

  const fills: FigFill[] = rgb
    ? [{ type: "SOLID", opacity: node.fillOpacity ?? 1, color: { ...rgb, a: 1 } }]
    : [];

  const strokes: FigFill[] = strokeRgb
    ? [{ type: "SOLID", opacity: 1, color: { ...strokeRgb, a: 1 } }]
    : [];

  const fig: FigNode = {
    id: node.id,
    name: node.name,
    type: TYPE_MAP[node.type] || "RECTANGLE",
    absoluteBoundingBox: {
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
    },
    fills,
    strokes,
    strokeWeight: node.strokeWidth || 0,
    cornerRadius: node.cornerRadius || 0,
    opacity: node.opacity ?? 1,
    rotation: node.rotation || 0,
    isMask: node.isMask || false,
    effects: [],
    children: node.children
      .map((cid) => nodes[cid])
      .filter(Boolean)
      .map((child) => nodeToFig(child, nodes)),
  };

  if (node.type === "text") {
    fig.characters = node.content || "";
    fig.style = {
      fontFamily: node.fontFamily || "Inter",
      fontWeight: node.fontWeight || 400,
      fontSize: node.fontSize || 16,
      textAlignHorizontal:
        node.textAlign === "center"
          ? "CENTER"
          : node.textAlign === "right"
          ? "RIGHT"
          : "LEFT",
    };
  }

  if (node.type === "frame") {
    fig.clipsContent = node.clipContent ?? true;
    if (node.autoLayout) {
      fig.layoutMode = node.autoLayoutDir || "HORIZONTAL";
      fig.itemSpacing = node.autoLayoutSpacing ?? 8;
      fig.paddingLeft = node.autoLayoutPad ?? 16;
    }
  }

  return fig;
}

export interface FigSpecExport {
  wiframeProject: string;
  version: string;
  exportedAt: string;
  platform: "web";
  screens: Array<{ id: string; name: string }>;
  document: {
    type: "DOCUMENT";
    children: FigNode[];
  };
}

export function buildFigSpec(
  projectName: string,
  nodes: Record<string, CanvasNode>,
  rootIds: string[],
  screens: Screen[]
): FigSpecExport {
  const children = rootIds
    .map((id) => nodes[id])
    .filter(Boolean)
    .map((n) => nodeToFig(n, nodes));

  return {
    wiframeProject: projectName,
    version: "2026.2.0",
    exportedAt: new Date().toISOString(),
    platform: "web",
    screens: screens.map((s) => ({ id: s.id, name: s.name })),
    document: {
      type: "DOCUMENT",
      children,
    },
  };
}

export function downloadJSON(data: unknown, filename = "wiframe-export.json") {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  downloadBlob(blob, filename);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Image export ─────────────────────────────────────────────────────────────

export async function exportScreenAsImage(
  screen: Screen,
  nodes: Record<string, CanvasNode>,
  format: "png" | "jpeg",
  scale = 2
): Promise<void> {
  const artboard = nodes[screen.rootIds[0]];
  if (!artboard) {
    console.warn("exportScreenAsImage: no artboard for screen", screen.name);
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = artboard.width * scale;
  canvas.height = artboard.height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // For JPEG, fill a white background first (JPEG has no transparency)
  if (format === "jpeg") {
    ctx.fillStyle = artboard.fill && artboard.fill !== "none" ? artboard.fill : "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  renderSceneForExport(ctx, artboard, nodes, scale);

  const safeName = screen.name.replace(/[^a-zA-Z0-9_-]/g, "-");
  const filename = `${safeName}.${format}`;
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";

  canvas.toBlob(
    (blob) => { if (blob) downloadBlob(blob, filename); },
    mimeType,
    0.95
  );
}

export async function exportAllScreensAsImages(
  screens: Screen[],
  nodes: Record<string, CanvasNode>,
  format: "png" | "jpeg"
): Promise<void> {
  for (let i = 0; i < screens.length; i++) {
    await exportScreenAsImage(screens[i], nodes, format);
    // Small delay so the browser doesn't block sequential downloads
    await new Promise((r) => setTimeout(r, 120));
  }
}

// ─── HTML/CSS export ──────────────────────────────────────────────────────────

function nodeToHtmlStyle(node: CanvasNode): string {
  const styles: string[] = [];
  
  styles.push(`position: absolute`);
  styles.push(`left: ${node.x}px`);
  styles.push(`top: ${node.y}px`);
  styles.push(`width: ${node.width}px`);
  styles.push(`height: ${node.height}px`);
  
  if (node.rotation !== 0) {
    styles.push(`transform: rotate(${node.rotation}deg)`);
  }
  
  if (node.opacity !== 1) {
    styles.push(`opacity: ${node.opacity}`);
  }
  
  if (node.fillType !== "none" && node.fill) {
    styles.push(`background-color: ${node.fill}`);
  }
  
  if (node.stroke && node.stroke !== "none" && node.strokeWidth) {
    styles.push(`border: ${node.strokeWidth}px ${node.strokeStyle || "solid"} ${node.stroke}`);
  }
  
  if (node.cornerRadius > 0) {
    styles.push(`border-radius: ${node.cornerRadius}px`);
  }
  
  if (node.type === "text" && node.content) {
    styles.push(`font-family: ${node.fontFamily || "Inter, sans-serif"}`);
    styles.push(`font-size: ${node.fontSize || 16}px`);
    styles.push(`font-weight: ${node.fontWeight || 400}`);
    styles.push(`text-align: ${node.textAlign || "left"}`);
    if (node.textColor) {
      styles.push(`color: ${node.textColor}`);
    }
    if (node.lineHeight > 0) {
      styles.push(`line-height: ${node.lineHeight}`);
    }
    if (node.letterSpacing !== 0) {
      styles.push(`letter-spacing: ${node.letterSpacing}px`);
    }
  }
  
  if (node.type === "ellipse") {
    styles.push(`border-radius: 50%`);
  }
  
  // Effects (simple drop shadow)
  if (node.effects && node.effects.length > 0) {
    const shadows = node.effects
      .filter(e => e.type === "DROP_SHADOW" && e.visible)
      .map(e => `${e.x}px ${e.y}px ${e.blur}px ${e.spread}px ${e.color}`)
      .join(", ");
    if (shadows) {
      styles.push(`box-shadow: ${shadows}`);
    }
  }
  
  return styles.join("; ");
}

/** Convert image URL to base64 data URL (for offline exports) */
async function urlToBase64(url: string): Promise<string> {
  try {
    // Skip if already a data URL
    if (url.startsWith("data:")) return url;
    
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch ${url}`);
    
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn(`Failed to embed image ${url}:`, err);
    return url; // Fall back to URL if embedding fails
  }
}

function nodeToHtml(node: CanvasNode, nodes: Record<string, CanvasNode>, indent = 2, embedImages = false): string {
  if (!node.visible) return "";
  
  const pad = " ".repeat(indent);
  const style = nodeToHtmlStyle(node);
  
  let html = `${pad}<div class="wiframe-node" style="${style}">`;
  
  if (node.type === "text" && node.content) {
    html += node.content.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  } else if (node.type === "image" && node.imageUrl) {
    // imageUrl will be replaced with base64 in buildHtmlCssAsync if embedImages=true
    const src = embedImages && !node.imageUrl.startsWith("data:") ? `[BASE64_${node.id}]` : node.imageUrl;
    html += `\n${pad}  <img src="${src}" style="width: 100%; height: 100%; object-fit: ${node.imageFit || "cover"}; display: block;" alt="${node.name}" />\n${pad}`;
  }
  
  if (node.children.length > 0) {
    if (node.type !== "text" && node.type !== "image") {
      html += "\n";
      node.children.forEach(childId => {
        const child = nodes[childId];
        if (child) {
          html += nodeToHtml(child, nodes, indent + 2, embedImages);
        }
      });
      html += pad;
    }
  }
  
  html += `</div>\n`;
  return html;
}

export function buildHtmlCss(
  screen: Screen,
  nodes: Record<string, CanvasNode>,
  projectName: string
): { html: string; css: string } {
  const artboard = nodes[screen.rootIds[0]];
  if (!artboard) {
    return { html: "", css: "" };
  }
  
  // Build HTML
  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${screen.name} - ${projectName}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f5f5f5;
      padding: 20px;
    }
    
    .wiframe-container {
      max-width: ${artboard.width + 40}px;
      margin: 0 auto;
      background: white;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.24);
      padding: 0;
      overflow: hidden;
    }
    
    .wiframe-canvas {
      position: relative;
      width: ${artboard.width}px;
      height: ${artboard.height}px;
      background: ${artboard.fill && artboard.fill !== "none" ? artboard.fill : "#FFFFFF"};
      overflow: hidden;
    }
    
    .wiframe-node {
      box-sizing: border-box;
    }
    
    .wiframe-node img {
      pointer-events: none;
    }
    
    @media (max-width: 768px) {
      .wiframe-container {
        transform: scale(0.8);
        transform-origin: top center;
      }
    }
  </style>
</head>
<body>
  <div class="wiframe-container">
    <div class="wiframe-canvas">
`;
  
  // Add all root nodes for this screen
  screen.rootIds.forEach(rootId => {
    const node = nodes[rootId];
    if (node) {
      html += nodeToHtml(node, nodes, 6, false);
    }
  });
  
  html += `    </div>
  </div>
</body>
</html>`;
  
  return { html, css: "" };
}

/** Build HTML with embedded base64 images for fully offline use */
export async function buildHtmlCssWithEmbeddedImages(
  screen: Screen,
  nodes: Record<string, CanvasNode>,
  projectName: string
): Promise<{ html: string; css: string }> {
  const artboard = nodes[screen.rootIds[0]];
  if (!artboard) {
    return { html: "", css: "" };
  }
  
  // Collect all image nodes and convert to base64
  const imageMap: Record<string, string> = {};
  const imageNodes: CanvasNode[] = [];
  
  function collectImages(node: CanvasNode) {
    if (node.type === "image" && node.imageUrl) {
      imageNodes.push(node);
    }
    node.children.forEach(childId => {
      const child = nodes[childId];
      if (child) collectImages(child);
    });
  }
  
  screen.rootIds.forEach(rootId => {
    const node = nodes[rootId];
    if (node) collectImages(node);
  });
  
  // Convert images to base64 in parallel
  await Promise.all(
    imageNodes.map(async (node) => {
      imageMap[node.id] = await urlToBase64(node.imageUrl!);
    })
  );
  
  // Build HTML with embedded images
  let html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${screen.name} - ${projectName}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f5f5f5;
      padding: 20px;
    }
    
    .wiframe-container {
      max-width: ${artboard.width + 40}px;
      margin: 0 auto;
      background: white;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.24);
      padding: 0;
      overflow: hidden;
    }
    
    .wiframe-canvas {
      position: relative;
      width: ${artboard.width}px;
      height: ${artboard.height}px;
      background: ${artboard.fill && artboard.fill !== "none" ? artboard.fill : "#FFFFFF"};
      overflow: hidden;
    }
    
    .wiframe-node {
      box-sizing: border-box;
    }
    
    .wiframe-node img {
      pointer-events: none;
    }
    
    @media (max-width: 768px) {
      .wiframe-container {
        transform: scale(0.8);
        transform-origin: top center;
      }
    }
  </style>
</head>
<body>
  <div class="wiframe-container">
    <div class="wiframe-canvas">
`;
  
  // Add all root nodes with embedded images
  screen.rootIds.forEach(rootId => {
    const node = nodes[rootId];
    if (node) {
      let content = nodeToHtml(node, nodes, 6, true);
      // Replace image placeholders with base64
      imageNodes.forEach(imgNode => {
        const placeholder = `[BASE64_${imgNode.id}]`;
        if (content.includes(placeholder)) {
          content = content.replace(placeholder, imageMap[imgNode.id]);
        }
      });
      html += content;
    }
  });
  
  html += `    </div>
  </div>
</body>
</html>`;
  
  return { html, css: "" };
}

export function downloadHtml(html: string, filename: string) {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  downloadBlob(blob, filename);
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  }
  // Fallback for older browsers
  return new Promise((resolve, reject) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    document.body.appendChild(textarea);
    try {
      textarea.select();
      document.execCommand("copy");
      resolve();
    } catch (err) {
      reject(err);
    } finally {
      document.body.removeChild(textarea);
    }
  });
}

// ─── JSON export ──────────────────────────────────────────────────────────────

export interface CanvasDocumentExport {
  project: string;
  version: string;
  exportedAt: string;
  screens: Array<{
    id: string;
    name: string;
    width: number;
    height: number;
    rootIds: string[];
  }>;
  nodes: Record<string, CanvasNode>;
}

export function buildCanvasDocument(
  projectName: string,
  nodes: Record<string, CanvasNode>,
  rootIds: string[],
  screens: Screen[]
): CanvasDocumentExport {
  return {
    project: projectName,
    version: "2026.2.0",
    exportedAt: new Date().toISOString(),
    screens: screens.map(s => ({
      id: s.id,
      name: s.name,
      width: nodes[s.rootIds[0]]?.width || 0,
      height: nodes[s.rootIds[0]]?.height || 0,
      rootIds: s.rootIds,
    })),
    nodes,
  };
}

export function downloadCanvasDocument(
  projectName: string,
  nodes: Record<string, CanvasNode>,
  rootIds: string[],
  screens: Screen[]
) {
  const doc = buildCanvasDocument(projectName, nodes, rootIds, screens);
  downloadJSON(doc, `${projectName.replace(/\s+/g, "-").toLowerCase()}-document.json`);
}
