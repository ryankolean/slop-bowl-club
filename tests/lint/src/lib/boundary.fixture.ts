// Deliberate boundary violation: shared code under a src/lib path must not import React.
// tests/unit/lint-boundary.test.ts expects ESLint to report no-restricted-imports here.
// eslint.config.js ignores this file so `npm run lint` stays green.
import { useState } from "react";

export const leaked = useState;
