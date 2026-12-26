# 공지

운영자가 쓰는 앱 공지와 넥슨이 올리는 게임 공지를 보여 준다. 앱은 today 배너 · 더보기 첫 화면 · 알림 탭 세 곳에서,
웹은 모든 페이지의 공지 줄과 비로그인 홈에서 공지를 연다. 왜 이렇게 만들었는지는 [[ADR-057]] 에 있다. 공지 알림의 구독과 권한은
[notifications.md](./notifications.md) 에 있다.

## 관련 소스

앱과 웹이 함께 쓰는 소스(`packages/core/`)

| 파일 | 하는 일 |
|---|---|
| `types/notice.ts` | `Notice` · `NoticeKind`(다섯) · `NoticeBlock` · `NoticeLookup` |
| `server/notices.ts` | 우리 서버의 공지 목록 · 상세 조회. 실패와 빈 응답을 나눈다. 앱은 앱 공지만, 웹은 다섯 분류를 모두 여기서 받는다 |
| `nexon/notice/client.ts` | 넥슨 공지 넷의 목록 · 상세 조회와 `Notice` 변환 |
| `nexon/notice/contents.ts` | 넥슨 본문 HTML 을 블록으로 바꾼다(`parseContents`) |
| `features/notice/notice-feed.ts` | 분류 하나를 받는다(`receiveNoticeKind`) · 상세를 서버와 넥슨으로 나눠 부른다(`fetchNoticeDetail`) · 분류별로 묶는다(`groupNoticesByKind`) |
| `features/notice/notice-query.ts` | 분류마다의 공지 쿼리 `notices(kind)`. 화면이 읽는 `useNotices`, 당김의 `refreshNoticeKinds`, 상세가 먼저 그릴 공지를 찾는 `findCachedNotice`, 없다는 답에 빼는 `forgetNotice`, today 배너의 `useNoticeBanner`. 기기에 저장된다([[ADR-142]] 결정 7) |
| `features/notice/notice-display.ts` | 화면에 적는 제목 · 기간 · 빈 문구 · 배너 비율 |
| `features/notice/format.ts` | 발행일 표기(`2026. 9. 10.`) |
| `features/notice/receive.ts` | 푸시 `data` 를 공지로 읽는다 |
| `features/notice/use-notice-delivery.ts` | 공지 푸시가 앱에 닿는 세 경우 |
| `features/notice/opening-notice.ts` | 꺼져 있던 앱을 연 공지 알림 읽기. 진입점과 `useNoticeDelivery` 가 함께 쓴다 |
| `features/notice/pick-banner-notice.ts` · `banner-dismissal.ts` | today 배너 · 웹 공지 줄에 띄울 공지 고르기 · 배너에서 닫은 공지 id 스토어(`useNoticeDismissal`) |

앱 소스(`apps/mobile/src/`)

| 파일 | 하는 일 |
|---|---|
| `storage/notice-banner.ts` | 배너에서 닫은 공지 id(Preferences `dismissedNotices`) |
| `app/today/NoticeBanner.tsx` | today 공지 배너 |
| `app/settings/SettingsScreen.tsx` | 더보기. 소식 섹션 다섯 |
| `app/settings/NoticeBannerRail.tsx` · `notice-banner-motion.ts` | 이벤트 · 캐시샵 배너 넘기기와 점. 숨은 칸과 점은 다시 그리지 않게 만든다([[ADR-057]] 결정 12) |
| `app/settings/NoticeBannerArt.tsx` · `NoticeBannerCard.tsx` · `NoticeLines.tsx` · `NoticeSkeleton.tsx` | 배너 칸 · 목록 카드 · 글 줄 · 스켈레톤 |
| `app/settings/SettingsNoticesScreen.tsx` | 분류별 목록 화면(`/settings/notices`) |
| `app/settings/SettingsNoticeDetailScreen.tsx` · `NoticeBlocks.tsx` | 상세 화면(`/settings/notices/detail`)과 본문 블록 |
| `navigation/AppNavigation.tsx` | 알림 탭으로 연 상세를 스택이 준비된 뒤에 연다 |

웹 소스(`apps/web/src/`)

| 파일 | 하는 일 |
|---|---|
| `features/notices/NoticeFeedProvider.tsx` | 다섯 분류를 서버에서 한 번 받아 모든 페이지가 함께 읽는 `useNoticeFeed`. 이벤트 · 캐시샵은 끝난 글을 빼고 넘긴다 |
| `app/site-notice-modals.tsx` | 목록 · 상세 창 하나를 여닫는 `useNoticeModal`. 공지 줄과 비로그인 홈이 같은 창을 연다 |
| `features/notices/notice-modal.ts` | 열린 창의 상태. 늦게 온 본문은 그 공지의 상세 창이 열려 있을 때만 넣는다(`withDetailLookup`) |
| `features/notices/notice-feed.ts` | 분류마다의 받는 중 · 받음 · 실패(`KindFeed`), 최근순 `latestNotices`, 끝난 이벤트를 빼는 `ongoingBanners` |
| `features/notices/notice-open.ts` | 공지를 누르면 상세 창을 열지 넥슨 페이지를 열지 고르는 `noticeOpenTarget` |
| `features/notices/notice-detail.ts` | 상세 창이 그릴 본문(블록 · 평문 · 안내)을 고르는 `detailBody`, 이어진 그림을 두 장씩 묶는 `groupNoticeBlocks` |
| `app/site-notice-bar.tsx` · `components/organisms/WebNoticeBar.tsx` | 모든 페이지의 공지 줄(MASPI 칩 · 최근 앱 공지) |
| `components/atoms/SparkLine.tsx` · `lib/spark-path.ts` | MASPI 칩의 작은 꺾은선과 그 경로 |
| `components/organisms/LandingNotices.tsx` · `LandingBanners.tsx` | 비로그인 홈의 공지 세 칸 · 이벤트 · 캐시샵 배너 |
| `components/organisms/WebModal.tsx` · `NoticeListModal.tsx` · `NoticeDetailModal.tsx` | 가운데 창의 틀 · 분류별 목록 창 · 앱 공지 상세 창 |
| `components/molecules/NoticeLink.tsx` · `NoticeBlocks.tsx` · `NoticeLine.tsx` · `NoticeBannerCard.tsx` | 공지를 누르는 자리(상세 창 단추 · 넥슨 페이지 링크) · 상세 본문 블록 · 목록 줄 · 목록 카드 |

서버(`maple-routine-server`)

| 파일 | 하는 일 |
|---|---|
| `src/modules/notices/` · `src/modules/push/push-text.ts` | 넥슨 목록 수집 · 알림 발송 · 알림 문구 |
| `src/modules/notices/markdown-blocks.ts` · `operator-notices.service.ts` · `src/modules/admin/views/notices.ts` · `admin-notice-images.controller.ts` | 운영자 공지의 마크다운을 블록으로 바꾸기 · 쓰기와 고치기 · 관리 화면의 공지 폼 · 공지 그림 올리기 |

## 분류

| 분류 | 더보기 섹션 이름 | 받는 곳 | 더보기에서 보여 주는 것 |
|---|---|---|---|
| `app` | `NOTICE` | 우리 서버 `GET /v1/notices?limit=20&kind=app` | 최근 글 3줄 |
| `event` | `진행 중인 이벤트` | 넥슨 `/maplestory/v1/notice-event` | 배너 넘기기 |
| `cashshop` | `캐시샵 업데이트` | 넥슨 `/maplestory/v1/notice-cashshop` | 배너 넘기기 |
| `game` | `공지 사항` | 넥슨 `/maplestory/v1/notice` | 최근 글 3줄 |
| `update` | `업데이트` | 넥슨 `/maplestory/v1/notice-update` | 최근 글 2줄 |

앱은 넥슨 공지를 사용자의 API 키로 받는다. 키가 없으면 넥슨 넷은 받지 않고 든 목록을 그린다. 웹은 다섯 분류를 모두 우리 서버에서
받는다(아래 `## 웹`).

## 운영자 공지 쓰기

운영자는 관리 화면 `/notices` 의 `내용` 칸에 마크다운을 쓴다. 서버가 저장할 때 그것을 블록으로 바꾸므로 앱은 넥슨 공지와 같은
`NoticeBlocks` 로 그린다. 블록 종류는 앱이 이미 아는 다섯 가지뿐이라 스토어의 1.0.13 앱에도 그림과 링크가 보인다. 이유는
[[ADR-057]] 결정 13 에 있다.

| 마크다운 | 앱에서 보이는 것 |
|---|---|
| 제목 `#` ~ `######` | 소제목(`heading`) |
| 문단 | 글(`text`). 한 번 누른 줄바꿈도 남는다. 굵게 · 기울임은 글자만 남는다 |
| 목록 `-` · `1.` | 글 하나. 항목마다 줄을 나누고 앞에 `• ` 나 번호를 붙인다 |
| 그림 `![](주소)` | 그림(`image`). 문단 안에 섞여 있으면 문단을 그림 앞뒤로 나눈다 |
| 링크만 있는 문단 `[글](주소)` | 링크(`link`). 누르면 인앱 브라우저로 연다 |
| 글 사이의 링크 | 글은 그대로 남고, 그 문단 바로 뒤에 링크가 한 줄로 온다 |
| 표 | 표(`table`) |
| 인용 `>` | 안의 내용을 같은 규칙으로. 인용 표시는 없다 |
| 코드 · HTML | 글자 그대로 글(`text`) |
| 구분선 | 버린다 |

- 그림 · 링크 주소는 `https` 만 된다. 다른 주소가 있으면 저장이 거절되고 관리 화면이 그 주소를 알린다.
- 입력 칸 아래에 서버가 바꾼 결과를 미리 보여 준다. 저장하면 곧바로 앱에 보이기 때문이다.
- 1.1.0 서버부터 공지를 예약할 수 있다. 예약 시각이 게시 시각이 되고, 그 전에는 앱에 보이지 않으며, 켠 알림은 그 시각에 함께
  간다([[ADR-057]] 결정 14).
- `그림 올리기` 는 고른 그림을 브라우저에서 가로 1,080px 이하 WebP 로 줄여 올리고, 받은 주소로 `![](주소)` 줄을 커서 자리에 넣는다.
  그림은 게임 데이터 그림과 같은 서버 디스크에 내용 해시 이름으로 남고 그림 화면(`/images`)에는 나오지 않는다. 공지를 지워도
  그림 파일은 남는다.
- 서버는 운영자가 쓴 마크다운(`markdown`)과 바꾼 블록(`blocks`), 블록의 소제목 · 글을 이은 평문(`body`)을 함께 저장한다. today 배너와
  알림 문구는 평문을 쓴다.

## 앱

### 받기와 저장

공지는 분류마다 쿼리 하나(`notices(kind)`)가 든다. 다섯 쿼리는 SQLite `query_cache` 에 저장되어 앱을 다시 켜도
마지막 목록이 먼저 선다. `staleTime` 이 0 이라 보는 화면이 포커스될 때마다 다시 받고, 앱 복귀에도 받는다
([[ADR-142]] 결정 5 · 7).

| 언제 | 받는 것 |
|---|---|
| 더보기에 들어올 때(포커스 · 복귀) | 다섯 분류 모두. 실패해도 알리지 않는다 |
| 더보기 · 목록 화면을 당길 때 | 보던 분류(`refreshNoticeKinds`). 전부 실패하면 `소식을 불러오지 못했습니다` |
| 목록 화면을 열 때(포커스 · 복귀) | 그 분류 |
| 상세 화면을 열 때 | 그 공지의 상세 |
| today 에 들어올 때 · 복귀 · 당길 때 | 앱 공지 20건 |
| 포그라운드에서 공지 푸시가 올 때 | 앱 공지 쿼리를 무효화한다(`invalidateAppNotices`). 보고 있는 화면이 있으면 그 자리에서 다시 받는다 |

| 조회 결과 | 쿼리 `notices(kind)` |
|---|---|
| 성공 | 그 분류를 응답으로 통째로 바꾼다 |
| 빈 목록 | 빈 배열. 지금 게시 중인 글이 없다는 답이다 |
| 실패 | 던져서 든 값을 지킨다. 화면은 든 목록을 그린다 |

상세 본문(블록)과 푸시 내용은 기기에 저장하지 않는다. 1.0.12 까지 쓰던 Preferences `notices` 사본은 읽지 않는다.

### 상세 화면

| 상태 | 화면 |
|---|---|
| 조회 전 | 쿼리 캐시의 공지(`findCachedNotice`). 본문이 비었으면 `본문을 받는 중이에요` |
| 조회 성공 | 받은 공지. 블록이 있으면 블록을 그린다 |
| 조회 실패 | 캐시의 공지. 본문이 비었으면 `본문을 받지 못했습니다` |
| 없음(서버 404 · 넥슨 400 `OPENAPI00004`) · 캐시에도 없음 | `공지를 찾을 수 없습니다`. 캐시와 닫은 기록에서 뺀다(`forgetNotice`) |
| `link` 가 있을 때 | `자세히 보기` 가 인앱 브라우저로 연다 |

헤더 제목은 그 공지의 제목이고 줄을 바꿔 전부 적는다. 찾는 중이거나 찾지 못했으면 `공지사항` 이다.

| 분류 | 날짜 · 링크 줄 | 본문 |
|---|---|---|
| 앱 공지 · 게임 공지 · 업데이트 | 본문 카드 위. 왼쪽에 발행일, 오른쪽에 `자세히 보기` | 카드 안 |
| 이벤트 · 캐시샵 | 그림 위. 왼쪽에 기간(없는 이벤트는 발행일), 오른쪽에 `자세히 보기` | 카드 없이 화면 폭 전체 |

목록 화면의 이벤트 · 캐시샵 카드는 그림 · 제목 · 기간이다. 테두리와 구분선은 없다.

그림은 `expo-image` 로 그려 기기에 남긴다. 본문 그림을 받는 동안에는 그 자리에 스켈레톤을 깐다.
본문 HTML 에서 화면에 안 보이는 글자(그림 위의 투명 글자)와 업데이트 맨 위의 목차는 버린다.

### today 배너

| 동작 | 결과 |
|---|---|
| today 에 들어올 때 · 복귀 · 당길 때 | 앱 공지 쿼리를 다시 받고 가장 최근 하나를 고른다(`useNoticeBanner`). 그것을 닫았으면 배너가 없다 |
| 헤더를 누를 때 | 본문 두 줄과 버튼 둘을 펼치거나 접는다 |
| `다시 보지 않기` | 그 공지를 배너에서 닫는다. 목록과 상세에는 남는다 |
| `자세히 보기` | 상세 화면을 연다 |

today 의 다른 위젯은 [[ADR-058]] 에 있다.

### 공지 알림

| 앱 상태 | 공지 푸시가 오면 |
|---|---|
| 포그라운드 | 알림이 뜨지 않는다. 앱 공지 쿼리를 무효화해 보고 있는 화면(today 배너 · 더보기)이 다시 받는다 |
| 백그라운드 · 꺼짐에서 탭 | 상세 화면을 연다. 대기실을 띄우지 않고 기록 동기화도 시작하지 않는다. 공지를 떠날 때 차례를 묻고 동기화한다([[ADR-548]] 결정 12) |
| 백그라운드 · 꺼짐에서 도착만 | 앱은 모른다. 다음 조회에서 들어온다 |

서버는 1분마다 넥슨 목록을 받아 새 글만 알린다. 이벤트는 썬데이 메이플만 알린다. 올라온 지 6시간이 넘은 글은 알리지 않는데,
썬데이 메이플은 넥슨이 미리 써 두고 늦게 공개하기도 해서 이벤트가 끝나기 전이면 알린다.

| 분류 | 알림 제목 | 알림 내용 |
|---|---|---|
| `app` | 운영자가 쓴 알림 제목. 없으면 공지 제목 | 운영자가 쓴 알림 내용. 없으면 공지 본문 |
| `game` | `새 공지 사항이 올라왔어요.` | 공지 제목 |
| `update` | `새 업데이트를 확인해보세요.` | 공지 제목 |
| `event` | `새로운 이벤트가 시작돼요.` | 공지 제목 |
| `cashshop` | `캐시 아이템이 업데이트 됐어요.` | 앞의 날짜를 뗀 공지 제목 |

## 웹

웹은 다섯 분류를 모두 우리 서버의 목록(`GET /v1/notices?kind=<분류>&limit=20`)에서 받는다. 비로그인 홈은 넥슨 키 없이 열리고, 서버가
넥슨 목록을 1분마다 받아 두면서 이벤트 · 캐시샵의 배너 그림 주소와 기간도 싣기 때문이다([[ADR-307]] 결정 4 · [[ADR-057]] 결정 3).
받은 것은 브라우저에 남기지 않는다.

### 받기

| 언제 | 받는 것 |
|---|---|
| 사이트를 처음 열 때 | 다섯 분류를 분류마다 20건. 페이지를 옮겨도 다시 받지 않는다 |
| 앱 공지의 상세 창을 열 때 | 그 공지의 본문(`GET /v1/notices/:id`) |

| 분류의 조회 결과 | 화면 |
|---|---|
| 받는 중 | 줄 · 그림 자리에 스켈레톤 |
| 빈 목록 | `아직 받은 NOTICE가 없습니다` 처럼 분류 이름을 넣은 문구(`emptyNoticeText`) |
| 실패 | `소식을 불러오지 못했습니다` |

### 공지 줄

모든 페이지의 상단 바 아래(위 13 · 높이 54)에 선다. 왼쪽은 MASPI 칩, 오른쪽은 가장 최근 앱 공지다.

| 칸 | 보이는 것 | 누르면 |
|---|---|---|
| MASPI 칩 | `MASPI` · `beta` · 최근 30일 꺾은선 · 종가 · 전일 대비 화살표 | `/utility/maspi` |
| 공지 | 확성기 · `새 공지` · 제목 · 본문 첫 줄 · 발행일 · `›` | 그 공지의 상세 창 |

- 공지 칸은 today 배너처럼 앱 공지만 본다(`pickBannerNotice`). 넥슨 공지는 매일 들어와서, 분류를 가리지 않으면 운영자가 쓴 공지가 이
  자리에 닿지 못한다.
- 웹에는 `다시 보지 않기` 가 없다. 공지 줄은 모든 페이지가 같은 자리를 잡는 틀이라, 닫으면 빈 줄만 남는다.
- 앱 공지가 없거나 받지 못했으면 공지 칸을 그리지 않는다. 줄의 자리는 그대로 두어 본문이 위로 올라오지 않는다.
- MASPI 는 서버 `GET /v1/market/maspi` 에서 받는다. 받지 못하면 앱 today 위젯처럼 `0.00` 둘과 가운데의 평평한 선을 그린다. 꺾은선
  색은 30일 흐름, 화살표 색은 그날 등락이라 두 색이 엇갈리는 날이 있다.

### 비로그인 홈 · 더보기의 소식

비로그인 홈(`/`)과 더보기(`/settings`)의 공지 블록과 이벤트 · 캐시샵 블록이다. 두 페이지가 같은 부품으로 같은 창을 연다. 홈의 배치는
[app-entry.md](./app-entry.md) 의 `## 웹` 에, 더보기의 배치는 [settings.md](./settings.md) 의 `## 웹` 에 있다.

| 블록 | 보이는 것 | 누르면 |
|---|---|---|
| NOTICE · 공지 사항 · 업데이트 | 한 줄에 세 칸. 칸마다 최근 글 3줄(제목 · 발행일) | 앱 공지는 상세 창, 넥슨 공지는 넥슨 페이지를 새 탭으로 |
| 칸 머리의 `전체` | | 그 분류의 목록 창 |
| 진행 중인 이벤트 · 캐시샵 업데이트 | 배너 한 장과 그 제목 · 기간. 머리의 `‹` · `›` 로 넘긴다 | 배너는 넥슨 페이지를 새 탭으로, `전체` 는 목록 창 |

- 배너는 서버가 준 차례(최근 게시순)로 한 장씩 보인다. 첫 장에서는 `‹`, 끝 장에서는 `›` 를 누를 수 없고 바탕을 칠하지 않는다.
- 끝난 이벤트는 배너와 목록 창에서 뺀다(`ongoingBanners`). 서버 목록에는 넥슨 목록에서 내려간 옛 글이 30일까지 남아, 빼지 않으면
  `진행 중인 이벤트` 에 끝난 이벤트가 선다. 기간이 없는 글(캐시샵 상시 판매)은 끝나지 않은 것으로 본다.
- 배너 그림은 높이 203 이고, 폭은 분류의 비율(이벤트 285:120 · 캐시샵 443:130)대로 이벤트 482 · 캐시샵 692 다. 두 블록이 한 줄에서
  같은 높이로 서게 하려는 것이다.
- 기간은 `2026.11.19 ~ 2026.12.16` 이고 캐시샵 상시 판매는 `상시 판매` 다. 캐시샵 제목은 날짜 머리를 뗀다(`notice-display.ts`).

### 목록 창 · 상세 창

둘 다 720 창이다([[ADR-335]] 결정 4). 오른쪽 위 X · 창 밖 누르기 · Esc 로 닫는다. 창이 화면 높이의 82% 를 넘으면 창 안에서 스크롤한다.

| 창 | 내용 |
|---|---|
| NOTICE · 공지 사항 · 업데이트 목록 | 받은 20건을 줄마다 제목 · 발행일로 |
| 진행 중인 이벤트 · 캐시샵 업데이트 목록 | 두 열 카드. 그림 · 제목 · 기간 |
| 앱 공지 상세 | 제목 · 발행일 · 본문 블록 |

- 넥슨 공지는 웹에 상세 창이 없고 넥슨 페이지를 새 탭으로 연다. 서버는 썬데이 메이플 밖의 넥슨 본문을 받지 않고([[ADR-057]] 결정 11),
  키 없는 웹은 넥슨을 부르지 않기 때문이다. 목록 창의 넥슨 줄 · 카드도 같다.
- 상세 본문의 소제목은 16 굵게, 글은 14 다. 그림은 창 안 폭의 절반(332)으로 두 장씩 나란히 놓는다. 운영자 공지의 그림은 대개 앱 화면
  캡처라 창 폭을 다 채우면 한 장이 화면보다 커진다. 링크는 새 탭으로 열고, 넓은 표는 표만 가로로 밀린다.
- 본문을 받는 동안과 받지 못했을 때는 목록에서 받은 평문(`body`)을 그린다. 그것도 비었으면 `본문을 받는 중이에요` · `본문을 받지 못했습니다`
  다. 서버가 없다고 답하면 `공지를 찾을 수 없습니다` 다.
