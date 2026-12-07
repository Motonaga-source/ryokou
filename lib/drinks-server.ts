// 「🥤 ドリンク」の共通処理（サーバー側専用）
import { prisma } from '@/lib/prisma'
import type { DrinksResponse } from '@/lib/drinks'

// イベントの選択肢・参加者の1杯目と 65歳以上・（席レイアウトが ON なら）テーブルと席の割り当てを読み込む
export async function loadDrinks(tripId: number): Promise<DrinksResponse> {
  const [trip, participations] = await Promise.all([
    prisma.trip.findUnique({ where: { id: tripId }, select: { drinkOptions: true, modules: true } }),
    prisma.tripParticipation.findMany({
      where: { tripId, status: '参加' },
      select: {
        firstDrink: true,
        isSenior: true,
        person: { select: { id: true, name: true, role: true, gender: true, facility: true, isWheelchair: true, isFishNG: true } },
      },
      orderBy: { personId: 'asc' },
    }),
  ])
  const withSeating = !!trip?.modules.includes('seating')
  const [layouts, assignments] = withSeating
    ? await Promise.all([
        prisma.seatLayout.findMany({
          where: { tripId },
          select: { id: true, name: true, tables: { select: { id: true, name: true, seats: true }, orderBy: { id: 'asc' } } },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        }),
        prisma.seatAssignment.findMany({ where: { tripId }, select: { layoutId: true, tableId: true, seatIndex: true, personId: true } }),
      ])
    : [[], []]
  return {
    options: trip?.drinkOptions ?? [],
    persons: participations.map(({ person, firstDrink, isSenior }) => ({ ...person, firstDrink, isSenior })),
    seating: withSeating ? { layouts, assignments } : null,
  }
}
