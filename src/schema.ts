import { z } from "zod";

export const fisheyeMoireSchema = z.object({
  // iOS SMS screen content
  unreadCount: z.string(),
  senderNumber: z.string(),
  serviceLabel: z.string(),
  timestampLabel: z.string(),
  batteryLevel: z.string(),
  line1Prefix: z.string(),
  line1Underlined: z.string(),
  line2Underlined: z.string(),
  line2Suffix: z.string(),
  line3Text: z.string(),
  line4Text: z.string(),
  highlightText: z.string(),
  highlightColor: z.string(),

  // Timeline (in frames at 30fps)
  cameraStartFrame: z.number(),
  cameraEndFrame: z.number(),
  highlightStartFrame: z.number(),
  highlightEndFrame: z.number(),

  // 3D camera pose: start -> end (degrees & normalized coords)
  startScale: z.number(),
  endScale: z.number(),
  startRotateX: z.number(),
  endRotateX: z.number(),
  startRotateY: z.number(),
  endRotateY: z.number(),
  startRotateZ: z.number(),
  endRotateZ: z.number(),
  startPanX: z.number(),
  endPanX: z.number(),
  startPanY: z.number(),
  endPanY: z.number(),

  // Optical lens effects: Fisheye + Moiré + Vignette
  fisheyeK1: z.number(),
  fisheyeK2: z.number(),
  moireIntensity: z.number(),
  scanlineDensity: z.number(),
  vignetteStrength: z.number(),
});

export type FisheyeMoireProps = z.infer<typeof fisheyeMoireSchema>;

export const DEFAULT_FISHEYE_MOIRE_PROPS: FisheyeMoireProps = {
  unreadCount: "52",
  senderNumber: "10688037970779",
  serviceLabel: "信息 · 短信",
  timestampLabel: "前天 21:07",
  batteryLevel: "34",
  line1Prefix: "【浙江大学】欢迎您在\u200A",
  line1Underlined: "2026年09月04",
  line2Underlined: "日~2026年09月04日",
  line2Suffix: "访问紫金港校区。",
  line3Text: "请凭支付宝“浙大通”小程序通行码或本人",
  line4Text: "身份证进入校园。",
  highlightText: "浙大",
  highlightColor: "#F2D42B",

  cameraStartFrame: 0,
  cameraEndFrame: 30,
  highlightStartFrame: 30,
  highlightEndFrame: 50,

  startScale: 1.66,
  endScale: 1.52,
  startRotateX: 2.0,
  endRotateX: 10.0,
  startRotateY: 1.5,
  endRotateY: 28.0,
  startRotateZ: 0.0,
  endRotateZ: 1.0,
  startPanX: 0.035,
  endPanX: 0.145,
  startPanY: 0.028,
  endPanY: 0.038,

  fisheyeK1: 0.34,
  fisheyeK2: 0.11,
  moireIntensity: 0.32,
  scanlineDensity: 255,
  vignetteStrength: 0.62,
};
