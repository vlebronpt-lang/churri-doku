#!/bin/bash
# Compila la web, genera los PDF y publica dist/ en la rama gh-pages (GitHub Pages).
#   bash scripts/deploy.sh
set -e
cd "$(dirname "$0")/.."
npx tsx scripts/validate.ts > /dev/null
npx tsx scripts/expres.ts check > /dev/null
npm run build
npx tsx scripts/pdf.ts
touch dist/.nojekyll
TMP="$(mktemp -d)"
cp -R dist/. "$TMP"
(
  cd "$TMP"
  git init -q -b gh-pages
  git add -A
  git commit -q -m "Publicar Churri-doku" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
  git push -q -f "$(git -C "$OLDPWD" remote get-url origin)" gh-pages
)
# La copia temporal va a la Papelera (nunca rm -rf).
/usr/bin/trash "$TMP" 2>/dev/null || true
echo "Publicado: https://vlebronpt-lang.github.io/churri-doku/"
