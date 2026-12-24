# 서버

앱이 부르는 우리 서버(`https://api.mapleroutine.store`)를 앱 쪽에서 정리한다. 어느 경로를 부르고, 무엇을 싣고, 무엇을
받는지와 실패하면 어떻게 하는지를 적는다. 주소는 `server/base-url.ts` 의 `SERVER_ORIGIN` 하나이고 그림 주소도 이 값에서 만든다.
1.0.14 까지의 앱은 루트 주소(`https://mapleroutine.store`)를 부른다. 지금 루트는 운영 서버로, api 는 DB 박스의 서버 develop 으로
가고, 1.1.0 으로 전환하면 둘 다 새 서버로 간다([[ADR-016]] 결정 14 · [[ADR-099]] 결정 43). 서버를 어디에 어떤 구조로 두었는지는 [[ADR-016]], 서버가 사용자를 어떻게
구분하는지는 [[ADR-017]], 기록을 서버에 두고 기기끼리 맞추는 일은 [[ADR-099]], 게임 데이터 표는 [[ADR-020]] 에 이유가 있다.

서버 코드는 별도 저장소 `maple-routine-server` 에 있다. 요청과 응답의 형식은 두 저장소에 따로 정의되어 있으므로, 칸을
더하거나 바꿀 때는 양쪽을 함께 고친다.

웹은 다른 주소에서 api 를 부르므로 서버가 CORS 로 허락해야 응답을 읽는다. 서버 develop 은 환경변수 `WEB_ORIGINS` 에 적은 주소만
허락하고, 비면 CORS 를 켜지 않는다([[ADR-307]] 결정 5). 허락하는 메서드는 웹이 쓰는 GET · HEAD · POST · PUT · DELETE 이고, 캐릭터
목록 스트림처럼 헤더를 직접 쓰는 응답도 허락 헤더를 싣는다. 앱은 브라우저가 아니라서 이 설정과 상관없다.

## 관련 소스

| 파일 | 하는 일 |
|---|---|
| `server/base-url.ts` | 서버 주소(`SERVER_ORIGIN`)와 경로 앞부분(`API_BASE_URL`). 서버를 부르는 `server/*.ts` 가 이 값을 쓴다 |
| `server/notices.ts` | 공지 목록 · 공지 하나 조회 |
| `server/settlement.ts` | 넥슨 결산 중인지 조회 |
| `server/manual-completion.ts` | 직접 완료를 열어 둔 보스 조회 |
| `server/game-data.ts` | 게임 데이터 스무 칸 조회 |
| `server/account-deletion.ts` | 계정 삭제 예약 · 예약 확인 · 취소 |
| `server/first-sync.ts` | 이전 기기의 처음 동기화를 기다리는지 묻기. 웹과 새로 깐 앱이 부른다 |
| `server/nexon-auth.ts` | 넥슨 로그인 시작 · 세션 받기 · 세션 거두기 |
| `server/friends-stream.ts` | 로그인 사용자의 프렌즈 조회 스트림 |
| `server/nexon-proxy.ts` | 웹의 로그인 사용자 대신 서버가 넥슨을 부르는 길. 웹 부팅이 core 의 넥슨 요청(`nexon/http.ts`)에 꽂는다 |
| `server/accounts.ts` | 메이플 ID 알리기 · 부계정 등록과 해제 |
| `server/usage-events.ts` · `server/enhancement-anomalies.ts` | 사용 로그 · 강화 합계에서 빠진 줄 보내기 |
| `server/write.ts` | 쓰기 호출의 공용 부분. 결과를 `sent` · `no-response` · `rejected` 로 나눈다 |
| `server/error-codes.ts` | 서버가 거절할 때 주는 `code` 목록. 서버 `common/error-codes.ts` 와 같다 |
| `features/auth/server-identity.ts` | 쓰기 요청에 싣는 신원 헤더 |
| `lib/crypto/nexon-id-hash.ts` | 넥슨 식별자(메이플 ID · ocid)의 SHA-256. 서버에는 원문 대신 이 값을 보낸다 |
| `lib/crypto/api-key-hash.ts` | API 키의 SHA-256. 서버에는 보내지 않고, 기기가 서버에 등록한 부계정 키를 적을 때 쓴다 |

`features/*` 는 서버를 직접 부르지 않고 이 어댑터를 거친다.

## 앱이 부르는 경로

| 경로 | 신원 | 보내는 것 | 받는 것 | 기다리는 시간 |
|---|---|---|---|---|
| `GET /v1/notices?limit=&kind=` | 없음 | 개수 · 분류 | 공지 목록. 이벤트 · 캐시샵은 배너 그림 주소와 기간을 싣는다([[ADR-057]] 결정 4) | 8초 |
| `GET /v1/notices/:id` | 없음 | | 공지 하나 | 8초 |
| `GET /v1/settlement` | 없음 | | `{ settling, startedAt }` | 4초 |
| `GET /v1/manual-completion` | 없음 | | `{ bosses: [{ boss, from }] }` | 4초 |
| `GET /v1/game-data` | 없음 | | 스무 칸. 칸마다 `updatedAt`. `assets` 칸은 작은 그림을 묶은 파일 `pack` 도 싣고, 앱은 그 파일을 그림처럼 `/assets/` 에서 받는다([[ADR-020]] 결정 18) | 4초 |
| `GET /v1/maintenance` | 없음 | | 점검 중이면 200 과 `{ maintenance: true, until }`, 아니면 204. 서버가 아니라 nginx 가 그 주소의 점검 파일로 답한다([[ADR-261]] 결정 3) | 4초 |
| `GET /v1/waiting-room` | 없음 | 쿼리 `ticket`. 앞서 받은 번호이고 처음이면 뺀다. 웹에서 사전 요청이 붙지 않게 머리를 싣지 않는다 | 들이면 `{ open: true }`, 기다리게 하면 `{ open: false, ticket, ahead, etaSeconds, pollSeconds }`. `Cache-Control: no-store`. DB 를 쓰지 않고 서버 메모리의 대기열로 답한다([[ADR-548]] 결정 6) | 4초 |
| `DELETE /v1/me` | 세션 또는 메이플 ID 해시 | | 204 | 10초 |
| `GET /v1/me/deletion` | 세션 또는 메이플 ID 해시 | | `{ deletion }`. 예약이 없으면 `null`, 있으면 `{ requestedAt, deletesAt }` | 8초 |
| `DELETE /v1/me/deletion` | 세션 또는 메이플 ID 해시 | | 204 | 10초 |
| `GET /v1/me/first-sync` | 세션 또는 메이플 ID 해시 | | `{ waiting }`. 옛 DB 에서 옮긴 계정이고 추적 캐릭터 줄이 지운 줄까지 없으면 참이다. 웹과 앱이 캐릭터 설정을 세우기 전에 묻는다([[ADR-099]] 결정 72 · 73) | 5초 |
| `PUT /v1/me/maple-ids` | 세션 또는 메이플 ID 해시 | `{ mapleIds }`. 메인 계정의 메이플 ID 해시 | `{ mapleIds }`. 그 넥슨 계정이 가진 메이플 ID 해시 전부 | 10초 |
| `POST /v1/me/sub-accounts` | 세션 | `{ mapleIds }`. 부계정의 메이플 ID 해시 | 204. 거절은 409 와 `code`(`same_account` · `registered_elsewhere` · `has_sub_accounts` · `login_is_sub_account`) | 10초 |
| `DELETE /v1/me/sub-accounts` | 세션 | `{ mapleIds }` | 204. 등록이 없어도 204 | 10초 |
| `POST /v1/usage-events` | 세션 또는 메이플 ID 해시 | 사용 로그 묶음 | `{ ok: true }` | 10초 |
| `POST /v1/enhancement-anomalies` | 세션 또는 메이플 ID 해시 | `{ items }`. 상황마다 그 내역을 받은 계정의 메이플 ID 해시(`mapleId`) | `{ ok: true }`. 보낸 신원이 쓸 수 없는 메이플 ID 의 상황은 버린다 | 10초 |
| `POST /v1/sync/push` | 세션 또는 메이플 ID 해시 | `{ records: [{ table, action, row }] }`. 100건 · 256KB 까지 | `{ results }`. 기록마다 받았으면 `{ ok: true, id }`, 거절이면 `{ ok: false, code, reason }`. 받기와 합친 동시 상한(`SYNC_PUSH_PULL_MAX_RUNS`)을 넘으면 자리를 5초까지 기다리고, 그래도 없으면 503 과 `Retry-After`(2~10초) | 10초 |
| `POST /v1/sync/import` | 세션 또는 메이플 ID 해시 | `{ table, rows }`. 처음 올리기의 굳은 날 · 강화 합계 · 기억한 레벨 · 보스 수익 건 · 가계부 기록 가운데 한 표의 줄. 1,000줄 · 256KB 까지 | 올리기와 같은 `{ results }`. 동시 상한(`SYNC_IMPORT_MAX_RUNS`)을 넘으면 503 과 `Retry-After`(2~10초) | 10초 |
| `POST /v1/sync/pull` | 세션 또는 메이플 ID 해시 | `{ cursors, count?, scope? }`. `scope` 는 `{ base, from, weeks, whole }` 이고 없으면 전부다 | 번호 뒤에 바뀐 줄과 새 번호 · `hasMore`. 500줄까지 | 10초 |
| `GET /v1/sync/summary` | 세션 또는 메이플 ID 해시 | | `{ periods, counts, earliestHandEntries }`. 메이플 ID 해시마다 기록이 있는 기간과 월간 보스를 잡은 날, 데이터 삭제 묶음마다의 건수, 가장 이른 손입력의 날. 일부만 받은 기기만 묻는다 | 10초 |
| `POST /v1/auth/nexon/login` | 없음 | `{ platform }` | `{ authorizeUrl, redeemKey }` | 15초 |
| `POST /v1/auth/nexon/session` | 없음 | `{ redeemKey, receipt }` | `{ status: 'ok', session }` · `{ status: 'pending' }` · 404 | 15초 |
| `DELETE /v1/auth/nexon/session` | 세션 | | | 15초 |
| `POST /v1/friends/stream` | 세션 | `{ tasks: [{ kind, date?, ocid? }] }` | gzip NDJSON 줄. 상한을 넘으면 503 · 세션이 죽었으면 401 | 130초 |
| `POST /v1/nexon/request` | 세션 | `{ paths }`. 넥슨 경로와 쿼리(`ocid` · `date`)의 목록, 100개까지. 웹만 부른다 | NDJSON 스트림. 넥슨의 답이 오는 대로 경로마다 한 줄(`{ i, status, body }`)에 넥슨의 상태와 본문 그대로. 우리 키가 거절되면 그 줄이 502, 넥슨에 닿지 못하면 504, 줄이 밀리면 503. 정해 둔 경로 밖이 하나라도 있으면 요청 전체가 400, 세션이 죽었으면 401 | 경로마다 10초 |

쓰기 요청의 신원은 넥슨으로 로그인한 사용자는 세션, API 키 사용자는 메인 키의 메이플 ID 해시다. 1.1.0 서버는 키 해시를 받지
않는다. 키 사용자가 로그인하면 앱은 같은 메이플 ID 의 키를 서버에 알리지 않고 기기에서 거둔다. 로그인 세션으로 메이플 ID 를
알릴 때 서버가 같은 메이플 ID 의 넥슨 계정 줄을 로그인 줄로 합친다([[ADR-017]] 결정 9, [[ADR-101]] 결정 25).

1.1.0 서버에는 기기 간 동기화의 받기 · 올리기 · 데이터 삭제 경로(`POST /v1/sync/pull` · `/v1/sync/push` · `/v1/sync/clear`)와 처음
올리기 경로(`POST /v1/sync/import`), 기록의 요약 경로(`GET /v1/sync/summary`)가 있다. 앱은 다섯을 모두 부른다(`foundation/server-sync.md` 의
`처음 동기화` · `올리기` · `받기` · `받은 범위` · `데이터 삭제`). 요청과 응답의 모양은 [[ADR-099]] 결정 66 · 71 · 75 에 있다. 받기는 굳은 날을 넥슨 계정 · API 종류마다 날짜가 이어진
구간 한 줄로 싣는다. 날짜마다 실으면 빈 기기 받기의 대부분이 굳은 날이었다. 받기 요청에 `count` 를 주면 표마다 남은 줄 수를 싣는다.
가계부 · 통계가 기록을 받는 동안과 MVP 등급을 고치기 전에 받는 동안 막대를 채우는 데 쓴다.

처음 올리기 경로는 한 요청을 트랜잭션 하나로 적고, 주인 잠금을 한 번 잡은 뒤 통과한 줄을 여러 줄 `INSERT` 로 넣는다. 출시
직후 모든 기기가 처음 동기화로 한꺼번에 올리는 몰림을 이 경로만의 동시 상한으로 다스린다. 받기와 올리기도 둘을 합친 동시 상한이
있다. 대기실(`GET /v1/waiting-room`)을 모르는 옛 앱이 켜자마자 몰려도 풀을 다 잡지 않게 하려는 것이다([[ADR-548]] 결정 9). 두
상한은 몫을 먼저 잡고 신원을 찾는다. 넘친 요청이 세션 조회로라도 DB 연결을 잡지 않게 하려는 것이다. 받기 · 올리기는 몫이 없으면
5초까지 기다렸다가 나중에 온 요청부터 몫을 넘겨받는다. 한 요청이 1초 안팎이라 대부분 그 안에 몫이 나고, 대기실로 들인 새 앱의 받기가
겹쳐도 거절하지 않게 하려는 것이다. 나중에 온 요청이 앱의 시간 제한까지 남은 시간이 가장 길다. 처음 올리기는 한 요청이 몇 초씩 걸려 기다리지 않고 바로 503 이다. 두 상한의 합은 DB 연결
풀(`DATABASE_POOL_MAX`)보다 작아야 하고, 아니면 서버가 뜨지 않는다. 넥슨 로그인의 세션 조회와 다른 경로에 연결이 남아야 하기 때문이다.

웹의 넥슨 로그인 사용자는 프렌즈 밖 경로(`character/basic` · 메소 획득량의 경로들)를 `POST /v1/nexon/request` 로 부른다. 앱은 같은
경로를 번들의 개발자 키로 넥슨에 직접 부른다. 웹 번들에는 개발자 키를 넣지 않기 때문이다. 웹은 50ms 동안 들어온 경로를 모아 요청
하나로 보내고, 서버는 답이 오는 대로 경로마다 한 줄씩 흘린다. 한 건씩 보내면 앱 박스 nginx 의 속도 제한(IP 당 초당 10건)에 걸려
줄을 세워야 했다. 서버가 부르는 경로와 응답을 바꾸는 규칙은 [[ADR-307]] 결정 4 에 있다.

## 신원 헤더

쓰기 요청과 계정 경로에만 싣는다. 조회는 공개 정보라 싣지 않는다. 받는 경로와 자세한 규칙은 [[ADR-017]] 결정 5 에 있다.

| 경우 | 싣는 헤더 |
|---|---|
| 넥슨 로그인 세션이 있다 | `Authorization: Bearer <세션>` 하나 |
| 키만 있다 | `x-maple-id-hash: <메이플 ID 의 SHA-256, 소문자 16진 64자>` 하나. 메이플 ID 는 메인 키의 넥슨 계정에서 본 것(`character_accounts`) 가운데 정렬해 맨 앞의 것이다. 본 메이플 ID 가 없으면 보내지 않는다. 부계정 키로는 밝히지 않는다 |
| 둘 다 없다 | 보내지 않는다(`serverIdentityHeaders` 가 `null`) |

API 키 원문은 서버로 가지 않는다.

## 실패하면

| 어댑터 | 실패했을 때 |
|---|---|
| 점검 상태 조회 | 점검 중 · 점검 아님 · 모름 셋으로 나눈다. 응답이 없거나 5xx 거나 JSON 이 아닌 200 이면 모름이고, 모르면 지금 상태를 둔다([[ADR-261]] 결정 5) |
| 대기실 묻기 | 들임 · 기다림 · 모름 셋으로 나눈다. 칸이 하나라도 빠진 기다림과 200 이 아닌 답은 모름이다. 처음 물을 때 모르면 열고, 기다리는 중에는 두 번 잇달아 모르면 연다([[ADR-548]] 결정 8) |
| 공지 · 결산 · 직접 완료 · 게임 데이터 조회 | 실패가 어떤 형태든 `null` 하나를 돌려준다. 화면은 기기 사본이나 번들을 그대로 쓴다. 결산 여부를 모르면 결산 중이라고 표시하지 않고, 직접 완료 대상을 모르면 버튼을 보여 주지 않는다 |
| 계정 삭제 · 사용 로그 · 강화 합계에서 빠진 줄 · 부계정 해제 · 데이터 삭제 | `sent` · `no-response`(응답이 안 왔다) · `rejected`(응답이 왔고 거절) 셋으로 나눈다. 대기 표는 응답이 온 시도만 센다([[ADR-099]] 결정 10) |
| 메이플 ID 알리기 · 부계정 등록 | 본문까지 읽는다. 알리기는 서버가 돌려준 목록을, 등록은 409 의 `code` 를 `server/error-codes.ts` 의 목록으로 가려 돌려준다. 응답이 없거나 그 밖의 거절은 실패다 |
| 넥슨 로그인 시작 · 세션 받기 | 예외를 던진다. 로그인 화면에 실패를 보여 준다 |
| 세션 거두기 | 예외를 던지지 않는다. 로그아웃은 기기에서 지우는 일이 먼저이기 때문이다 |
| 프렌즈 스트림 | 서버가 거절하면 `FriendsStreamRejected(status)`, 닿지 못하면 `fetch` 의 실패를 그대로 던진다. 부르는 쪽(`nexon/http.ts`)이 넥슨 에러로 바꾼다 |

조회 어댑터는 응답의 형식을 검사하고, 어긴 줄이나 칸만 버린다. 서버가 계약을 어겨도 빈 칸이 화면까지 가지 않게 하기
위해서다.

## 서버 쪽에서 실행되는 작업

앱이 부르지 않지만 앱이 받는 값을 만드는 일이다.

| 일 | 주기 | 앱에서 보이는 곳 |
|---|---|---|
| 넥슨 공지 폴링 · FCM 공지 발송 · 예약 발송 | 1분 | 공지 목록 · 공지 푸시 |
| 결산 감시 | KST 00:00:01 ~ 06:00:01 에 10분마다([[ADR-016]] 결정 11) | `GET /v1/settlement` |
| 로그인 짝 · 고아 세션 · 만료 세션 청소 | 1분 | 없음 |

운영자는 관리 화면(`https://admin.mapleroutine.store/`, nginx basic auth)에서 공지 · 직접 완료 보스 · 게임 데이터 표를 고치고 드롭 가격을 본다.
화면 주소에는 `/admin` 접두가 없다(`/notices` · `/bosses` 처럼). 하위 도메인이 이미 관리 화면이라는 뜻이기 때문이다. 관리 경로는
nginx 가 디스크에서 내는 `/assets/` · `/ota/files/` 와 api 주소가 인증 없이 넘기는 `/v1/` 을 피한다. 그래서 그림 화면은 `/images` 다.
지금 운영 서버의 관리 화면은 아직 `/admin` 아래이고, 1.1.0 서버를 운영에 올릴 때 nginx 와 함께 바뀐다([[ADR-016]] 결정 14).
공지는 마크다운으로 쓰고 그림을 올려 넣으며, 서버가 저장할 때 앱이 그리는 블록으로 바꾼다([[ADR-057]] 결정 13).
사용자 수와 사용 로그는 `로그` 묶음의 `사용자` · `사용 로그` 대시보드에서 본다([[ADR-158]]). 관리 화면도 앱처럼 테두리와
구분선을 쓰지 않는다([[ADR-016]] 결정 13).
드롭 시세는 `/drop-market` 에서 거래권마다 본다. 관리 화면은 줄마다 하루 작업이 남긴 그날 울타리와 비교해 잘못 적은 값을 뺀다.
일일 기준가와 드롭 시세 지수 MASPI 는 하루 작업(KST 00:05)이 사람마다 하루 한 표로 계산해 남기고, 앱에 줄 응답을 만들어 저장한다.
앱은 `GET /v1/market/maspi` · `/v1/market/items?world=` · `/v1/market/items/{itemKey}?world=` 로 그 응답을 그대로 받는다(ETag · 304).
처음 채우기는 2026-11-16 에 `node dist/cli/market-backfill.js` 로 한 번 했다([[ADR-071]]).
왼쪽 메뉴는 공지 · FAQ · 게임데이터(보스 · 가계부 · 기타) · 로그 · 임시 기능으로 묶여 있고, 묶음마다 접고 펼 수 있다.
지금 보는 화면이 든 묶음만 펼친 채로 열린다. 메뉴의 화면이 스물넷이라 다 펼쳐 두면 찾기 어렵기 때문이다.
홈 화면의 카드도 같은 묶음 제목 아래 나뉘어 있고, 묶음을 단으로 나란히 놓아 한 화면에 들어온다.
화면마다 하는 일을 나누고, 스크롤 없이 한 화면에 들어오게 하며, 값은 칸에서 바로 고친다([[ADR-016]] 결정 15).
보스 직접 완료는 열린 보스와 닫은 이력을 표 하나에 두고, 보스를 열 때만 작은 창을 띄운다.
`GET /healthz` 는 서버 상태 확인용이다.
