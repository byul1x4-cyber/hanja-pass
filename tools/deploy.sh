#!/bin/sh
# 한자패스 배포: 저장소가 만들어진 뒤 실행
set -e
OWNER=byul1x4-cyber
REPO=hanja-pass
cd "$(dirname "$0")/.."

git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/$OWNER/$REPO.git"
git push -u origin main

echo "--- Pages 설정 시도"
gh api -X POST "repos/$OWNER/$REPO/pages" \
  -f 'source[branch]=main' -f 'source[path]=/' 2>&1 || \
  echo "!! Pages 자동 설정 실패 — GitHub 저장소 Settings > Pages > Source: Deploy from a branch > main / (root) 로 설정해 주세요."

echo "--- 상태 확인"
for i in 1 2 3 4 5 6 7 8 9 10; do
  S=$(gh api "repos/$OWNER/$REPO/pages" --jq .status 2>/dev/null || echo none)
  echo "pages: $S"
  [ "$S" = "built" ] && break
  sleep 20
done
echo "URL: https://$OWNER.github.io/$REPO/"
