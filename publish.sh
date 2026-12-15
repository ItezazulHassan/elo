#!/bin/bash
set -eu
cd "$(dirname "$0")"
remote=https://github.com/ItezazulHassan/elo.git
node test.cjs
if [ ! -d .git ]; then git init -b main; fi
if ! git remote get-url origin >/dev/null 2>&1; then git remote add origin "$remote"; fi
[ "$(git remote get-url --push origin)" = "$remote" ] || { echo 'Unexpected origin'; exit 1; }
[ "$(git branch --show-current)" = main ] || { echo 'Switch to main first'; exit 1; }
git diff --cached --quiet || { echo 'Review existing staged files first'; exit 1; }
refs=$(git ls-remote origin)
if [ -n "$refs" ] && ! git rev-parse --verify HEAD >/dev/null 2>&1; then
 echo 'Remote already has history. Clone it before adding these files.'; exit 1
fi
git add -- .gitignore .github/workflows/pages.yml README.md publish.sh supabase.sql test.cjs ui-test.cjs site/{index.html,style.css,manifest.webmanifest,sw.js,icon.png,icon192.png,knight.svg,app.js,model.js,curriculum.js,schema.js,training.js,plan.js,sync.js}
if ! git diff --cached --quiet; then git commit -m 'Build Road to 1000 training dashboard'; fi
git push -u origin main
