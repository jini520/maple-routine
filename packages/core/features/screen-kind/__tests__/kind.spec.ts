import { setScreenKind, subscribeScreenKind, whenOffOtherScreen } from '../kind'

afterEach(() => {
  setScreenKind(null)
})

// 웹은 공지나 계산기 주소로 바로 열 수 있다. 그 페이지에서는 켤 때의 동기화를 돌리지 않는다.
it('기록과 상관없는 화면에서 맡긴 일은 다른 종류의 화면으로 옮겨 갈 때 한 번 하고, 그 밖의 화면에서 맡긴 일은 바로 한다', () => {
  const deferred = jest.fn()
  const immediate = jest.fn()

  setScreenKind('other')
  whenOffOtherScreen(deferred)
  // 잠금 화면이 서서 화면이 없어진 것은 옮겨 간 것이 아니다.
  setScreenKind(null)
  setScreenKind('other')
  const onOther = deferred.mock.calls.length
  setScreenKind('view')
  setScreenKind('other')
  setScreenKind('record')
  whenOffOtherScreen(immediate)

  expect([onOther, deferred.mock.calls.length, immediate.mock.calls.length]).toEqual([0, 1, 1])
})

it('맡긴 일을 그만두면 옮겨 가도 하지 않는다', () => {
  const run = jest.fn()
  setScreenKind('other')

  whenOffOtherScreen(run)()
  setScreenKind('record')

  expect(run).not.toHaveBeenCalled()
})

// 기록 화면끼리 옮길 때마다 알리면 묻는 타이머가 탭을 넘길 때마다 다시 시작한다.
it('종류가 바뀔 때만 알린다', () => {
  const heard: unknown[] = []
  const stop = subscribeScreenKind((kind) => heard.push(kind))

  setScreenKind('record')
  setScreenKind('record')
  setScreenKind('view')
  stop()
  setScreenKind('other')

  expect(heard).toEqual(['record', 'view'])
})
