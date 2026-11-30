'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { Search, RefreshCw, CheckCircle2, XCircle, Clock, AlertCircle, RotateCcw, X, CreditCard, TrendingUp, ExternalLink, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatDate, formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { getPayments, reverifyPayment, refundPayment, type Payment } from '@/lib/api'

const STATUS_CONFIG = {
  SUCCESS:   { label: 'Success',   colour: 'bg-green-100 text-green-700',  Icon: CheckCircle2 },
  PENDING:   { label: 'Pending',   colour: 'bg-yellow-100 text-yellow-700', Icon: Clock },
  FAILED:    { label: 'Failed',    colour: 'bg-red-100 text-red-700',       Icon: XCircle },
  REFUNDED:  { label: 'Refunded',  colour: 'bg-purple-100 text-purple-700', Icon: RotateCcw },
  ABANDONED: { label: 'Abandoned', colour: 'bg-gray-100 text-gray-500',     Icon: AlertCircle },
}

export default function AdminPaymentsPage() {
  const { data: session } = useSession()
  const token = (session?.user as { accessToken?: string })?.accessToken ?? ''

  const [payments, setPayments] = useState<Payment[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Payment | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  // Real totals from analytics — not page-scoped
  const [realStats, setRealStats] = useState({ successRevenue: 0, successCount: 0, pendingCount: 0, failedCount: 0 })

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 350)
    return () => clearTimeout(t)
  }, [searchInput])

  // Fetch real payment totals from analytics
  useEffect(() => {
    if (!token) return
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
    fetch(`${API_URL}/api/analytics`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        if (d.paymentStats) {
          setRealStats({
            successRevenue: d.paymentStats.successRevenue,
            successCount: d.paymentStats.successCount,
            pendingCount: d.paymentStats.pendingCount,
            failedCount: d.paymentStats.failedCount,
          })
        }
      })
      .catch(() => {}) // fail silently
  }, [token])

  const fetchPayments = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const params: Record<string, string> = { page: String(page), limit: '20' }
      if (search) params.search = search
      if (statusFilter) params.status = statusFilter
      const res = await getPayments(params, token)
      setPayments(res.data)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch { toast.error('Could not load payments') }
    finally { setLoading(false) }
  }, [token, page, search, statusFilter])

  useEffect(() => { fetchPayments() }, [fetchPayments])

  const handleReverify = async (p: Payment) => {
    setActionLoading(p.id)
    try {
      const updated = await reverifyPayment(p.id, token)
      toast.success(`Status updated to ${updated.status}`)
      setSelected(updated)
      fetchPayments()
    } catch { toast.error('Re-verification failed') }
    finally { setActionLoading(null) }
  }

  const handleRefund = async (p: Payment) => {
    if (!confirm(`Refund ${formatPrice(p.amount)} to ${p.customerEmail}?`)) return
    setActionLoading(p.id)
    try {
      const updated = await refundPayment(p.id, token)
      toast.success('Refund processed')
      setSelected(updated)
      fetchPayments()
    } catch (err) { toast.error((err as Error).message || 'Refund failed') }
    finally { setActionLoading(null) }
  }

  const summaryStats = [
    { label: 'Total', value: total, Icon: CreditCard, c: 'text-navy bg-navy/10' },
    { label: 'Revenue', value: formatPrice(realStats.successRevenue), Icon: TrendingUp, c: 'text-green-600 bg-green-50' },
    { label: 'Pending', value: realStats.pendingCount, Icon: Clock, c: 'text-yellow-600 bg-yellow-50' },
    { label: 'Failed', value: realStats.failedCount, Icon: XCircle, c: 'text-red-500 bg-red-50' },
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-heading text-2xl text-navy">Payments</h1>
          <p className="text-sm text-gray-400">{total} transaction{total !== 1 ? 's' : ''} · Powered by Paystack</p>
        </div>
        <button onClick={fetchPayments} className="btn-ghost p-2"><RefreshCw className="w-4 h-4" /></button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {summaryStats.map(({ label, value, Icon, c }) => (
          <div key={label} className="bg-white rounded-card shadow-card p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${c}`}><Icon className="w-4 h-4" /></div>
            <div><p className="font-heading text-lg text-navy leading-none">{value}</p><p className="text-xs text-gray-400 mt-0.5">{label}</p></div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="search" value={searchInput} onChange={e => { setSearchInput(e.target.value); setPage(1) }} placeholder="Search email, reference…" className="form-input pl-9 w-full" />
        </div>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1) }} className="form-select w-auto">
          <option value="">All Statuses</option>
          {Object.entries(STATUS_CONFIG).map(([v, { label }]) => <option key={v} value={v}>{label}</option>)}
        </select>
        {(search || statusFilter) && <button onClick={() => { setSearch(''); setStatusFilter(''); setPage(1) }} className="flex items-center gap-1 text-sm text-gray-400 hover:text-red-500"><X className="w-4 h-4" />Clear</button>}
      </div>

      <div className="flex gap-5">
        {/* Table */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-card shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {['Customer', 'Amount', 'Reference', 'Status', 'Date'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loading ? Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>{Array.from({ length: 5 }).map((__, j) => <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td>)}</tr>
                  )) : payments.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-16 text-center">
                      <CreditCard className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                      <p className="text-gray-400 text-sm">No payments yet. Add Paystack keys to enable payments.</p>
                    </td></tr>
                  ) : payments.map(p => {
                    const cfg = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.PENDING
                    const Icon = cfg.Icon
                    return (
                      <tr key={p.id} onClick={() => setSelected(p)} className={cn('cursor-pointer hover:bg-gray-50 transition-colors', selected?.id === p.id && 'bg-gold/5')}>
                        <td className="px-4 py-3"><p className="font-medium text-navy">{p.customerName ?? '—'}</p><p className="text-xs text-gray-400 truncate max-w-[140px]">{p.customerEmail}</p></td>
                        <td className="px-4 py-3"><span className="font-heading text-gold">{formatPrice(p.amount)}</span></td>
                        <td className="px-4 py-3"><span className="text-xs font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{p.reference}</span></td>
                        <td className="px-4 py-3"><span className={cn('inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full', cfg.colour)}><Icon className="w-3 h-3" />{cfg.label}</span></td>
                        <td className="px-4 py-3"><span className="text-xs text-gray-400">{formatDate(p.createdAt)}</span></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                <p className="text-xs text-gray-400">Page {page} of {totalPages}</p>
                <div className="flex gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="px-3 py-1.5 text-xs border border-gray-200 rounded hover:border-gold disabled:opacity-40">Previous</button>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1.5 text-xs border border-gray-200 rounded hover:border-gold disabled:opacity-40">Next</button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Detail panel */}
        {selected && (
          <div className="w-72 shrink-0 bg-white rounded-card shadow-card p-5 self-start sticky top-6 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-sm text-navy">Payment Detail</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            {(() => { const cfg = STATUS_CONFIG[selected.status] ?? STATUS_CONFIG.PENDING; const Icon = cfg.Icon; return <span className={cn('inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1 rounded-full mb-3', cfg.colour)}><Icon className="w-4 h-4" />{cfg.label}</span> })()}
            <p className="font-heading text-2xl text-gold mb-4">{formatPrice(selected.amount)}</p>
            <dl className="space-y-3 text-sm mb-5">
              {[['Reference', selected.reference, true], ['Customer', selected.customerName ?? '—', false], ['Email', selected.customerEmail, false], ['Phone', selected.customerPhone ?? '—', false], ['Vehicle', selected.vehicleTitle ?? '—', false], ['Paystack ID', selected.paystackId ?? '—', true], ['Date', formatDate(selected.createdAt), false]].map(([l, v, mono]) => (
                <div key={String(l)}><dt className="text-xs text-gray-400 uppercase tracking-wider">{l}</dt><dd className={cn('text-charcoal font-medium mt-0.5 break-all', mono && 'font-mono text-xs bg-gray-100 px-2 py-0.5 rounded')}>{v}</dd></div>
              ))}
            </dl>
            <div className="space-y-2 border-t border-gray-100 pt-4">
              {['PENDING', 'FAILED', 'ABANDONED'].includes(selected.status) && (
                <button onClick={() => handleReverify(selected)} disabled={actionLoading === selected.id} className="flex items-center gap-2 w-full px-4 py-2 text-sm font-medium bg-navy text-white rounded-sm hover:bg-navy/90 disabled:opacity-50">
                  {actionLoading === selected.id ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  Re-verify with Paystack
                </button>
              )}
              {selected.status === 'SUCCESS' && (
                <button onClick={() => handleRefund(selected)} disabled={actionLoading === selected.id} className="flex items-center gap-2 w-full px-4 py-2 text-sm font-medium bg-red-50 text-red-600 border border-red-200 rounded-sm hover:bg-red-100 disabled:opacity-50">
                  {actionLoading === selected.id ? <span className="w-4 h-4 border-2 border-red-300 border-t-red-600 rounded-full animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                  Issue Refund
                </button>
              )}
              {selected.paystackId && (
                <a href={`https://dashboard.paystack.com/#/transactions/${selected.paystackId}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 w-full px-4 py-2 text-sm font-medium text-gold border border-gold/30 rounded-sm hover:bg-gold/5">
                  <ExternalLink className="w-4 h-4" /> Open in Paystack
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
