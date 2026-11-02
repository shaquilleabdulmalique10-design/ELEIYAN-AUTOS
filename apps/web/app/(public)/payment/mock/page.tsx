'use client'

import { Suspense, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { CreditCard, CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

function MockContent() {
  const sp = useSearchParams()
  const router = useRouter()
  const ref = sp.get('ref') || 'ELN-DEMO'
  const [loading, setLoading] = useState(false)

  const simulate = async (succeed: boolean) => {
    setLoading(true)
    await new Promise(r => setTimeout(r, 1500))
    router.push(`/payment/verify?reference=${ref}${!succeed ? '&status=failed' : ''}`)
  }

  return (
    <div className="min-h-screen bg-[#011b33] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
        <div className="bg-[#011b33] px-6 py-5 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            <CreditCard className="w-5 h-5 text-[#00c3f7]" />
            <span className="text-white font-bold tracking-wide">PAYSTACK</span>
          </div>
          <p className="text-white/50 text-xs">Dev Mode Simulator</p>
        </div>
        <div className="bg-yellow-400 text-yellow-900 text-xs font-bold text-center py-1.5 tracking-wider uppercase">
          ⚠ Development Mode — No Real Money
        </div>
        <div className="px-6 py-6 space-y-5">
          <div className="text-center">
            <p className="text-xs text-gray-400 mb-1">Reference</p>
            <p className="font-mono text-sm font-bold text-gray-700">{ref}</p>
          </div>
          <div className="space-y-2.5">
            <button onClick={() => simulate(true)} disabled={loading}
              className={cn('w-full flex items-center justify-center gap-2 py-3 rounded-lg font-bold text-sm text-white transition-all', loading ? 'bg-gray-300' : 'bg-[#00c3f7] hover:bg-[#00aee0]')}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {loading ? 'Processing…' : 'Simulate Successful Payment'}
            </button>
            <button onClick={() => simulate(false)} disabled={loading}
              className={cn('w-full flex items-center justify-center gap-2 py-3 rounded-lg font-bold text-sm border transition-all', loading ? 'border-gray-200 text-gray-300' : 'border-red-200 text-red-500 hover:bg-red-50')}>
              <XCircle className="w-4 h-4" /> Simulate Failed Payment
            </button>
          </div>
          <p className="text-center text-[10px] text-gray-300">Add your Paystack secret key to use real payments.</p>
        </div>
      </div>
    </div>
  )
}

export default function MockPaymentPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#011b33] flex items-center justify-center"><Loader2 className="w-8 h-8 text-white animate-spin" /></div>}>
      <MockContent />
    </Suspense>
  )
}
