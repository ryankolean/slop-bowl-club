---
paths:
  - "src/motion/**"
  - "src/components/Bowl/**"
---

# Motion

- GSAP only through `useGSAP` with a `scope`, so everything cleans up on unmount.
- Animate only `transform` and `opacity` (plus DrawSVG stroke offset). Layout snaps; Flip covers the change.
- Register every timeline with the motion registry so replay and reduced motion can reach it.
- Every animation has a `prefers-reduced-motion` branch as the spec describes.
- Decode images (`img.decode()`) before an entrance starts, never during it.
