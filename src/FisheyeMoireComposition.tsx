import React, { useMemo } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { FisheyeMoireCanvas } from "./FisheyeMoireCanvas";
import type { FisheyeMoireProps } from "./schema";
import { renderSmsScreenToCanvas } from "./SmsScreenRenderer";

export const FisheyeMoireComposition: React.FC<FisheyeMoireProps> = (props) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  // Phase 1 (frames 0 -> 30): Smooth ease-in-out cubic 3D camera sweep behind the fisheye lens
  const camProgress = interpolate(
    frame,
    [props.cameraStartFrame, props.cameraEndFrame],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.inOut(Easing.cubic),
    }
  );

  // Phase 2 (frames 30 -> 50): Smooth ease-out cubic yellow highlighter wipe behind target text
  const highlightProgress = interpolate(
    frame,
    [props.highlightStartFrame, props.highlightEndFrame],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    }
  );

  // Offscreen high-DPI canvas holding the flat iOS dark-mode SMS UI
  const sourceCanvas = useMemo(() => {
    if (typeof document === "undefined") return null;
    return document.createElement("canvas");
  }, []);

  if (sourceCanvas) {
    renderSmsScreenToCanvas(sourceCanvas, props, highlightProgress, 1.5);
  }

  const pose = {
    scale: interpolate(camProgress, [0, 1], [props.startScale, props.endScale]),
    rotateX: interpolate(camProgress, [0, 1], [props.startRotateX, props.endRotateX]),
    rotateY: interpolate(camProgress, [0, 1], [props.startRotateY, props.endRotateY]),
    rotateZ: interpolate(camProgress, [0, 1], [props.startRotateZ, props.endRotateZ]),
    panX: interpolate(camProgress, [0, 1], [props.startPanX, props.endPanX]),
    panY: interpolate(camProgress, [0, 1], [props.startPanY, props.endPanY]),
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <FisheyeMoireCanvas
        width={width}
        height={height}
        sourceCanvas={sourceCanvas}
        sourceVersion={frame}
        pose={pose}
        fisheyeK1={props.fisheyeK1}
        fisheyeK2={props.fisheyeK2}
        moireIntensity={props.moireIntensity}
        scanlineDensity={props.scanlineDensity}
        vignetteStrength={props.vignetteStrength}
      />
    </AbsoluteFill>
  );
};
