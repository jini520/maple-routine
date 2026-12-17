import type {
  AppInfoPort,
  BrowserPort,
  ClipboardPort,
  ColorSchemePort,
  ModalGatePort,
  StreamingFetchPort,
  UuidPort,
} from '@maple-routine/core/native/ports'

import webPackage from '../../../package.json'

/** `AppInfoPort` 의 웹 구현. 서버에 보내는 플랫폼은 `web`, 버전은 웹 `package.json` 의 `version` 이다 */
export const webAppInfoPort: AppInfoPort = {
  platform: () => 'web',
  version: () => webPackage.version,
}

/** `UuidPort` 의 웹 구현. 브라우저의 `crypto.randomUUID` 다 */
export const webUuidPort: UuidPort = {
  random: () => crypto.randomUUID(),
}

/** `ClipboardPort` 의 웹 구현. 브라우저는 복사를 스스로 알리지 않아 앱이 토스트로 알린다 */
export const webClipboardPort: ClipboardPort = {
  setText: (text) => navigator.clipboard.writeText(text),
  announcesCopy: () => false,
}

/** `ColorSchemePort` 의 웹 구현. 브라우저 설정의 라이트 · 다크다 */
export const webColorSchemePort: ColorSchemePort = {
  get: () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
}

/**
 * `BrowserPort` 의 웹 구현. 문서는 새 탭으로 열고 기다리지 않는다.
 *
 * 인증 창은 없다. 웹의 넥슨 로그인은 지금 탭을 넥슨으로 옮겼다가 `/auth/nexon` 에서 마무리해서, 콜백 주소를 돌려받는 창을 쓰지 않는다.
 */
export const webBrowserPort: BrowserPort = {
  async open(url) {
    window.open(url, '_blank', 'noopener,noreferrer')
  },
  async openAuthSession() {
    throw new Error('웹은 인증 창을 쓰지 않습니다. 넥슨 로그인은 지금 탭을 옮겨 마무리합니다')
  },
}

/** `ModalGatePort` 의 웹 구현. 앱을 다시 띄우거나 알림 창을 여는 일이 없어 닫을 모달이 없다 */
export const webModalGatePort: ModalGatePort = {
  close: async () => {},
  reopen: () => {},
}

/** `StreamingFetchPort` 의 웹 구현. 브라우저의 `fetch` 는 몸체를 스트림으로 준다 */
export const webStreamingFetchPort: StreamingFetchPort = {
  fetch: (url, init) => fetch(url, init),
}
