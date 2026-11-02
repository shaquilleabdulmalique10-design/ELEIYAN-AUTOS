'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { X, CreditCard, Lock, Shield, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react'
import Image from 'next/image'
import { cn, formatPrice } from '@/lib/utils'
import { initializePayment } from '@/lib/api'
import type { Vehicle } from '@eleniyan/types'

const schema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(8, 'Valid phone number is required'),
  agreeTerms: z.literal(true, { errorMap: () => ({ message: 'You must agree to the terms' }) }),
  website: z.string().max(0).optional(),
})
type FormData = z.infer<typeof schema>

interface Props {
  isOpen: boolean
  onClose: () => void
  vehicle: Pick<Vehicle, 'id' | 'title' | 'year' | 'price' | 'images' | 'make' | 'model' | 'color' | 'mileage' | 'condition' | 'location'>
}

const STEPS = ['Your Details', 'Order Summary', 'Payment']
const LOCATION_LABEL: Record<string, string> = { LAGOS: 'Lagos', ABUJA: 'Abuja', PORT_HARCOURT: 'Port Harcourt', IJEBU_ODE: 'Ijebu-Ode' }

export default function CheckoutModal({ isOpen, onClose, vehicle }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const { register, handleSubmit, watch, trigger, getValues, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  })

  const handleClose = () => { setStep(1); setError(''); onClose() }

  const goToSummary = async () => { if (await trigger(['name', 'email', 'phone'])) setStep(2) }

  const onSubmit = async (data: FormData) => {
    setLoading(true); setError('')
    try {
      const result = await initializePayment({
        email: data.email, name: data.name, phone: data.phone,
        amount: vehicle.price / 100,
        vehicleId: vehicle.id, vehicleTitle: vehicle.title,
        callbackUrl: `${window.location.origin}/payment/verify`,
      })
      window.location.href = result.authorization_url
    } catch (err) {
      setError((err as Error).message || 'Could not initialize payment. Please try again.')
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={handleClose} aria-hidden="true" />
      <div className="relative bg-white rounded-card shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-gold" />
            <h2 className="font-heading text-lg text-navy">Reserve Vehicle</h2>
          </div>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>

        {/* Step indicators */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-100">
          <div className="flex items-center gap-0">
            {STEPS.map((label, i) => {
              const num = i + 1; const active = step === num; const done = step > num
              return (
                <div key={label} className="flex items-center flex-1 last:flex-none">
                  <div className="flex items-center gap-2">
                    <div className={cn('w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors', done ? 'bg-green-500 text-white' : active ? 'bg-gold text-navy' : 'bg-gray-200 text-gray-400')}>
                      {done ? <CheckCircle2 className="w-4 h-4" /> : num}
                    </div>
                    <span className={cn('text-xs font-medium hidden sm:block', active ? 'text-navy' : done ? 'text-green-600' : 'text-gray-400')}>{label}</span>
                  </div>
                  {i < STEPS.length - 1 && <div className={cn('flex-1 h-0.5 mx-2 transition-colors', done ? 'bg-green-400' : 'bg-gray-200')} />}
                </div>
              )
            })}
          </div>
        </div>

        {/* Vehicle strip */}
        <div className="flex items-center gap-3 px-6 py-3 bg-navy/5 border-b border-navy/10">
          <div className="w-16 h-11 rounded overflow-hidden bg-gray-100 shrink-0">
            {vehicle.images[0] && <Image src={vehicle.images[0]} alt={vehicle.title} width={64} height={44} className="object-cover w-full h-full" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-navy truncate">{vehicle.title}</p>
            <p className="text-xs text-gray-400">{vehicle.year} · {LOCATION_LABEL[vehicle.location] ?? vehicle.location}</p>
          </div>
          <p className="font-heading text-gold text-lg shrink-0">{formatPrice(vehicle.price)}</p>
        </div>

        {/* Step 1: Details */}
        {step === 1 && (
          <div className="px-6 py-5 space-y-4">
            <p className="text-sm text-gray-500">Enter your details to proceed to payment.</p>
            <input type="text" {...register('website')} className="hidden" tabIndex={-1} aria-hidden="true" />
            <div>
              <label className="form-label">Full Name <span className="text-red-500">*</span></label>
              <input type="text" {...register('name')} className="form-input" placeholder="John Doe" autoComplete="name" />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
            </div>
            <div>
              <label className="form-label">Email <span className="text-red-500">*</span></label>
              <input type="email" {...register('email')} className="form-input" placeholder="you@email.com" autoComplete="email" />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="form-label">Phone <span className="text-red-500">*</span></label>
              <input type="tel" {...register('phone')} className="form-input" placeholder="+234 800 000 0000" autoComplete="tel" />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
            </div>
            <button type="button" onClick={goToSummary} className="btn-primary w-full gap-2">
              Continue to Summary <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step 2: Summary */}
        {step === 2 && (
          <div className="px-6 py-5 space-y-4">
            {/* Customer recap */}
            <div className="bg-gray-50 rounded-card p-4">
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Your Details</p>
              <dl className="space-y-2 text-sm">
                {[['Name', getValues('name')], ['Email', getValues('email')], ['Phone', getValues('phone')]].map(([l, v]) => (
                  <div key={l} className="flex justify-between"><dt className="text-gray-400">{l}</dt><dd className="font-medium">{v}</dd></div>
                ))}
              </dl>
              <button onClick={() => setStep(1)} className="mt-2 text-xs text-gold hover:underline">Edit details</button>
            </div>

            {/* Price breakdown */}
            <div className="border border-gold/30 rounded-card bg-gold/5 overflow-hidden">
              <div className="px-4 py-3 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Vehicle Price</span><span className="font-medium">{formatPrice(vehicle.price)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Processing Fee</span><span className="font-medium text-green-600">Paystack charges apply</span></div>
                <div className="border-t border-gold/20 pt-2 flex justify-between">
                  <span className="font-semibold text-navy">Total Due Today</span>
                  <span className="font-heading text-xl text-gold">{formatPrice(vehicle.price)}</span>
                </div>
              </div>
            </div>

            {/* Terms */}
            <div>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" {...register('agreeTerms')} className="w-4 h-4 mt-0.5 accent-gold shrink-0" />
                <span className="text-sm text-gray-500 leading-relaxed">
                  I agree to the <a href="/terms" target="_blank" className="text-gold hover:underline">Terms of Service</a> and <a href="/privacy" target="_blank" className="text-gold hover:underline">Privacy Policy</a>. I understand this is a reservation payment.
                </span>
              </label>
              {errors.agreeTerms && <p className="mt-1 text-xs text-red-600 ml-7">{errors.agreeTerms.message}</p>}
            </div>

            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{error}
              </div>
            )}

            <button type="button" onClick={handleSubmit(onSubmit)} disabled={loading} className="btn-primary w-full gap-2">
              {loading ? <><span className="w-4 h-4 border-2 border-navy/30 border-t-navy rounded-full animate-spin" />Redirecting to Paystack…</> : <><Lock className="w-4 h-4" />Pay {formatPrice(vehicle.price)} Securely</>}
            </button>
            <div className="flex items-center justify-center gap-4">
              <span className="flex items-center gap-1 text-xs text-gray-400"><Shield className="w-3.5 h-3.5 text-green-500" />256-bit SSL</span>
              <span className="flex items-center gap-1 text-xs text-gray-400"><Lock className="w-3.5 h-3.5 text-green-500" />Secured by Paystack</span>
            </div>
            <p className="text-center text-xs text-gray-300">Cards, Bank Transfer & USSD accepted</p>
          </div>
        )}
      </div>
    </div>
  )
}
