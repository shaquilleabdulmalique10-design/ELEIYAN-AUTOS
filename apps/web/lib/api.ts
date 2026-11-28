import type {
  Vehicle,
  VehicleListItem,
  VehicleFilters,
  PaginatedVehicles,
  Lead,
  CreateLeadInput,
} from '@eleniyan/types'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

async function fetcher<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: `HTTP ${res.status}` }))
    throw new Error(error.message || error.error || `HTTP ${res.status}`)
  }
  return res.json()
}

// ─── Vehicles ─────────────────────────────────────────────────────────────────

export async function getVehicles(filters: VehicleFilters = {}): Promise<PaginatedVehicles> {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== '') params.set(k, String(v))
  })
  return fetcher<PaginatedVehicles>(`/api/vehicles?${params.toString()}`)
}

export async function getFeaturedVehicles(): Promise<VehicleListItem[]> {
  const result = await getVehicles({ isFeatured: true, limit: 6 })
  return result.data
}

export async function getVehicleBySlug(slug: string): Promise<Vehicle> {
  return fetcher<Vehicle>(`/api/vehicles/${slug}`)
}

export async function createVehicle(data: Partial<Vehicle>, token: string): Promise<Vehicle> {
  return fetcher<Vehicle>('/api/vehicles', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  })
}

export async function updateVehicle(
  id: string,
  data: Partial<Vehicle>,
  token: string
): Promise<Vehicle> {
  return fetcher<Vehicle>(`/api/vehicles/${id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  })
}

export async function deleteVehicle(id: string, token: string): Promise<void> {
  return fetcher(`/api/vehicles/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  })
}

// ─── Leads ────────────────────────────────────────────────────────────────────

export async function createLead(data: CreateLeadInput): Promise<Lead> {
  return fetcher<Lead>('/api/leads', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function getLeads(
  params: Record<string, string>,
  token: string
): Promise<{ data: Lead[]; total: number; page: number; totalPages: number }> {
  const qs = new URLSearchParams(params).toString()
  return fetcher(`/api/leads?${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export async function updateLeadStatus(
  id: string,
  status: string,
  token: string
): Promise<Lead> {
  return fetcher<Lead>(`/api/leads/${id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  })
}

// ─── Uploads ──────────────────────────────────────────────────────────────────

export async function getUploadUrl(
  filename: string,
  contentType: string,
  token: string
): Promise<{ uploadUrl: string; fileUrl: string; cloudinaryParams: { api_key: string; timestamp: number; signature: string; public_id: string; folder: string } }> {
  return fetcher('/api/uploads/image', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ filename, contentType }),
  })
}

// ─── Newsletter ───────────────────────────────────────────────────────────────

export async function subscribeNewsletter(email: string): Promise<{ message: string }> {
  return fetcher('/api/newsletters', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

// ─── Payments ─────────────────────────────────────────────────────────────────

export interface Payment {
  id: string; reference: string; amount: number; currency: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'ABANDONED'
  channel: string | null; customerEmail: string; customerName: string | null
  customerPhone: string | null; vehicleId: string | null; vehicleTitle: string | null
  paystackId: string | null; paidAt: string | null; createdAt: string
}

export async function initializePayment(data: {
  email: string; name: string; phone: string; amount: number
  vehicleId?: string; vehicleTitle?: string; callbackUrl?: string
}): Promise<{ authorization_url: string; access_code: string; reference: string }> {
  return fetcher('/api/payments/initialize', { method: 'POST', body: JSON.stringify(data) })
}

export async function verifyPayment(reference: string): Promise<{ status: string; payment: Payment }> {
  return fetcher(`/api/payments/verify/${reference}`)
}

export async function getPayments(params: Record<string, string>, token: string): Promise<{ data: Payment[]; total: number; page: number; totalPages: number }> {
  const qs = new URLSearchParams(params).toString()
  return fetcher(`/api/payments?${qs}`, { headers: { Authorization: `Bearer ${token}` } })
}

export async function reverifyPayment(id: string, token: string): Promise<Payment> {
  return fetcher(`/api/payments/${id}/reverify`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
}

export async function refundPayment(id: string, token: string): Promise<Payment> {
  return fetcher(`/api/payments/${id}/refund`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
}
