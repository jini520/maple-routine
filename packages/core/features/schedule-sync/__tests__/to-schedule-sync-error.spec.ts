import {
  NexonAuthError,
  NexonBadRequestError,
  NexonMaintenanceError,
  NexonNetworkError,
  NexonNoCharacterError,
  NexonRateLimitError,
  NexonSignInRequiredError,
} from '../../../nexon/errors'
import { formatScheduleSyncError } from '../format'
import { toScheduleSyncError } from '../schedule-sync'

// 넥슨 에러 코드를 실패 종류로 옮긴다. 세 코드는 처방이 전부 다르다.
// 00003은 영구(재시도 무의미), 00009는 시간이 지나면 풀리고, 00004는 호출 측이 날짜로 원인을
// 판정해야 한다. 전에는 셋 다 '네트워크 오류가 발생했습니다'로 나갔다.

describe('toScheduleSyncError', () => {
  it('401/403 → invalidApiKey (기존)', () => {
    expect(toScheduleSyncError(new NexonAuthError('x'))).toEqual({ kind: 'invalidApiKey' })
  })

  it('429 → rateLimited (기존)', () => {
    expect(toScheduleSyncError(new NexonRateLimitError('x'))).toEqual({ kind: 'rateLimited' })
  })

  it('OPENAPI00003 → characterUnavailable', () => {
    expect(toScheduleSyncError(new NexonBadRequestError('x', 'OPENAPI00003'))).toEqual({
      kind: 'characterUnavailable',
    })
  })

  // 월드 이전으로 남겨진 ocid 는 400 이 아니라 200 + 전 필드 null 로 온다. 부르는 쪽에 필요한
  // 처방이 00003 과 같아서 어휘를 늘리지 않고 같은 종류로 접는다.
  it('NexonNoCharacterError → characterUnavailable', () => {
    expect(toScheduleSyncError(new NexonNoCharacterError('x'))).toEqual({
      kind: 'characterUnavailable',
    })
  })

  it('OPENAPI00004 → periodOutOfRange', () => {
    expect(toScheduleSyncError(new NexonBadRequestError('x', 'OPENAPI00004'))).toEqual({
      kind: 'periodOutOfRange',
    })
  })

  it('OPENAPI00009 → notCollected', () => {
    expect(toScheduleSyncError(new NexonBadRequestError('x', 'OPENAPI00009'))).toEqual({
      kind: 'notCollected',
    })
  })

  // 무효 키의 실제 응답이 이것이다(401/403 이 아니다).
  // 이 케이스가 없으면 키가 폐기된 사용자에게 앱이 "네트워크 오류"만 반복해 말한다.
  it('OPENAPI00005 → invalidApiKey: 무효 키는 400으로 온다', () => {
    expect(toScheduleSyncError(new NexonBadRequestError('x', 'OPENAPI00005'))).toEqual({
      kind: 'invalidApiKey',
    })
  })

  it('코드를 모르는 400은 network로 degrade한다. 최악의 경우 지금 동작(재시도 유도)으로 떨어진다', () => {
    expect(toScheduleSyncError(new NexonBadRequestError('x', null))).toEqual({ kind: 'network' })
    expect(toScheduleSyncError(new NexonBadRequestError('x', 'OPENAPI99999'))).toEqual({
      kind: 'network',
    })
  })

  it('그 외는 network (기존)', () => {
    expect(toScheduleSyncError(new NexonNetworkError('x'))).toEqual({ kind: 'network' })
    expect(toScheduleSyncError(new Error('x'))).toEqual({ kind: 'network' })
  })
})

describe('formatScheduleSyncError: 새 종류의 문구', () => {
  it('종류마다 서로 다른 문구를 준다 (뭉개지지 않는다)', () => {
    const messages = (
      [
        'invalidApiKey',
        'rateLimited',
        'network',
        'characterUnavailable',
        'periodOutOfRange',
        'notCollected',
        'signInRequired',
      ] as const
    ).map((kind) => formatScheduleSyncError({ kind }))

    expect(new Set(messages).size).toBe(messages.length)
  })

  it('문구 어미는 ~습니다/~주세요다', () => {
    for (const kind of ['characterUnavailable', 'periodOutOfRange', 'notCollected'] as const) {
      expect(formatScheduleSyncError({ kind })).toMatch(/(습니다|주세요)$/)
    }
  })

  it('notCollected 문구는 시각을 말하지 않는다 (집계 시각 미확정)', () => {
    expect(formatScheduleSyncError({ kind: 'notCollected' })).not.toMatch(/오전|오후|\d시/)
  })
})

describe('로그인 만료는 무효 키와 다른 종류다', () => {
  it('NexonSignInRequiredError 는 signInRequired 다', () => {
    expect(toScheduleSyncError(new NexonSignInRequiredError('만료'))).toEqual({
      kind: 'signInRequired',
    })
  })

  it('실은 키가 있어도 안 싣는다', () => {
    // 로그인으로 부르다 난 실패라 탓할 키가 없다. 실으면 확인이 멀쩡한 키를 지운다.
    expect(toScheduleSyncError(new NexonSignInRequiredError('만료'), '키')).toEqual({
      kind: 'signInRequired',
    })
  })

  it('무효 키 판정에 걸리지 않는다', () => {
    // NexonAuthError 를 상속하면 여기서 invalidApiKey 로 접혀 지금 결함으로 되돌아간다.
    expect(toScheduleSyncError(new NexonSignInRequiredError('만료')).kind).not.toBe('invalidApiKey')
  })
})

// 로그인 사용자의 프렌즈 밖 조회는 앱에 든 개발자 키로 간다. 그 키의 실패를 사용자 키 탓으로 접으면
// 확인이 어느 키를 지울지 몰라 사용자의 API 키를 전부 지운다.
describe('개발자 키로 난 실패는 사용자의 키 탓이 아니다', () => {
  const 개발자키로 = <E extends NexonAuthError | NexonBadRequestError | NexonRateLimitError>(error: E): E =>
    Object.assign(error, { developerKey: '개발키' })

  it.each([
    ['401/403', () => 개발자키로(new NexonAuthError('x'))],
    ['400 OPENAPI00005', () => 개발자키로(new NexonBadRequestError('x', 'OPENAPI00005'))],
    ['429', () => 개발자키로(new NexonRateLimitError('x'))],
  ])('%s 는 network 이고 키를 싣지 않는다', (_label, make) => {
    expect(toScheduleSyncError(make())).toEqual({ kind: 'network' })
  })

  // 웹의 로그인 사용자는 서버가 서버의 키로 대신 부른다. 그 키의 한도 초과도 사용자가 고칠 수 없다.
  it('서버가 대신 부르다 받은 429 도 network 이고 키를 싣지 않는다', () => {
    const error = Object.assign(new NexonRateLimitError('x'), { viaServer: true })

    expect(toScheduleSyncError(error, '키')).toEqual({ kind: 'network' })
  })
})

describe('toScheduleSyncError: Open API 점검', () => {
  it('메이플스토리 API 점검과 Open API 점검을 따로 가른다', () => {
    expect(toScheduleSyncError(new NexonMaintenanceError('x', 'game'))).toEqual({ kind: 'gameMaintenance' })
    expect(toScheduleSyncError(new NexonMaintenanceError('x', 'api'))).toEqual({ kind: 'apiMaintenance' })
  })

  it('개발자 키로 부르다 난 점검도 같은 점검이다', () => {
    const error = new NexonMaintenanceError('x', 'game')
    error.developerKey = '개발키'

    expect(toScheduleSyncError(error)).toEqual({ kind: 'gameMaintenance' })
  })
})
