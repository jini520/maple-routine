export class NexonApiError extends Error {
  /**
   * 이 실패를 낸 **개발자 키**. 사용자 키나 액세스 토큰으로 부른 회차면 없다.
   *
   * 키가 죽었을 때 **어느 것을 뺄지** 가리는 값이다. 없으면 뺄 것이 없다는 뜻이라 뺀다는
   * 판정 자체를 안 한다(`http.ts` 의 `deadDeveloperKeyOf`).
   */
  developerKey?: string

  /** 우리 서버가 서버의 키로 대신 부른 회차면 참. 개발자 키처럼 사용자가 고칠 수 없는 실패다. */
  viaServer?: boolean

  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonApiError'
  }
}

export class NexonAuthError extends NexonApiError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonAuthError'
  }
}

export class NexonRateLimitError extends NexonApiError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonRateLimitError'
  }
}

/**
 * 우리 서버가 세션을 거절했다. **키 무효가 아니라 로그인 만료다.**
 *
 * 갱신 토큰이 14일이라 그 뒤로 서버가 세션 행을 지운다. 2주 넘게 앱을 안 켠 사용자가 여기 걸린다.
 *
 * **`NexonAuthError` 를 상속하지 않는 것이 요점이다.** 상속하면 `isInvalidApiKeyError` 가 참을
 * 돌려줘 무효 키와 한 덩어리가 되고, 알림의 확인이 사용자의 API 키를 전부 지운다. 그 키들은
 * 멀쩡하고, 처방도 다르다. 키를 다시 넣는 것이 아니라 다시 로그인하는 것이다.
 */
export class NexonSignInRequiredError extends NexonApiError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonSignInRequiredError'
  }
}

export class NexonNetworkError extends NexonApiError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonNetworkError'
  }
}

/**
 * 400 Bad Request. **넥슨 에러 코드를 살려 담는다**.
 *
 * 400 하나에 성질이 전혀 다른 세 실패가 들어 있어(`foundation/nexon-api.md` 의 에러 코드)
 * status 만으로는 처방을 정할 수 없다.
 *   OPENAPI00003  조회할 수 없는 ocid. 영구. 재시도 무의미
 *   OPENAPI00004  그 ocid로 그 날짜를 조회할 수 없다. 원인은 호출 측이 날짜로 판정한다
 *   OPENAPI00009  아직 집계 전. 시간이 지나면 스스로 풀린다.
 *
 * `code` 가 `null` 이면 본문을 읽지 못했거나 형태가 달라진 것이다. 그때는 "알 수 없는 실패"로
 * degrade한다(넥슨이 코드 체계를 바꿔도 조용히 최악을 피하도록 트레이드오프).
 */
export class NexonBadRequestError extends NexonApiError {
  readonly code: string | null

  constructor(message: string, code: string | null, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonBadRequestError'
    this.code = code
  }
}

/**
 * 200 인데 **본문에 캐릭터가 없다**. 월드 이전으로 남겨진 ocid 의 실제 응답이다.
 *
 * 넥슨은 이 사실을 400 으로 말하지 않는다. `character/basic` 이 200 을 주고 `character_name`
 * 부터 `access_flag` 까지 전 필드가 `null` 이다(실측 2026-09-11). 400 `OPENAPI00003` 과 같은
 * 것으로 접으면 안 된다. 그쪽은 **ocid 자체가 거부된 것**이고 이쪽은 ocid 는 유효한데(과거 날짜
 * 조회는 지금도 200 으로 실제 데이터를 준다) 지금 그 자리에 캐릭터가 없는 것이다.
 *
 * 부르는 쪽에 필요한 처방은 둘 다 같아서 `toScheduleSyncError` 가 `characterUnavailable` 하나로
 * 접는다. 여기서 갈라 두는 것은 **넥슨이 말한 것을 그대로 적기 위해서**다.
 */
export class NexonNoCharacterError extends NexonApiError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonNoCharacterError'
  }
}

/** 무엇이 점검 중인가. `game` 은 메이플스토리 API 점검, `api` 는 넥슨 Open API 자체의 점검. */
export type NexonMaintenanceScope = 'game' | 'api'

/**
 * 넥슨이 점검 중이라 답하지 않는다. 400 `OPENAPI00010`(메이플스토리 API 점검) · 503 `OPENAPI00011`(Open API 점검).
 *
 * 키 문제도 네트워크 문제도 아니고, 점검이 끝나면 스스로 풀린다. `NexonBadRequestError` 로 두면 모르는
 * 400 으로 `network` 에 접혀 사용자가 연결을 확인하게 된다.
 */
export class NexonMaintenanceError extends NexonApiError {
  readonly scope: NexonMaintenanceScope

  constructor(message: string, scope: NexonMaintenanceScope, options?: ErrorOptions) {
    super(message, options)
    this.name = 'NexonMaintenanceError'
    this.scope = scope
  }
}

/**
 * 무효한 API 키인가. 이 판정은 여기 한 곳뿐이고
 * `toScheduleSyncError`·`toAuthError`·`toSettingsError` 셋이 첫 분기로 쓴다.
 *
 * `401`/`403` 만 보면 실제 무효 키를 못 잡는다. 넥슨은 무효한 키에 400 `OPENAPI00005`
 * (`"The apikey is not valid."`)를 준다. 애초에 존재한 적 없는 키도, 유효했다가 넥슨에서
 * 삭제된 키도 같은 응답이다. 그 코드를 모르는 400 으로 두면 `network` 로 degrade 되어, 키가
 * 폐기된 사용자에게 앱이 네트워크 오류가 발생했습니다 만 반복해 말한다.
 *
 * 세 매퍼에 같은 조건을 복사하지 않는 것은 무엇이 무효 키인가 가 넥슨이 정하는 사실 하나라
 * 판정도 하나여야 하기 때문이다. 자리가 `nexon/` 인 것도 같은 이유다. 동기화·온보딩·설정의
 * 어휘가 아니라 API 의 성질이다.
 *
 * `OPENAPI00006` 은 메이플스토리가 등록되지 않은 키(다른 게임으로 받은 키)라 같은 무효 키다.
 *
 * 다른 400 코드를 여기 넣지 말 것. `00003`(조회 불가 ocid)·`00004`(날짜)·`00009`(집계 전)는
 * 키와 무관하고, 무효 키로 오인하면 사용자를 엉뚱하게 키 입력 화면으로 보낸다.
 */
export function isInvalidApiKeyError(error: unknown): boolean {
  if (error instanceof NexonAuthError) {
    return true
  }
  return error instanceof NexonBadRequestError && (error.code === 'OPENAPI00005' || error.code === 'OPENAPI00006')
}

/**
 * 모든 로그인 사용자가 함께 쓰는 키(앱에 든 개발자 키 · 서버가 대신 부를 때의 서버 키)로 부른 회차의 실패인가.
 * 사용자의 키 탓이 아니라서, 키를 지우거나 키 입력으로 보내면 안 된다.
 */
export function isSharedKeyFailure(error: unknown): boolean {
  return error instanceof NexonApiError && (error.developerKey !== undefined || error.viaServer === true)
}
