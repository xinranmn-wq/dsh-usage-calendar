/** Host half: lightweight usage/price snapshot from DSH session history + the signed-in DeepSeek wallet. */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { localDayKey, foldSession, roundCny, zeroDay, isPeakTime, nextPeakChange } from './usage-core.js'

export const name = 'usage-calendar'
export const inject = ['webServer', 'sessionQuery']

const ROUTE = '/api/dsh-usage-calendar/stats'
const SCAN_TTL_MS = 300000
const SNAPSHOT_CACHE_FILE = new URL('./last-snapshot.json', import.meta.url)
const READ_CONCURRENCY = 4

function sessionIdOf(record) { return record && record.header && record.header.id !== undefined ? record.header.id : record && record.id }

/** Read every session through DSH's stable query service and sum completed model-call usage. */
export async function scanSessions(ctx) {
  const listed = await ctx.sessionQuery.listSessions()
  if (!Array.isArray(listed)) throw new Error('sessionQuery.listSessions did not return an array')
  const byDate = new Map()
  let cursor = 0, sessions = 0, failed = 0, calls = 0
  const issues = []
  const worker = async () => {
    for (;;) {
      const index = cursor; cursor += 1
      if (index >= listed.length) return
      const id = sessionIdOf(listed[index])
      if (id === undefined || id === null || id === '') continue
      try {
        const snapshot = await ctx.sessionQuery.readSession(id)
        sessions += 1
        calls += foldSession(snapshot, byDate)
      } catch (error) {
        failed += 1
        if (issues.length < 3) issues.push(String(error?.message ?? error).slice(0, 300))
        ctx.logger?.warn?.('[usage-calendar] session read failed: ' + String(error?.message ?? error))
      }
    }
  }
  const width = Math.min(READ_CONCURRENCY, Math.max(1, listed.length))
  await Promise.all(Array.from({ length: width }, () => worker()))
  const days = [...byDate.values()].map((day) => ({ ...day, costCny: roundCny(day.costCny) })).sort((a, b) => a.date.localeCompare(b.date))
  return { days, sessions, failed, calls, issues }
}

function walletAmount(wallet) {
  if (!wallet || typeof wallet !== 'object') return NaN
  const amount = Number(wallet.balance)
  return Number.isFinite(amount) ? amount : NaN
}

/** Use the signed-in DSH DeepSeek account balance; no secrets or raw API responses cross to the browser. */
export async function readBalance(ctx) {
  const account = ctx.get?.('deepseekAccount')
  if (!account || typeof account.getBalance !== 'function') return { status: 'unavailable' }
  try {
    const details = await account.getBalance({
      version: '',
      locale: 'zh',
      timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
    })
    if (details === null || details === undefined) return { status: 'signed-out' }
    if (details.status !== 'ready') return { status: 'unavailable' }
    const normal = Array.isArray(details.value) ? details.value : []
    const bonus = Array.isArray(details.bonusWallets) ? details.bonusWallets : []
    const sums = new Map()
    const add = (wallet) => {
      const amount = walletAmount(wallet)
      const currency = typeof wallet?.currency === 'string' ? wallet.currency : ''
      if (!currency || !Number.isFinite(amount)) return
      let row = sums.get(currency)
      if (!row) { row = { currency, total: 0, toppedUp: 0, granted: 0 }; sums.set(currency, row) }
      row.total += amount
    }
    for (const wallet of normal) add(wallet)
    for (const wallet of bonus) add(wallet)
    let chosen = sums.get('CNY')
    if (!chosen) chosen = [...sums.values()][0]
    if (!chosen) return { status: 'unavailable' }
    for (const wallet of normal) if (wallet?.currency === chosen.currency) chosen.toppedUp += walletAmount(wallet) || 0
    for (const wallet of bonus) if (wallet?.currency === chosen.currency) chosen.granted += walletAmount(wallet) || 0
    return { status: 'ready', currency: chosen.currency, total: roundCny(chosen.total), toppedUp: roundCny(chosen.toppedUp), granted: roundCny(chosen.granted) }
  } catch (error) {
    ctx.logger?.warn?.('[usage-calendar] balance lookup failed: ' + String(error?.message ?? error))
    return { status: 'unavailable' }
  }
}

function buildSnapshot(usage, balance, now, startedAt) {
  const todayKey = localDayKey(now)
  const today = usage.days.find((day) => day.date === todayKey) ?? zeroDay(todayKey)
  return {
    ok: true,
    generatedAt: now,
    source: 'sessionQuery',
    days: usage.days,
    today: { date: today.date, total: today.total, calls: today.calls, costCny: roundCny(today.costCny) },
    balance,
    peak: { active: isPeakTime(now), nextChangeAt: nextPeakChange(now) },
    scan: { sessions: usage.sessions, failed: usage.failed, calls: usage.calls, durationMs: Math.max(0, Date.now() - startedAt), issues: usage.issues },
  }
}

/** Register the read-only endpoint used by the sidebar widget. */
export function apply(ctx) {
  let snapshot = null
  let snapshotAt = 0
  let inflight = null
  let lastGoodBalance = null
  let seeded = false

  async function seedSnapshot() {
    if (seeded) return
    seeded = true
    try {
      const stored = JSON.parse(await readFile(SNAPSHOT_CACHE_FILE, 'utf8'))
      if (stored && stored.ok === true && Array.isArray(stored.days)) {
        snapshot = stored
        snapshotAt = 0
      }
    } catch { /* first run */ }
  }

  const refresh = () => {
    if (inflight !== null) return inflight
    const startedAt = Date.now()
    inflight = (async () => {
      const [usage, balance] = await Promise.all([scanSessions(ctx), readBalance(ctx).catch(() => ({ status: 'unavailable' }))])
      const safeBalance = balance.status === 'ready' ? balance : lastGoodBalance && lastGoodBalance.status === 'ready' ? { ...lastGoodBalance, stale: true } : balance
      if (safeBalance.status === 'ready') lastGoodBalance = safeBalance
      const next = buildSnapshot(usage, safeBalance, Date.now(), startedAt)
      snapshot = next
      snapshotAt = Date.now()
      // A small local diagnostic only; it carries the same aggregate data as the widget, never secrets.
      try { await writeFile(SNAPSHOT_CACHE_FILE, JSON.stringify(next), 'utf8') } catch { /* cache is optional */ }
      return next
    })().finally(() => { inflight = null })
    return inflight
  }

  function withCurrentPeak(payload) {
    if (!payload) return payload
    const now = Date.now()
    return { ...payload, peak: { active: isPeakTime(now), nextChangeAt: nextPeakChange(now) } }
  }

  async function getSnapshot() {
    await seedSnapshot()
    if (snapshot !== null) {
      if (Date.now() - snapshotAt < SCAN_TTL_MS) return withCurrentPeak(snapshot)
      // Stale-while-revalidate: show the previous scan immediately and refresh in the background.
      void refresh().catch((error) => ctx.logger?.warn?.('[usage-calendar] refresh failed: ' + String(error?.message ?? error)))
      return withCurrentPeak(snapshot)
    }
    try {
      return await refresh()
    } catch (error) {
      if (snapshot !== null) return withCurrentPeak(snapshot)
      throw error
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE,
    handler: async (req, res) => {
      if (req.method !== 'GET') {
        res.writeHead(405, { allow: 'GET' })
        res.end()
        return
      }
      try {
        const payload = await getSnapshot()
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify(payload))
      } catch (error) {
        ctx.logger?.warn?.('[usage-calendar] usage snapshot failed: ' + String(error?.message ?? error))
        res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ ok: false, error: 'usage-unavailable' }))
      }
    },
  }), 'usage-calendar: read-only usage route')
}
