#!/usr/bin/env bash
# Build and push the public memory site.  First run creates the public repo and turns on GitHub Pages.
#   ./publish.sh            (repo name: claude-memories)
#   REPO=ten-khac ./publish.sh
set -euo pipefail
cd "$(dirname "$0")"
REPO="${REPO:-claude-memories}"
python3 build.py
git add -A
git diff --cached --quiet || git commit -q -m "Update memories $(date +%F\ %H:%M)"
if ! git remote get-url origin >/dev/null 2>&1; then
  gh repo create "$REPO" --public --source . --push \
     --description "Claude Code memories of the mo phong simulation projects"
  OWNER="$(gh api user -q .login)"
  gh api -X POST "repos/$OWNER/$REPO/pages" -f build_type=legacy \
     -f 'source[branch]=main' -f 'source[path]=/' >/dev/null || true
else
  git push -q origin main
  OWNER="$(gh api user -q .login 2>/dev/null || echo '<user>')"
fi
echo "Repo: https://github.com/$OWNER/$REPO"
echo "Web : https://$OWNER.github.io/$REPO/  (Pages needs ~1 min after each push)"
