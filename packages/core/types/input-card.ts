/** 입력 카드(`InputCard`)가 받는 값의 타입. 카드를 여는 로직(`features/input-card`)이 화면 부품을 가져오지 않고 쓴다. */
import type { MvpGradeKey } from '../lib/mvp/grades'
import type { MesoUnitKey } from './meso-unit'
import type { ImageAssetRef } from './image-asset'

/**
 * 머리에 서는 표식. 메소를 받는 칸은 주머니, 조각 개수는 조각이다.
 *
 * 그림을 **직접 넘겨도 된다**. 드롭 판매가는 그 아이템 그림을 세운다. 이름 둘을 여기 더하지
 * 않는 것은, 부품이 아는 그림이 늘수록 어느 화면이 무엇을 쓰는지가 이 파일로 새기 때문이다.
 */
export type InputCardIcon = 'meso' | 'fragment' | ImageAssetRef

/** 입력 카드 안 목록의 한 줄. */
export interface InputCardSuggestion {
  key: string
  name: string
  icon: ImageAssetRef | null
}

export interface InputCardSuggestions {
  /** 친 글자에 맞는 아이템. 차례 그대로 선다 */
  itemsOf: (draft: string) => readonly InputCardSuggestion[]
  /** 고른 아이템의 key. 이어서 `onConfirm` 이 그 이름으로 불린다 */
  onPick: (key: string) => void
  /** 참이면 목록에 있는 아이템만 받는다. 확인은 친 글자가 목록의 이름과 같을 때만 눌린다 */
  pickOnly?: boolean
}

/**
 * 값 칸 아래 수 고르개. 라벨도 접미사도 호출부가 준다.
 *
 * `value` 는 **씨앗**이다. 그 뒤의 수는 카드가 들고, 확인이 친 값과 함께 내보낸다. 친 값과 같은
 * 자리에 두는 것이 요점이다. 호출부가 들면 한 번 누를 때마다 카드를 다시 열어야 한다.
 */
export interface ShareSpec {
  label: string
  /**
   * 어떻게 나눴나. **카드가 어느 쪽으로 열릴지를 이 값이 정한다.**
   *
   * 숫자로 되짚지 않는다. 비율 `1 : 3` 과 균등 `3인` 은 두 수가 같아, 되짚으면 비율로 고른
   * 33.3% 가 `기본 3인` 으로 열린다. 안 주면 아직 안 나눈 새 기록이라 `기본` 이다.
   */
  mode?: 'even' | 'ratio'
  /**
   * `기본` 의 분배 인원. **비율 합과 칸이 다르다.**
   *
   * 한 값을 나눠 쓰면 비율에서 합을 고친 것이 기본의 인원을 덮는다. 안 주면 1 이다.
   */
  partySize?: number
  /** `비율` 의 내 몫. */
  myShare: number
  /** `비율` 의 합. **기본의 인원이 아니다.** */
  sharesTotal: number
  /** `기본` 의 인원 상한. 그 보스 · 난이도의 최대 파티 인원이다 */
  maxPartySize?: number
}

/** 카드가 돌려주는 비율. 내 몫이 `내 비율 ÷ 합` 이고, **어느 쪽으로 골랐는지를 함께 싣는다.** */
export interface ShareValue {
  mode: 'even' | 'ratio'
  /** `기본` 의 인원. **방식과 무관하게 늘 싣는다** - 갈아타도 반대쪽 값이 안 사라진다. */
  partySize: number
  /** `비율` 의 내 몫. 방식과 무관하게 늘 싣는다. */
  myShare: number
  /** `비율` 의 합. 방식과 무관하게 늘 싣는다. */
  sharesTotal: number
}

/** 수수료 줄 하나의 씨앗. 손으로 고른 요율은 `percent`(`null` 은 없음) */
export interface FeeSeed {
  auto: boolean
  percent: number | null
}

/**
 * 비율 아래 판매 · 분배 수수료 줄 둘. 드롭 판매가가 쓴다.
 *
 * `autoFee` 는 자동의 명패와 요율이고, 그 기록 캐릭터 · 날짜의 등급에서 호출부가 찾는다.
 */
export interface FeesSpec {
  autoFee: { grade: MvpGradeKey; percent: number } | null
  sale: FeeSeed
  split: FeeSeed
}

/** 카드가 돌려주는 수수료. 자동이면 요율은 그 등급 요율이다 */
export interface FeesValue {
  saleFeePercent: number | null
  saleFeeAuto: boolean
  splitFeePercent: number | null
  splitFeeAuto: boolean
}

/** 칩 하나. 기본은 값에 더하고, `set` 이면 값을 그것으로 바꾼다(`모두` 처럼 값을 정하는 칩). */
export interface InputCardChip {
  label: string
  value: number
  set?: boolean
}

/** 카드 바닥의 버튼 셋. 확인 · 이전 · 곁들이(`기록 안함`) */
export type InputCardPress = 'confirm' | 'prev' | 'exclude'

export interface InputCardFields {
  /** 칸 이름. 머리의 큰 글자. */
  label: string
  /** 칸 이름 아래 한 줄. 어느 아이템의 값인지처럼 시트에서만 알 수 있는 맥락. */
  context?: string
  /**
   * 반드시 있어야 하는 칸. 별표가 채워도 안 사라진다. `지금 비었다` 가 아니라 `이 칸은 반드시
   * 있어야 한다` 를 말하기 때문이다.
   */
  required?: boolean
  icon?: InputCardIcon
  /** 값 오른쪽 단위. `메소` · `개` · `%` · `메포`. */
  unit?: string
  placeholder?: string
  /** 시트가 든 지금 글자. 카드는 이것을 씨앗으로만 받는다. */
  value: string
  /**
   * 한국어 단위 읽기(`1200만`)를 값 왼쪽에 적을지. 메소 금액에만 뜻이 있다. 개수 · 비율 · 시세는
   * 자릿수가 작아 읽어 줄 것이 없고, 그 자리는 맥락 줄이 대신 진다.
   */
  reading?: boolean
  /**
   * 금액 단위(기본 · 만 · 억)를 고르는 세그먼트를 세우고, 고른 단위를 이 이름으로 기억한다.
   *
   * 넘겨도 `value` 와 확인이 주는 값은 **메소 글자**다. 단위는 카드 안에서만 산다.
   */
  unitKey?: MesoUnitKey
  /** 글자 칸. 글자판이 뜨고 값이 왼쪽 정렬이며 칩이 안 선다. */
  text?: boolean
  /**
   * 여러 줄 글자 칸. `text` 와 함께 줄 때만 뜻이 있다. 메모 같은 긴 글.
   *
   * 세 줄 높이로 열리고 네 줄까지 자란 뒤 칸 안에서 스크롤한다. 리턴 키는 줄바꿈이고 값은 확인 버튼으로만 나간다.
   */
  multiline?: boolean
  /** 값에 더하는 눈금. 글자 칸에서는 무시된다. */
  chips?: readonly InputCardChip[]
  /** 확인이 눌리는 가장 작은 값. 숫자 칸만 보고 빈 칸은 0 으로 본다. */
  min?: number
  /**
   * 값 칸 아래에 서는 **분배 비율 고르개**. 넘기면 카드가 칸 둘을 받는 모양이 된다.
   *
   * 라벨은 호출부가 준다. 부품은 그 비율이 무엇의 몫인지 모른다. 드롭 판매가가 쓴다.
   */
  share?: ShareSpec
  /** 비율 아래 판매 · 분배 수수료 줄. 넘기면 확인이 셋째 인자로 수수료를 준다 */
  fees?: FeesSpec
  /**
   * 분배 아래에 서는 결과 줄. 지금 친 금액 · 분배 · 수수료로 센 금액을 보인다. 드롭 판매가가 쓴다.
   *
   * 셈은 호출부가 준다. 부품은 그 금액을 어떤 식으로 세는지 모른다. 금액 칸이 비면 부르지 않는다.
   */
  payout?: { label: string; of: (meso: number, share: ShareValue, fees?: FeesValue) => number }
  /**
   * 확인 버튼의 글자. 기본은 `입력`.
   *
   * **판의 확인 키와 다른 말이어야 한다.** 판의 `확인` 은 친 숫자를 칸에 넣고 판을 내리는
   * 일이고, 이 버튼은 그 값을 기록에 넣고 카드를 닫는 일이다. 둘 다 `확인` 이면 판이 떠
   * 있는 동안 같은 말이 두 자리에 서서 무엇이 일어날지가 안 읽힌다.
   */
  confirmLabel?: string
  /**
   * **칸이 비었을 때**의 확인 글자. 안 주면 `confirmLabel` 을 그대로 쓴다.
   *
   * 저장할 것이 있나 없나로 버튼이 하는 일이 갈리는 자리가 있다. 드롭 판매가는 빈 칸에서
   * `다음(3/3)` 이고 값을 치면 `저장 후 다음(3/3)` 이다. 버튼을 둘로 두었더니 어느 쪽이 값을
   * 쓰는지가 안 읽혔다(사용자 지적).
   */
  confirmEmptyLabel?: string
  /**
   * 확인 왼쪽 끝에 서는 작은 곁들이. 값을 안 쓰고 **다른 상태로 끝내는** 길이다. 드롭 판매가의
   * `기록 안함` 이 쓴다. 서버 답을 기다리는 저장이면 약속을 돌려준다.
   */
  exclude?: { label: string; onPress: () => void | Promise<void> }
  /**
   * 머리 오른쪽, ✕ 앞에 서는 곁들이 버튼. 친 값을 쓰지 않고 다른 값으로 칸을 채우는 길이다. 사냥 폼의 메소 획득량이
   * `인게임 데이터와 동기화` 로 쓴다. 카드를 안 닫으므로 부르는 쪽이 닫는다.
   */
  headAction?: { label: string; onPress: () => void }
  /**
   * 값 칸과 버튼 줄 사이의 아이템 목록. 친 글자로 찾은 아이템이 서고, 한 줄을 누르면 그 아이템으로 정하고 닫는다. 목록 자리
   * 높이가 정해져 있어 치는 동안 맞는 수가 바뀌어도 카드 높이가 안 바뀐다. 아직 안 쳤어도 자리는 빈 채로 선다.
   */
  suggestions?: InputCardSuggestions
  /**
   * 확인 바로 왼쪽에 서는 **뒤로**. 확인과 같은 것을 넘기고, 쓸지 말지는 받는 쪽이 정한다.
   *
   * 앞뒤로 오가는 동안 친 값이 안 날아가야 해서 값을 함께 준다(사용자 지정). 서버 답을 기다리는 저장이면 약속을 돌려준다.
   */
  prev?: { label: string; onPress: (next: string, share?: ShareValue, fees?: FeesValue) => void | Promise<void> }
  /**
   * 확인. 친 글자를 그대로 준다. 정리는 받는 쪽이 한다.
   *
   * 둘째 인자는 **스테퍼를 넘겼을 때만** 온다. 안 넘긴 카드는 인자 하나로 부른다. 없는 수를
   * `0` 으로 채워 보내면 받는 쪽이 그것을 값으로 읽을 수 있다.
   *
   * 서버 답을 기다리는 저장이면 약속을 돌려준다.
   */
  onConfirm: (next: string, share?: ShareValue, fees?: FeesValue) => void | Promise<void>
  /**
   * 약속을 기다리는 버튼. 그 버튼의 글자를 가리고 스피너를 그리며, 버튼 셋과 닫기를 받지 않는다. 카드를 세우는 자리가 준다.
   */
  waiting?: InputCardPress | null
  /**
   * 버리고 닫기. **닫기 버튼(✕)과 안드로이드 뒤로가기**가 부른다.
   *
   * 스크림 탭은 안 부른다(사용자 지정). 실수로 판 밖을 눌러 치던 값이 날아가는 것을 막는다.
   */
  onCancel: () => void
  /**
   * 부탁을 세는 수. **바뀌면 씨앗을 다시 심는다**.
   *
   * 잇따라 여는 흐름(드롭 판매가)이 쓴다. 카드를 다시 세워도 같은 일이 되지만, 그러면 칸이
   * `autoFocus` 를 다시 걸어 키보드가 닫혔다 열린다.
   */
  seed?: number
}
