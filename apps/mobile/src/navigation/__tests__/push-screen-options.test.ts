// 하위 페이지와 바 행의 층은 같은 push 를 쓰되, 안드로이드의 바 행 이동만 움직임 없이 바로 바뀐다. 안드로이드는 새 페이지의
// 첫 그리기가 UI 스레드를 멈추게 해서, 행이 바뀔 때 밀려 들어오는 전환이 멈췄다가 튀었다. 하위 페이지는 옆에서 밀려 들어온다.
type Options = typeof import('../push-screen-options')

/** 그 플랫폼에서 읽은 상수. 모듈을 새로 읽어야 플랫폼 분기가 다시 돈다. */
function optionsOn(os: 'ios' | 'android'): Options {
  let options: Options | undefined
  jest.isolateModules(() => {
    const { Platform } = require('react-native') as typeof import('react-native')
    Platform.OS = os
    options = require('../push-screen-options') as Options
  })
  if (options === undefined) throw new Error('push-screen-options 를 읽지 못했다')
  return options
}

describe('스택이 여는 방식', () => {
  it('안드로이드는 바 행의 층만 움직임 없이 바뀌고 하위 페이지는 옆에서 밀려 들어온다', () => {
    const { LAYER_SCREEN_OPTIONS, PUSH_SCREEN_OPTIONS } = optionsOn('android')

    expect(LAYER_SCREEN_OPTIONS.animation).toBe('none')
    expect(PUSH_SCREEN_OPTIONS.animation).toBe('ios_from_right')
  })

  it('iOS 는 두 스택 모두 옆에서 밀려 들어오고 가장자리 스와이프로 돌아간다', () => {
    const { LAYER_SCREEN_OPTIONS, PUSH_SCREEN_OPTIONS } = optionsOn('ios')

    expect(LAYER_SCREEN_OPTIONS).toEqual(PUSH_SCREEN_OPTIONS)
    expect(PUSH_SCREEN_OPTIONS.animation).toBe('ios_from_right')
    expect(PUSH_SCREEN_OPTIONS.gestureEnabled).toBe(true)
  })
})
