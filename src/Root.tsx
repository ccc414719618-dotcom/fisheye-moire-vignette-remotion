import React from "react";
import { Composition } from "remotion";
import { FisheyeMoireComposition } from "./FisheyeMoireComposition";
import { DEFAULT_FISHEYE_MOIRE_PROPS, fisheyeMoireSchema } from "./schema";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="FisheyeMoireVignette"
      component={FisheyeMoireComposition}
      durationInFrames={60}
      fps={30}
      width={1080}
      height={1102}
      schema={fisheyeMoireSchema}
      defaultProps={DEFAULT_FISHEYE_MOIRE_PROPS}
    />
  );
};
