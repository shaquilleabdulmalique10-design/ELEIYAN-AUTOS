import { Router } from 'express'
import { z } from 'zod'
import axios from 'axios'
import crypto from 'crypto'
import prisma from '../lib/prisma'
import { verifyJWT } from '../middleware/auth'
import { apiLimiter, publicPostLimiter } from '../middleware/rateLimit'

const router = Router()
const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || ''
const PAYSTACK_BASE = 'https://api.paystack.co'

function paystackHeaders() {
  return { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' }
}

// ─── POST /api/payments/initialize (public) ───────────────────────────────────
router.post('/initialize', publicPostLimiter, async (req, res, next) => {
  try {
    const data = z.object({
      email: z.string().email(),
      name: z.string().min(2),
      phone: z.string().min(8),
      amount: z.number().positive(),
      vehicleId: z.string().optional(),
      vehicleTitle: z.string().optional(),
      callbackUrl: z.string().url().optional(),
    }).parse(req.body)

    const amountKobo = Math.round(data.amount * 100)
    const reference = `ELN-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`

    const payment = await prisma.payment.create({
      data: {
        reference,
        amount: BigInt(amountKobo),
        customerEmail: data.email,
        customerName: data.name,
        customerPhone: data.phone,
        vehicleId: data.vehicleId,
        vehicleTitle: data.vehicleTitle,
        status: 'PENDING',
      },
    })

    if (!PAYSTACK_SECRET) {
      return res.json({
        authorization_url: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/payment/mock?ref=${reference}`,
        access_code: 'mock',
        reference,
      })
    }

    const paystackRes = await axios.post(
      `${PAYSTACK_BASE}/transaction/initialize`,
      {
        email: data.email,
        amount: amountKobo,
        reference,
        callback_url: data.callbackUrl || `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/payment/verify?reference=${reference}`,
        metadata: {
          custom_fields: [
            { display_name: 'Customer Name', variable_name: 'customer_name', value: data.name },
            { display_name: 'Phone', variable_name: 'phone', value: data.phone },
            ...(data.vehicleTitle ? [{ display_name: 'Vehicle', variable_name: 'vehicle', value: data.vehicleTitle }] : []),
          ],
        },
      },
      { headers: paystackHeaders() }
    )

    return res.json(paystackRes.data.data)
  } catch (err) { next(err) }
})

// ─── GET /api/payments/verify/:reference (public) ─────────────────────────────
router.get('/verify/:reference', publicPostLimiter, async (req, res, next) => {
  try {
    const { reference } = req.params
    const payment = await prisma.payment.findUnique({ where: { reference } })
    if (!payment) return res.status(404).json({ error: 'Not Found', message: 'Payment not found' })
    if (payment.status === 'SUCCESS') return res.json({ status: 'success', payment: { ...payment, amount: Number(payment.amount) } })

    if (!PAYSTACK_SECRET) {
      const updated = await prisma.payment.update({ where: { reference }, data: { status: 'SUCCESS', paidAt: new Date(), channel: 'card' } })
      return res.json({ status: 'success', payment: { ...updated, amount: Number(updated.amount) } })
    }

    const paystackRes = await axios.get(`${PAYSTACK_BASE}/transaction/verify/${reference}`, { headers: paystackHeaders() })
    const txn = paystackRes.data.data
    const newStatus = txn.status === 'success' ? 'SUCCESS' : txn.status === 'failed' ? 'FAILED' : txn.status === 'abandoned' ? 'ABANDONED' : 'PENDING'

    const updated = await prisma.payment.update({
      where: { reference },
      data: { status: newStatus, paystackId: String(txn.id), channel: txn.channel, paidAt: txn.paid_at ? new Date(txn.paid_at) : null, metadata: txn.metadata ?? undefined },
    })
    return res.json({ status: newStatus.toLowerCase(), payment: { ...updated, amount: Number(updated.amount) } })
  } catch (err) { next(err) }
})

// ─── GET /api/payments (admin) ────────────────────────────────────────────────
router.get('/', verifyJWT, apiLimiter, async (req, res, next) => {
  try {
    const { status, search, page = '1', limit = '20' } = req.query as Record<string, string>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {}
    if (status) where.status = status
    if (search) where.OR = [
      { customerEmail: { contains: search, mode: 'insensitive' } },
      { customerName: { contains: search, mode: 'insensitive' } },
      { reference: { contains: search, mode: 'insensitive' } },
    ]
    const pageNum = Math.max(1, parseInt(page) || 1)
    const limitNum = Math.min(100, parseInt(limit) || 20)
    const [total, payments] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (pageNum - 1) * limitNum, take: limitNum }),
    ])
    return res.json({ data: payments.map(p => ({ ...p, amount: Number(p.amount) })), total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) })
  } catch (err) { next(err) }
})

// ─── POST /api/payments/:id/reverify (admin) ──────────────────────────────────
router.post('/:id/reverify', verifyJWT, async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({ where: { id: req.params.id } })
    if (!payment) return res.status(404).json({ error: 'Not Found', message: 'Payment not found' })
    if (!PAYSTACK_SECRET) return res.status(400).json({ error: 'Bad Request', message: 'Paystack key not configured' })
    const paystackRes = await axios.get(`${PAYSTACK_BASE}/transaction/verify/${payment.reference}`, { headers: paystackHeaders() })
    const txn = paystackRes.data.data
    const newStatus = txn.status === 'success' ? 'SUCCESS' : txn.status === 'failed' ? 'FAILED' : txn.status === 'abandoned' ? 'ABANDONED' : payment.status
    const updated = await prisma.payment.update({ where: { id: payment.id }, data: { status: newStatus, paystackId: String(txn.id), channel: txn.channel, paidAt: txn.paid_at ? new Date(txn.paid_at) : payment.paidAt } })
    return res.json({ ...updated, amount: Number(updated.amount) })
  } catch (err) { next(err) }
})

// ─── POST /api/payments/:id/refund (admin) ────────────────────────────────────
router.post('/:id/refund', verifyJWT, async (req, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({ where: { id: req.params.id } })
    if (!payment) return res.status(404).json({ error: 'Not Found', message: 'Payment not found' })
    if (payment.status !== 'SUCCESS') return res.status(400).json({ error: 'Bad Request', message: 'Only successful payments can be refunded' })
    if (!PAYSTACK_SECRET) return res.status(400).json({ error: 'Bad Request', message: 'Paystack key not configured' })
    await axios.post(`${PAYSTACK_BASE}/refund`, { transaction: payment.paystackId ?? payment.reference }, { headers: paystackHeaders() })
    const updated = await prisma.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } })
    return res.json({ ...updated, amount: Number(updated.amount) })
  } catch (err) { next(err) }
})

// ─── POST /api/payments/webhook ───────────────────────────────────────────────
router.post('/webhook', async (req, res) => {
  try {
    const hash = crypto.createHmac('sha512', PAYSTACK_SECRET).update(JSON.stringify(req.body)).digest('hex')
    if (hash !== req.headers['x-paystack-signature']) return res.status(401).send('Invalid signature')
    const { event, data } = req.body
    if (event === 'charge.success') {
      await prisma.payment.updateMany({ where: { reference: data.reference }, data: { status: 'SUCCESS', paystackId: String(data.id), channel: data.channel, paidAt: new Date(data.paid_at) } })
    }
    if (event === 'refund.processed') {
      await prisma.payment.updateMany({ where: { reference: data.transaction_reference }, data: { status: 'REFUNDED' } })
    }
    return res.sendStatus(200)
  } catch { return res.sendStatus(200) }
})

export default router
