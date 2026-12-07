export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { resolveTripId } from '@/lib/event'
import { loadDrinks } from '@/lib/drinks-server'

// GET /api/drinks  選択中のイベントの1杯目の選択肢・参加者の1杯目と 65歳以上・テーブルの割り当て
export async function GET(request: Request) {
  const tripId = await resolveTripId(request)
  return NextResponse.json(await loadDrinks(tripId))
}
