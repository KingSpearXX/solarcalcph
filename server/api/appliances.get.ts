import appliances from '~/content/appliances.json'

export default defineEventHandler((event) => {
  const q = getQuery(event)
  const category = q.category as string | undefined
  return (appliances as any[]).filter(a => !category || category === 'all' || a.category === category)
})
