'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import { ArrowLeft, Plus, X } from 'lucide-react'
import Link from 'next/link'
import toast from 'react-hot-toast'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'

const MAKES = ['Mercedes-Benz','Toyota','Lexus','Honda','Ford','Hyundai','Kia','Volkswagen','Nissan','Infiniti','Mitsubishi','Peugeot','Jeep','Dodge','Chevrolet']
const MODELS: Record<string, string[]> = {
  'Mercedes-Benz':['C-Class','E-Class','S-Class','GLE','GLC','G-Class','A-Class','CLA'],
  Toyota:['Camry','Corolla','Highlander','Land Cruiser','Prado','RAV4','Venza','Sienna','Avalon'],
  Lexus:['ES','RX','GX','LX','IS','LS','NX','UX'],
  Honda:['Accord','Civic','CR-V','Pilot','Odyssey','HR-V'],
  Ford:['Explorer','Expedition','Edge','Escape','F-150','Ranger'],
  Hyundai:['Elantra','Sonata','Tucson','Santa Fe','Palisade','Creta'],
  Kia:['Sorento','Sportage','Telluride','Carnival','K5'],
  Volkswagen:['Tiguan','Touareg','Passat','Golf','Polo'],
  Nissan:['Pathfinder','Murano','Altima','Sentra','Armada'],
  Infiniti:['QX80','QX60','QX50','Q50','Q60'],
  Mitsubishi:['Pajero','Outlander','Eclipse Cross','L200'],
  Peugeot:['508','3008','5008','2008','308'],
  Jeep:['Grand Cherokee','Wrangler','Compass','Cherokee'],
  Dodge:['Durango','Charger','Challenger'],
  Chevrolet:['Tahoe','Suburban','Traverse','Equinox','Silverado'],
}
const YEARS = Array.from({length:15},(_,i)=>new Date().getFullYear()-i)

export default function EditVehiclePage() {
  const { data: session } = useSession()
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const token = (session?.user as { accessToken?: string })?.accessToken || ''

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [features, setFeatures] = useState<string[]>([])
  const [featureInput, setFeatureInput] = useState('')
  const [vehicleTitle, setVehicleTitle] = useState('')

  const [form, setForm] = useState({
    title: '', make: '', model: '', year: '', price: '',
    mileage: '', color: '', description: '', fuelType: 'PETROL',
    transmission: 'AUTOMATIC', bodyType: 'SEDAN', condition: 'USED',
    location: 'IJEBU_ODE', isFeatured: false,
  })

  const set = (key: string, value: string | boolean) => setForm(f => ({...f, [key]: value}))

  // Load vehicle data
  useEffect(() => {
    if (!token || !id) return
    const load = async () => {
      try {
        // Use includeHidden=true so hidden vehicles can also be edited
        const res = await fetch(`${API}/api/vehicles?includeHidden=true&limit=200`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        const vehicle = data.data?.find((v: { id: string }) => v.id === id)
        if (!vehicle) {
          toast.error('Vehicle not found')
          router.push('/admin/dashboard/inventory')
          return
        }

        // Get full vehicle details by slug
        const detailRes = await fetch(`${API}/api/vehicles/${vehicle.slug}`)
        const detail = await detailRes.json()

        setVehicleTitle(detail.title)
        setImages(detail.images || [])
        setFeatures(detail.features || [])
        setForm({
          title: detail.title || '',
          make: detail.make || '',
          model: detail.model || '',
          year: String(detail.year || ''),
          price: String(detail.price ? detail.price / 100 : ''),
          mileage: String(detail.mileage || ''),
          color: detail.color || '',
          description: detail.description || '',
          fuelType: detail.fuelType || 'PETROL',
          transmission: detail.transmission || 'AUTOMATIC',
          bodyType: detail.bodyType || 'SEDAN',
          condition: detail.condition || 'USED',
          location: detail.location || 'IJEBU_ODE',
          isFeatured: detail.isFeatured || false,
        })
      } catch {
        toast.error('Failed to load vehicle')
        router.push('/admin/dashboard/inventory')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [token, id, router])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    if (!token) {
      toast.error('Session expired — please sign out and sign back in')
      return
    }
    setUploading(true)
    for (const file of files) {
      try {
        const fd = new FormData()
        fd.append('file', file)
        const res = await fetch(`${API}/api/uploads/image`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || `Upload failed (${res.status})`)
        setImages(prev => [...prev, data.fileUrl || data.url])
        toast.success('Image uploaded')
      } catch (err) {
        toast.error((err as Error).message)
      }
    }
    setUploading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!token) {
      toast.error('Session expired — please sign out and sign back in')
      return
    }

    if (!form.make || !form.model || !form.year || !form.price || !form.mileage || !form.color || !form.description) {
      toast.error('Please fill in all required fields')
      return
    }

    const priceNum = parseFloat(form.price.replace(/,/g, ''))
    const mileageNum = parseInt(form.mileage.replace(/,/g, ''))
    const yearNum = parseInt(form.year)

    if (isNaN(priceNum) || priceNum <= 0) { toast.error('Enter a valid price'); return }
    if (isNaN(mileageNum) || mileageNum < 0) { toast.error('Enter a valid mileage'); return }

    const title = form.title || `${form.year} ${form.make} ${form.model}`

    const body = {
      title,
      make: form.make,
      model: form.model,
      year: yearNum,
      price: Math.round(priceNum * 100),
      mileage: mileageNum,
      color: form.color,
      description: form.description,
      fuelType: form.fuelType,
      transmission: form.transmission,
      bodyType: form.bodyType,
      condition: form.condition,
      location: form.location,
      isFeatured: form.isFeatured,
      features,
      images,
      gallery360: [],
    }

    setSaving(true)
    try {
      const res = await fetch(`${API}/api/vehicles/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.message || `Error ${res.status}`)

      toast.success(`${data.title} updated!`)
      router.push('/admin/dashboard/inventory')
    } catch (err) {
      toast.error((err as Error).message || 'Failed to update vehicle')
    } finally {
      setSaving(false)
    }
  }

  const models = form.make ? (MODELS[form.make] || []) : []

  const selectClass = 'w-full border border-gray-300 rounded-sm px-3 py-2.5 text-sm text-charcoal bg-white focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold'
  const inputClass = 'w-full border border-gray-300 rounded-sm px-3 py-2.5 text-sm text-charcoal placeholder-gray-400 focus:border-gold focus:outline-none focus:ring-1 focus:ring-gold'

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-gold/30 border-t-gold rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-400 text-sm">Loading vehicle…</p>
        </div>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mb-4">
          <span className="text-2xl">🔒</span>
        </div>
        <h2 className="font-heading text-lg text-navy mb-2">Session Expired</h2>
        <p className="text-gray-400 text-sm mb-4">Please sign out and sign back in to continue.</p>
        <Link href="/admin/login" className="btn-primary text-sm">Sign In Again</Link>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/dashboard/inventory" className="text-gray-400 hover:text-navy">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="font-heading text-2xl text-navy">Edit Vehicle</h1>
          <p className="text-sm text-gray-400">{vehicleTitle}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Basic Info */}
        <div className="bg-white rounded-card shadow-card p-6">
          <h2 className="font-heading text-base text-navy mb-5 pb-3 border-b border-gray-100">Basic Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="form-label">Listing Title</label>
              <input type="text" value={form.title} onChange={e => set('title', e.target.value)}
                className={inputClass} placeholder="e.g. 2022 Toyota Camry XSE" />
            </div>
            <div>
              <label className="form-label">Make <span className="text-red-500">*</span></label>
              <select value={form.make} onChange={e => { set('make', e.target.value); set('model', '') }} className={selectClass} required>
                <option value="">Select make</option>
                {MAKES.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Model <span className="text-red-500">*</span></label>
              <select value={form.model} onChange={e => set('model', e.target.value)} className={selectClass} required>
                <option value="">Select model</option>
                {models.map(m => <option key={m} value={m}>{m}</option>)}
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="form-label">Year <span className="text-red-500">*</span></label>
              <select value={form.year} onChange={e => set('year', e.target.value)} className={selectClass} required>
                <option value="">Select year</option>
                {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Price (₦) <span className="text-red-500">*</span></label>
              <input type="text" value={form.price} onChange={e => set('price', e.target.value)}
                className={inputClass} placeholder="e.g. 8500000" required />
            </div>
            <div>
              <label className="form-label">Mileage (km) <span className="text-red-500">*</span></label>
              <input type="text" value={form.mileage} onChange={e => set('mileage', e.target.value)}
                className={inputClass} placeholder="e.g. 45000" required />
            </div>
            <div>
              <label className="form-label">Colour <span className="text-red-500">*</span></label>
              <input type="text" value={form.color} onChange={e => set('color', e.target.value)}
                className={inputClass} placeholder="e.g. Jet Black" required />
            </div>
          </div>
        </div>

        {/* Specs */}
        <div className="bg-white rounded-card shadow-card p-6">
          <h2 className="font-heading text-base text-navy mb-5 pb-3 border-b border-gray-100">Specifications</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              {label:'Fuel Type', key:'fuelType', opts:[['PETROL','Petrol'],['DIESEL','Diesel'],['HYBRID','Hybrid'],['ELECTRIC','Electric']]},
              {label:'Transmission', key:'transmission', opts:[['AUTOMATIC','Automatic'],['MANUAL','Manual']]},
              {label:'Body Type', key:'bodyType', opts:[['SEDAN','Sedan'],['SUV','SUV'],['COUPE','Coupé'],['CONVERTIBLE','Convertible'],['WAGON','Wagon']]},
              {label:'Condition', key:'condition', opts:[['NEW','Brand New'],['USED','Used'],['CERTIFIED_PRE_OWNED','Certified Pre-Owned']]},
              {label:'Location', key:'location', opts:[['IJEBU_ODE','Ijebu-Ode, Ogun State']]},
            ].map(({label,key,opts}) => (
              <div key={key}>
                <label className="form-label">{label}</label>
                <select value={form[key as keyof typeof form] as string} onChange={e => set(key, e.target.value)} className={selectClass}>
                  {opts.map(([v,l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3">
            <input type="checkbox" id="featured" checked={form.isFeatured}
              onChange={e => set('isFeatured', e.target.checked)} className="w-4 h-4 accent-gold" />
            <label htmlFor="featured" className="text-sm font-medium text-charcoal cursor-pointer">
              Mark as Featured (shows on homepage)
            </label>
          </div>
        </div>

        {/* Description & Features */}
        <div className="bg-white rounded-card shadow-card p-6">
          <h2 className="font-heading text-base text-navy mb-5 pb-3 border-b border-gray-100">Description & Features</h2>
          <div>
            <label className="form-label">Description <span className="text-red-500">*</span></label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)}
              rows={4} className={inputClass + ' resize-none'} placeholder="Describe the vehicle…" required />
          </div>
          <div className="mt-4">
            <label className="form-label">Key Features</label>
            <div className="flex gap-2 mb-2">
              <input type="text" value={featureInput} onChange={e => setFeatureInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (featureInput.trim()) { setFeatures(f => [...f, featureInput.trim()]); setFeatureInput('') }}}}
                className={inputClass} placeholder="Add a feature and press Enter" />
              <button type="button" onClick={() => { if (featureInput.trim()) { setFeatures(f => [...f, featureInput.trim()]); setFeatureInput('') }}}
                className="px-4 py-2.5 border border-gold text-gold text-sm rounded-sm hover:bg-gold hover:text-navy transition-colors">Add</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {features.map((f, i) => (
                <span key={i} className="flex items-center gap-1.5 bg-navy/5 text-navy text-xs px-3 py-1.5 rounded-full border border-navy/10">
                  {f}
                  <button type="button" onClick={() => setFeatures(prev => prev.filter((_,j) => j !== i))} className="hover:text-red-500">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Images */}
        <div className="bg-white rounded-card shadow-card p-6">
          <h2 className="font-heading text-base text-navy mb-5 pb-3 border-b border-gray-100">Vehicle Images</h2>
          <label className={`flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-card cursor-pointer transition-colors ${uploading ? 'border-gold bg-gold/5' : 'border-gray-200 hover:border-gold hover:bg-gold/5'}`}>
            <Plus className="w-6 h-6 text-gray-400 mb-1" />
            <p className="text-sm text-gray-400">{uploading ? 'Uploading…' : 'Click to add more images'}</p>
            <input type="file" accept="image/*" multiple onChange={handleUpload} className="hidden" disabled={uploading} />
          </label>
          {images.length > 0 && (
            <div className="mt-3 grid grid-cols-4 sm:grid-cols-6 gap-2">
              {images.map((url, i) => (
                <div key={i} className="relative aspect-square rounded overflow-hidden group">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => setImages(prev => prev.filter((_,j) => j !== i))}
                    className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <X className="w-5 h-5 text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="flex gap-3 justify-end">
          <Link href="/admin/dashboard/inventory" className="btn-secondary text-sm">Cancel</Link>
          <button type="submit" disabled={saving} className="btn-primary gap-2 text-sm">
            {saving ? <><span className="w-4 h-4 border-2 border-navy/30 border-t-navy rounded-full animate-spin" />Saving…</> : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}
