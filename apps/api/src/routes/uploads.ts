import { Router } from 'express'
import { z } from 'zod'
import { verifyJWT } from '../middleware/auth'
import multer from 'multer'
import FormData from 'form-data'
import axios from 'axios'
import crypto from 'crypto'

const router = Router()

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || ''
const API_KEY    = process.env.CLOUDINARY_API_KEY || ''
const API_SECRET = process.env.CLOUDINARY_API_SECRET || ''

// Use memory storage — file stays in RAM, we forward it to Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']
    if (allowed.includes(file.mimetype)) cb(null, true)
    else cb(new Error(`File type ${file.mimetype} not allowed`))
  },
})

// POST /api/uploads/image — receive file from browser, upload to Cloudinary server-side
router.post('/image', verifyJWT, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Bad Request', message: 'No file provided' })
    }

    if (!CLOUD_NAME || !API_KEY || !API_SECRET) {
      return res.status(500).json({ error: 'Server Error', message: 'Cloudinary not configured' })
    }

    const timestamp = Math.round(Date.now() / 1000)
    const folder = 'eleniyan'
    const publicId = `${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase()}`

    // Generate signature
    const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`
    const signature = crypto.createHash('sha1').update(paramsToSign + API_SECRET).digest('hex')

    // Build multipart form for Cloudinary
    const form = new FormData()
    form.append('file', req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    })
    form.append('api_key', API_KEY)
    form.append('timestamp', String(timestamp))
    form.append('signature', signature)
    form.append('public_id', publicId)
    form.append('folder', folder)

    // Upload to Cloudinary from server — no CORS issues
    const cloudRes = await axios.post(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      form,
      { headers: form.getHeaders(), maxContentLength: Infinity, maxBodyLength: Infinity }
    )

    return res.json({
      url: cloudRes.data.secure_url,
      fileUrl: cloudRes.data.secure_url,
      publicId: cloudRes.data.public_id,
    })
  } catch (err) {
    console.error('[Upload] Error:', err)
    next(err)
  }
})

export default router
