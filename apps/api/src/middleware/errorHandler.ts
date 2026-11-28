import type { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'

export function errorHandler(
  err: Error & { status?: number; statusCode?: number },
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Handle Zod validation errors — show which fields are wrong
  if (err instanceof ZodError) {
    const messages = err.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')
    console.error(`[Validation Error] ${messages}`)
    res.status(400).json({
      error: 'Validation Error',
      message: messages,
      statusCode: 400,
    })
    return
  }

  const status = err.status || err.statusCode || 500
  const message = err.message || 'Internal Server Error'

  console.error(`[Error] ${status} — ${message}`)

  // Always return the real error message so the frontend can show it
  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : 'Error',
    message,
    statusCode: status,
  })
}
