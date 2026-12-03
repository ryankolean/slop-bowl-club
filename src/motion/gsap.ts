// The one place motion registers GSAP plugins, so every timeline built here can use DrawSVG for the
// sauce draw. Components register `useGSAP` themselves (src/motion may not import React).
import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";

gsap.registerPlugin(DrawSVGPlugin);

export { gsap };
