// 汎用の席レイアウト（機能キー "seating"）の型・形・席の位置・入力チェック（サーバー・画面の両方で使う）
// 座標は配置図の左上を (0,0) とする論理ピクセル

export const TABLE_SHAPES = [
  { key: 'rect', label: '長方形（両側に座る）' },
  { key: 'counter', label: 'カウンター（片側に座る）' },
  { key: 'round', label: '丸テーブル' },
] as const
export type TableShape = (typeof TABLE_SHAPES)[number]['key']
export const isTableShape = (v: unknown): v is TableShape => TABLE_SHAPES.some(s => s.key === v)

export const LANDMARK_KINDS = [
  { key: 'entrance', label: '入口', icon: '🚪', className: 'bg-emerald-100 border-emerald-400 text-emerald-900' },
  { key: 'register', label: 'レジ', icon: '💴', className: 'bg-yellow-100 border-yellow-400 text-yellow-900' },
  { key: 'toilet', label: 'トイレ', icon: '🚻', className: 'bg-sky-100 border-sky-400 text-sky-900' },
  { key: 'drink', label: 'ドリンク・料理', icon: '🥤', className: 'bg-orange-100 border-orange-400 text-orange-900' },
  { key: 'stage', label: 'ステージ', icon: '🎤', className: 'bg-violet-100 border-violet-400 text-violet-900' },
  { key: 'wall', label: '壁・柱', icon: '🧱', className: 'bg-stone-300 border-stone-500 text-stone-800' },
  { key: 'other', label: 'その他', icon: '📍', className: 'bg-gray-100 border-gray-400 text-gray-800' },
] as const
export const isLandmarkKind = (v: unknown) => LANDMARK_KINDS.some(k => k.key === v)
export const landmarkKindOf = (key: string) => LANDMARK_KINDS.find(k => k.key === key) ?? LANDMARK_KINDS[LANDMARK_KINDS.length - 1]

export const MAX_SEATS = 30
export const GRID = 10 // 配置モードで動かすときの目盛り

export interface SeatTableData {
  id: number
  layoutId: number
  name: string
  shape: string
  seats: number
  wheelchairSlots: number
  x: number
  y: number
  rotation: number // 向き（時計回り 0/90/180/270）
  memo: string | null
}

export interface SeatLandmarkData {
  id: number
  layoutId: number
  kind: string
  label: string
  x: number
  y: number
  w: number
  h: number
}

export interface SeatLayoutData {
  id: number
  name: string
  width: number
  height: number
  sortOrder: number
  tables: SeatTableData[]
  landmarks: SeatLandmarkData[]
}

export interface SeatAssignmentData {
  layoutId: number
  tableId: number
  seatIndex: number
  personId: number
}

export interface SeatPerson {
  id: number
  name: string
  role: string
  gender: string | null
  facility: string | null
  isWheelchair: boolean
  isFishNG: boolean
  isSenior: boolean // 65歳以上（このイベントの参加情報。「🥤 ドリンク」で入力）
}

export interface SeatingResponse {
  layouts: SeatLayoutData[]
  assignments: SeatAssignmentData[]
  persons: SeatPerson[] // このイベントに「参加」の人
}

// 最後の wheelchairSlots 席が車椅子枠
export const isWheelchairSeat = (table: Pick<SeatTableData, 'seats' | 'wheelchairSlots'>, seatIndex: number) =>
  seatIndex >= table.seats - table.wheelchairSlots

// ===== テーブルの大きさと席の位置（論理ピクセル） =====
// 席の枠は名前が2行で収まる大きさ。台・すき間は詰めて、テーブル全体を小さめにする
export const SEAT_W = 70
export const SEAT_H = 44
const GAP = 3
const BODY_H = 30
const PAD = 4

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface TableGeometry {
  w: number
  h: number
  body: Box & { round?: boolean }
  seats: Box[]
}

// テーブルの向き（時計回りの角度）。90°ずつ回す
export const ROTATIONS = [0, 90, 180, 270] as const
export const normalizeRotation = (deg: unknown) => {
  const n = Math.round(Number(deg) / 90) * 90
  return Number.isFinite(n) ? ((n % 360) + 360) % 360 : 0
}

// テーブルの大きさと席の位置。rotation（0/90/180/270）で向きを変える
// 名前を読めるように、席の枠は常に横長のまま（回すのは並び方と台の向きだけ）
export function tableGeometry(table: Pick<SeatTableData, 'shape' | 'seats'> & { rotation?: number }): TableGeometry {
  const rotation = normalizeRotation(table.rotation ?? 0)
  if (table.shape === 'round') return roundGeometry(table.seats, rotation)
  // 90°・270°は縦向きの形、180°・270°は 0°・90° を点対称に反転したもの
  const g = rotation === 90 || rotation === 270 ? verticalGeometry(table) : horizontalGeometry(table)
  if (rotation < 180) return g
  const flip = (b: Box) => ({ ...b, x: g.w - b.x - b.w, y: g.h - b.y - b.h })
  return { ...g, body: flip(g.body), seats: g.seats.map(flip) }
}

function roundGeometry(seats: number, rotation: number): TableGeometry {
  // 丸テーブル: 円周に席を並べる（席どうしが重ならない半径にする）。回すと1番の席の位置が回る
  const n = Math.max(1, seats)
  const r = Math.max(60, (n * (SEAT_W + GAP)) / (2 * Math.PI))
  const size = 2 * r + SEAT_H + 2 * PAD
  const c = size / 2
  const bodyR = Math.max(34, r - SEAT_H / 2 - 6)
  const start = -Math.PI / 2 + (rotation * Math.PI) / 180
  return {
    w: size + SEAT_W - SEAT_H,
    h: size,
    body: { x: c - bodyR + (SEAT_W - SEAT_H) / 2, y: c - bodyR, w: bodyR * 2, h: bodyR * 2, round: true },
    seats: Array.from({ length: n }, (_, i) => {
      const a = start + (2 * Math.PI * i) / n
      return { x: c + r * Math.cos(a) - SEAT_H / 2, y: c + r * Math.sin(a) - SEAT_H / 2, w: SEAT_W, h: SEAT_H }
    }),
  }
}

// 縦向き（90°）: 0°の形を時計回りに回した並び。上の列 → 右の列、下の列 → 左の列、左端 → 上端
function verticalGeometry(table: Pick<SeatTableData, 'shape' | 'seats'>): TableGeometry {
  const n = Math.max(1, table.seats)
  const step = SEAT_H + GAP
  if (table.shape === 'counter') {
    // カウンター: 右に台、左に1列で座る
    const h = n * SEAT_H + (n - 1) * GAP + 2 * PAD
    return {
      w: PAD + SEAT_W + GAP + BODY_H + PAD,
      h,
      body: { x: PAD + SEAT_W + GAP, y: PAD, w: BODY_H, h: h - 2 * PAD },
      seats: Array.from({ length: n }, (_, i) => ({ x: PAD, y: PAD + i * step, w: SEAT_W, h: SEAT_H })),
    }
  }
  const rows = Math.max(1, Math.ceil(n / 2))
  const h = rows * SEAT_H + (rows - 1) * GAP + 2 * PAD
  const bodyX = PAD + SEAT_W + GAP
  return {
    w: bodyX + BODY_H + GAP + SEAT_W + PAD,
    h,
    body: { x: bodyX, y: PAD, w: BODY_H, h: h - 2 * PAD },
    seats: Array.from({ length: n }, (_, i) => {
      const top = i < rows
      const row = top ? i : i - rows
      return { x: top ? bodyX + BODY_H + GAP : PAD, y: PAD + row * step, w: SEAT_W, h: SEAT_H }
    }),
  }
}

function horizontalGeometry(table: Pick<SeatTableData, 'shape' | 'seats'>): TableGeometry {
  const n = Math.max(1, table.seats)
  if (table.shape === 'counter') {
    // カウンター: 上に台、下に1列で座る
    const w = n * SEAT_W + (n - 1) * GAP + 2 * PAD
    return {
      w,
      h: PAD + BODY_H + GAP + SEAT_H + PAD,
      body: { x: PAD, y: PAD, w: w - 2 * PAD, h: BODY_H },
      seats: Array.from({ length: n }, (_, i) => ({ x: PAD + i * (SEAT_W + GAP), y: PAD + BODY_H + GAP, w: SEAT_W, h: SEAT_H })),
    }
  }
  // 長方形: 上の列に 0..cols-1、下の列に残り（左から）
  const cols = Math.ceil(n / 2)
  const w = Math.max(cols, 1) * SEAT_W + (Math.max(cols, 1) - 1) * GAP + 2 * PAD
  return {
    w,
    h: PAD + SEAT_H + GAP + BODY_H + GAP + SEAT_H + PAD,
    body: { x: PAD, y: PAD + SEAT_H + GAP, w: w - 2 * PAD, h: BODY_H },
    seats: Array.from({ length: n }, (_, i) => {
      const top = i < cols
      const col = top ? i : i - cols
      return { x: PAD + col * (SEAT_W + GAP), y: top ? PAD : PAD + SEAT_H + GAP + BODY_H + GAP, w: SEAT_W, h: SEAT_H }
    }),
  }
}

// ===== 入力チェック =====
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const int = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN)
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export interface LayoutInput {
  name: string
  width: number
  height: number
}

// 配置図の大きさの範囲
export const LAYOUT_MIN_W = 600
export const LAYOUT_MIN_H = 400
export const LAYOUT_MAX = 3000

export function parseLayoutInput(body: Record<string, unknown>): LayoutInput | string {
  const name = text(body.name, 30)
  if (!name) return '配置図の名前を入力してください'
  const width = body.width === undefined ? 1200 : int(body.width)
  const height = body.height === undefined ? 800 : int(body.height)
  if (!Number.isInteger(width) || width < LAYOUT_MIN_W || width > LAYOUT_MAX) return `幅は${LAYOUT_MIN_W}〜${LAYOUT_MAX}で入力してください`
  if (!Number.isInteger(height) || height < LAYOUT_MIN_H || height > LAYOUT_MAX) return `高さは${LAYOUT_MIN_H}〜${LAYOUT_MAX}で入力してください`
  return { name, width, height }
}

export interface TableInput {
  name: string
  shape: TableShape
  seats: number
  wheelchairSlots: number
  memo: string | null
}

export function parseTableInput(body: Record<string, unknown>): TableInput | string {
  const name = text(body.name, 30)
  if (!name) return 'テーブルの名前を入力してください'
  if (!isTableShape(body.shape)) return 'テーブルの形が不正です'
  const seats = int(body.seats)
  if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS) return `席数は1〜${MAX_SEATS}で入力してください`
  const wheelchairSlots = body.wheelchairSlots === undefined || body.wheelchairSlots === '' ? 0 : int(body.wheelchairSlots)
  if (!Number.isInteger(wheelchairSlots) || wheelchairSlots < 0 || wheelchairSlots > seats) return '車椅子枠は0〜席数の範囲で入力してください'
  return { name, shape: body.shape, seats, wheelchairSlots, memo: text(body.memo, 100) || null }
}

export interface LandmarkInput {
  kind: string
  label: string
  w: number
  h: number
}

export function parseLandmarkInput(body: Record<string, unknown>): LandmarkInput | string {
  if (!isLandmarkKind(body.kind)) return '目印の種類が不正です'
  const label = text(body.label, 20) || landmarkKindOf(String(body.kind)).label
  const w = body.w === undefined ? 120 : int(body.w)
  const h = body.h === undefined ? 60 : int(body.h)
  if (!Number.isInteger(w) || w < 20 || w > 3000 || !Number.isInteger(h) || h < 20 || h > 3000) return '目印の大きさは20〜3000で入力してください'
  return { kind: String(body.kind), label, w, h }
}

// 配置図のうち、テーブル・目印がある範囲（周りに margin の余白。配置図の外には出さない）。印刷で余白を切り落とすのに使う
// 何もない配置図は全体を返す
export function contentBounds(layout: Pick<SeatLayoutData, 'width' | 'height' | 'tables' | 'landmarks'>, margin = 20): Box {
  const boxes: Box[] = [
    ...layout.tables.map(t => {
      const g = tableGeometry(t)
      return { x: t.x, y: t.y, w: g.w, h: g.h }
    }),
    ...layout.landmarks.map(l => ({ x: l.x, y: l.y, w: l.w, h: l.h })),
  ]
  if (boxes.length === 0) return { x: 0, y: 0, w: layout.width, h: layout.height }
  const x = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.x)) - margin))
  const y = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.y)) - margin))
  const right = Math.min(layout.width, Math.ceil(Math.max(...boxes.map(b => b.x + b.w)) + margin))
  const bottom = Math.min(layout.height, Math.ceil(Math.max(...boxes.map(b => b.y + b.h)) + margin))
  return { x, y, w: Math.max(1, right - x), h: Math.max(1, bottom - y) }
}

// 回したあとの位置: 中心を軸に回す（大きさの差の半分だけずらす）。ずれは 0 に向けて切り捨てるので、
// 右に回して左に戻すと元の位置に戻る。目盛りには合わせず、配置図の中に収めるだけ
export function rotatedPosition(
  pos: { x: number; y: number },
  before: { w: number; h: number },
  after: { w: number; h: number },
  layout: { width: number; height: number }
) {
  const x = pos.x + Math.trunc((before.w - after.w) / 2)
  const y = pos.y + Math.trunc((before.h - after.h) / 2)
  return {
    x: clamp(x, 0, Math.max(0, Math.floor(layout.width - after.w))),
    y: clamp(y, 0, Math.max(0, Math.floor(layout.height - after.h))),
  }
}

// 位置（配置図の中に収める。目盛りに合わせる）
export function parsePosition(body: Record<string, unknown>, size: { w: number; h: number }, layout: { width: number; height: number }) {
  const x = int(body.x)
  const y = int(body.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return {
    x: clamp(Math.round(x / GRID) * GRID, 0, Math.max(0, layout.width - size.w)),
    y: clamp(Math.round(y / GRID) * GRID, 0, Math.max(0, layout.height - size.h)),
  }
}
