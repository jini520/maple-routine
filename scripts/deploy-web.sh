#!/usr/bin/env bash
# PC 웹(mapleroutine.store)을 앱 박스로 올린다. 정적 파일이라 nginx 가 바로 내고 다시 켤 서버가 없다.
#
# 손으로 도는 이유는 안내 사이트(deploy-site.sh)와 같다. CI 로 돌리려면 GitHub 에 박스 접속 열쇠를 맡겨야 하고, 그 열쇠로는
# 서버 전체에 들어갈 수 있다. nginx 설정(apps/web/deploy/mapleroutine-web.conf)은 올리지 않는다. 바꿀 때만 손으로 넣는다.
set -euo pipefail

HOST="${DEPLOY_HOST:-ubuntu@158.179.175.230}"
DEST="${DEPLOY_DEST:-/var/www/mapleroutine-web/}"
SITE="${DEPLOY_SITE:-https://mapleroutine.store}"

cd "$(dirname "$0")/.."

# 설정 화면과 사용 로그에 이 버전이 남는다. 올리지 않고 배포하면 어느 배포를 쓴 것인지 알 수 없다.
version="$(node -p "require('./apps/web/package.json').version")"
if [ "$(curl -sf --max-time 15 "$SITE/version.txt")" = "$version" ]; then
  echo "올리지 않는다: 웹 $version 은 이미 올라가 있다. apps/web/package.json 의 version 끝자리를 하나 올린다" >&2
  exit 1
fi

echo "빌드 ($version)"
pnpm build:web
echo "$version" > apps/web/out/version.txt

# 게시자 ID 는 커밋하지 않는 파일에 있어, 그 파일이 없는 워크트리에서도 빌드는 성공한다. 그대로 올리면 운영의 광고 판매 권한이 사라진다.
if ! grep -q '^google\.com, pub-' apps/web/out/ads.txt; then
  echo "올리지 않는다: ads.txt 에 판매자 줄이 없다. apps/web/.env.local 에 NEXT_PUBLIC_ADSENSE_CLIENT 를 넣는다" >&2
  exit 1
fi

echo "올린다 → $HOST:$DEST"
# 바뀐 파일을 다 받은 뒤 한꺼번에 제자리에 두고(--delay-updates) 지울 파일은 그 뒤에 지운다(--delete-after). 열려 있던 페이지가
# 새 HTML 과 옛 JS 를 섞어 받는 사이를 줄이려는 것이다. 지운 페이지와 옛 JS 는 서버에 남기지 않는다.
rsync -az --delay-updates --delete-after --stats apps/web/out/ "$HOST:$DEST" | grep -E "Number of files|Total transferred"

code() { curl -s --max-time 15 -o /dev/null -w '%{http_code}' "$@"; }

echo "확인 (웹)"
for p in / /today /utility/maspi /auth/nexon /ads.txt; do
  printf '  %-16s %s\n' "$p" "$(code "$SITE$p")"
done
printf '  %-16s %s\n' "/no-such-page" "$(code "$SITE/no-such-page")"

# 웹에 없는 루트 주소는 안내 사이트 폴더에서 낸다. 스토어 등록정보와 AdMob 이 루트로 찾는 넷과 그 페이지의 스타일은 200 이어야 한다.
echo "확인 (루트의 안내 사이트 주소)"
for p in /privacy /support /api-key /app-ads.txt /style.css; do
  printf '  %-16s %s\n' "$p" "$(code -L "$SITE$p")"
done
