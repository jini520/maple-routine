export interface MapleCharacter {
  ocid: string
  name: string
  /** API `world_name` 원문 */
  world: string
  /** 월드 key. 판정 · 집계 · 엠블럼은 이 값으로 찾는다. 이름이 월드 표에 없으면 `null` 이다 */
  worldKey: string | null
  jobClass: string
  level: number
}

export interface MapleAccount {
  accountId: string
  characters: MapleCharacter[]
}

export interface CharacterPickerEntry {
  ocid: string
  name: string
  level: number
  imageUrl: string | null
  // 서버 엠블럼 표시용. character/list(live) 또는 캐시된 character/basic에서 채운다.
  // 목록 도착 전 오래된 캐시 stub 등 world를 아직 모르면 undefined(엠블럼 생략).
  world?: string
  // 월드 key. 엠블럼은 이 값으로 찾는다. 모르면 undefined, 월드 표에 없으면 null.
  worldKey?: string | null
  /**
   * 캐릭터 카드 2줄의 레벨 + 직업. 출처는 `character/list` 이고 `world` 와
   * 같은 이유로 옵셔널이다. 모르면 그 자리를 비우고 레벨만 그린다.
   */
  jobClass?: string
  /**
   * 이 ocid 를 조회할 수 없다(400 `OPENAPI00003`). `character/list` 는 주는데
   * `character/basic`·`scheduler` 가 거부하는 상태로, 계정 단위로 전원 그럴 수도 있다.
   *
   * 이 항목을 목록에서 빼지 않는 것은 빼면 `trackedOcids` 에 남은 그 ocid 를 사용자가 해제할
   * 방법이 없기 때문이다. 매 동기화마다 실패하는데 피커에는 보이지 않는다. 그래서 별도 섹션에
   * 남기고 체크 해제만 허용한다. 이미지는 없다. basic 이 실패했다.
   */
  unavailable?: boolean
}

export interface CharacterBasicProfile {
  name: string
  level: number
  /** 얼굴을 모르면 `null`. 넥슨 점검 중에 `character/list` 의 값으로 채운 캐릭터가 그렇다(`features/schedule-sync/seed-basic.ts`) */
  imageUrl: string | null
  accessFlag: boolean
  // character/basic 응답의 world_name. 이전 캐시엔 없을 수 있어 옵셔널.
  world?: string
  // 월드 key. 이름이 월드 표에 없으면 null. 월드 key 가 생기기 전 캐시는 읽을 때 world 로 채운다.
  worldKey?: string | null
  // 캐릭터 카드 2줄의 **레벨 + 직업**. **값의 출처는 `character/basic` 이 아니라
  // `character/list`** 다. basic 응답에도 직업이 있을 수 있지만 우리 wire 타입이 그것을 선언한 적도
  // 없어 `normalizeCharacterBasic` 이 채우지 않고 **캐시에 쓰는 쪽이
  // 함께 넘긴다**. 그래서 옛 엔트리에는 없고, 그때는 화면이 레벨만 그린다.
  jobClass?: string
  // 현재 레벨 진행률(%). wire의 문자열 `character_exp_rate` 를 Number로 푼 값.
  // 옛 캐시 엔트리와 축약 응답에는 없어 옵셔널이고, 없으면 화면이 경험치 줄 자체를 그리지 않는다
  // (0%로 채우면 "모름"이 "0%"가 된다).
  expRate?: number
  // character/basic 응답의 character_guild_name. 세 상태를 구분한다:
  // 문자열 = 그 길드 소속, null = 가입한 길드 없음(API가 알려준 사실), undefined = 모름
  // (구버전 캐시나 응답에 필드가 없는 경우). "모름"을 "미가입"으로 취급하면 길드 콘텐츠를
  // 잘못 잠그므로 반드시 분리해야 한다.
  guildName?: string | null
  // character/basic 응답의 character_date_create 를 KST 날짜로 자른 값. 리프 뒤에도 그대로라 리프 자동 판정이 읽는다.
  // 이 칸이 생기기 전 캐시엔 없다.
  createdDate?: string
}
