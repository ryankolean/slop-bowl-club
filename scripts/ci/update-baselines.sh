#!/usr/bin/env bash
# Regenerates visual baselines in CI's pinned Playwright image (visual-baselines.yml)
# and copies them into tests/visual/__screenshots__/. CI renders the pushed commit,
# so the branch must be pushed and in sync first.
set -euo pipefail

branch=$(git branch --show-current)
if [ -z "$branch" ] || [ "$branch" = main ]; then
  echo "Run this on a task branch, not main or a detached HEAD." >&2
  exit 1
fi

git fetch -q origin "$branch"
sha=$(git rev-parse HEAD)
if [ "$sha" != "$(git rev-parse "origin/$branch")" ]; then
  echo "Push $branch first: CI renders the pushed commit." >&2
  exit 1
fi

started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
gh workflow run visual-baselines.yml --ref "$branch"

run_id=""
for _ in $(seq 1 30); do
  run_id=$(gh run list --workflow visual-baselines.yml --branch "$branch" --event workflow_dispatch \
    --limit 5 --json databaseId,headSha,createdAt \
    --jq "[.[] | select(.headSha == \"$sha\" and .createdAt >= \"$started\")][0].databaseId // empty")
  [ -n "$run_id" ] && break
  sleep 2
done
if [ -z "$run_id" ]; then
  echo "Could not find the dispatched run." >&2
  exit 1
fi

echo "Rendering baselines in run $run_id"
gh run watch "$run_id" --exit-status --interval 10 >/dev/null

out=$(mktemp -d)
if ! gh run download "$run_id" -n visual-baselines -D "$out" 2>/dev/null; then
  echo "No baselines produced (no visual tests yet)."
  exit 0
fi
mkdir -p tests/visual/__screenshots__
cp -R "$out"/. tests/visual/__screenshots__/
rm -rf "$out"
git status --short tests/visual/__screenshots__/
echo "Review the images, then commit them with the visual-change label on the PR."
