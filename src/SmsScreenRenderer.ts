import type { FisheyeMoireProps } from "./schema";

const FONT_STACK =
  '"PingFang SC", "Hiragino Sans GB", "SF Pro Display", "SF Pro Text", "Noto Sans SC", "Helvetica Neue", Arial, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws the crisp, high-DPI dark-mode iOS Messages screen onto an offscreen canvas.
 * Logical coordinate space is 1400 x 1428 (generous bleed margins around the 1080 x 1102
 * center viewport so 3D tilt and fisheye warp never expose raw texture edges).
 */
export function renderSmsScreenToCanvas(
  canvas: HTMLCanvasElement,
  props: FisheyeMoireProps,
  highlightProgress: number,
  dpr = 1.5
): void {
  const logicalW = 1400;
  const logicalH = 1428;
  const targetW = Math.round(logicalW * dpr);
  const targetH = Math.round(logicalH * dpr);

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Offset from 1080x1102 inner design coordinates to 1400x1428 canvas with bleed
  const ox = (logicalW - 1080) / 2; // 160
  const oy = (logicalH - 1102) / 2; // 163

  ctx.save();
  ctx.scale(dpr, dpr);

  // 1. Pure black OLED background
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, logicalW, logicalH);

  // 2. Dark translucent iOS navigation header (full bleed horizontally & upward)
  const headerBottom = oy + 258;
  const headerGrad = ctx.createLinearGradient(0, 0, 0, headerBottom);
  headerGrad.addColorStop(0, "#141416");
  headerGrad.addColorStop(1, "#0f0f11");
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, logicalW, headerBottom);

  ctx.fillStyle = "rgba(255, 255, 255, 0.065)";
  ctx.fillRect(0, headerBottom - 1.5, logicalW, 1.5);

  // Translate into the 1080 x 1102 inner composition design space
  ctx.translate(ox, oy);

  // 3. Top-right iOS status bar (Dual-SIM signal bars + Wi-Fi + Battery 34)
  ctx.save();
  const statusY = 26;
  // Dual-SIM signal bars
  const sigX = 768;
  const barW = 7.5;
  const barGap = 5.5;
  const topHeights = [9, 13, 17, 21];
  for (let i = 0; i < 4; i++) {
    const bx = sigX + i * (barW + barGap);
    const bh = topHeights[i];
    ctx.fillStyle = i < 3 ? "#e8e8ed" : "rgba(232,232,237,0.42)";
    drawRoundedRect(ctx, bx, statusY + (21 - bh), barW, bh, 2.5);
    ctx.fill();
    // Bottom SIM dots
    ctx.fillStyle = i < 3 ? "#e8e8ed" : "rgba(232,232,237,0.48)";
    drawRoundedRect(ctx, bx, statusY + 25, barW, 5.5, 2.5);
    ctx.fill();
  }

  // Wi-Fi icon
  const wifiCx = 852;
  const wifiCy = statusY + 24;
  ctx.strokeStyle = "#e8e8ed";
  ctx.lineCap = "round";
  const radii = [21, 14, 7.5];
  radii.forEach((rad, idx) => {
    ctx.lineWidth = idx === 0 ? 4.2 : 3.8;
    ctx.beginPath();
    ctx.arc(wifiCx, wifiCy, rad, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();
  });
  ctx.fillStyle = "#e8e8ed";
  ctx.beginPath();
  ctx.arc(wifiCx, wifiCy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Battery pill with numeric percentage inside
  const batX = 892;
  const batY = statusY + 1;
  const batW = 64;
  const batH = 30;
  ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
  drawRoundedRect(ctx, batX, batY, batW, batH, 8.5);
  ctx.fill();
  ctx.save();
  drawRoundedRect(ctx, batX, batY, batW, batH, 8.5);
  ctx.clip();
  ctx.fillStyle = "#dadadf";
  ctx.fillRect(batX, batY, batW * 0.42, batH);
  ctx.restore();
  // Terminal nub
  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.beginPath();
  ctx.arc(batX + batW + 3.5, batY + batH / 2, 4, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  // Battery number
  ctx.fillStyle = "#111114";
  ctx.font = `700 22px ${FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(props.batteryLevel, batX + batW / 2, batY + batH / 2 + 1);
  ctx.restore();

  // 4. Left unread blue pill badge ("52")
  ctx.save();
  const pillX = 50;
  const pillY = 128;
  const pillW = 78;
  const pillH = 44;
  ctx.fillStyle = "#0b84ff";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 22);
  ctx.fill();
  ctx.fillStyle = "#f2f5fa";
  ctx.font = `600 27px ${FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(props.unreadCount, pillX + pillW / 2, pillY + pillH / 2 + 1);
  ctx.restore();

  // 5. Centered Contact Avatar Circle (iOS silhouette)
  const avatarCx = 562;
  const avatarCy = 104;
  const avatarR = 72;
  ctx.save();
  const avatarGrad = ctx.createLinearGradient(
    avatarCx,
    avatarCy - avatarR,
    avatarCx,
    avatarCy + avatarR
  );
  avatarGrad.addColorStop(0, "#a0a6b0");
  avatarGrad.addColorStop(1, "#7b818c");
  ctx.fillStyle = avatarGrad;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = "#eaebf0";
  // Head
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy - 18, 25, 0, Math.PI * 2);
  ctx.fill();
  // Shoulders
  ctx.beginPath();
  ctx.ellipse(avatarCx, avatarCy + 61, 56, 40, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Sender Number + Chevron
  ctx.save();
  ctx.font = `400 32px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  const numMetrics = ctx.measureText(props.senderNumber);
  const totalW = numMetrics.width + 24;
  const numStartX = avatarCx - totalW / 2;
  const numY = 212;

  ctx.fillStyle = "#e0e0e6";
  ctx.textAlign = "left";
  ctx.fillText(props.senderNumber, numStartX, numY);

  // Subtle iOS chevron '>'
  const chevX = numStartX + numMetrics.width + 10;
  ctx.strokeStyle = "#626268";
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(chevX, numY - 8);
  ctx.lineTo(chevX + 8, numY);
  ctx.lineTo(chevX, numY + 8);
  ctx.stroke();
  ctx.restore();

  // 7. Timestamp metadata centered below header
  ctx.save();
  ctx.fillStyle = "#8c8c92";
  ctx.font = `400 34px ${FONT_STACK}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(props.serviceLabel, 568, 326);
  ctx.fillText(props.timestampLabel, 568, 372);
  ctx.restore();

  // 8. Dark Gray iOS SMS Bubble
  const bubbleX = -162;
  const bubbleY = 418;
  const bubbleW = 1140;
  const bubbleH = 446;
  ctx.save();
  const bubbleGrad = ctx.createLinearGradient(
    bubbleX,
    bubbleY,
    bubbleX,
    bubbleY + bubbleH
  );
  bubbleGrad.addColorStop(0, "#2b2b2e");
  bubbleGrad.addColorStop(1, "#242427");
  ctx.fillStyle = bubbleGrad;
  drawRoundedRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 48);
  ctx.fill();
  ctx.restore();

  // 9. Message text inside bubble + underlines + animated yellow highlighter behind target substring
  ctx.save();
  const fontSize = 61;
  const lineStep = 90;
  const textStartX = -124;
  const line1Y = 516;
  const line2Y = line1Y + lineStep;
  const line3Y = line2Y + lineStep;
  const line4Y = line3Y + lineStep;

  ctx.font = `400 ${fontSize}px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Animated yellow highlighter rectangle behind target substring on line 3
  if (highlightProgress > 0.001 && props.highlightText.length > 0) {
    const idx = props.line3Text.indexOf(props.highlightText);
    if (idx !== -1) {
      const beforeStr = props.line3Text.slice(0, idx);
      const beforeW = ctx.measureText(beforeStr).width;
      const targetW = ctx.measureText(props.highlightText).width;

      const padX = 5;
      const hlX = textStartX + beforeW - padX;
      const hlW = (targetW + padX * 2) * Math.max(0, Math.min(1, highlightProgress));
      const hlY = line3Y - fontSize * 0.96;
      const hlH = fontSize * 1.48;

      ctx.fillStyle = props.highlightColor;
      ctx.fillRect(hlX, hlY, hlW, hlH);
    }
  }

  // Draw crisp off-white message text on top of bubble & highlight
  ctx.fillStyle = "#f0f0f4";

  // Line 1: prefix + underlined date
  ctx.fillText(props.line1Prefix, textStartX, line1Y);
  const l1PrefixW = ctx.measureText(props.line1Prefix).width;
  ctx.fillText(props.line1Underlined, textStartX + l1PrefixW, line1Y);
  const l1UnderW = ctx.measureText(props.line1Underlined).width;

  // Underline 1
  ctx.fillStyle = "rgba(218, 218, 224, 0.62)";
  ctx.fillRect(textStartX + l1PrefixW, line1Y + 9, l1UnderW, 3.4);

  // Line 2: underlined date range + suffix
  ctx.fillStyle = "#f0f0f4";
  ctx.fillText(props.line2Underlined, textStartX, line2Y);
  const l2UnderW = ctx.measureText(props.line2Underlined).width;
  ctx.fillText(props.line2Suffix, textStartX + l2UnderW, line2Y);

  // Underline 2
  ctx.fillStyle = "rgba(218, 218, 224, 0.62)";
  ctx.fillRect(textStartX, line2Y + 9, l2UnderW, 3.4);

  // Line 3 & Line 4
  ctx.fillStyle = "#f0f0f4";
  ctx.fillText(props.line3Text, textStartX, line3Y);
  ctx.fillText(props.line4Text, textStartX, line4Y);

  ctx.restore();
  ctx.restore();
}
