/**
 * 화면 캔버스 `App/더보기` 가 그리는 공지. 앱 · 이벤트 · 캐시샵 · 업데이트 공지와 공지 본문은 웹 디자인 시스템의 공지(`apps/web/design-system/notices.ts`)와
 * 같은 운영 공지다. 게임 공지만 앱 Figma 화면이 그린 때의 운영 공지라 다르다. 넥슨 배너 그림과 본문의 그림 블록은 아티팩트 밖의 그림이라 넣지
 * 않아서 배너의 그림 칸은 바탕만 칠해진다
 */
import type { Notice, NoticeBlock, NoticeKind } from '@maple-routine/core/types/notice'

const APP: readonly Notice[] = [
  { id: 'notice-20261120-100543', kind: 'app', title: '1.0.14 업데이트 안내', body: '안녕하세요. 메이플 루틴입니다.', publishedAt: '2026-11-20T10:05:43.075Z' },
  { id: 'notice-20261120-094251', kind: 'app', title: '메이플 루틴 웹 버전 수요 설문 조사', body: '안녕하세요. 메이플 루틴입니다.', publishedAt: '2026-11-20T09:42:51.400Z' },
  { id: 'notice-20261118-103531', kind: 'app', title: '오늘(11/18)  끝나는 이벤트 확인하세요', body: '안녕하세요. 메이플 루틴입니다.', publishedAt: '2026-11-18T10:35:31.856Z' },
  { id: 'notice-20261117-070714', kind: 'app', title: '11월 19일 인게임 변경 점 지연 반영 안내', body: '안녕하세요. 메이플 루틴 개발자입니다.', publishedAt: '2026-11-17T07:07:14.043Z' },
  { id: 'notice-20261108-083750', kind: 'app', title: '안드로이드 파티 스케줄 및 컨텐츠 미완료 알림 기능 안내', body: '안녕하세요. 안드로이드 기기의 파티 스케줄 및 컨텐츠 미완료 알림 시간 정확성 향상을 위해 리마인더 권한 허용을 부탁드립니다.', publishedAt: '2026-11-08T08:37:50.050Z' },
  { id: 'notice-20261108-035952', kind: 'app', title: '(수정) 화면 멈춤 및 터치 버그 안내', body: '안녕하세요.', publishedAt: '2026-11-08T03:59:52.990Z' },
  { id: 'notice-20261106-102315', kind: 'app', title: '서버 오류 대응 인앱 업데이트 안내', body: '안녕하세요 메이플 루틴입니다.', publishedAt: '2026-11-06T10:23:15.087Z' },
  { id: 'notice-20261106-020646', kind: 'app', title: '1.0.13 업데이트 안내', body: '안녕하세요. 메이플 루틴입니다. 1.0.13 업데이트에 대해 안내드립니다.', publishedAt: '2026-11-06T02:06:46.256Z', link: 'https://mapleroutine.store/' },
  { id: 'notice-20261022-005929', kind: 'app', title: '월드 리프 관련 안내', body: '안녕하세요 메이플 루틴입니다.', publishedAt: '2026-10-22T00:59:29.596Z' },
  { id: 'notice-20261007-155439', kind: 'app', title: '1.0.12 업데이트 안내', body: '안녕하세요. 메이플 루틴입니다.', publishedAt: '2026-10-07T15:54:39.027Z' },
]

/** 넥슨 게임 공지. 앱 Figma 화면이 그린 운영 공지 셋이고, 게시 시각은 제목의 적용 · 점검 시각이다 */
const GAME: readonly Notice[] = [
  { id: 'game-20261120-patch', kind: 'game', title: '[패치완료] 11/20(금) ver1.2.421 마이너버전(3) 패치 (15:33 적용)', body: '', publishedAt: '2026-11-20T06:33:00.000Z' },
  { id: 'game-20261119-patch', kind: 'game', title: '[패치완료] 11/19(목) ver1.2.421 마이너버전(2) 패치 (16:44 적용)', body: '', publishedAt: '2026-11-19T07:44:00.000Z' },
  { id: 'game-20261119-check', kind: 'game', title: '[점검완료] 11/19(목) 전체 월드 채널 점검 (17:00~17:50)', body: '', publishedAt: '2026-11-19T08:50:00.000Z' },
]

const UPDATE: readonly Notice[] = [
  { id: 'update-816', kind: 'update', title: '클라이언트 1.2.421 업데이트 안내', body: '', publishedAt: '2026-11-19T01:00:00.000Z', link: 'https://maplestory.nexon.com/news/update/816' },
  { id: 'update-815', kind: 'update', title: '클라이언트 1.2.420 업데이트 안내', body: '', publishedAt: '2026-10-22T01:00:00.000Z', link: 'https://maplestory.nexon.com/news/update/815' },
  { id: 'update-814', kind: 'update', title: '클라이언트 1.2.419(5) 업데이트 안내', body: '', publishedAt: '2026-09-22T00:00:00.000Z', link: 'https://maplestory.nexon.com/news/update/814' },
  { id: 'update-813', kind: 'update', title: '클라이언트 1.2.419 업데이트 안내 (이벤트, 컨텐츠, 개선사항 및 오류 수정)', body: '', publishedAt: '2026-09-17T01:00:00.000Z', link: 'https://maplestory.nexon.com/news/update/813' },
  { id: 'update-812', kind: 'update', title: '클라이언트 1.2.419 업데이트 안내 (스킬 조정)', body: '', publishedAt: '2026-09-17T01:00:00.000Z', link: 'https://maplestory.nexon.com/news/update/812' },
  { id: 'update-811', kind: 'update', title: '클라이언트 1.2.418 업데이트 안내', body: '', publishedAt: '2026-08-20T01:00:00.000Z', link: 'https://maplestory.nexon.com/news/update/811' },
]

const EVENT: readonly Notice[] = [
  { id: 'event-1420', kind: 'event', title: '메이플스토리 현대카드 공개', body: '', publishedAt: '2026-11-26T01:00:00.000Z', link: 'https://maplestory.nexon.com/News/Event/1420', startsAt: '2026-11-26T01:00:00.000Z', endsAt: '2027-01-27T14:59:00.000Z' },
  { id: 'event-1416', kind: 'event', title: '메이플스토리X 블루 아카이브', body: '', publishedAt: '2026-11-19T00:59:00.000Z', link: 'https://maplestory.nexon.com/News/Event/1416', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2026-12-16T14:59:00.000Z' },
  { id: 'event-1415', kind: 'event', title: '합동 임무', body: '', publishedAt: '2026-11-19T00:59:00.000Z', link: 'https://maplestory.nexon.com/News/Event/1415', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2026-12-16T14:59:00.000Z' },
  { id: 'event-1414', kind: 'event', title: '총력전', body: '', publishedAt: '2026-11-19T00:59:00.000Z', link: 'https://maplestory.nexon.com/News/Event/1414', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2026-12-16T14:59:00.000Z' },
  { id: 'event-1413', kind: 'event', title: '소라의 24시간 편의점', body: '', publishedAt: '2026-11-19T00:59:00.000Z', link: 'https://maplestory.nexon.com/News/Event/1413', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2026-12-16T14:59:00.000Z' },
  { id: 'event-1412', kind: 'event', title: '두근두근! 카페 메이플', body: '', publishedAt: '2026-11-19T01:13:00.000Z', link: 'https://maplestory.nexon.com/News/Event/1412', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2026-12-16T14:59:00.000Z' },
]

const CASHSHOP: readonly Notice[] = [
  { id: 'cashshop-655', kind: 'cashshop', title: '11월 19일 캐시아이템 업데이트 - 블루 아카이브 굿즈 컬렉션 Vol.1', body: '', publishedAt: '2026-11-18T23:39:00.000Z', link: 'https://maplestory.nexon.com/News/CashShop/655', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2027-01-20T14:59:00.000Z' },
  { id: 'cashshop-654', kind: 'cashshop', title: '11월 19일 캐시아이템 업데이트 - 블루 아카이브 코디 컬렉션 Vol.1', body: '', publishedAt: '2026-11-18T23:39:00.000Z', link: 'https://maplestory.nexon.com/News/CashShop/654', startsAt: '2026-11-19T01:00:00.000Z', endsAt: '2027-01-20T14:59:00.000Z' },
  { id: 'cashshop-653', kind: 'cashshop', title: '11월 19일 캐시아이템 업데이트 - 로얄스타일 & 마스터피스', body: '', publishedAt: '2026-11-18T23:39:00.000Z', link: 'https://maplestory.nexon.com/News/CashShop/653' },
  { id: 'cashshop-652', kind: 'cashshop', title: '11월 19일 캐시아이템 업데이트 - 프리미엄 헤어 & 성형 쿠폰', body: '', publishedAt: '2026-11-18T23:39:00.000Z', link: 'https://maplestory.nexon.com/News/CashShop/652' },
  { id: 'cashshop-646', kind: 'cashshop', title: '9월 17일 캐시아이템 업데이트 - 위습의 원더베리 & 루나 크리스탈', body: '', publishedAt: '2026-09-16T23:09:00.000Z', link: 'https://maplestory.nexon.com/News/CashShop/646' },
  { id: 'cashshop-644', kind: 'cashshop', title: '9월 17일 캐시아이템 업데이트 - 몬스터파크 핸즈 이용권', body: '', publishedAt: '2026-09-16T23:09:00.000Z', link: 'https://maplestory.nexon.com/News/CashShop/644', startsAt: '2026-09-17T01:00:00.000Z', endsAt: '2026-12-15T14:59:00.000Z' },
]

/** `1.0.14 업데이트 안내` 본문의 첫 그림 앞까지 */
export const DEMO_UPDATE_BLOCKS: readonly NoticeBlock[] = [
  { type: 'text', text: '안녕하세요. 메이플 루틴입니다.' },
  { type: 'text', text: '1.0.14 업데이트 내용을 안내드립니다.' },
  { type: 'text', text: '1.0.13 공지에서 말씀드렸던 다계정 지원이 이번 업데이트로 추가됩니다. 인벤토리, 거래 내역, MASPI(beta) 화면이 새로 생기고, 11월 19일부터 바뀐 결정석 판매 한도 규칙도 반영했습니다. 주요 기능을 그림과 함께 먼저 소개드리고, 전체 변경 사항은 맨 아래에 정리했습니다.' },
  { type: 'heading', text: '여러 계정을 등록할 수 있습니다' },
  { type: 'text', text: '다계정 기능을 사용하려면 넥슨 ID 로그인이 필요합니다.' },
  { type: 'text', text: '넥슨 ID로 로그인한 상태에서 다른 넥슨 계정의 API 키를 부계정으로 추가할 수 있습니다. 넥슨 ID 계정이 주계정이 되고, 주계정을 포함해 넥슨 계정을 5개까지 등록할 수 있습니다.' },
  { type: 'text', text: '더보기 > 설정 > 계정 관리에서 ‘+ API 키 추가’를 누르고, 그 넥슨 계정으로 발급받은 API 키를 입력해 주세요.' },
]

/** 분류마다의 공지. 새것이 앞이다 */
export const DEMO_NOTICES: Readonly<Record<NoticeKind, readonly Notice[]>> = { app: APP, game: GAME, update: UPDATE, event: EVENT, cashshop: CASHSHOP }
