/**
 * 고가 드롭 연출 아래쪽의 닫는 법 안내. 앱 부품과 앱 디자인 시스템의 브라우저 판이 같은 문구와 글자색으로 그린다.
 *
 * RN 을 가져오지 않는 파일인 것은 브라우저 판이 이 값을 베끼지 않고 가져다 쓰기 때문이다.
 */
import type { TextStyle } from 'react-native'

export const DROP_EFFECT_HINT = '화면을 터치하면 닫힙니다'

/** 테마 밖 고정색인 어두운 배경 위 글자. 빛기둥이 지나가도 읽히게 그림자를 깐다. */
export const DROP_EFFECT_HINT_STYLE: TextStyle = {
  color: 'rgba(255,255,255,0.8)',
  textShadowColor: 'rgba(0,0,0,0.7)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
}
