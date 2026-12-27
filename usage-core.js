/** Pure usage folding and publishing prices. No DSH imports, so it is easy to test and keep updated. */

export const PRICING = Object.freeze({
  name: 'DeepSeek V4.1 Flash',
  currency: 'CNY',
  unit: '1M tokens',
  offPeak: Object.freeze({ cacheMiss: 1, cacheHit: 0.02, output: 4 }),
  peak: Object.freeze({ cacheMiss: 2, cacheHit: 0.04, output: 8 }),
})

/** Per-million-token CNY rates for the DeepSeek families seen in DSH. */
const DEEPSEEK_RATES = Object.freeze({
  flash: { offPeak: PRICING.offPeak, peak: PRICING.peak },
  pro: {
    offPeak: Object.freeze({ cacheMiss: 4.5, cacheHit: 0.15, output: 13.5 }),
    peak: Object.freeze({ cacheMiss: 9, cacheHit: 0.3, output: 27 }),
  },
})

export function localDayKey(timeMs) {
  const d = new Date(timeMs)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

function minutesOfDay(date) { return date.getHours() * 60 + date.getMinutes() }

/** Weekday peak windows: 09:00–12:00 and 14:00–18:00, local time. */
export function isPeakTime(timeMs) {
  const d = new Date(timeMs)
  if (d.getDay() === 0 || d.getDay() === 6) return false
  const m = minutesOfDay(d)
  return (m >= 540 && m < 720) || (m >= 840 && m < 1080)
}

/** First future boundary at which peak/off-peak changes; good enough for a countdown. */
export function nextPeakChange(timeMs) {
  const active = isPeakTime(timeMs)
  const d = new Date(timeMs)
  for (let offset = 0; offset <= 8; offset += 1) {
    for (const hour of [9, 12, 14, 18]) {
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, hour, 0, 0, 0).getTime()
      if (t > timeMs && isPeakTime(t) !== active) return t
    }
  }
  return null
}

function familyOf(provider, model) {
  const p = String(provider || '').toLowerCase()
  const m = String(model || '').toLowerCase()
  if (!p.includes('deepseek') && !m.includes('deepseek')) return null
  if (m.includes('pro')) return 'pro'
  return 'flash'
}

/** Estimated CNY cost for one completed model call. Other providers are counted but not priced. */
export function stepCostCny(parts, time, provider, model) {
  const family = familyOf(provider, model)
  if (family === null) return 0
  const table = DEEPSEEK_RATES[family]
  const rates = isPeakTime(time) ? table.peak : table.offPeak
  return (parts.inputTokens * rates.cacheMiss + (parts.cacheReadTokens + parts.cacheWriteTokens) * rates.cacheHit + parts.outputTokens * rates.output) / 1000000
}

export function zeroDay(date) {
  return { date, total: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0, calls: 0, costCny: 0 }
}

function finite(value) { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0 }

/** Add one session snapshot (from ctx.sessionQuery.readSession) to a Map<date, day>. */
export function foldSession(snapshot, byDate) {
  const inherited = Number(snapshot && snapshot.inheritedEventCount) || 0
  const events = snapshot && Array.isArray(snapshot.events) ? snapshot.events : []
  const fallbackTime = Number(snapshot && snapshot.session && snapshot.session.createdAt) || 0
  let calls = 0
  for (const event of events) {
    if (!event || typeof event !== 'object') continue
    if (inherited > 0 && Number.isFinite(event.seq) && event.seq < inherited) continue
    const data = event.data && typeof event.data === 'object' ? event.data : null
    const usage = data && data.usage
    if (!usage || typeof usage !== 'object') continue
    let provider = ''
    let model = ''
    if (event.type === 'assistant/message') {
      const source = data.message && data.message.source
      provider = source && source.provider ? String(source.provider) : ''
      model = source && source.model ? String(source.model) : ''
    } else if (event.type === 'compaction/summary') {
      provider = typeof data.provider === 'string' ? data.provider : ''
      model = typeof data.model === 'string' ? data.model : ''
    } else {
      continue
    }
    const inputTokens = finite(usage.inputTokens)
    const cacheReadTokens = finite(usage.cacheReadTokens)
    const cacheWriteTokens = finite(usage.cacheWriteTokens)
    const outputTokens = finite(usage.outputTokens)
    const total = inputTokens + cacheReadTokens + cacheWriteTokens + outputTokens
    if (total <= 0) continue
    const time = Number.isFinite(event.time) && event.time > 0 ? event.time : fallbackTime || Date.now()
    const date = localDayKey(time)
    let day = byDate.get(date)
    if (day === undefined) { day = zeroDay(date); byDate.set(date, day) }
    day.input += inputTokens; day.cacheRead += cacheReadTokens; day.cacheWrite += cacheWriteTokens; day.output += outputTokens
    day.total += total; day.calls += 1
    day.costCny += stepCostCny({ inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens }, time, provider, model)
    calls += 1
  }
  return calls
}

export function roundCny(value) { return Math.round((value + Number.EPSILON) * 1000000) / 1000000 }

export function pricePayload() {
  return {
    name: PRICING.name, currency: PRICING.currency, unit: PRICING.unit,
    offPeak: { ...PRICING.offPeak }, peak: { ...PRICING.peak },
    peakDays: 'weekdays', peakWindows: ['09:00–12:00', '14:00–18:00'],
  }
}
