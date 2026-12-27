window.__ModuleLoader__.load({
  id: '@local/dsh-usage-calendar',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React
    const NS = 'usage-calendar'
    const MODE_KEY = 'dsh.usageCalendar.mode'
    const DAYS_KEY = 'dsh.usageCalendar.days'
    const COLLAPSE_KEY = 'dsh.usageCalendar.collapsed'
    const UNIT_KEY = 'dsh.usageCalendar.unit'
    const TOKEN_UNITS = ['B', 'M', 'exact']
    function readTokenUnit() { try { const v = localStorage.getItem(UNIT_KEY); return TOKEN_UNITS.includes(v) ? v : 'B' } catch { return 'B' } }
    const DAY_OPTIONS = [7, 14, 21, 30, 45, 60, 90]
    const DAY_COLUMNS = { 7: 7, 14: 7, 21: 7, 30: 15, 45: 15, 60: 20, 90: 18 }
    function readSpanDays() {
      try {
        const stored = Number(localStorage.getItem(DAYS_KEY))
        if (DAY_COLUMNS[stored]) return stored
        return localStorage.getItem(MODE_KEY) === 'week' ? 7 : 60
      } catch { return 60 }
    }
    const USAGE_URL = 'https://platform.deepseek.com/usage'

    const DICT = {
      zh: {
        langTag: 'zh', title: '用量日历', daysLabel: '显示天数', daysUnit: '天', prevPeriod: '前一段', nextPeriod: '后一段', selectedTotal: '所选区间合计',
        prevWeek: '上一周', nextWeek: '下一周', prevMonth: '前 60 天', nextMonth: '后 60 天',
        weekTotal: '7天合计', monthTotal: '60天合计', total: '总量', input: '输入', cache: '缓存', output: '输出', cost: '估算费用',
        loading: '正在统计用量…', loadError: '用量暂不可用，稍后会自动重试', noUsage: '当天未记录用量',
        collapse: '收起用量日历', expand: '展开用量日历', today: '今日', balance: '余额', peak: '峰价', offPeak: '谷价',
        untilPeak: '距峰时', untilOffPeak: '距谷时', toPeak: '转峰时', toOffPeak: '转谷时',
        pricing: '峰谷单价（元 / 百万 tokens）', cacheMiss: '未命中', cacheHitPrice: '缓存命中', outputPrice: '输出',
        balanceUnavailable: '暂不可用', balanceSignedOut: '未登录', openUsage: '查看 DeepSeek 官方用量与充值', switching: '时段切换中…', countdown: '倒计时', scrollHint: '在用量日历上滚动鼠标中键（滚轮）：前后调整日期，每格 1 天，连续滚动可跨多天；点击日期回到今天',
        estimated: '按官方标价估算', schedule: '工作日 09:00–12:00 / 14:00–18:00 为峰时', unitHint: '点击切换总 Token 单位：B / M / 完整数字',
      },
      en: {
        langTag: 'en', title: 'Usage calendar', daysLabel: 'Days to show', daysUnit: 'd', prevPeriod: 'Previous period', nextPeriod: 'Next period', selectedTotal: 'Selected period total',
        prevWeek: 'Previous week', nextWeek: 'Next week', prevMonth: 'Previous 60 days', nextMonth: 'Next 60 days',
        weekTotal: '7-day total', monthTotal: '60-day total', total: 'Total', input: 'Input', cache: 'Cache', output: 'Output', cost: 'Est. cost',
        loading: 'Reading usage…', loadError: 'Usage is unavailable; retrying automatically', noUsage: 'No usage recorded for this day',
        collapse: 'Collapse usage calendar', expand: 'Expand usage calendar', today: 'Today', balance: 'Balance', peak: 'Peak', offPeak: 'Off-peak',
        untilPeak: 'Peak in', untilOffPeak: 'Off-peak in', toPeak: '→ peak', toOffPeak: '→ off-peak',
        pricing: 'Unit price (CNY per 1M tokens)', cacheMiss: 'Miss', cacheHitPrice: 'Cache hit', outputPrice: 'Output',
        balanceUnavailable: 'Unavailable', balanceSignedOut: 'Not signed in', openUsage: 'Open DeepSeek usage and top-up', switching: 'Changing period…', countdown: 'countdown', scrollHint: 'Scroll the mouse wheel over the widget to move by days: one notch equals one day, keep scrolling for several days; click the date to return to today',
        estimated: 'Estimated at list price', schedule: 'Weekdays 09:00–12:00 / 14:00–18:00 are peak', unitHint: 'Click to switch total-token unit: B / M / exact',
      },
    }

    const CSS = [
      'div[class*="_footerActions"]:has([data-usage-calendar]){flex-wrap:wrap;align-items:flex-start;row-gap:2px}',
      '.ucal{box-sizing:border-box;flex:0 0 100%;width:100%;min-width:0;padding:5px 12px 8px;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.25;container-type:inline-size}',
      '@container (min-width:360px){.ucal_title{font-size:13px}.ucal_summary{font-size:12px}.ucal_label{font-size:11.5px}.ucal_select,.ucal_total{font-size:12px}}',
      '.ucal_head{display:flex;align-items:flex-start;justify-content:space-between;gap:6px;margin:0 0 2px}',
      '.ucal_controls{display:flex;align-items:center;flex-wrap:wrap;gap:3px 5px;min-width:0;margin:0 0 2px}',
      '.ucal_total{appearance:none;border:0;background:transparent;padding:0;font-family:inherit;font-size:11px;font-weight:600;color:var(--dsw-alias-label-primary);white-space:nowrap;font-variant-numeric:tabular-nums;cursor:pointer}',
      '.ucal_total:hover{color:var(--dsw-alias-state-business-primary);text-decoration:underline;text-underline-offset:2px}',
      '.ucal_total:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px;border-radius:3px}',
      '.ucal_total::before{content:"·";margin-right:5px;color:var(--dsw-alias-label-tertiary);font-weight:400}',
      '.ucal_title{font-size:12px;font-weight:600;letter-spacing:.01em;white-space:nowrap}',
      '.ucal_phase{font-variant-numeric:tabular-nums}',
      '.ucal_phase_name{font-size:16px;font-weight:700;line-height:1.2;letter-spacing:.02em;margin-left:-1px}',
      '.ucal_phase_caption{font-size:10.5px;font-weight:400;line-height:1.2;color:var(--dsw-alias-label-secondary);margin-left:2px}',
      '.ucal_phase_time{font-size:12.5px;font-weight:500;line-height:1.2;color:var(--dsw-alias-label-secondary)}',
      '.ucal_phase[data-peak="true"] .ucal_phase_name{color:var(--dsw-alias-state-error-primary)}',
      '.ucal_phase[data-peak="false"] .ucal_phase_name{color:var(--dsw-alias-state-success-primary)}',
      '.ucal_tools{display:inline-flex;align-items:center;gap:4px;flex:0 0 auto}',
      '.ucal_modes{display:inline-flex;gap:2px;padding:2px;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}',
      '.ucal_mode{appearance:none;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);border-radius:6px;padding:1px 8px;font:inherit;font-size:11px;line-height:1.3;cursor:pointer}',
      '.ucal_mode:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.ucal_mode[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-1);border-color:var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary)}',
      '.ucal_select{appearance:none;-webkit-appearance:none;-moz-appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);border-radius:6px;padding:1px 0;font:inherit;font-size:11px;line-height:1.35;font-weight:400;cursor:pointer;max-width:none;width:auto}',
      '.ucal_select:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.ucal_select:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.ucal_fold{appearance:none;border:0;background:transparent;padding:0;width:24px;height:24px;margin:-3px 0;border-radius:6px;cursor:pointer;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;display:inline-flex;align-items:center;justify-content:center}',
      '.ucal_fold:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.ucal_summary{display:flex;flex-direction:row;align-items:baseline;justify-content:space-between;gap:4px 10px;flex-wrap:wrap;width:100%;margin:2px auto 4px;font-size:11px}',
      '.ucal_kv{display:inline-flex;align-items:baseline;gap:4px;min-width:0;white-space:nowrap}',
      '.ucal_link{color:var(--dsw-alias-label-secondary);text-decoration:none;flex:0 0 auto}',
      '.ucal_link:hover{color:var(--dsw-alias-state-business-primary);text-decoration:underline}',
      '.ucal_v{font-weight:600;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.ucal_tokens{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.ucal_note{color:var(--dsw-alias-label-tertiary);font-size:9px;font-weight:400;white-space:nowrap}',
      '.ucal_peak{display:flex;align-items:center;gap:5px;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.ucal_peak_tag,.ucal_price_tag{display:inline-flex;align-items:center;border-radius:5px;padding:0 5px;font-size:10px;font-weight:600;line-height:16px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.ucal_peak_tag[data-active="true"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 22%,transparent);color:var(--dsw-alias-label-primary)}',
      '.ucal_peak_now{color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}',
      '.ucal_peak_inline{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-size:10px;white-space:nowrap}',
      '.ucal_pricing{width:100%;margin:4px auto 0;padding-top:3px;border-top:1px solid var(--dsw-alias-border-l1);font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.ucal_price_title{font-size:9px;color:var(--dsw-alias-label-tertiary);margin-bottom:2px}',
      '.ucal_price_row{display:flex;align-items:baseline;gap:5px;flex-wrap:wrap;line-height:1.5}',
      '.ucal_price_row[data-active="true"] .ucal_price_tag{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 22%,transparent);color:var(--dsw-alias-label-primary)}',
      '.ucal_price_row[data-active="true"] .ucal_price_nums{color:var(--dsw-alias-label-primary)}',
      '.ucal_price_nums{font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.ucal_schedule{width:100%;margin:3px auto 0;color:var(--dsw-alias-label-tertiary);font-size:9px}',
      '.ucal_nav{display:flex;align-items:center;justify-content:center;gap:4px;margin:0 auto 2px;width:100%;user-select:none}',
      '.ucal_label{flex:1;min-width:0;text-align:center;color:var(--dsw-alias-label-secondary);font-size:10.5px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.ucal_weekdays,.ucal_grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;width:100%;margin:0 auto}',
      '.ucal_grid_month{grid-template-columns:repeat(12,minmax(0,1fr))}',
      '.ucal_weekday{text-align:center;color:var(--dsw-alias-label-tertiary);font-size:9px;line-height:13px}',
      '.ucal_grid{margin-top:1px}',
      '.ucal_cell{position:relative;box-sizing:border-box;display:flex;align-items:center;justify-content:center;aspect-ratio:1/1;min-width:0;border:1px solid transparent;border-radius:3px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:inherit;line-height:1;font-variant-numeric:tabular-nums;user-select:none}',
      '.ucal_cell[data-level="1"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 12%,transparent)}',
      '.ucal_cell[data-level="2"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 24%,transparent)}',
      '.ucal_cell[data-level="3"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 38%,transparent)}',
      '.ucal_cell[data-level="1"],.ucal_cell[data-level="2"],.ucal_cell[data-level="3"]{color:var(--dsw-alias-label-primary)}',
      '.ucal_cell[data-level="4"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,#07181d);color:#fff;font-weight:700}',
      '.ucal_cell[data-today="true"]{border-color:var(--dsw-alias-label-primary);border-width:.5px;box-shadow:none}',
      '.ucal_cell:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:1px}',
      '.ucal_status{width:100%;margin:2px auto 0;min-height:0;color:var(--dsw-alias-label-tertiary);font-size:9px}',
      '.ucal_status[data-error="true"]{color:var(--dsw-alias-state-error-primary)}',
    ].join('\n')

    const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const WEEKDAYS = { zh: ['日', '一', '二', '三', '四', '五', '六'], en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] }

    function startOfDay(value) { return new Date(value.getFullYear(), value.getMonth(), value.getDate()) }
    function addDays(value, count) { return new Date(value.getFullYear(), value.getMonth(), value.getDate() + count) }
    function pad2(value) { return String(value).padStart(2, '0') }
    function dateKey(date) { return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) }

    function monthDay(date, isZh) {
      return isZh ? (date.getMonth() + 1) + '月' + date.getDate() + '日' : EN_MONTHS[date.getMonth()] + ' ' + date.getDate()
    }
    function rangeLabel(start, end, isZh) {
      const a = monthDay(start, isZh), b = monthDay(end, isZh)
      if (start.getFullYear() !== end.getFullYear()) return a + ', ' + start.getFullYear() + ' – ' + b + ', ' + end.getFullYear()
      if (start.getMonth() === end.getMonth()) return isZh ? (start.getMonth() + 1) + '月' + start.getDate() + '–' + end.getDate() + '日' : a + '–' + end.getDate()
      return a + ' – ' + b
    }
    function chooseColumns(span) {
      // Stable presets: changing the sidebar width scales the squares; it never reflows the layout.
      return DAY_COLUMNS[span] || 20
    }

    function buildView(anchor, span, isZh, width) {
      const today = startOfDay(new Date())
      const end = startOfDay(anchor)
      const cols = chooseColumns(span)
      const start = addDays(end, -(span - 1))
      const cells = []
      for (let i = 0; i < span; i++) {
        const d = addDays(start, i)
        const key = dateKey(d)
        cells.push({ key, day: d.getDate(), today: key === dateKey(today), weekday: WEEKDAYS[isZh ? 'zh' : 'en'][d.getDay()] })
      }
      return { cells, cols, label: rangeLabel(start, end, isZh), canNext: end.getTime() < today.getTime(), weekdayLabels: span === 7 ? cells.map((c) => c.weekday) : null }
    }

    function levelFor(value, max) {
      if (!(value > 0) || !(max > 0)) return 0
      return Math.min(4, Math.max(1, Math.ceil(Math.sqrt(value / max) * 4)))
    }
    function formatTokens(value) {
      if (value >= 1000000000) return (value / 1000000000).toFixed(2) + 'B'
      if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M'
      if (value >= 1000) return (value / 1000).toFixed(1) + 'K'
      return String(Math.round(value))
    }
    function exactTokens(value) { return Math.round(value).toLocaleString('en-US') }
    function totalTokensText(value, unit) {
      const n = Math.max(0, Number(value) || 0)
      if (unit === 'exact') return exactTokens(n) + ' tokens'
      if (unit === 'M') return (n / 1000000).toFixed(1) + 'M tokens'
      return (n / 1000000000).toFixed(2) + 'B tokens'
    }
    function formatMoney(value) { const n = Number(value) || 0; return n >= 0.1 ? n.toFixed(2) : n.toFixed(3) }
    function formatClock(timeMs) { const d = new Date(timeMs); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) }
    function formatRemaining(timeMs, isZh) {
      const minutes = Math.max(0, Math.ceil(timeMs / 60000))
      const hours = Math.floor(minutes / 60), rest = minutes % 60
      if (isZh) return hours > 0 ? hours + '小时' + (rest ? rest + '分' : '') : rest + '分'
      return hours > 0 ? hours + 'h ' + (rest ? rest + 'm' : '') : rest + 'm'
    }
    function formatCountdown(timeMs) {
      const seconds = Math.max(0, Math.floor(timeMs / 1000))
      return pad2(Math.floor(seconds / 3600)) + ':' + pad2(Math.floor((seconds % 3600) / 60)) + ':' + pad2(seconds % 60)
    }
    function moneySymbol(currency) { return currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : '' }

    function tooltipFor(day, date, t) {
      if (day === undefined) return date + '\n' + t('noUsage')
      const lines = [day.date, t('total') + ': ' + exactTokens(day.total) + ' tokens']
      lines.push(t('input') + ': ' + exactTokens(day.input) + ' · ' + t('cache') + ': ' + exactTokens(day.cacheRead + day.cacheWrite) + ' · ' + t('output') + ': ' + exactTokens(day.output))
      if (day.costCny > 0) lines.push(t('estimated') + ': ¥' + day.costCny.toFixed(4))
      return lines.join('\n')
    }

    function UsageCalendar({ wide, t }) {
      const [spanDays, setSpanDays] = useState(readSpanDays)
      const [anchor, setAnchor] = useState(() => Date.now())
      const [contentWidth, setContentWidth] = useState(0)
      const [tokenUnit, setTokenUnit] = useState(readTokenUnit)
      const rootRef = useRef(null)
      const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1' } catch { return false } })
      const [state, setState] = useState({ status: 'loading', payload: null, error: '' })
      const [clock, setClock] = useState(() => Date.now())
      const [reloadTick, setReloadTick] = useState(0)
      const tr = typeof t === 'function' ? t : (key) => DICT.zh[key] || key

      useEffect(() => {
        let cancelled = false
        let inflight = false
        async function load() {
          if (inflight) return
          inflight = true
          try {
            const response = await fetch('/api/dsh-usage-calendar/stats', { cache: 'no-store' })
            if (!response.ok) throw new Error('HTTP ' + response.status)
            const payload = await response.json()
            if (cancelled) return
            if (payload && payload.ok === true && Array.isArray(payload.days)) {
              setState({ status: 'ready', payload, error: '' })
            } else {
              setState((previous) => previous.status === 'ready' ? { ...previous, error: 'unavailable' } : { status: 'error', payload: null, error: 'unavailable' })
            }
          } catch (error) {
            if (!cancelled) setState((previous) => previous.status === 'ready' ? { ...previous, error: String(error) } : { status: 'error', payload: null, error: String(error) })
          } finally { inflight = false }
        }
        void load()
        const timer = window.setInterval(() => { void load() }, 60000)
        const clockTimer = window.setInterval(() => { setClock(Date.now()) }, 1000)
        const onVisibility = () => { if (document.visibilityState === 'visible') { void load(); setClock(Date.now()) } }
        document.addEventListener('visibilitychange', onVisibility)
        return () => { cancelled = true; window.clearInterval(timer); window.clearInterval(clockTimer); document.removeEventListener('visibilitychange', onVisibility) }
      }, [reloadTick])

      useEffect(() => {
        const at = state.payload?.peak?.nextChangeAt
        if (!at) return
        const delay = at - Date.now() + 500
        if (delay <= 0 || delay > 7 * 24 * 60 * 60 * 1000) return
        const timer = window.setTimeout(() => { setReloadTick((tick) => tick + 1) }, delay)
        return () => window.clearTimeout(timer)
      }, [state.payload?.peak?.nextChangeAt])

      useEffect(() => {
        const node = rootRef.current
        if (!wide || node === null || typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver((entries) => {
          const width = entries[0] && entries[0].contentRect ? entries[0].contentRect.width : 0
          setContentWidth((previous) => Math.abs(previous - width) > 0.5 ? width : previous)
        })
        observer.observe(node)
        setContentWidth(node.clientWidth - 24)
        return () => observer.disconnect()
      }, [wide])

      useEffect(() => {
        const node = rootRef.current
        if (!wide || collapsed || node === null) return
        let accumulated = 0
        let lastAt = 0
        const onWheel = (event) => {
          if (event.ctrlKey) return
          event.preventDefault()
          event.stopPropagation()
          const now = performance.now()
          if (now - lastAt > 350) accumulated = 0
          lastAt = now
          const px = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? 400 : 1
          accumulated += (Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX) * px
          const steps = Math.trunc(accumulated / 100)
          if (steps === 0) return
          accumulated -= steps * 100
          shiftDays(steps)
        }
        node.addEventListener('wheel', onWheel, { passive: false, capture: true })
        return () => node.removeEventListener('wheel', onWheel, true)
      }, [wide, collapsed, spanDays])

      const isZh = tr('langTag') === 'zh'
      const view = useMemo(() => buildView(new Date(anchor), spanDays, isZh, contentWidth), [anchor, spanDays, isZh, contentWidth])
      const days = state.payload?.days || []
      const byDate = useMemo(() => new Map(days.map((day) => [day.date, day])), [days])
      const values = view.cells.map((cell) => byDate.get(cell.key)?.total || 0)
      const maxValue = values.reduce((largest, value) => Math.max(largest, value), 0)
      const periodTotal = values.reduce((sum, value) => sum + value, 0)
      const payload = state.payload
      const balance = payload?.balance
      const today = payload?.today
      const peak = payload?.peak
      const peakNextAt = peak?.nextChangeAt
      const boundaryPassed = Boolean(peakNextAt && clock >= peakNextAt)
      const isPeak = boundaryPassed ? !Boolean(peak?.active) : Boolean(peak?.active)
      const remaining = peakNextAt ? Math.max(0, peakNextAt - clock) : 0
      const phaseCountdown = boundaryPassed ? tr('switching') : formatCountdown(remaining)
      const phaseLabel = peak ? tr(isPeak ? 'peak' : 'offPeak') + tr('countdown') + ' ' + phaseCountdown : tr('title')

      if (!wide) return null
      function cycleUnit() {
        setTokenUnit((previous) => {
          const next = TOKEN_UNITS[(TOKEN_UNITS.indexOf(previous) + 1) % TOKEN_UNITS.length]
          try { localStorage.setItem(UNIT_KEY, next) } catch { /* storage can be unavailable */ }
          return next
        })
      }
      function selectDays(next) {
        if (next === spanDays) return
        setSpanDays(next)
        setCollapsed(false)
        try { localStorage.setItem(DAYS_KEY, String(next)); localStorage.setItem(COLLAPSE_KEY, '0') } catch { /* storage can be unavailable */ }
      }
      function toggleCollapsed() {
        setCollapsed((previous) => {
          const next = !previous
          try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0') } catch { /* storage can be unavailable */ }
          return next
        })
      }
      function shiftDays(days) {
        setAnchor((previous) => {
          const now = startOfDay(new Date()).getTime()
          let next = addDays(startOfDay(new Date(previous)), days).getTime()
          if (next > now) next = now
          return next
        })
      }

      const cells = view.cells.map((cell) => {
        const day = byDate.get(cell.key)
        const total = day?.total || 0
        const tip = tooltipFor(day, cell.key, tr)
        return h('div', {
          key: cell.key, className: 'ucal_cell', 'data-level': String(levelFor(total, maxValue)),
          'data-today': cell.today ? 'true' : undefined, title: tip, role: 'gridcell', tabIndex: 0,
          'aria-label': tip.replace(/\n/g, '，'),
        }, String(cell.day))
      })

      const balanceStatus = balance?.status
      const balanceText = balanceStatus === 'ready'
        ? moneySymbol(balance.currency) + Number(balance.total).toFixed(2)
        : balanceStatus === 'signed-out' ? '—' : balanceStatus === 'unavailable' ? '—' : '…'
      const balanceNote = balanceStatus === 'ready' ? '' : balanceStatus === 'signed-out' ? tr('balanceSignedOut') : tr('balanceUnavailable')
      const periodSummary = view.label
      const periodTotalTitle = tr('selectedTotal') + ': ' + exactTokens(periodTotal) + ' tokens'
      const status = state.status !== 'ready'
        ? h('div', { className: 'ucal_status', 'data-error': state.status === 'error' ? 'true' : undefined, role: 'status' }, state.status === 'loading' ? tr('loading') : tr('loadError'))
        : state.error ? h('div', { className: 'ucal_status', 'data-error': 'true', role: 'status' }, tr('loadError')) : null
      const summary = payload && state.status === 'ready' ? h('div', { className: 'ucal_summary' },
        h('span', { className: 'ucal_kv' },
          h('a', { className: 'ucal_link', href: USAGE_URL, target: '_blank', rel: 'noreferrer', title: tr('openUsage') }, tr('balance'), ' ↗'),
          h('span', { className: 'ucal_v', title: balanceStatus === 'ready' ? tr('balance') + ': ' + balanceText : balanceNote }, balanceText),
          balanceNote ? h('span', { className: 'ucal_tokens' }, balanceNote) : null
        ),
        h('span', { className: 'ucal_kv' },
          h('span', { className: 'ucal_link' }, tr('today')),
          h('span', { className: 'ucal_v', title: tr('estimated') }, '¥' + formatMoney(today?.costCny || 0))
        ),
        h('span', { className: 'ucal_tokens' }, formatTokens(today?.total || 0) + ' tokens')
      ) : null
      return h(React.Fragment, null,
        h('style', null, CSS),
        h('section', { className: 'ucal', ref: rootRef, 'data-usage-calendar': 'true', 'aria-label': tr('title') },
          h('div', { className: 'ucal_head' },
            h('span', { className: 'ucal_title ucal_phase', title: peak ? tr(isPeak ? 'untilOffPeak' : 'untilPeak') + ' · ' + tr('schedule') : tr('schedule'), 'data-peak': isPeak ? 'true' : 'false' }, peak ? h(React.Fragment, null, h('span', { className: 'ucal_phase_name', 'data-peak': isPeak ? 'true' : 'false' }, tr(isPeak ? 'peak' : 'offPeak')), h('span', { className: 'ucal_phase_caption' }, tr('countdown')), ' ', h('span', { className: 'ucal_phase_time' }, phaseCountdown)) : phaseLabel),
            h('span', { className: 'ucal_tools' },
              h('button', { type: 'button', className: 'ucal_fold', onClick: toggleCollapsed, 'aria-expanded': !collapsed, 'aria-label': collapsed ? tr('expand') : tr('collapse'), title: collapsed ? tr('expand') : tr('collapse') }, collapsed ? '▸' : '▾')
            )
          ),
          h('div', { className: 'ucal_controls' },
            h('select', { className: 'ucal_select', value: String(spanDays), 'aria-label': tr('daysLabel'), title: tr('daysLabel'), onChange: (event) => selectDays(Number(event.target.value)) },
              DAY_OPTIONS.map((option) => h('option', { key: option, value: String(option) }, option + tr('daysUnit')))
            ),
            state.status === 'ready' ? h('button', { type: 'button', className: 'ucal_total', onClick: cycleUnit, title: tr('unitHint') + ' · ' + periodTotalTitle, 'aria-label': totalTokensText(periodTotal, tokenUnit) + ' · ' + tr('unitHint') }, totalTokensText(periodTotal, tokenUnit)) : null
          ),
          collapsed ? null : h(React.Fragment, null,
            summary,
            h('div', { className: 'ucal_nav', title: tr('scrollHint'), onClick: () => setAnchor(Date.now()) },
              h('span', { className: 'ucal_label', 'aria-live': 'polite', tabIndex: 0, title: tr('scrollHint') + ' · ' + periodTotalTitle, onKeyDown: (event) => { if (event.key === 'ArrowLeft') { event.preventDefault(); shiftDays(-1) } else if (event.key === 'ArrowRight') { event.preventDefault(); shiftDays(1) } else if (event.key === 'Home') { event.preventDefault(); setAnchor(Date.now()) } } }, periodSummary)
            ),
            view.weekdayLabels ? h('div', { className: 'ucal_weekdays', 'aria-hidden': 'true' }, view.weekdayLabels.map((label, index) => h('div', { key: index, className: 'ucal_weekday' }, label))) : null,
            h('div', { className: 'ucal_grid', style: { gridTemplateColumns: 'repeat(' + view.cols + ',minmax(0,1fr))', fontSize: Math.max(8, Math.min(12, Math.round((contentWidth > 0 ? (contentWidth - (view.cols - 1) * 2) / view.cols : 10) * 0.55))) + 'px' }, role: 'grid', 'aria-label': tr('title') }, cells),
            status
          )
        )
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'usage-calendar: dictionaries')
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action', id: 'usage-calendar', order: -5, locale: NS,
        }, UsageCalendar))
      },
    }
  },
})
