import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { resolveTripId } from '@/lib/event'
import { parseDrinkOptions } from '@/lib/drinks'
import { badRequest, requireAdmin } from '@/lib/admin-api'

// PUT /api/drinks/options  このイベントの1杯目の選択肢を保存（管理者のみ）
// body: { options: string[] }（この順で表示・集計）
// 選択肢を消しても、その飲み物を選んでいた人の回答は消さない（「その他」の飲み物として残る）
export async function PUT(request: Request) {
  const denied = await requireAdmin()
  if (denied) return denied

  const options = parseDrinkOptions((await request.json()).options)
  if (typeof options === 'string') return badRequest(options)

  const tripId = await resolveTripId(request)
  await prisma.trip.update({ where: { id: tripId }, data: { drinkOptions: options } })
  return NextResponse.json({ success: true, options })
}
