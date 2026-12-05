#!/usr/bin/env bash
# dist/ 빌드 결과를 gh-pages 브랜치로 밀어 GitHub Pages(https://mspetter0.github.io/tossgame/)를 갱신한다.
# 사용법:  bash tools/deploy_pages.sh
# 사전조건: node/npm 사용 가능, 원격 저장소가 mspetter0/tossgame, Pages가 gh-pages(/)로 설정됨.
set -euo pipefail

cd "$(dirname "$0")/.."
ROOT="$(pwd)"
REMOTE="$(git -C "$ROOT" remote get-url origin 2>/dev/null || echo https://github.com/mspetter0/tossgame.git)"

echo "▶ 빌드"
npm run build

echo "▶ gh-pages 스테이징"
WORK="$(mktemp -d)"
cp -a dist/. "$WORK/"
touch "$WORK/.nojekyll"

cd "$WORK"
git init -q
git checkout -q -b gh-pages
git config user.name "mspetter0"
git config user.email "mspetter0@users.noreply.github.com"
git add -A
git commit -q -m "deploy: 브레인 펄스 60 정적 빌드 (dist)"
git remote add origin "$REMOTE"
git push -q -f origin gh-pages

echo "▶ 완료: https://mspetter0.github.io/tossgame/ (Pages 반영까지 30~60초)"
