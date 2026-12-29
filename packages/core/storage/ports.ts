/**
 * 저장소 포트. `storage/*` 가 플랫폼 플러그인 대신 이 인터페이스에만 의존한다.
 *
 * 어댑터가 플러그인을 직접 import 하면 어댑터를 프레임워크 없는 패키지로 옮길 수 없다. 여기서
 * 뒤집는 것이 그 방향 하나뿐이고, 밖으로 나가는 `storage/*` 함수 시그니처는 안 바뀐다.
 *
 * 포트 구현은 앱이 부팅 시 주입한다. 주입 전에 저장소를 건드리면 조용히 넘어가지 않고 던진다.
 * no-op 으로 두면 데이터가 없다 와 포트가 없다 가 구분되지 않고 사용자에게는 데이터 손실로
 * 보인다.
 */

/**
 * Key-Value 저장소. 값은 전부 문자열이다. 구조화된 데이터는 호출부가 이미 `JSON.stringify`
 * 해서 넣으므로 이 경계에 타입 변환이 없다.
 */
export interface PreferencesPort {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
  /**
   * 저장된 전체 키. **선택 사항이 아니다**. 데이터 삭제(`storage/cache-data.ts`)가 이 목록에서
   * `manual` 그룹의 접두사 키를 찾고 건수를 센다. 빠지면 그 그룹이 아무것도 안 지운다.
   */
  keys(): Promise<string[]>
}

/** 열린 DB 커넥션. `storage/boss-*.ts` 와 `sqlite/db.ts` 가 실제로 쓰는 네 연산뿐이다. */
export interface SqliteDbConnection {
  open(): Promise<void>
  execute(statement: string): Promise<unknown>
  query(statement: string, values?: unknown[]): Promise<{ values?: Record<string, unknown>[] }>
  run(statement: string, values?: unknown[]): Promise<unknown>
}

/**
 * SQLite 커넥션 관리. `sqlite/db.ts` 가 부르는 연산만 노출한다. 넓게 잡으면 새 플랫폼에서 구현해야
 * 할 표면이 그대로 늘어난다.
 *
 * 스키마 생성·컬럼 보강·메이린 키 이관·stale 커넥션 복구·
 * 타임아웃은 전부 `db.ts` 에 남는다. 이 포트는 **플러그인 호출 그 자체**만 맡는다.
 */
export interface SqlitePort {
  /** 이 이름의 커넥션이 이미 열려 있는가(이전 페이지 로드가 남긴 stale 커넥션 감지). */
  isConnection(database: string): Promise<boolean>
  closeConnection(database: string): Promise<void>
  createConnection(
    database: string,
    encryption: string,
    version: number,
  ): Promise<SqliteDbConnection>
  /** DB 옆에 둔 파일 하나를 절대 경로로 지우는 일. 없으면 아무것도 하지 않는다. SQL 로는 파일을 못 지운다. */
  removeFile(path: string): Promise<void>
}

/**
 * 서버에서 받은 게임 데이터 그림을 두는 디렉터리. 파일 이름은 내용 해시(`<sha256>.<확장자>`)다.
 *
 * 받은 파일은 해시를 확인한 뒤에만 그 이름으로 둔다. 이름이 곧 내용이라, 이름이 있으면 내용도 맞다고 믿는다.
 */
export interface AssetFilesPort {
  /** 참이면 그림을 기기에 받지 않고 서버 주소로 바로 그린다(웹) */
  readonly remote?: boolean
  /** 디렉터리 주소. 끝에 `/` 가 붙는다. 화면은 이 주소에 파일 이름을 이어 그림을 연다 */
  directoryUri(): string
  /** 디렉터리에 있는 파일 이름 전부. 디렉터리가 없으면 빈 배열이다 */
  list(): Promise<string[]>
  /**
   * `url` 을 받아 `fileName` 으로 둔다. 받은 내용의 sha256 이 다르면 지우고 던진다.
   *
   * @returns 받은 바이트 수
   */
  download(url: string, fileName: string, sha256: string): Promise<number>
  remove(fileName: string): Promise<void>
  /**
   * 작은 그림 묶음을 받아 sha256 을 확인한 바이트. 다르면 던진다. 묶음 파일은 기기에 남기지 않는다.
   *
   * 웹은 그림을 기기에 받지 않으므로 두지 않는다. 없으면 그림을 한 장씩 받는다.
   */
  downloadPack?(url: string, sha256: string): Promise<Uint8Array>
  /** 묶음에서 꺼낸 그림을 `fileName` 으로 둔다. 임시 이름에 쓰고 옮겨서, 반쯤 쓴 파일이 제 이름으로 남지 않는다 */
  save?(fileName: string, bytes: Uint8Array): Promise<void>
}

let preferencesPort: PreferencesPort | null = null
let sqlitePort: SqlitePort | null = null
let assetFilesPort: AssetFilesPort | null = null

export function setPreferencesPort(port: PreferencesPort): void {
  preferencesPort = port
}

export function setSqlitePort(port: SqlitePort): void {
  sqlitePort = port
}

export function setAssetFilesPort(port: AssetFilesPort): void {
  assetFilesPort = port
}

export function getAssetFilesPort(): AssetFilesPort {
  if (assetFilesPort === null) {
    throw new Error('AssetFilesPort가 주입되지 않았습니다. 그림을 받기 전에 setAssetFilesPort()를 부르세요.')
  }
  return assetFilesPort
}

export function getPreferencesPort(): PreferencesPort {
  if (preferencesPort === null) {
    throw new Error(
      'PreferencesPort가 주입되지 않았습니다. 저장소를 쓰기 전에 setPreferencesPort()를 부르세요.',
    )
  }
  return preferencesPort
}

export function getSqlitePort(): SqlitePort {
  if (sqlitePort === null) {
    throw new Error(
      'SqlitePort가 주입되지 않았습니다. 저장소를 쓰기 전에 setSqlitePort()를 부르세요.',
    )
  }
  return sqlitePort
}

/**
 * 호출부용 얇은 파사드. 매 호출마다 포트를 다시 찾으므로 주입이 모듈 평가 순서에 묶이지 않는다
 * (부팅 시점에 주입하고, 저장소 함수는 그보다 늦게 불린다).
 */
export const preferences: PreferencesPort = {
  get: (key) => getPreferencesPort().get(key),
  set: (key, value) => getPreferencesPort().set(key, value),
  remove: (key) => getPreferencesPort().remove(key),
  keys: () => getPreferencesPort().keys(),
}

/** 테스트 전용. 주입된 포트를 비운다. */
export function __resetStoragePortsForTest(): void {
  preferencesPort = null
  sqlitePort = null
  assetFilesPort = null
}
