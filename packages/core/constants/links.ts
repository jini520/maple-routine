/**
 * 앱과 웹이 사용자를 내보내는 바깥 주소. 앱의 키 입력 폼 · 안내 모달 · 설정과 웹의 footer · 로그인 창이 함께 쓴다.
 *
 * 한 곳에만 적는 이유: 두 벌로 두면 안내 사이트를 옮기는 날 한쪽만 따라가고, 어긋난 쪽은 아무도 안 누르는 링크가 아니라
 * 막힌 사용자에게만 보이는 링크다.
 */

/** API 키 발급 안내. 처음 쓰는 사용자를 넥슨 첫 화면에 떨궈 놓지 않는 1차 경로 */
export const GUIDE_URL = 'https://info.mapleroutine.store/api-key'

/** 이미 키를 발급받은 사용자의 동선. 7단계 안내를 거치지 않는다 */
export const NEXON_OPEN_API_URL = 'https://openapi.nexon.com'

/**
 * 넥슨이 `게임 데이터 활용 로그인` 을 설명하는 곳. 앱의 로그인 화면 · 연동 시트와 웹의 로그인 창이 넥슨 버튼 아래에서 연다.
 * 그 설명을 싣지 않고 여기로 보내서, 넥슨이 문구를 고치면 앱을 안 고쳐도 따라간다.
 */
export const DATA_UTIL_LOGIN_URL = 'https://openapi.nexon.com/ko/data-util/introduction/'

/** 개인정보 처리방침 원본. 저장소 루트의 `PRIVACY.md` 를 안내 사이트가 그린 것 */
export const PRIVACY_URL = 'https://info.mapleroutine.store/privacy'

/** 문의 메일 주소 */
export const CONTACT_EMAIL = 'support.mapleroutine@gmail.com'

/** 문의용 카카오톡 오픈채팅방의 웹 주소. 카카오톡이 없는 기기가 보는 안내 페이지이고, 거기에 카카오톡 설치 버튼이 있다 */
export const OPEN_CHAT_WEB_URL = 'https://open.kakao.com/o/sbxo2RHi'

/** 앱 스토어의 앱 페이지. 앱 안에서 스토어를 여는 `itms-apps://` 주소와 달리 브라우저가 여는 주소 */
export const APP_STORE_URL = 'https://apps.apple.com/kr/app/id6797579391'

/** 웹 비로그인 홈의 App Store QR 이 담는 주소. 애플 마케팅 도구가 낸 짧은 주소로, 위 앱 페이지로 이어진다. 짧아서 QR 칸이 적다 */
export const APP_STORE_QR_URL = 'https://apple.co/49aoCPB'

/** 구글 플레이의 앱 페이지. 앱 안에서 스토어를 여는 `market://` 주소와 달리 브라우저가 여는 주소 */
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.mapleroutine.app'
