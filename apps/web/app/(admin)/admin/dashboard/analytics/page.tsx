'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState, useCallback } from 'react'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import {
  TrendingUp, Users, Car, CheckCircle, RefreshCw,
  CreditCard, Package, AlertCircle,
} from 'lucide-react'
import { formatPrice } from '@/lib/utils'

const COLOURS = ['#C9A84C', '#0A1628', '#3B82F6', '#10B981', '#EF4444', '#8B5CF6']
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

interface AnalyticsData {
  summary: {
    totalLeads: number
    totalVehicles: number
    activeVehicles: number
    totalPayments: number
    successfulPayments: number
    totalRevenue: number
    newLeadsThisMonth: number
    newVehiclesThisMonth: number
    recentLeads: number
    recentSales: number
    conversionRate: number
  }
  monthlyData: { month: string; leads: number; viewings: number; sales: number }[]
  leadTypes: { name: string; value: number }[]
  topMakes: { make: string; count: number }[]
  paymentBreakdown: { name: string; value: number }[]
  inventoryByCondition: { name: string; value: number }[]
}

export default function AnalyticsPage() {
  const { data: session } = useSession()
  const token = (session?.user as { accessToken?: string })?.accessToken ?? ''
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const fetchAnalytics = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API}/api/analytics`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`Failed to fetch analytics (${res.status})`)
      const json = await res.json()
      setData(json)
      setLastUpdated(new Date())
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { fetchAnalytics() }, [fetchAnalytics])

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-card" />)}
        </div>
        <div className="h-72 bg-gray-100 rounded-card" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 bg-gray-100 rounded-card" />
          <div className="h-64 bg-gray-100 rounded-card" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mb-4">
          <AlertCircle className="w-7 h-7 text-red-500" />
        </div>
        <h2 className="font-heading text-lg text-navy mb-2">Could not load analytics</h2>
        <p className="text-sm text-gray-400 mb-4">{error}</p>
        <button onClick={fetchAnalytics} className="btn-primary text-sm gap-2">
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    )
  }

  if (!data) return null

  const { summary } = data

  const summaryCards = [
    {
      label: 'Total Leads',
      value: summary.totalLeads,
      sub: `+${summary.newLeadsThisMonth} this month`,
      Icon: Users,
      colour: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Active Inventory',
      value: summary.activeVehicles,
      sub: `${summary.totalVehicles} total listed`,
      Icon: Car,
      colour: 'text-gold bg-gold/10',
    },
    {
      label: 'Successful Sales',
      value: summary.successfulPayments,
      sub: `${summary.recentSales} in last 30 days`,
      Icon: CheckCircle,
      colour: 'text-green-600 bg-green-50',
    },
    {
      label: 'Total Revenue',
      value: formatPrice(summary.totalRevenue),
      sub: `${summary.conversionRate}% conversion rate`,
      Icon: TrendingUp,
      colour: 'text-purple-600 bg-purple-50',
    },
    {
      label: 'Total Payments',
      value: summary.totalPayments,
      sub: `${summary.successfulPayments} successful`,
      Icon: CreditCard,
      colour: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'New Leads (30d)',
      value: summary.recentLeads,
      sub: 'Last 30 days',
      Icon: Package,
      colour: 'text-orange-600 bg-orange-50',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-heading text-2xl text-navy">Analytics</h1>
          <p className="text-sm text-gray-400">
            Live data from your database
            {lastUpdated && ` · Updated ${lastUpdated.toLocaleTimeString()}`}
          </p>
        </div>
        <button
          onClick={fetchAnalytics}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-gold transition-colors"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        {summaryCards.map(({ label, value, sub, Icon, colour }) => (
          <div key={label} className="bg-white rounded-card shadow-card p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
            <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shrink-0 ${colour}`}>
              <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-heading text-lg sm:text-2xl text-navy leading-none truncate">{value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{label}</p>
              <p className="text-[10px] text-gray-300 mt-0.5 truncate">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Monthly leads & viewings chart */}
      <div className="bg-white rounded-card shadow-card p-6">
        <h2 className="font-heading text-base text-navy mb-5">
          Leads, Viewings & Sales by Month
        </h2>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={data.monthlyData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#9ca3af' }} />
            <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} allowDecimals={false} />
            <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="leads" stroke="#C9A84C" strokeWidth={2} dot={false} name="Leads" />
            <Line type="monotone" dataKey="viewings" stroke="#0A1628" strokeWidth={2} dot={false} name="Viewings" />
            <Line type="monotone" dataKey="sales" stroke="#10B981" strokeWidth={2} dot={false} name="Sales" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead types pie chart */}
        <div className="bg-white rounded-card shadow-card p-6">
          <h2 className="font-heading text-base text-navy mb-5">Lead Types Breakdown</h2>
          {data.leadTypes.length === 0 || (data.leadTypes.length === 1 && data.leadTypes[0].name === 'No leads yet') ? (
            <div className="flex items-center justify-center h-48 text-gray-300 text-sm">No leads yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.leadTypes}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, percent }) => `${name.split(' ')[0]} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {data.leadTypes.map((_, i) => (
                    <Cell key={i} fill={COLOURS[i % COLOURS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => [v, 'Count']} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top makes bar chart */}
        <div className="bg-white rounded-card shadow-card p-6">
          <h2 className="font-heading text-base text-navy mb-5">Top Makes by Enquiries</h2>
          {data.topMakes.length === 0 || data.topMakes[0].make === 'No data yet' ? (
            <div className="flex items-center justify-center h-48 text-gray-300 text-sm">No enquiry data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.topMakes} layout="vertical" margin={{ left: 16, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#9ca3af' }} allowDecimals={false} />
                <YAxis dataKey="make" type="category" tick={{ fontSize: 11, fill: '#6b7280' }} width={90} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" name="Enquiries" radius={[0, 4, 4, 0]}>
                  {data.topMakes.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? '#C9A84C' : '#0A1628'} fillOpacity={1 - i * 0.08} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Payment status breakdown */}
        {data.paymentBreakdown.length > 0 && (
          <div className="bg-white rounded-card shadow-card p-6">
            <h2 className="font-heading text-base text-navy mb-5">Payment Status</h2>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.paymentBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ name, value }) => `${name} (${value})`}
                  labelLine={false}
                >
                  {data.paymentBreakdown.map((entry, i) => {
                    const c = entry.name === 'SUCCESS' ? '#10B981'
                      : entry.name === 'PENDING' ? '#F59E0B'
                      : entry.name === 'FAILED' ? '#EF4444'
                      : entry.name === 'REFUNDED' ? '#8B5CF6'
                      : '#6B7280'
                    return <Cell key={i} fill={c} />
                  })}
                </Pie>
                <Tooltip formatter={(v: number) => [v, 'Transactions']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Inventory by condition */}
        {data.inventoryByCondition.length > 0 && (
          <div className="bg-white rounded-card shadow-card p-6">
            <h2 className="font-heading text-base text-navy mb-5">Inventory by Condition</h2>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.inventoryByCondition} margin={{ left: 8, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="value" name="Vehicles" radius={[4, 4, 0, 0]}>
                  {data.inventoryByCondition.map((_, i) => (
                    <Cell key={i} fill={COLOURS[i % COLOURS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <p className="text-xs text-gray-400 text-center">
        All data is live from your database · Payments require Paystack keys to show revenue
      </p>
    </div>
  )
}
