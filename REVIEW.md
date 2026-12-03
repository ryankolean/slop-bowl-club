# REVIEW.md

The checklist for `claude-review.yml` and local `/code-review`. Source: [docs/factory/ci.md](docs/factory/ci.md#reviewmd).

Flag, in this order:

1. **Contract breaks:** changes to `src/contracts/**` or `tests/contract/**` without the `contract-change` label; signatures that differ from [docs/factory/contracts.md](docs/factory/contracts.md).
2. **Ownership:** edits to files outside the task's Owns list in the plan, or outside an edit scope's note. A file listed with an edit scope is owned by that task (the plan's Ownership rules); so is an amendment to the Owns list made in the same PR's first commit. Do not flag those.
3. **Done-when items** with no evidence, or evidence that does not prove the item.
4. **Correctness against the spec section named in the task:** selection rules, grams rounding, codec canonical form, filter semantics, reduced motion.
5. **Security:**
   - unescaped meta in HTMLRewriter;
   - missing Turnstile hostname, action or cdata checks;
   - admin endpoints that do not fail closed;
   - secrets in code or logs;
   - CSP widened;
   - anything billable added.
6. **Performance:**
   - animating anything but transform and opacity;
   - images decoded during an entrance;
   - DOM use in shared modules;
   - D1 calls not batched in the Worker;
   - a bundle-size jump over 10 KB gzipped.
7. **Accessibility:** roles, labels, focus moves per the spec, 44 px targets, color as the only signal.

Do not flag formatting (Prettier and ESLint own it), naming taste or speculative refactors. Mark each finding `blocking` or `nit`.
