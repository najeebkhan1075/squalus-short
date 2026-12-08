import React from "react";
import { Composition } from "remotion";
import { SqualusShort, SQUALUS_FRAMES } from "./videos/squalus/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SqualusShort" component={SqualusShort} durationInFrames={SQUALUS_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
