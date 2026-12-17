// 席レイアウトの配置図（閲覧・印刷用。ドラッグなし・サーバーでも描ける）
// 座標は lib/seating.ts の論理ピクセル。縮小は呼び出し側で zoom を指定する
// crop: テーブル・目印がない周りの余白を切り落として、使っている範囲だけを描く（印刷で大きく載せるため）
import { contentBounds, isWheelchairSeat, landmarkKindOf, tableGeometry, type SeatLayoutData, type SeatPerson } from '@/lib/seating'

const personColor = (p: SeatPerson) =>
  p.isWheelchair ? 'bg-pink-100 border-pink-400' : p.role === 'STAFF' ? 'bg-blue-100 border-blue-300' : 'bg-white border-gray-500'

type PersonAt = (tableId: number, seatIndex: number) => SeatPerson | null

// 印刷のときに、配置図（使っている範囲）を用紙の幅と高さに合わせて拡大・縮小して描く。
// 用紙の向き・大きさは印刷設定で決まるので、SVG の viewBox で縦横比を保ったまま枠いっぱいに合わせる
// maxHeight: 配置図に使える高さ（画面の見出し・配置図名・余白の分 約40mm を引いた残り。印刷では 100vh が用紙の印字範囲の高さになる）
export function SeatingPlanFit({ layout, personAt, maxHeight = 'calc(100vh - 40mm)' }: { layout: SeatLayoutData; personAt: PersonAt; maxHeight?: string }) {
  const b = contentBounds(layout)
  return (
    <svg viewBox={`0 0 ${b.w} ${b.h}`} preserveAspectRatio="xMidYMin meet" className="block h-auto w-full" style={{ maxHeight }}>
      <foreignObject x={0} y={0} width={b.w} height={b.h}>
        <SeatingPlanStatic layout={layout} personAt={personAt} crop />
      </foreignObject>
    </svg>
  )
}

export default function SeatingPlanStatic({ layout, personAt, zoom = 1, crop = false }: {
  layout: SeatLayoutData
  personAt: PersonAt
  zoom?: number
  crop?: boolean
}) {
  const b = crop ? contentBounds(layout) : { x: 0, y: 0, w: layout.width, h: layout.height }
  return (
    <div style={{ width: b.w * zoom, height: b.h * zoom }} className="overflow-hidden">
      <div className="relative overflow-hidden border-2 border-gray-500 bg-white" style={{ width: b.w, height: b.h, zoom }}>
        <div className="absolute" style={{ left: -b.x, top: -b.y, width: layout.width, height: layout.height }}>
        {layout.landmarks.map(l => {
          const kind = landmarkKindOf(l.kind)
          return (
            <div
              key={`l${l.id}`}
              className={`absolute flex items-center justify-center rounded-md border-2 text-center text-sm font-bold leading-tight ${kind.className}`}
              style={{ left: l.x, top: l.y, width: l.w, height: l.h }}
            >
              <span className="px-1" style={l.h > l.w * 1.5 ? { writingMode: 'vertical-rl' } : undefined}>{kind.icon} {l.label}</span>
            </div>
          )
        })}
        {layout.tables.map(t => {
          const g = tableGeometry(t)
          const tall = !g.body.round && g.body.h > g.body.w // 縦向きの台はテーブル名を縦書きにする
          const seated = g.seats.filter((_, i) => personAt(t.id, i)).length
          const seniors = g.seats.filter((_, i) => personAt(t.id, i)?.isSenior).length
          return (
            <div key={`t${t.id}`} className="absolute" style={{ left: t.x, top: t.y, width: g.w, height: g.h }}>
              <div
                className={`absolute flex flex-col items-center justify-center border-2 border-amber-700/60 bg-amber-100 text-center leading-tight ${g.body.round ? 'rounded-full' : 'rounded-md'}`}
                style={{ left: g.body.x, top: g.body.y, width: g.body.w, height: g.body.h }}
              >
                <span
                  className={`max-w-full max-h-full overflow-hidden px-1 text-[11px] font-bold text-amber-950 ${tall ? '' : 'truncate'}`}
                  style={tall ? { writingMode: 'vertical-rl' } : undefined}
                >
                  {t.name}
                </span>
                <span className="text-[9px] text-amber-900">
                  {seated}/{t.seats}
                  {seniors > 0 && <b className="text-emerald-800"> ・65+ {seniors}</b>}
                  {t.memo && !tall ? ` ・${t.memo}` : ''}
                </span>
              </div>
              {g.seats.map((s, i) => {
                const p = personAt(t.id, i)
                const wc = isWheelchairSeat(t, i)
                // 車椅子の方が普通の席・車椅子枠に別の方 → ⚠️
                const warn = !!p && p.isWheelchair !== wc
                return (
                  <div
                    key={i}
                    className={`absolute flex items-center gap-0.5 overflow-hidden rounded-md border-2 px-1 text-[11px] font-bold leading-tight ${
                      p ? personColor(p) : wc ? 'border-dashed border-pink-400 bg-pink-50 text-pink-700 justify-center' : 'border-dashed border-gray-300 bg-white text-gray-400 justify-center'
                    } ${wc && p ? 'outline-2 outline-dashed outline-pink-500' : ''}`}
                    style={{ left: s.x, top: s.y, width: s.w, height: s.h }}
                  >
                    {p ? (
                      <>
                        {warn && <span className="shrink-0">⚠️</span>}
                        {p.isWheelchair && <span className="shrink-0">♿</span>}
                        <span className="min-w-0 break-all line-clamp-2">{p.name.replace(/　/g, ' ')}</span>
                        {p.isFishNG && <span className="shrink-0 text-[8px]">🐟❌</span>}
                      </>
                    ) : wc ? `♿ ${i + 1}` : i + 1}
                  </div>
                )
              })}
              {/* 65歳以上の印（席の右上に重ねる） */}
              {g.seats.map((s, i) =>
                personAt(t.id, i)?.isSenior ? (
                  <span
                    key={`s${i}`}
                    className="absolute rounded bg-emerald-600 px-0.5 text-[8px] font-bold leading-tight text-white"
                    style={{ left: s.x + s.w - 16, top: s.y - 6 }}
                  >
                    65+
                  </span>
                ) : null
              )}
            </div>
          )
        })}
        </div>
      </div>
    </div>
  )
}
