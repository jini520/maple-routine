# 안내 사이트

`info.mapleroutine.store` 는 앱 홍보 첫 화면과, 스토어와 AdMob 이 요구하는 문서, API 키 발급 가이드를 올려 둔 정적
사이트다. 루트 `mapleroutine.store` 는 PC 웹이 쓴다([[ADR-307]] 결정 14). 루트의 `/privacy` ·
`/support` · `/api-key` · `/app-ads.txt` 는 스토어 등록정보와 AdMob 이 찾으므로, 둘 곳을 정할 때까지 루트에서도 같은 파일을 낸다. 앱 기능을 웹으로 옮긴 것이 아니고, RN 앱과 코드를 함께 쓰지 않는다. 왜 이렇게 만들었는지는 [[ADR-015]]
에 있다.

info 는 앱 박스의 안내 사이트 디렉터리를 내고, 루트는 웹 폴더에 없는 주소를 같은 디렉터리에서 낸다. 1.1.0 앱은 처리방침과 키 가이드를 info 주소로 연다. 스토어 등록정보는 아직
루트이고, 둘 곳은 나중에 정한다([[ADR-015]] 결정 11).

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `site/index.html` | 첫 화면(`/`)의 홍보 페이지. 빌드하지 않고 그대로 나간다 |
| `site/home.css` · `site/home.js` | 홍보 페이지만 쓰는 스타일과 폰 줄의 좌우 화살표 |
| `site/images/home/` | 홍보 페이지의 스크린샷(`screens/`) · 콜라주(`collages/`) · 스토어 배지 · 앱 아이콘 · 공유 미리보기 그림 |
| `site/robots.txt` · `site/sitemap.xml` | 검색엔진이 읽는 수집 규칙과 페이지 목록 |
| `site/template.html` | 문서 페이지의 공통 틀(헤더 · 푸터 · 메타). `{{title}}` · `{{description}}` · `{{canonical}}` · `{{content}}` 를 채운다 |
| `site/style.css` | 라이트 · 다크 대응. 표는 따로 가로 스크롤되고, 본문 이미지는 화면 폭에 맞춘다 |
| `site/support.md` · `api-key.md` | 문서 페이지 본문 |
| `site/images/api-key/` | 발급 가이드 스크린샷 일곱 장 |
| `site/app-ads.txt` | AdMob 판매 권한 선언 |
| `PRIVACY.md` | 개인정보 처리방침 원본. 저장소 루트에 있다 |
| `scripts/build-site.mjs` | `pnpm build:site` → `dist-site/` |
| `scripts/deploy-site.sh` | `pnpm deploy:site`. 빌드하고 Oracle 로 올린다 |
| `constants/links.ts` | 앱과 웹이 여는 가이드 · 처리방침 주소와 넥슨 Open API 주소 |
| `app/settings/SettingsAboutScreen.tsx` | 앱에서 `/privacy` 를 인앱 브라우저로 연다 |

## 페이지

| 주소 | 원본 | 쓰는 곳 |
|---|---|---|
| `/` | `site/index.html` | 앱 홍보. App Store 마케팅 URL · Play 웹사이트 |
| `/privacy` | `PRIVACY.md` | Play · App Store 등록정보의 개인정보 처리방침 URL, 앱과 웹의 설정 |
| `/support` | `site/support.md` | App Store 지원 URL |
| `/api-key` | `site/api-key.md` | 앱의 키 입력 화면과 개발 단계 키 안내 모달 |
| `/app-ads.txt` | `site/app-ads.txt` | AdMob |
| `/robots.txt` · `/sitemap.xml` | `site/robots.txt` · `site/sitemap.xml` | 검색엔진 |

새 문서 페이지를 더할 때는 `build-site.mjs` 의 `PAGES` 배열에 `{ out, source }` 한 줄을 넣고, `site/sitemap.xml` 에도
주소를 더한다. 출력 경로가 주소를
정한다(`api-key/index.html` → `/api-key`). 이미지 같은 정적 파일은 `site/` 에 넣기만 하면 함께 나간다.

본문의 이미지 경로는 `/images/api-key/…` 처럼 절대 경로로 쓴다. 페이지가 `/api-key/` 아래에 있어서 상대 경로는
한 단계 어긋난다.

## 첫 화면

첫 화면은 기능마다 글과 앱 화면을 놓은 홍보 페이지다. 폭 860px 이하에서 모바일 배치로 바뀐다.

앱 화면은 두 가지로 놓는다.

| 구역 | 놓는 법 |
|---|---|
| 첫 화면 · 결정석 수입 · 강화 자동 기록 · 파티 스케줄 | 콜라주 그림 한 장. 화면 3장을 높낮이를 달리해 늘어놓고, 화면에서 잘라 키운 카드를 그 위에 띄운다 |
| 파티 분배 · 간편 입력 · 사냥 · 알림 · 매일 쓰는 것들 · 테마 | 폰 줄. 가로로 넘기고 좌우 화살표를 단다. 끝에 닿은 쪽 화살표는 흐려진다 |

화면은 어느 쪽이든 폰 틀 없이 둥근 모서리(폭의 12%)와 그림자 둘만 둔다. 폰 줄의 `.phone` 과 콜라주의 `화면`
컴포넌트가 같은 값이라, 한 페이지에서 화면 모양이 갈리지 않는다.

모바일 첫 화면은 글 · 콜라주 · 스토어 배지 순서로 쌓는다. 데스크톱은 배지가 글 아래에 있다.

스토어 배지는 공식 그림을 쓰고 기기에 맞는 하나만 보여 준다. 규칙과 출처는 [[ADR-015]] 결정 9 에 있다. 검색엔진에
두는 정보(대표 주소 · 공유 미리보기 · 구조화 데이터 · `robots.txt` · `sitemap.xml`)는 결정 10 에 있다.

### 그림 바꾸기

스크린샷은 `feat-debug-demo-seed` 브랜치의 데모 데이터로 시뮬레이터에서 찍는다. 폰 줄에 쓰는 것은 폭 620px webp 로
줄여 `site/images/home/screens/` 에 넣는다.

콜라주와 공유 미리보기(`og.png`)는 스토어 이미지와 같은 아티팩트 디자인 캔버스의 `홍보 사이트` 페이지에서 만든다([[ADR-086]] 결정 16).
원본은 데모 브랜치 `scripts/demo-shots/compose/` 의 장 데이터(`pages.mjs` 의 `SITE`)이고, 캔버스는 그 데이터로 만든 사본이다.
콜라주는 화면 셋(폭 400)과 그 화면에서 잘라 키운 카드로 짠다.

| 콜라주 | 화면 | 띄운 카드 |
|---|---|---|
| `hero` 첫 화면 | 가계부 주간 · 보스 수입 · 통계 | 이번 주 총 수입 · 수입 내역 |
| `profit` 결정석 수입 | 보스 스케줄러 · 보스 수입 캐릭터 펼침 · 가계부 월간 | 보스별 결정석 |
| `enhance` 강화 자동 기록 | 가계부 주간 · 가계부 강화 펼침 · 가계부 하루 기록 | 강화 자동 기록 · 지출 추가 |
| `party` 파티 스케줄 | 파티 스케줄 목록 · 보드 · 파티 스케줄 추가 · 알림 | 주간 시간표 · 다음 파티 스케줄 |

콜라주는 바탕이 투명한 그림이다. 헤드리스 Chrome 에 바탕색을 투명(`--default-background-color=00000000`)으로 주고 찍으면 투명도가
그대로 남는다.

콜라주는 배율 3배로 찍는다. 콜라주 속 화면은 폭이 400 이고 스크린샷 원본은 1206px 이다. 1배로 찍으면 화면을 1/3 로 줄이고,
그것을 다시 줄이게 되어 화면 속 글자가 뭉개진다. 3배로 받은 그림을 한 번만 줄여 폭 1600px · 품질 90 webp 로
`site/images/home/collages/` 에 넣는다. 콜라주는 데스크톱에서 600px 안팎으로 보이므로, 1600px 이면 레티나 화면에서도 픽셀이
모자라지 않는다. 그림 크기가 바뀌면 `index.html` 의 `width` · `height` 도 맞춘다.

`og.png` 는 바탕이 있는 그림이라 1배로 그대로 찍는다.

## 검색엔진 등록

운영자 계정으로 사람이 한다. 소유 확인은 HTML 메타 태그로 하고, 받은 태그를 `site/index.html` 머리에 넣어 다시
배포한 뒤 각 도구에서 확인을 누른다. 확인이 끝나면 `https://info.mapleroutine.store/sitemap.xml` 을 제출한다. 대표 주소를
info 로 옮겨서(2026-11-24) info 를 새로 등록해야 한다. 옛 루트 속성의 소유 확인 태그는 `site/index.html` 에 있어서, 루트 `/` 가
PC 웹이 된 뒤(2026-12-17)로는 루트에서 보이지 않는다.

| 도구 | 하는 일 |
|---|---|
| Google Search Console | URL 접두어 속성 `https://info.mapleroutine.store/` 를 만들고 메타 태그로 확인한다 |
| 네이버 서치어드바이저 | 사이트를 등록하고 메타 태그로 확인한다. 사이트맵 제출과 웹 페이지 수집 요청을 한다. 확인 값은 사이트 주소마다 달라서 `site/index.html` 에 옛 루트용 값과 info 용 값을 함께 둔다 |
| Bing 웹마스터 도구 | Google Search Console 에서 가져오기로 등록한다 |

## 배포

```
pnpm deploy:site
```

1. `pnpm build:site` 로 `dist-site/` 를 만든다.
2. `rsync -az --delete` 로 `ubuntu@158.179.175.230:/var/www/mapleroutine/` 에 올린다. `DEPLOY_HOST` ·
   `DEPLOY_DEST` 환경 변수로 바꿀 수 있다. 루트는 웹 폴더에 없는 주소를 이 디렉터리에서 내므로, 한 번 올리면 두 주소의 안내
   사이트 페이지가 같이 바뀐다.
3. info 의 `/` · `/privacy` · `/support` · `/api-key` · `/app-ads.txt` · `/robots.txt` · `/sitemap.xml` 이 모두 `200` 인지,
   루트의 `/privacy` · `/support` · `/api-key` · `/app-ads.txt` 가 `200` 인지 출력한다. 루트 `/` 는 웹이라 보지 않는다.

**사이트는 main 의 트리에서 올린다.** 빌드가 그 트리의 `PRIVACY.md` 로 처리방침 페이지를 만든다. develop 에만 있는 사이트 고침은
아직 출시하지 않은 버전의 것이라 먼저 올리면 안 된다. 사이트를 고칠 때는 main 에서 딴 hotfix 로 고쳐 거기서 올린다. 처리방침 2.0 은
출시일과 상관없이 hotfix 로 main 에 넣어 올렸다(2026-11-25 개정 · 2026-12-02 시행, #947). 웹과 웹 광고를 적은 2.1 도 웹을 열기
전에 같은 방법으로 올렸다(2026-12-10 개정 · 2026-12-17 시행, #1434). 앱 버전 표기를 1.1.0 으로 고친 2.2 도 같다(2026-12-14 개정 ·
2026-12-21 시행, #1564).

Oracle 접속 키는 배포하는 사람의 `~/.ssh` 에만 있다. `dist-site/` 는 커밋하지 않는다.

## `app-ads.txt`

```
google.com, pub-5278246170608284, DIRECT, f08c47fec0942fa0
```

광고를 사는 쪽은 입찰하기 전에 이 파일을 보고, 광고 지면을 파는 쪽이 정말 이 앱의 개발자인지 확인한다. 파일이
없으면 광고가 안 나오는 것은 아니지만 인증되지 않은 지면으로 취급되어 더 싸게 팔린다. 화면으로는 알 수 없는
문제다.

AdMob 은 스토어 등록정보의 개발자 웹사이트 주소를 보고, 그 도메인 루트에서 이 파일을 찾는다. 그래서 아래 세 값이
같은 도메인이어야 한다. `www.` 를 붙이면 다른 도메인으로 본다.

| 위치 | 값 | 확인하는 방법 |
|---|---|---|
| App Store 마케팅 URL | `https://mapleroutine.store/` | `itunes.apple.com/lookup?id=6797579391&country=kr` 의 `sellerUrl` |
| Play 스토어 등록정보 웹사이트 | `https://mapleroutine.store` | Play Console → 성장 관리 → 스토어 현황 → 스토어 설정 |
| 이 사이트 | `mapleroutine.store/app-ads.txt` | `curl -sS -w '%{http_code} %{content_type}'` 결과가 `200 text/plain` |

퍼블리셔 ID(`pub-5278246170608284`)는 `AndroidManifest.xml` 과 `Info.plist` 의 앱 ID 와 같은 AdMob 계정이어야
한다. 마지막 값 `f08c47fec0942fa0` 은 Google 의 인증 기관 ID 로, 모든 게시자가 같은 값을 쓴다.
