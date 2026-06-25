import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildHtmlCss, buildHtmlCssWithEmbeddedImages } from "../exportUtils";
import type { CanvasNode, Screen } from "../types";

describe("exportUtils", () => {
  const screen: Screen = {
    id: "screen-1",
    name: "Test Screen",
    rootIds: ["node-1"],
  };

  const baseNode: CanvasNode = {
    id: "node-1",
    type: "frame",
    name: "Frame",
    x: 0,
    y: 0,
    width: 320,
    height: 240,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    isMask: false,
    parentId: null,
    children: [],
    fillType: "solid",
    fill: "#ffffff",
    fillOpacity: 1,
    gradientStart: "#ffffff",
    gradientEnd: "#ffffff",
    gradientAngle: 0,
    stroke: "none",
    strokeWidth: 0,
    strokeStyle: "solid",
    cornerRadius: 0,
    effects: [],
    content: "",
    fontFamily: "Inter",
    fontSize: 16,
    fontWeight: 400,
    textAlign: "left",
    lineHeight: 1.2,
    letterSpacing: 0,
    textColor: "#000000",
    clipContent: false,
    autoLayout: false,
    autoLayoutDir: "HORIZONTAL",
    autoLayoutSpacing: 0,
    autoLayoutPad: 0,
    constraints: {
      horizontal: "MIN",
      vertical: "MIN",
    },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds HTML for a simple screen", () => {
    const nodes = { "node-1": baseNode };
    const { html } = buildHtmlCss(screen, nodes, "My Project");
    expect(html).toContain("<title>Test Screen - My Project</title>");
    expect(html).toContain("class=\"wiframe-canvas\"");
  });

  it("embeds images as base64 data URLs", async () => {
    const imageNode: CanvasNode = {
      ...baseNode,
      id: "node-2",
      name: "Image",
      type: "image",
      imageUrl: "https://example.com/test.png",
      imageFit: "cover",
      children: [],
    };
    const nodes = { "node-1": { ...baseNode, children: ["node-2"] }, "node-2": imageNode };
    const screenWithImage: Screen = { ...screen, rootIds: ["node-1"] };

    const data = new Blob(["PNGDATA"], { type: "image/png" });
    const response = {
      ok: true,
      blob: vi.fn(async () => data),
    } as any;

    vi.stubGlobal("fetch", vi.fn(async () => response));

    const { html } = await buildHtmlCssWithEmbeddedImages(screenWithImage, nodes, "My Project");
    expect(html).toContain("data:image/png;base64,");
    expect(html).toContain("<img src=\"data:image/png;base64,");
  });
});
