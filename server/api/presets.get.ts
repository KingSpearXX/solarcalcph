import regions from '~/content/regions.json'
import wireTable from '~/content/wire-table.json'
import safetyRules from '~/content/safety-rules.json'

export default defineEventHandler(() => ({
  regions,
  wireTable,
  safetyRules,
}))
