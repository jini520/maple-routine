import type { AppStateName, AppStatePort } from '@maple-routine/core/native/ports'

/** 포트가 쓰는 문서의 부분. 테스트는 같은 모양의 가짜를 넣는다 */
export interface VisibilityDocument {
  readonly visibilityState: DocumentVisibilityState
  addEventListener(type: 'visibilitychange', listener: () => void): void
  removeEventListener(type: 'visibilitychange', listener: () => void): void
}

function stateOf(document: VisibilityDocument): AppStateName {
  return document.visibilityState === 'visible' ? 'active' : 'background'
}

/**
 * `AppStatePort` 의 웹 구현. 탭이 보이면 앞(`active`), 가려지면 뒤(`background`)다.
 *
 * 앱은 뒤로 갈 때 남은 기록을 올린다. 탭을 닫을 때도 브라우저는 닫기 전에 `visibilitychange` 로 가려짐을 알려서, 이 하나로
 * 가리기와 닫기를 함께 받는다.
 *
 * @param documentOf 기본은 `window.document`. 부를 때마다 찾는다. 정적 HTML 을 굽는 동안에는 `document` 가 없다
 */
export function webAppStatePort(documentOf: () => VisibilityDocument = () => document): AppStatePort {
  return {
    current: () => stateOf(documentOf()),
    subscribe(listener) {
      const target = documentOf()
      const onChange = () => listener(stateOf(target))
      target.addEventListener('visibilitychange', onChange)
      return () => target.removeEventListener('visibilitychange', onChange)
    },
  }
}
