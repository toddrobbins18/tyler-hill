import jsPDF from "jspdf";
import type { LevelRecord } from "@/lib/swimProgram";
import {
  getSwimProgressLevelDef,
  readNestSkillStatus,
  type SwimProgressReportLevel,
  type SwimProgressSkillDef,
} from "@/lib/swimProgressSkills";

/** Checkbox position on chart image (pixels, top-left origin). */
export type SwimChartCheckbox = {
  skillId: string;
  x: number;
  y: number;
};

/** Shell-icon centers on `public/swim-charts/red-cross-1.jpg` (793×1024). One column of skills. */
const RED_CROSS_1_SHELL_CENTERS: { skillId: string; cx: number; cy: number }[] = [
  { skillId: "1A1", cx: 326, cy: 291 },
  { skillId: "1A2", cx: 326, cy: 322 },
  { skillId: "1A3", cx: 327, cy: 353 },
  { skillId: "1A4", cx: 327, cy: 384 },
  { skillId: "1B1", cx: 325, cy: 431 },
  { skillId: "1B2", cx: 326, cy: 459 },
  { skillId: "1B3", cx: 324, cy: 489 },
  { skillId: "1B4", cx: 326, cy: 518 },
  { skillId: "1B5", cx: 325, cy: 546 },
  { skillId: "1B6", cx: 325, cy: 572 },
  { skillId: "1C1", cx: 325, cy: 625 },
  { skillId: "1C2", cx: 324, cy: 652 },
  { skillId: "1C3", cx: 324, cy: 679 },
  { skillId: "1C4", cx: 325, cy: 706 },
  { skillId: "EXIT1", cx: 45, cy: 797 },
  { skillId: "EXIT2", cx: 45, cy: 853 },
];

export const RED_CROSS_1_CHART = {
  width: 793,
  height: 1024,
  assetFile: "red-cross-1.jpg",
} as const;

function buildRedCross1Checkboxes(): SwimChartCheckbox[] {
  const size = 16;
  return RED_CROSS_1_SHELL_CENTERS.map(({ skillId, cx, cy }) => ({
    skillId,
    x: Math.round(cx - size / 2),
    y: Math.round(cy - size / 2),
  }));
}

export const RED_CROSS_1_CHECKBOXES = buildRedCross1Checkboxes();

function boxesAt(skillIds: string[], x: number, centersY: number[], offset = 8): SwimChartCheckbox[] {
  return skillIds.map((skillId, index) => ({
    skillId,
    x: x - offset,
    y: centersY[index]! - offset,
  }));
}

/** Calibrated against `public/swim-charts/red-cross-2.jpg` (960×1242). */
export const RED_CROSS_2_CHECKBOXES: SwimChartCheckbox[] = [
  ...boxesAt(["2A1", "2A2", "2A3", "2A4", "2A5"], 416, [340, 377, 415, 454, 490]),
  ...boxesAt(["2B1", "2B2", "2B3", "2B4", "2B5"], 416, [549, 584, 619, 654, 689]),
  ...boxesAt(["2C1", "2C2", "2C3", "2C4", "2C5"], 416, [751, 782, 814, 846, 883]),
  ...boxesAt(["EXIT1", "EXIT2", "EXIT3"], 84, [970, 1031, 1076]),
];

/** Calibrated against `public/swim-charts/red-cross-3.jpg` (960×1242). */
export const RED_CROSS_3_CHECKBOXES: SwimChartCheckbox[] = [
  ...boxesAt(["3A1", "3A2", "3A3", "3A4", "3A5", "3A6"], 416, [302, 338, 373, 413, 447, 485]),
  ...boxesAt(["3B1", "3B2", "3B3", "3B4", "3B5", "3B6"], 416, [547, 580, 618, 653, 686, 715]),
  ...boxesAt(["3C1", "3C2", "3C3", "3C4", "3C5", "3C6", "3C7"], 416, [778, 811, 837, 870, 903, 935, 966]),
  ...boxesAt(["EXIT1", "EXIT2"], 84, [1031, 1109]),
];

/** Calibrated against `public/swim-charts/red-cross-4.jpg` (960×1242). */
export const RED_CROSS_4_CHECKBOXES: SwimChartCheckbox[] = [
  ...boxesAt(["4A1", "4A2", "4A3", "4A4", "4A5", "4A6"], 416, [382, 420, 456, 489, 528, 563]),
  ...boxesAt(["4B1", "4B2", "4B3", "4B4", "4B5", "4B6", "4B7"], 416, [633, 668, 702, 736, 774, 807, 841]),
  ...boxesAt(["EXIT1", "EXIT2", "EXIT3", "EXIT4"], 92, [935, 992, 1030, 1082]),
];

export function swimChartPublicPath(levelId: SwimProgressReportLevel): string | null {
  const def = getSwimProgressLevelDef(levelId);
  if (!def) return null;
  return `/swim-charts/${def.chartAssetFile}`;
}

export function listAchievedSkillIds(levelId: SwimProgressReportLevel, levels: LevelRecord): string[] {
  const def = getSwimProgressLevelDef(levelId);
  if (!def) return [];

  const achieved: string[] = [];
  const consider = (skill: SwimProgressSkillDef) => {
    if (!skill.nestKey) return;
    if (readNestSkillStatus(levels, skill.nestKey) === "A") achieved.push(skill.id);
  };

  for (const group of def.groups) {
    for (const skill of group.skills) consider(skill);
  }
  for (const skill of def.exitSkills ?? []) consider(skill);
  return achieved;
}

export function getChartCheckboxes(levelId: SwimProgressReportLevel): SwimChartCheckbox[] {
  if (levelId === "red-cross-1") return RED_CROSS_1_CHECKBOXES;
  if (levelId === "red-cross-2") return RED_CROSS_2_CHECKBOXES;
  if (levelId === "red-cross-3") return RED_CROSS_3_CHECKBOXES;
  if (levelId === "red-cross-4") return RED_CROSS_4_CHECKBOXES;
  return [];
}

function loadChartImage(src: string): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas not supported"));
        return;
      }
      ctx.drawImage(img, 0, 0);
      resolve({
        dataUrl: canvas.toDataURL("image/jpeg", 0.92),
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    };
    img.onerror = () => reject(new Error(`Failed to load chart image: ${src}`));
    img.src = src;
  });
}

function drawCheckmark(doc: jsPDF, x: number, y: number, size = 16) {
  doc.setDrawColor(22, 101, 52);
  doc.setLineWidth(2.8);
  doc.setLineCap("round");
  doc.line(x, y + size * 0.55, x + size * 0.32, y + size * 0.88);
  doc.line(x + size * 0.32, y + size * 0.88, x + size * 0.95, y + size * 0.12);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").slice(0, 60) || "camper";
}

export type SwimProgressPdfResult =
  | { ready: false; reason: string }
  | { ready: true; filename: string; base64: string; mimeType: "application/pdf" };

export async function buildSwimProgressPdf(params: {
  levelId: SwimProgressReportLevel;
  levels: LevelRecord;
  childName: string;
}): Promise<SwimProgressPdfResult> {
  const chartPath = swimChartPublicPath(params.levelId);
  if (!chartPath) {
    return { ready: false, reason: "No chart configured for this level" };
  }

  const checkboxes = getChartCheckboxes(params.levelId);
  if (checkboxes.length === 0) {
    return { ready: false, reason: "Checkbox layout not configured for this level" };
  }

  try {
    const chart = await loadChartImage(chartPath);
    const achieved = new Set(listAchievedSkillIds(params.levelId, params.levels));

    const doc = new jsPDF({
      orientation: chart.width >= chart.height ? "landscape" : "portrait",
      unit: "px",
      format: [chart.width, chart.height],
      hotfixes: ["px_scaling"],
    });

    doc.addImage(chart.dataUrl, "JPEG", 0, 0, chart.width, chart.height);

    for (const box of checkboxes) {
      if (achieved.has(box.skillId)) {
        drawCheckmark(doc, box.x, box.y);
      }
    }

    const pdfBase64 = doc.output("datauristring").split(",")[1] ?? "";
    if (!pdfBase64) {
      return { ready: false, reason: "Failed to encode PDF" };
    }

    const levelLabel = params.levelId.replace("red-cross-", "Red-Cross-");
    const filename = `${sanitizeFilename(params.childName)}-${levelLabel}-Skills-Chart.pdf`;

    return {
      ready: true,
      filename,
      base64: pdfBase64,
      mimeType: "application/pdf",
    };
  } catch (err) {
    return {
      ready: false,
      reason: err instanceof Error ? err.message : "Failed to build skills chart PDF",
    };
  }
}
