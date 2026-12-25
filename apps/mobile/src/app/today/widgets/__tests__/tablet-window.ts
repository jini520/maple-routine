// 태블릿 배치를 보는 today 테스트가 함께 쓰는 창 크기. 테스트 파일이 아니라 보조 파일이다.
import { act } from '@testing-library/react-native'
import { Dimensions } from 'react-native'

const 크기 = {
  세로: { width: 820, height: 1180, scale: 2, fontScale: 1 },
  가로: { width: 1180, height: 820, scale: 2, fontScale: 1 },
  // 본문이 552 라 두 칸으로 나누면 좁은 태블릿
  '좁은 세로': { width: 600, height: 960, scale: 2, fontScale: 1 },
} as const

/** `jest.setup.js` 가 정한 기본 창(폰) */
const 기본_창 = Dimensions.get('window')
let 바꾼_창: jest.SpyInstance | undefined

/** 이미 그린 화면은 창이 바뀌었다는 알림이 와야 창을 다시 읽는다. 네이티브가 부르는 `Dimensions.set` 이 그 알림을 낸다 */
async function 알린다(window: typeof 기본_창): Promise<void> {
  await act(async () => {
    Dimensions.set({ window, screen: window })
  })
}

/** 창을 태블릿으로 바꾼다. 그린 화면이 있으면 그 화면을 돌린 것과 같다 */
export async function 태블릿_창(방향: keyof typeof 크기): Promise<void> {
  바꾼_창?.mockRestore()
  바꾼_창 = jest.spyOn(Dimensions, 'get').mockReturnValue(크기[방향])
  await 알린다(크기[방향])
}

/** 바꾼 창을 걷는다. 태블릿 창을 쓴 묶음의 `afterEach` 가 부른다 */
export async function 폰_창으로(): Promise<void> {
  바꾼_창?.mockRestore()
  바꾼_창 = undefined
  await 알린다(기본_창)
}
