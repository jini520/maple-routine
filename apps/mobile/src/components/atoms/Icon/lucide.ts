/**
 * 이 앱이 쓰는 lucide 아이콘을 `className` 이 풀리게 등록해 다시 내보내는 목록.
 *
 * 지키는 것 셋.
 *
 * ① **`lucide-react-native` 를 직접 import 하는 곳은 이 파일뿐이다.** 등록을 빼먹으면 에러도 경고도
 *    없이 클래스만 사라져서(색·크기 없는 아이콘), 흩어 두면 그 실패가 어디서 시작됐는지 못 찾는다.
 * ② **배럴이 아니라 아이콘별 경로로 가져온다.** 배럴은 아이콘 1,900개를 전부 그래프에 넣고 Metro 는
 *    트리셰이킹을 안 해서 그대로 번들에 실린다. 같은 8개로 재면 5.5MB 대 3.7MB 다.
 *    **여기 목록이 늘어도 배럴로 되돌리지 말 것.**
 * ③ 이름은 lucide 의 정규 이름(kebab-case 파일명)이다.
 *
 * @see src/lib/nativewind-interop.ts 등록의 원리와 매핑 근거
 */

import ArrowLeft from 'lucide-react-native/icons/arrow-left'
import ArrowRight from 'lucide-react-native/icons/arrow-right'
import Ban from 'lucide-react-native/icons/ban'
import Bell from 'lucide-react-native/icons/bell'
import BellOff from 'lucide-react-native/icons/bell-off'
import Calendar from 'lucide-react-native/icons/calendar'
import CalendarCheck from 'lucide-react-native/icons/calendar-check'
import CalendarClock from 'lucide-react-native/icons/calendar-clock'
import CalendarPlus from 'lucide-react-native/icons/calendar-plus'
import Repeat from 'lucide-react-native/icons/repeat'
import Castle from 'lucide-react-native/icons/castle'
import ChartLine from 'lucide-react-native/icons/chart-line'
import TrendingUp from 'lucide-react-native/icons/trending-up'
import Check from 'lucide-react-native/icons/check'
import ChevronDown from 'lucide-react-native/icons/chevron-down'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import ChevronRight from 'lucide-react-native/icons/chevron-right'
import ChevronUp from 'lucide-react-native/icons/chevron-up'
import ChevronsLeft from 'lucide-react-native/icons/chevrons-left'
import ChevronsRight from 'lucide-react-native/icons/chevrons-right'
import CircleAlert from 'lucide-react-native/icons/circle-alert'
import CircleCheckBig from 'lucide-react-native/icons/circle-check-big'
import CircleQuestionMark from 'lucide-react-native/icons/circle-question-mark'
import CircleUserRound from 'lucide-react-native/icons/circle-user-round'
import Clock from 'lucide-react-native/icons/clock'
import Copy from 'lucide-react-native/icons/copy'
import CloudDownload from 'lucide-react-native/icons/cloud-download'
import Crosshair from 'lucide-react-native/icons/crosshair'
import Crown from 'lucide-react-native/icons/crown'
import Delete from 'lucide-react-native/icons/delete'
import Ellipsis from 'lucide-react-native/icons/ellipsis'
import History from 'lucide-react-native/icons/history'
import ImageGlyph from 'lucide-react-native/icons/image'
import ExternalLink from 'lucide-react-native/icons/external-link'
import Eye from 'lucide-react-native/icons/eye'
import EyeOff from 'lucide-react-native/icons/eye-off'
import FileText from 'lucide-react-native/icons/file-text'
import Flag from 'lucide-react-native/icons/flag'
import FlaskConical from 'lucide-react-native/icons/flask-conical'
import Gamepad2 from 'lucide-react-native/icons/gamepad-2'
import Gauge from 'lucide-react-native/icons/gauge'
import GripVertical from 'lucide-react-native/icons/grip-vertical'
import Headset from 'lucide-react-native/icons/headset'
import Info from 'lucide-react-native/icons/info'
import KeyRound from 'lucide-react-native/icons/key-round'
import LayoutGrid from 'lucide-react-native/icons/layout-grid'
import LayoutDashboard from 'lucide-react-native/icons/layout-dashboard'
import ListChecks from 'lucide-react-native/icons/list-checks'
import Lock from 'lucide-react-native/icons/lock'
import Mail from 'lucide-react-native/icons/mail'
import MapPin from 'lucide-react-native/icons/map-pin'
import Megaphone from 'lucide-react-native/icons/megaphone'
import Medal from 'lucide-react-native/icons/medal'
import Menu from 'lucide-react-native/icons/menu'
import Minus from 'lucide-react-native/icons/minus'
import Moon from 'lucide-react-native/icons/moon'
import PackageOpen from 'lucide-react-native/icons/package-open'
import Pencil from 'lucide-react-native/icons/pencil'
import Pin from 'lucide-react-native/icons/pin'
import Plus from 'lucide-react-native/icons/plus'
import Pointer from 'lucide-react-native/icons/pointer'
import Tag from 'lucide-react-native/icons/tag'
import Trash from 'lucide-react-native/icons/trash'
import Trash2 from 'lucide-react-native/icons/trash-2'
import RefreshCw from 'lucide-react-native/icons/refresh-cw'
import RotateCcw from 'lucide-react-native/icons/rotate-ccw'
import ScrollText from 'lucide-react-native/icons/scroll-text'
import Search from 'lucide-react-native/icons/search'
import Settings from 'lucide-react-native/icons/settings'
import ShoppingCart from 'lucide-react-native/icons/shopping-cart'
import Signal from 'lucide-react-native/icons/signal'
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal'
import Sparkles from 'lucide-react-native/icons/sparkles'
import Star from 'lucide-react-native/icons/star'
import StickyNote from 'lucide-react-native/icons/sticky-note'
import Store from 'lucide-react-native/icons/store'
import Sword from 'lucide-react-native/icons/sword'
import Sun from 'lucide-react-native/icons/sun'
import Swords from 'lucide-react-native/icons/swords'
import TriangleAlert from 'lucide-react-native/icons/triangle-alert'
import Users from 'lucide-react-native/icons/users'
import Wallet from 'lucide-react-native/icons/wallet'
import BellRing from 'lucide-react-native/icons/bell-ring'
import Calculator from 'lucide-react-native/icons/calculator'
import Divide from 'lucide-react-native/icons/divide'
import Hammer from 'lucide-react-native/icons/hammer'
import UserRound from 'lucide-react-native/icons/user-round'
import Gem from 'lucide-react-native/icons/gem'
import IdCard from 'lucide-react-native/icons/id-card'
import Palette from 'lucide-react-native/icons/palette'
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined'
import ReceiptText from 'lucide-react-native/icons/receipt-text'
import Wrench from 'lucide-react-native/icons/wrench'
import X from 'lucide-react-native/icons/x'

import { withIconInterop } from '../../../lib/nativewind-interop'

/** 실패 토스트. `Toast`(error). lucide 실물 이름은 `circle-alert` 다. */
export const AlertCircleIcon = withIconInterop(CircleAlert)
/** 실패·경고. `ErrorState` · `StaleBanner` · `ErrorBoundary`. */
export const AlertTriangleIcon = withIconInterop(TriangleAlert)
/** 직전 기간 대비 **감소**. 보스 수익 증감 칩. */
/** 하위 페이지의 뒤로. 설정 하위 화면 다섯. */
export const ArrowLeftIcon = withIconInterop(ArrowLeft)
export const ArrowRightIcon = withIconInterop(ArrowRight)
/** 직전 기간 대비 **증가**. 보스 수익 증감 칩. */
/** 조회 불가 캐릭터. 보스 수익 `CharacterIssue`(영구 이슈 표식). */
export const BanIcon = withIconInterop(Ban)
/** 에픽 던전 카테고리. `ContentManageScreen` 그룹 헤더·행. */
export const CalendarCheckIcon = withIconInterop(CalendarCheck)

export const CastleIcon = withIconInterop(Castle)
/** MVP 등급을 묻는 모달의 배지. `MvpGradeModal`. */
export const CrownIcon = withIconInterop(Crown)
/** 숫자 판의 한 자리 지우개. `NumberPad`. lucide 의 `delete` 는 백스페이스 키 모양이다. */
export const DeleteIcon = withIconInterop(Delete)
/** 더 보기 메뉴를 여는 버튼. 주간 보스 수입 계산기의 보스 카드 머리. */
export const EllipsisIcon = withIconInterop(Ellipsis)
/** 기록 목록을 여는 버튼. 주간 보스 수입 계산기의 머리. */
export const HistoryIcon = withIconInterop(History)
/** 배경 그림이 있는 테마 표식. `ThemeSelector` 칸. RN 의 `Image` 와 겹치지 않게 `ImageGlyph` 로 가져온다. */
export const ImageIcon = withIconInterop(ImageGlyph)
/** 기록 하나를 지우는 버튼. 주간 보스 수입 계산기의 계산 기록. */
export const Trash2Icon = withIconInterop(Trash2)
/** 데이터 삭제 확인 창의 머리 배지. */
export const TrashIcon = withIconInterop(Trash)
/** 선택 표식. `CheckBox` · `ThemeSelector` 고른 칸. */
export const CheckIcon = withIconInterop(Check)
/** 성공 토스트. `Toast`(success). lucide 실물 이름은 `circle-check-big` 다. */
export const CheckCircle2Icon = withIconInterop(CircleCheckBig)
/** 드롭다운 화살표. `CharacterSelectDropdown`. */
export const ChevronDownIcon = withIconInterop(ChevronDown)
/** 상자 드릴다운에서 목록으로. `BossDropSheet`. */
export const ChevronLeftIcon = withIconInterop(ChevronLeft)
/** "누르면 무언가 열린다"`SettingsRow` · 안내 목록 행 · 개발 노트 항목. */
export const ChevronRightIcon = withIconInterop(ChevronRight)
/** 월드별 결정석 분해 **펼침**. `CrystalSummaryChip`. */
export const ChevronUpIcon = withIconInterop(ChevronUp)
/** 지금 기간으로 건너뛰기. 보스 수익 · 가계부 기간 스테퍼의 겹화살표. */
export const ChevronsRightIcon = withIconInterop(ChevronsRight)
/** 미래 주에서 이번 주로 돌아가기. 파티 약속의 기간 스테퍼. */
export const ChevronsLeftIcon = withIconInterop(ChevronsLeft)
/** 화면 머리 제목 옆에서 FAQ 시트를 여는 물음표. `FaqButton`. */
export const CircleQuestionMarkIcon = withIconInterop(CircleQuestionMark)

/**
 * 관리 대상 캐릭터가 없을 때 얼굴 자리를 채우는 그림. today 머리의 `CharacterManageButton`.
 *
 * 여럿을 뜻하는 `Users` 와 다른 자리다. 그 원 안에 서는 것이 초상화 한 장이라 사람도 하나다.
 */
export const CircleUserRoundIcon = withIconInterop(CircleUserRound)
/** 아직 집계 전(pending 톤). 지금 쓰는 화면 없음. */
export const ClockIcon = withIconInterop(Clock)
/** 값을 클립보드에 넣는 버튼. 판매 분배금 계산기의 정산 금액 옆. */
export const CopyIcon = withIconInterop(Copy)
/** 새 업데이트 있음. `UpdatePromptModal`(update-available). */
export const CloudDownloadIcon = withIconInterop(CloudDownload)
/** today 빠른 이동의 사냥 칸. */
export const CrosshairIcon = withIconInterop(Crosshair)
/** 앱 밖으로 나가는 이동. `ApiKeyForm` 의 두 링크. */
export const ExternalLinkIcon = withIconInterop(ExternalLink)
/** API 키 표시 토글(가림 상태). `ApiKeyForm`. */
export const EyeIcon = withIconInterop(Eye)
/** API 키 표시 토글(표시 상태). `ApiKeyForm`. */
export const EyeOffIcon = withIconInterop(EyeOff)
/** 기록된 변경 내역이 없을 때. `SettingsReleaseNotesScreen` 빈 상태. */
export const FileTextIcon = withIconInterop(FileText)
/** 길드 카테고리. `ContentManageScreen` 그룹 헤더·행. */
export const FlagIcon = withIconInterop(Flag)
/** 소비 드롭 카테고리. `BossDropSheet` 에서 노란 점 대신 선다. */
export const FlaskConicalIcon = withIconInterop(FlaskConical)
/** 자동 트래킹 모드. `TrackingModeSelector` 의 "게임에서 정한 것을 따른다". */
export const Gamepad2Icon = withIconInterop(Gamepad2)
/** 호출 한도 초과. `ApiKeyNoticeModal`(rateLimited). 타이머 계열을 피한 근거는 그 파일에 있다. */
export const GaugeIcon = withIconInterop(Gauge)
/** 끌기 핸들. `CharacterRow/DragHandle`. 점을 채워 그린다. */
export const GripVerticalIcon = withIconInterop(GripVertical)
/** 문의. `ContactModal` 의 머리 줄 배지. */
export const HeadsetIcon = withIconInterop(Headset)
/** 정보 톤. 업데이트 모달 · 추적 방식 고르개 · 정보 토스트 `Toast`(info). */
export const InfoIcon = withIconInterop(Info)
/** API 키 무효. `ApiKeyNoticeModal`(invalid). */
export const KeyRoundIcon = withIconInterop(KeyRound)
/** 메이플 유니온 카테고리. `ContentManageScreen` 그룹 헤더·행. */
export const LayoutGridIcon = withIconInterop(LayoutGrid)
/** 수동 트래킹 모드. `TrackingModeSelector` 의 "앱에서 고른다". */
export const LayoutDashboardIcon = withIconInterop(LayoutDashboard)

export const ListChecksIcon = withIconInterop(ListChecks)
/** 넥슨 로그인으로만 쓸 수 있는 기능. `ApiKeyWarningModal` 의 첫 칸. */
export const LockIcon = withIconInterop(Lock)
/** 문의 메일. `ContactModal` 의 메일 칸. */
export const MailIcon = withIconInterop(Mail)
/** 일일/주간 퀘스트 카테고리. `ContentManageScreen` 그룹 헤더·행. */
export const MapPinIcon = withIconInterop(MapPin)
/** 운영자 공지. today 배너의 배지. 두루마리는 읽을 것 이라 목록 쪽이고 이쪽은 알린다 이다. */
export const MegaphoneIcon = withIconInterop(Megaphone)
/** 무릉도장 카테고리. `ContentManageScreen` 그룹 헤더·행. */
export const MedalIcon = withIconInterop(Medal)
/** 설정 탭. `BottomBar`. */
export const MenuIcon = withIconInterop(Menu)
/** 하나 줄이기. `Stepper`. */
export const MinusIcon = withIconInterop(Minus)
/** 다크 테마 표식. `ThemeSelector` 칸. */
export const MoonIcon = withIconInterop(Moon)

/**
 * 가계부. 빈 달력.
 *
 * 스케줄러 그룹이 쓰는 `CalendarCheck`(체크가 든 달력)와 같은 계열이되 다른 그림이다. 이 탭이
 * 그리는 것이 실제로 달력이라 그림이 화면과 같은 말을 하고, 체크가 없어 할 일 로 안 읽힌다.
 */
export const CalendarIcon = withIconInterop(Calendar)

/** 시세 그래프. MASPI 의 빈 상태 */
export const ChartLineIcon = withIconInterop(ChartLine)

/** 드롭 데이터가 아직 없는 보스. `BossDropSheet` 빈 상태. */
export const PackageOpenIcon = withIconInterop(PackageOpen)
/** 값을 적으러 가는 줄. today 가격 미입력 위젯의 `기록하기`. */
export const PencilIcon = withIconInterop(Pencil)
/** 가격을 적는 곳으로 가는 원. `DropPriceFab`. */
export const TagIcon = withIconInterop(Tag)
/** 고정 드롭(읽기 전용) 섹션. `BossDropSheet`. */
export const PinIcon = withIconInterop(Pin)
/** 하나 늘리기. `Stepper`. */
export const PlusIcon = withIconInterop(Plus)
/** 튜토리얼. `TutorialListModal` 의 머리 줄 배지. 튜토리얼에서 누를 곳을 가리키는 손과 같은 그림이다. */
export const PointerIcon = withIconInterop(Pointer)
/** 토스트 액션의 기본 아이콘('다시 시도' 전제). `Toast`. */
export const RefreshCwIcon = withIconInterop(RefreshCw)
/** '다시 시작'. `ErrorBoundary` 폴백. */
export const RotateCcwIcon = withIconInterop(RotateCcw)
/** 기록된 드롭이 하나도 없을 때. `DropHistoryScreen` 빈 상태. */
export const ScrollTextIcon = withIconInterop(ScrollText)
/** 목록을 좁히는 입력 칸. `SearchField`. */
export const SearchIcon = withIconInterop(Search)
/** 토스트 액션이 기본 아이콘을 덮을 수 있음을 지키는 자리. `Toast` 테스트. */
export const SettingsIcon = withIconInterop(Settings)

export const ShoppingCartIcon = withIconInterop(ShoppingCart)
/** 모바일 데이터 확인. `UpdatePromptModal`(confirm-cellular). */
export const SignalIcon = withIconInterop(Signal)
/** 솔로·파티 필터가 가린 빈 상태. `BossScreen`. */
export const SlidersHorizontalIcon = withIconInterop(SlidersHorizontal)
/** 반짝임. 업데이트 완료 안내 `UpdatePromptModal`(updated). */
export const SparklesIcon = withIconInterop(Sparkles)
/** 대표 캐릭터 표식. `CharacterRow/RepresentativeStar`. */
export const StarIcon = withIconInterop(Star)
/** 파티 스케줄의 메모. 회차 카드 · 시트의 메모 칸. */
export const StickyNoteIcon = withIconInterop(StickyNote)
/** 스토어 업데이트 필요. `UpdatePromptModal`(store-required). */
export const StoreIcon = withIconInterop(Store)
/** 장비 드롭 카테고리. `BossDropSheet`. 보스 스케줄러의 `Swords`(복수)와 다른 그림이다. */
export const SwordIcon = withIconInterop(Sword)
/** 라이트 테마 표식. `ThemeSelector` 칸. */
export const SunIcon = withIconInterop(Sun)
/** 몬스터파크 카테고리. `ContentManageScreen` 그룹 헤더·행. */
export const SwordsIcon = withIconInterop(Swords)
/** 파티원 표식. 파티 인원 라벨 `PartySizeModal`. */
export const UsersIcon = withIconInterop(Users)

export const WalletIcon = withIconInterop(Wallet)
/** today 빠른 이동의 유틸리티 칸. 하단바의 `Wrench` 와 다른 그림이다(사용자 지정). */
export const HammerIcon = withIconInterop(Hammer)
/** today 빠른 이동의 판매 분배금 계산기 칸. */
export const DivideIcon = withIconInterop(Divide)
/** today 빠른 이동의 주간 보스 수입 계산기 칸. */
export const CalculatorIcon = withIconInterop(Calculator)
/** today 빠른 이동의 알림 설정 칸. 약속에 달린 알림(`Bell`)과 다른 그림이다. */
export const BellRingIcon = withIconInterop(BellRing)
/** today 빠른 이동의 캐릭터 관리 칸. 원 안의 얼굴(`CircleUserRound`)은 머리의 관리 버튼 몫이다. */
export const UserRoundIcon = withIconInterop(UserRound)
/** today 빠른 이동의 사냥 전리품 판매 칸. */
export const GemIcon = withIconInterop(Gem)
/** today 빠른 이동의 계정 관리 칸. */
export const IdCardIcon = withIconInterop(IdCard)
/** today 빠른 이동의 테마 칸. */
export const PaletteIcon = withIconInterop(Palette)
/** today 빠른 이동의 MASPI 칸. 막대 위 꺾은선이 유틸리티의 MASPI 카드 일러스트와 구성이 같다. */
export const ChartNoAxesCombinedIcon = withIconInterop(ChartNoAxesCombined)
/** today 빠른 이동의 거래 내역 칸. */
export const ReceiptTextIcon = withIconInterop(ReceiptText)

export const WrenchIcon = withIconInterop(Wrench)
/** 통계 탭. */
export const TrendingUpIcon = withIconInterop(TrendingUp)
/** 파티 약속 탭. */
export const CalendarClockIcon = withIconInterop(CalendarClock)
/** 알림이 달린 약속. `AppointmentsScreen` 블록. */
export const BellIcon = withIconInterop(Bell)
/** 기기 알림 권한이 꺼짐. 파티 약속 알림 체크 상자의 권한 모달. */
export const BellOffIcon = withIconInterop(BellOff)
/** 매주 반복하는 약속. `AppointmentsScreen` 블록 · 펼치는 ＋ 의 `매주 반복`. */
export const RepeatIcon = withIconInterop(Repeat)
/** 한 번만 서는 약속. 파티 약속 펼치는 ＋ 의 `한 번만`. */
export const CalendarPlusIcon = withIconInterop(CalendarPlus)
/** 닫기. `Toast` · `PartySizeModal`. */
export const XIcon = withIconInterop(X)
