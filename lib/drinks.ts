// 「🥤 ドリンク」（機能キー "drinks"）: 最初の1杯目と 65歳以上の型・入力チェック・集計（サーバー・画面の両方で使う。DB には触らない）
// 1杯目と 65歳以上はイベントごとの参加情報（TripParticipation.firstDrink / isSenior）、選択肢はイベント（Trip.drinkOptions）に持つ

export const OTHER_DRINK = 'その他' // 選択肢にない飲み物（自由入力）を選ぶボタンの名前
export const UNANSWERED = '未回答'
export const MAX_DRINK_LENGTH = 30
export const MAX_DRINK_OPTIONS = 20

export interface DrinkPerson {
  id: number
  name: string
  role: string // "STAFF" | "USER"
  gender: string | null
  facility: string | null
  isWheelchair: boolean
  isFishNG: boolean
  firstDrink: string | null // 未回答は null
  isSenior: boolean // 65歳以上
}

export interface DrinkTable {
  id: number
  name: string
  seats: number
}

export interface DrinksResponse {
  options: string[] // このイベントの選択肢（この順で表示・集計）
  persons: DrinkPerson[] // このイベントに「参加」の人
  // 席レイアウト（機能が ON のときだけ）。テーブル別の内訳に使う
  seating: {
    layouts: { id: number; name: string; tables: DrinkTable[] }[]
    assignments: { layoutId: number; tableId: number; seatIndex: number; personId: number }[]
  } | null
}

// ===== 入力チェック =====

// 選択肢の一覧（前後の空白・空・重複を除く）。エラーなら文字列
export function parseDrinkOptions(value: unknown): string[] | string {
  if (!Array.isArray(value)) return '選択肢の形が不正です'
  const list = [...new Set(value.map(v => (typeof v === 'string' ? v.trim() : '')).filter(Boolean))]
  if (list.length > MAX_DRINK_OPTIONS) return `選択肢は${MAX_DRINK_OPTIONS}個までにしてください`
  if (list.some(v => v.length > MAX_DRINK_LENGTH)) return `選択肢は${MAX_DRINK_LENGTH}文字以内にしてください`
  if (list.includes(OTHER_DRINK) || list.includes(UNANSWERED)) return `「${OTHER_DRINK}」「${UNANSWERED}」は選択肢の名前に使えません`
  return list
}

// 1杯目の入力値（空なら null = 未回答）。undefined は「変更しない」。エラーなら { error }
export function parseFirstDrink(value: unknown): string | null | undefined | { error: string } {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== 'string') return { error: '1杯目の形が不正です' }
  const v = value.trim()
  if (!v) return null
  if (v.length > MAX_DRINK_LENGTH) return { error: `1杯目は${MAX_DRINK_LENGTH}文字以内にしてください` }
  if (v === OTHER_DRINK || v === UNANSWERED) return { error: `「${v}」ではなく、飲み物の名前を入力してください` }
  return v
}

// ===== 集計 =====

export interface DrinkCount {
  label: string
  count: number
  kind: 'option' | 'other' | 'unanswered' // 選択肢 / 選択肢にない飲み物（その他の自由入力） / 未回答
}

// 飲み物ごとの杯数。選択肢の順 → 選択肢にない飲み物（多い順） → 未回答。withZero なら 0杯の選択肢も含める
export function countDrinks(persons: Pick<DrinkPerson, 'firstDrink'>[], options: string[], withZero = false): DrinkCount[] {
  const counts = new Map<string, number>()
  let unanswered = 0
  for (const p of persons) {
    if (p.firstDrink === null) unanswered++
    else counts.set(p.firstDrink, (counts.get(p.firstDrink) ?? 0) + 1)
  }
  const result: DrinkCount[] = options
    .map(label => ({ label, count: counts.get(label) ?? 0, kind: 'option' as const }))
    .filter(c => withZero || c.count > 0)
  const others = [...counts.entries()]
    .filter(([label]) => !options.includes(label))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
    .map(([label, count]) => ({ label, count, kind: 'other' as const }))
  result.push(...others)
  if (unanswered > 0) result.push({ label: UNANSWERED, count: unanswered, kind: 'unanswered' })
  return result
}

// 65歳以上の人数（全体と、利用者・スタッフの内訳）
export function countSeniors(persons: Pick<DrinkPerson, 'isSenior' | 'role'>[]) {
  const seniors = persons.filter(p => p.isSenior)
  return {
    total: seniors.length,
    user: seniors.filter(p => p.role !== 'STAFF').length,
    staff: seniors.filter(p => p.role === 'STAFF').length,
  }
}

// ===== テーブル別・施設別のまとまり =====

export interface DrinkGroup {
  key: string
  title: string
  members: { person: DrinkPerson; seatIndex: number | null }[] // seatIndex はテーブルの席番号（0始まり）。施設別は null
}

export interface DrinkLayoutGroups {
  layoutId: number | null // 席レイアウトがないときは null（全員を施設別に並べる）
  layoutName: string | null
  tables: DrinkGroup[] // 人が座っているテーブルだけ（テーブル名の順）
  unseated: DrinkGroup[] // 席が決まっていない人（施設別。スタッフは「スタッフ」にまとめる）
}

const byName = (a: DrinkPerson, b: DrinkPerson) => a.name.localeCompare(b.name, 'ja')

// 施設別のまとまり（利用者は施設ごと、スタッフは最後に1つ）
export function groupByFacility(persons: DrinkPerson[]): DrinkGroup[] {
  const map = new Map<string, DrinkPerson[]>()
  for (const p of persons) {
    const key = p.role === 'STAFF' ? '￿スタッフ' : p.facility || '（施設なし）'
    map.set(key, [...(map.get(key) ?? []), p])
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'ja'))
    .map(([key, list]) => ({
      key: `f-${key}`,
      title: key.replace('￿', ''),
      members: [...list].sort(byName).map(person => ({ person, seatIndex: null })),
    }))
}

// 配置図ごとに、テーブル別（座っている人）と施設別（まだ席がない人）に分ける
export function groupDrinks(data: DrinksResponse): DrinkLayoutGroups[] {
  const layouts = data.seating?.layouts ?? []
  if (layouts.length === 0) return [{ layoutId: null, layoutName: null, tables: [], unseated: groupByFacility(data.persons) }]
  const byId = new Map(data.persons.map(p => [p.id, p]))
  return layouts.map(layout => {
    const assignments = (data.seating?.assignments ?? []).filter(a => a.layoutId === layout.id && byId.has(a.personId))
    const seated = new Set<number>()
    const tables = [...layout.tables]
      .sort((a, b) => a.name.localeCompare(b.name, 'ja', { numeric: true }))
      .map(t => {
        const members = assignments
          .filter(a => a.tableId === t.id && a.seatIndex < t.seats)
          .sort((a, b) => a.seatIndex - b.seatIndex)
          .map(a => {
            seated.add(a.personId)
            return { person: byId.get(a.personId)!, seatIndex: a.seatIndex }
          })
        return { key: `t-${t.id}`, title: t.name, members }
      })
      .filter(g => g.members.length > 0)
    return {
      layoutId: layout.id,
      layoutName: layout.name,
      tables,
      unseated: groupByFacility(data.persons.filter(p => !seated.has(p.id))),
    }
  })
}
