import { Router } from 'express'
import prisma from '../lib/prisma'
import { verifyJWT } from '../middleware/auth'

const router = Router()

// GET /api/analytics — full dashboard data from real DB
router.get('/', verifyJWT, async (req, res, next) => {
  try {
    const now = new Date()
    const startOfYear = new Date(now.getFullYear(), 0, 1)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    // ── Summary counts ──────────────────────────────────────────────────────
    const [
      totalLeads,
      totalVehicles,
      activeVehicles,
      totalPayments,
      successfulPayments,
      newLeadsThisMonth,
      newVehiclesThisMonth,
    ] = await Promise.all([
      prisma.lead.count(),
      prisma.vehicle.count(),
      prisma.vehicle.count({ where: { isAvailable: true } }),
      prisma.payment.count(),
      prisma.payment.count({ where: { status: 'SUCCESS' } }),
      prisma.lead.count({ where: { createdAt: { gte: startOfMonth } } }),
      prisma.vehicle.count({ where: { createdAt: { gte: startOfMonth } } }),
    ])

    // ── Revenue from successful payments ────────────────────────────────────
    const revenueResult = await prisma.payment.aggregate({
      where: { status: 'SUCCESS' },
      _sum: { amount: true },
    })
    const totalRevenue = Number(revenueResult._sum.amount || 0)

    // ── Leads by month (last 12 months) ─────────────────────────────────────
    const leadsRaw = await prisma.lead.findMany({
      where: { createdAt: { gte: startOfYear } },
      select: { createdAt: true, type: true },
    })

    const viewingTypes = ['REQUEST_VIEWING', 'SCHEDULE_VIEWING']
    const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    const monthlyMap: Record<number, { leads: number; viewings: number }> = {}
    for (let i = 0; i < 12; i++) monthlyMap[i] = { leads: 0, viewings: 0 }

    leadsRaw.forEach(lead => {
      const m = new Date(lead.createdAt).getMonth()
      monthlyMap[m].leads++
      if (viewingTypes.includes(lead.type)) monthlyMap[m].viewings++
    })

    // ── Payments by month ────────────────────────────────────────────────────
    const paymentsRaw = await prisma.payment.findMany({
      where: { status: 'SUCCESS', createdAt: { gte: startOfYear } },
      select: { createdAt: true, amount: true },
    })

    const salesByMonth: Record<number, number> = {}
    for (let i = 0; i < 12; i++) salesByMonth[i] = 0
    paymentsRaw.forEach(p => {
      const m = new Date(p.createdAt).getMonth()
      salesByMonth[m]++
    })

    const monthlyData = monthNames.map((month, i) => ({
      month,
      leads: monthlyMap[i].leads,
      viewings: monthlyMap[i].viewings,
      sales: salesByMonth[i],
    }))

    // ── Lead types breakdown ─────────────────────────────────────────────────
    const leadTypesRaw = await prisma.lead.groupBy({
      by: ['type'],
      _count: { type: true },
      orderBy: { _count: { type: 'desc' } },
    })

    const TYPE_LABELS: Record<string, string> = {
      REQUEST_VIEWING: 'Request Viewing',
      TRADE_IN: 'Trade-In',
      CONTACT: 'General Contact',
      SCHEDULE_VIEWING: 'Schedule Viewing',
      NEWSLETTER: 'Newsletter',
    }

    const leadTypes = leadTypesRaw.map(lt => ({
      name: TYPE_LABELS[lt.type] || lt.type,
      value: lt._count.type,
    }))

    // ── Top makes by lead enquiries — DB-side groupBy with safety cap ────────
    const leadsWithVehicle = await prisma.lead.findMany({
      where: { vehicleId: { not: null }, vehicleTitle: { not: null } },
      select: { vehicleTitle: true },
      take: 500, // safety cap — prevents unbounded scan
    })

    // Extract make from vehicleTitle (first word after year)
    const makeCount: Record<string, number> = {}
    leadsWithVehicle.forEach(l => {
      if (!l.vehicleTitle) return
      // Title format: "2023 Toyota Camry" → split by space, take index 1
      const parts = l.vehicleTitle.trim().split(' ')
      const make = parts.length >= 2 ? parts[1] : parts[0]
      if (make) makeCount[make] = (makeCount[make] || 0) + 1
    })

    const topMakes = Object.entries(makeCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([make, count]) => ({ make, count }))

    // If no leads with vehicles yet, show top makes from inventory
    let finalTopMakes = topMakes
    if (topMakes.length === 0) {
      const inventoryMakes = await prisma.vehicle.groupBy({
        by: ['make'],
        _count: { make: true },
        orderBy: { _count: { make: 'desc' } },
        take: 5,
      })
      finalTopMakes = inventoryMakes.map(m => ({ make: m.make, count: m._count.make }))
    }

    // ── Payment aggregates by status (for payments dashboard stats) ──────────
    const paymentAggregates = await prisma.payment.groupBy({
      by: ['status'],
      _count: { status: true },
      _sum: { amount: true },
    })

    const paymentStats = {
      successCount: 0, successRevenue: 0,
      pendingCount: 0, failedCount: 0, refundedCount: 0,
    }
    paymentAggregates.forEach(p => {
      if (p.status === 'SUCCESS') {
        paymentStats.successCount = p._count.status
        paymentStats.successRevenue = Number(p._sum.amount || 0)
      }
      if (p.status === 'PENDING') paymentStats.pendingCount = p._count.status
      if (p.status === 'FAILED') paymentStats.failedCount = p._count.status
      if (p.status === 'REFUNDED') paymentStats.refundedCount = p._count.status
    })

    // ── Payment status breakdown ─────────────────────────────────────────────
    const paymentStatuses = await prisma.payment.groupBy({
      by: ['status'],
      _count: { status: true },
    })

    const paymentBreakdown = paymentStatuses.map(p => ({
      name: p.status,
      value: p._count.status,
    }))

    // ── Recent activity (last 30 days) ───────────────────────────────────────
    const recentLeads = await prisma.lead.count({
      where: { createdAt: { gte: last30Days } },
    })
    const recentSales = await prisma.payment.count({
      where: { status: 'SUCCESS', createdAt: { gte: last30Days } },
    })

    // ── Conversion rate ──────────────────────────────────────────────────────
    const conversionRate = totalLeads > 0
      ? Math.round((successfulPayments / totalLeads) * 100)
      : 0

    // ── Inventory breakdown ──────────────────────────────────────────────────
    const inventoryByCondition = await prisma.vehicle.groupBy({
      by: ['condition'],
      where: { isAvailable: true },
      _count: { condition: true },
    })

    return res.json({
      summary: {
        totalLeads,
        totalVehicles,
        activeVehicles,
        totalPayments,
        successfulPayments,
        totalRevenue,
        newLeadsThisMonth,
        newVehiclesThisMonth,
        recentLeads,
        recentSales,
        conversionRate,
      },
      monthlyData,
      leadTypes: leadTypes.length > 0 ? leadTypes : [{ name: 'No leads yet', value: 1 }],
      topMakes: finalTopMakes.length > 0 ? finalTopMakes : [{ make: 'No data yet', count: 0 }],
      paymentBreakdown,
      paymentStats,
      inventoryByCondition: inventoryByCondition.map(i => ({
        name: i.condition.replace(/_/g, ' '),
        value: i._count.condition,
      })),
    })
  } catch (err) {
    next(err)
  }
})

export default router
