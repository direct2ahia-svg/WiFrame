import {
  Braces,
  ChevronDown,
  Download,
  FileImage,
  FolderDown,
  ImageIcon,
  Info,
  Code,
  Copy,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { CanvasNode, Screen } from "../types";
import { buildFigSpec, downloadJSON, exportScreenAsImage, exportAllScreensAsImages, buildHtmlCss, buildHtmlCssWithEmbeddedImages, downloadHtml, copyToClipboard, buildCanvasDocument, downloadCanvasDocument } from "../exportUtils";

interface Props {
  nodes: Record<string, CanvasNode>;
  rootIds: string[];
  screens: Screen[];
  projectName: string;
}

export function ExportPanel({ nodes, rootIds, screens, projectName }: Props) {
  const [selectedScreenIdx, setSelectedScreenIdx] = useState(0);
  const [exporting, setExporting] = useState<string | null>(null);
  const [showFigmaGuide, setShowFigmaGuide] = useState(false);

  const handleExportScreen = async (format: "png" | "jpeg") => {
    const screen = screens[selectedScreenIdx];
    if (!screen) return;
    const key = `${format}-${selectedScreenIdx}`;
    setExporting(key);
    await exportScreenAsImage(screen, nodes, format);
    setExporting(null);
  };

  const handleExportAll = async (format: "png" | "jpeg") => {
    setExporting(`all-${format}`);
    await exportAllScreensAsImages(screens, nodes, format);
    setExporting(null);
  };

  const handleExportFigSpec = () => {
    const spec = buildFigSpec(projectName, nodes, rootIds, screens);
    downloadJSON(spec, `${projectName.replace(/\s+/g, "-").toLowerCase()}-figspec.json`);
  };

  const handleExportHtml = async () => {
    const screen = screens[selectedScreenIdx];
    if (!screen) return;
    setExporting(`html-${selectedScreenIdx}`);
    const { html } = buildHtmlCss(screen, nodes, projectName);
    downloadHtml(html, `${screen.name.replace(/\s+/g, "-").toLowerCase()}.html`);
    toast.success("HTML exported");
    setExporting(null);
  };

  const handleCopyHtml = async () => {
    const screen = screens[selectedScreenIdx];
    if (!screen) return;
    setExporting(`copy-${selectedScreenIdx}`);
    const { html } = buildHtmlCss(screen, nodes, projectName);
    try {
      await copyToClipboard(html);
      toast.success("HTML copied to clipboard");
    } catch (err) {
      toast.error("Failed to copy to clipboard");
    }
    setExporting(null);
  };

  const handleExportHtmlOffline = async () => {
    const screen = screens[selectedScreenIdx];
    if (!screen) return;
    setExporting(`html-offline-${selectedScreenIdx}`);
    const { html } = await buildHtmlCssWithEmbeddedImages(screen, nodes, projectName);
    downloadHtml(html, `${screen.name.replace(/\s+/g, "-").toLowerCase()}-offline.html`);
    toast.success("Offline HTML exported");
    setExporting(null);
  };

  const handleExportJson = () => {
    downloadCanvasDocument(projectName, nodes, rootIds, screens);
    toast.success("Canvas document exported");
  };

  const Btn = ({
    label, icon: Icon, onClick, loading, variant = "default",
  }: {
    label: string; icon: React.ElementType; onClick: () => void;
    loading?: boolean; variant?: "default" | "primary";
  }) => (
    <button
      onClick={onClick}
      disabled={!!loading}
      className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
        variant === "primary"
          ? "bg-primary text-white hover:bg-primary/90"
          : "border border-border bg-secondary text-foreground hover:bg-secondary/80"
      }`}
    >
      {loading ? (
        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <Icon className="h-3.5 w-3.5" />
      )}
      {label}
    </button>
  );

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="shrink-0 border-b border-border px-3 py-2">
        <div className="flex items-center gap-1.5">
          <FolderDown className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Export</span>
        </div>
      </div>

      <div className="space-y-4 p-3">

        {/* Per-screen PNG/JPEG */}
        <section className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            <FileImage className="h-3 w-3" /> Screen Export
          </h3>

          {screens.length === 0 ? (
            <p className="text-xs text-muted-foreground opacity-60">Generate a design first to export screens.</p>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[10px] text-muted-foreground">Select screen</label>
                <select
                  value={selectedScreenIdx}
                  onChange={(e) => setSelectedScreenIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-2.5 py-2 text-xs text-foreground outline-none focus:border-primary"
                >
                  {screens.map((s, i) => (
                    <option key={s.id} value={i}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Btn label="PNG (2×)" icon={ImageIcon}
                  onClick={() => handleExportScreen("png")}
                  loading={exporting === `png-${selectedScreenIdx}`} />
                <Btn label="JPEG (2×)" icon={ImageIcon}
                  onClick={() => handleExportScreen("jpeg")}
                  loading={exporting === `jpeg-${selectedScreenIdx}`} />
              </div>
            </>
          )}
        </section>

        {/* Batch export */}
        {screens.length > 1 && (
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              <FolderDown className="h-3 w-3" /> All Screens
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <Btn label="All PNG" icon={Download}
                onClick={() => handleExportAll("png")}
                loading={exporting === "all-png"} />
              <Btn label="All JPEG" icon={Download}
                onClick={() => handleExportAll("jpeg")}
                loading={exporting === "all-jpeg"} />
            </div>
          </section>
        )}

        {/* FigSpec JSON */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            <Braces className="h-3 w-3" /> Figma Export
          </h3>
          <div className="rounded-xl border border-border bg-background/60 p-2.5">
            <div className="mb-1.5 font-mono text-[10px] text-muted-foreground space-y-0.5">
              <div>project: <span className="text-foreground">"{projectName}"</span></div>
              <div>screens: <span className="text-accent">{screens.length}</span></div>
              <div>nodes: <span className="text-accent">{Object.keys(nodes).length}</span></div>
            </div>
            <Btn label="Download FigSpec JSON" icon={Braces} onClick={handleExportFigSpec} variant="primary" />
          </div>

          {/* Figma guide */}
          <button
            onClick={() => setShowFigmaGuide((v) => !v)}
            className="flex w-full items-center gap-1.5 text-[10px] text-muted-foreground hover:text-foreground"
          >
            <Info className="h-3 w-3 shrink-0" />
            How to import into Figma
            <ChevronDown className={`ml-auto h-3 w-3 transition-transform ${showFigmaGuide ? "rotate-180" : ""}`} />
          </button>

          {showFigmaGuide && (
            <div className="rounded-xl border border-border bg-background/40 p-3 text-[11px] text-muted-foreground space-y-2">
              <p className="font-semibold text-foreground">Figma Import Steps</p>
              <ol className="space-y-1.5 list-decimal list-inside">
                <li>Download the FigSpec JSON file above</li>
                <li>In Figma, open the <strong className="text-foreground">Plugins menu → Development → Import from JSON</strong></li>
                <li>Alternatively use the <strong className="text-foreground">FigSpec Importer</strong> community plugin</li>
                <li>Select your downloaded JSON file</li>
                <li>All frames and layers will be recreated in Figma</li>
              </ol>
              <p className="text-[10px] opacity-70 mt-2">FigSpec format is compatible with Figma's REST API node structure. RGB values are normalized 0–1.</p>
            </div>
          )}
        </section>

        {/* HTML/CSS Export */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            <Code className="h-3 w-3" /> HTML & CSS
          </h3>
          {screens.length === 0 ? (
            <p className="text-xs text-muted-foreground opacity-60">Generate a design first to export HTML.</p>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-muted-foreground">Export selected screen as standalone HTML with embedded CSS.</p>
              <div className="grid grid-cols-3 gap-2">
                <Btn label="HTML File" icon={Download}
                  onClick={handleExportHtml}
                  loading={exporting === `html-${selectedScreenIdx}`} />
                <Btn label="HTML Offline" icon={Download}
                  onClick={handleExportHtmlOffline}
                  loading={exporting === `html-offline-${selectedScreenIdx}`} />
                <Btn label="Copy HTML" icon={Copy}
                  onClick={handleCopyHtml}
                  loading={exporting === `copy-${selectedScreenIdx}`} />
              </div>
            </div>
          )}
        </section>

        {/* Canvas JSON Export */}
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            <Braces className="h-3 w-3" /> Canvas Document
          </h3>
          <div className="rounded-xl border border-border bg-background/60 p-2.5">
            <p className="mb-2.5 text-[11px] text-muted-foreground">Export all screens and nodes as clean JSON for developers.</p>
            <Btn label="Download JSON Document" icon={Braces} onClick={handleExportJson} variant="primary" />
          </div>
        </section>

        {/* Sticky note */}
        <div className="rounded-xl border border-yellow-300/20 bg-yellow-300/10 p-3 text-yellow-100 [font-family:Caveat,cursive] text-lg leading-snug">
          Exported designs stay editable in Figma — every layer is preserved.
        </div>
      </div>
    </div>
  );
}
