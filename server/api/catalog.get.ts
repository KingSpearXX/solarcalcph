import products from '~/content/products.json'

export default defineEventHandler((event) => {
  const q = getQuery(event)
  const type = (q.type as string | undefined)?.toLowerCase()
  const search = (q.q as string | undefined)?.toLowerCase()
  return (products as any[]).filter(p => {
    if (type && type !== 'all' && p.type !== type) return false
    if (search && !`${p.brand} ${p.model}`.toLowerCase().includes(search)) return false
    return true
  })
})
