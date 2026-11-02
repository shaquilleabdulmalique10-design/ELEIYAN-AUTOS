'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, XCircle, Clock, Loader2, ArrowRight, MessageCircle } from 'lucide-react'
import { verifyPayment, type Payment } from '@/lib/api'
import { formatPrice } from '@/lib/utils'
import { WHATSAPP_NUMBER } from '@/lib/constants'
import { getWhatsAppLink } from '@/lib/utils'

type VerifyStatus = 'loading' | 'success' | 'failed' | 'pending' | 'abandoned'

function VerifyContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const reference = searchParams.get('reference') || searchParams.get('ref') || ''
  const [status, setStatus] = useState<VerifyStatus>('loading')
  const [payment, setPayment] = useState<Payment | null>(null)

  useEffect(() => {
    if (!reference) { setStatus('failed'); return }
    let attempts = 0
    const poll = async () => {
      try {
        const res = await verifyPayment(reference)
        setPayment(res.payment)
        const s = res.status.toUpperCase()
        if (s === 'SUCCESS') setStatus('success')
        else if (s === 'FAILED') setStatus('failed')
        else if (s === 'ABANDONED') setStatus('abandoned')
        else if (attempts++ < 5) setTimeout(poll, 3000)
        else setStatus('pending')
      } catch { setStatus('failed') }
    }
    poll()
  }, [reference])

  const waMsg = `Hello Eleniyan Motors! I just made a payment (Ref: ${reference}). Please confirm my reservation.`

  if (status === 'loading') return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-12 h-12 text-gold animate-spin mx-auto mb-4" />
        <h1 className="font-heading text-2xl text-navy mb-2">Verifying Payment</h1>
        <p className="text-gray-400 text-sm">Please wait…</p>
      </div>
    </div>
  )

  if (status === 'success') return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-card shadow-card w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-r from-green-600 to-green-500 px-6 py-8 text-center">
          <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-10 h-10 text-white" />
          </div>
          <h1 className="font-heading text-2xl text-white mb-1">Payment Successful!</h1>
          <p className="text-white/80 text-sm">Your reservation has been confirmed</p>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-gray-50 rounded-card p-4 text-center">
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Reference</p>
            <p className="font-mono text-sm font-semibold text-navy">{reference}</p>
          </div>
          {payment && (
            <dl className="space-y-2 text-sm">
              {payment.vehicleTitle && <div className="flex justify-between py-2 border-b border-gray-100"><dt className="text-gray-400">Vehicle</dt><dd className="font-semibold text-navy">{payment.vehicleTitle}</dd></div>}
              <div className="flex justify-between py-2 border-b border-gray-100"><dt className="text-gray-400">Amount Paid</dt><dd className="font-heading text-gold">{formatPrice(payment.amount)}</dd></div>
              {payment.customerName && <div className="flex justify-between py-2 border-b border-gray-100"><dt className="text-gray-400">Customer</dt><dd className="font-medium">{payment.customerName}</dd></div>}
            </dl>
          )}
          <div className="bg-navy/5 rounded-card p-4">
            <p className="text-xs font-semibold text-navy uppercase tracking-wider mb-2">What Happens Next?</p>
            <ul className="space-y-2">
              {['Our team will contact you within 2 hours to confirm your reservation.', 'We will schedule a viewing or arrange delivery.', 'Final paperwork and handover will be arranged directly.'].map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-500">
                  <span className="w-5 h-5 rounded-full bg-gold/20 text-gold text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-3">
            <a href={getWhatsAppLink(WHATSAPP_NUMBER, waMsg)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full bg-green-500 hover:bg-green-600 text-white font-semibold text-sm py-3 rounded-sm transition-colors">
              <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
            </a>
            <Link href="/inventory" className="btn-secondary w-full text-sm text-center">Back to Inventory</Link>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-card shadow-card w-full max-w-md p-8 text-center">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${status === 'pending' ? 'bg-yellow-100' : 'bg-red-100'}`}>
          {status === 'pending' ? <Clock className="w-8 h-8 text-yellow-600" /> : <XCircle className="w-8 h-8 text-red-500" />}
        </div>
        <h1 className="font-heading text-2xl text-navy mb-2">
          {status === 'pending' ? 'Payment Processing' : status === 'abandoned' ? 'Payment Cancelled' : 'Payment Failed'}
        </h1>
        <p className="text-gray-500 text-sm mb-2">
          {status === 'pending' ? 'Your payment is still being processed. You will receive an email confirmation.' : 'No charge was made to your account.'}
        </p>
        <p className="font-mono text-xs bg-gray-100 px-3 py-1.5 rounded inline-block mb-6">{reference}</p>
        <div className="flex flex-col gap-3">
          {status !== 'pending' && <button onClick={() => router.back()} className="btn-primary w-full text-sm gap-2"><ArrowRight className="w-4 h-4 rotate-180" />Try Again</button>}
          <a href={getWhatsAppLink(WHATSAPP_NUMBER, waMsg)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full bg-green-500 hover:bg-green-600 text-white font-semibold text-sm py-3 rounded-sm transition-colors">
            <MessageCircle className="w-4 h-4" /> Get Help on WhatsApp
          </a>
          <Link href="/inventory" className="btn-secondary w-full text-sm text-center">Back to Inventory</Link>
        </div>
      </div>
    </div>
  )
}

export default function PaymentVerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center"><Loader2 className="w-10 h-10 text-gold animate-spin" /></div>}>
      <VerifyContent />
    </Suspense>
  )
}
