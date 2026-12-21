'use strict'

/* Daily archive for 2026–27, shared by the static app and the automated publisher.
   Only source dates, ministry daycare IDs and three vacancy counts are stored.
   Zero = full, null = no class reported. Missing observations are never filled in. */
;(function () {
  const storageKey = 'maon-karov-27:source-trends'
  const limit = 90
  const ages = ['תינוקות', 'פעוטות', 'בוגרים']
  const empty = () => ({ v: 1, days: {} })
  const validCount = n => Number.isSafeInteger(n) && n >= 0 && n <= 9999
  const validId = id => /^[1-9]\d{0,9}$/.test(String(id))
  const object = x => x && typeof x === 'object' && !Array.isArray(x)

  function realDate(s) {
    if (!/^202[67]-\d\d-\d\d$/.test(s)) return false
    const time = Date.parse(s + 'T00:00:00Z')
    return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === s
  }

  function sourceDay(value) {
    const m = /^(\d{1,2})[./](\d{1,2})[./](202[67])$/.exec(value)
    if (!m) return ''
    const iso = m[3] + '-' + m[2].padStart(2,'0') + '-' + m[1].padStart(2,'0')
    return realDate(iso) ? iso : ''
  }

  function validArchive(data) {
    if (!object(data) || data.v !== 1 || !object(data.days)) return false
    const entries = Object.entries(data.days)
    return entries.length <= limit && entries.every(([day, rows]) =>
      realDate(day) && object(rows) && Object.keys(rows).length > 0 &&
      Object.entries(rows).every(([id, arr]) => validId(id) && Array.isArray(arr) &&
        arr.length === 3 && arr.every(n => n === null || validCount(n))))
  }

  function merge(earlier, later) {
    const result = empty()
    const dates = [...new Set([...Object.keys(earlier.days), ...Object.keys(later.days)])]
    for (const day of dates.sort().slice(-limit)) {
      result.days[day] = { ...earlier.days[day], ...later.days[day] }
    }
    return result
  }

  // The caller validates the feed before passing it in. Reject malformed snapshots
  // as a unit, including a malformed prior archive, instead of silently overwriting it.
  function extend(history, centers) {
    if (!validArchive(history)) throw Error('Invalid history archive')
    const pending = empty()
    for (const d of centers) {
      if (d.available == null) continue
      const date = sourceDay(d.date)
      if (!date || !Number.isSafeInteger(d.id) || !validId(d.id) ||
          String(d.year).replace(/[^א-ת]/g, '') !== 'תשפז' ||
          !Array.isArray(d.available) || d.available.length !== 3 ||
          !Array.isArray(d.total) || d.total.length !== 3 ||
          !d.total.every(validCount) ||
          !d.available.every((n, i) => validCount(n) && n <= d.total[i])) {
        throw Error('Invalid source observation')
      }
      const rows = pending.days[date] ||= {}
      if (rows[d.id]) throw Error('Duplicate source observation')
      rows[d.id] = d.available.map((n, i) => d.total[i] === 0 ? null : n)
    }
    return merge(history, pending)
  }

  function readLocal() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey))
      if (validArchive(stored)) return stored
    } catch {}
    return empty()
  }

  let published = empty()
  let local = readLocal()
  let combined = local

  function hydrate(data) {
    if (!validArchive(data)) return false
    published = data
    combined = merge(local, published)
    return true
  }

  function observe(centers) {
    try {
      const pending = extend(empty(), centers)
      local = merge(local, pending)
      combined = merge(combined, pending)
      try {
        localStorage.setItem(storageKey, JSON.stringify(local))
      } catch {}
      return true
    } catch {
      return false
    }
  }

  function clear() {
    local = empty()
    combined = published
    try { localStorage.removeItem(storageKey) } catch {}
  }

  const israelDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem' })

  // Only compare this center's two latest reports, including today in the
  // 14 calendar days. An older cached card must never display a newer gain.
  function increase(d, age = -1, now = Date.now()) {
    if (!validId(d?.id) || !Array.isArray(d.available) || d.available.length !== 3 ||
        ![-1, 0, 1, 2].includes(age)) return null
    const days = combined.days
    const [from, to] = Object.keys(days).filter(day => days[day][d.id]).sort().slice(-2)
    if (!to || to !== sourceDay(d.date)) return null
    const today = israelDay.format(now)
    if (to > today || Date.parse(today) - Date.parse(from) >= 14 * 86400000) return null
    const before = days[from][d.id]
    const after = days[to][d.id]
    let n = null
    for (let i = 0; i < 3; i++) {
      if (age !== -1 && age !== i) continue
      if (before[i] === null || after[i] === null) continue
      if (after[i] !== d.available[i]) return null
      n = (n ?? 0) + Math.max(0, after[i] - before[i])
    }
    return n === null ? null : { n, from, to }
  }

  // Compare like-for-like groups only. If a class or center is missing on one
  // date, its absence must not be interpreted as a fall to zero vacancies.
  function summarize(history, ids) {
    const wanted = [...new Set(ids.map(String))].filter(validId).sort()
    const rows = []
    for (const date of Object.keys(history.days).sort()) {
      const day = history.days[date]
      const present = wanted.filter(id => day[id])
      if (!present.length) continue
      const totals = [null, null, null]
      const cohort = [[], [], []]
      for (const id of present) {
        day[id].forEach((n, i) => {
          if (n === null) return
          totals[i] = (totals[i] || 0) + n
          cohort[i].push(id)
        })
      }
      rows.push({ date, totals, count: present.length, cohort: cohort.map(list => list.join(',')) })
    }
    return rows
  }

  const displayDay = iso => iso.split('-').reverse().join('.')
  const shortDay = iso => displayDay(iso).slice(0,5)
  const number = n => n == null ? '—' : n.toLocaleString('he-IL')
  const dateLabel = iso => '<bdi dir="ltr">' + displayDay(iso) + '</bdi>'
  const icon = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v17h18M7 15l4-6 4 3 5-7M16 5h4v4"/></svg>'

  function changes(rows, i) {
    const [previous, last] = rows.slice(-2)
    if (last.totals[i] === null) return 'אין כיתה מדווחת'
    if (previous.cohort[i] !== last.cohort[i]) return 'הרכב הכיתות השתנה'
    const delta = last.totals[i] - previous.totals[i]
    if (delta === 0) return 'ללא שינוי'
    return '<bdi class="tr-delta ' + (delta > 0 ? 'tr-up' : 'tr-down') + '" dir="ltr">' +
      (delta > 0 ? '+' : '−') + number(Math.abs(delta)) + '</bdi> מהדיווח הקודם'
  }

  function plot(rows, i) {
    const recent = rows.slice(-7)
    const peak = Math.max(1, ...recent.map(r => r.totals[i] || 0))
    const bars = recent.map((r, j) => {
      const v = r.totals[i]
      const percent = Math.round(100 * (v || 0) / peak)
      const cls = v === null ? 'tr-missing' : v === 0 ? 'tr-zero' : j === recent.length - 1 ? 'tr-now' : ''
      return '<div class="tr-col ' + cls + '"><b>' + number(v) + '</b><div class="tr-track"><i style="height:' +
        percent + '%"></i></div><span>' + shortDay(r.date) + '</span></div>'
    }).join('')
    return '<div class="tr-plot"><div class="tr-note">' + changes(rows, i) +
      '</div><div dir="ltr" aria-hidden="true" class="tr-bars">' + bars + '</div></div>'
  }

  function table(rows, individual) {
    const labels = ages.map(x => '<th scope="col">' + x + '</th>').join('')
    return '<details class="tr-table"><summary>כל הדיווחים (' + rows.length +
      ')</summary><div tabindex="0" role="region" aria-label="טבלת מקומות פנויים לפי תאריך"><table><thead><tr><th scope="col">תאריך</th>' +
      labels + (individual ? '' : '<th scope="col">מעונות</th>') + '</tr></thead><tbody>' +
      rows.slice().reverse().map(r => '<tr><th scope="row">' + dateLabel(r.date) + '</th>' +
        r.totals.map(v => '<td>' + number(v) + '</td>').join('') +
        (individual ? '' : '<td>' + r.count + '</td>') + '</tr>').join('') + '</tbody></table></div></details>'
  }

  function render(rows, age, scope) {
    const individual = scope === 'center'
    const title = individual ? 'היסטוריית זמינות' : scope === 'saved' ? 'מקומות פנויים במועדפים' : 'מקומות פנויים באזור'
    const start = '<section dir="rtl" class="trends"><h3>' + icon + title + '</h3>'
    const last = rows[rows.length - 1]
    if (!last) return individual ? '' : start + '<p>עדיין אין דיווחי זמינות להצגה.</p></section>'
    const first = rows.length === 1
    if (individual && first) return start + '<p>דיווח ראשון מ־' + dateLabel(last.date) +
      '. הגרף יופיע כשיתפרסם דיווח מתאריך נוסף.</p></section>'
    const active = [0,1,2].includes(age) ? age : Math.max(0,last.totals.findIndex(v => v !== null))
    const label = individual ? 'מקומות פנויים' : last.count === 1 ? 'מעון מדווח אחד' : last.count + ' מעונות מדווחים'
    const overview = '<p>' + label + ' · ' + dateLabel(last.date) + '</p>'
    const tiles = ages.map((name, i) => {
      const text = '<span>' + name + '</span><strong>' + number(last.totals[i]) + '</strong>'
      return first ? '<div class="tr-age"' + (age === i ? ' data-active="true"' : '') + '>' + text + '</div>' :
        '<button class="tr-age" type="button" data-trend-age="' + i + '" aria-pressed="' + (i === active) + '">' + text + '</button>'
    }).join('')
    const tabs = '<div class="tr-ages"' + (first ? '' : ' role="group" aria-label="בחירת גיל בגרף"') + '>' + tiles + '</div>'
    const body = first ? '<p>הדיווח הראשון נשמר. הגרף יופיע עם פרסום נתונים מתאריך נוסף.</p>' :
      '<div aria-live="polite">' + ages.map((_, i) => '<div data-trend-plot="' + i + '"' +
        (i === active ? '' : ' hidden') + '>' + plot(rows, i) + '</div>').join('') +
        '</div><p class="tr-axis">לפי סדר הפרסום · קו מפריד מציין שאין כיתה מדווחת</p>' + table(rows,individual)
    return start + overview + tabs + body + '</section>'
  }

  function card(d, age = -1) {
    if (!d || !validId(d.id)) return ''
    return render(summarize(combined, [d.id]), age, 'center')
  }

  function overview(centers, age = -1, favoriteKeys = []) {
    const favorites = new Set(Array.from(favoriteKeys || [], String))
    const selected = centers.filter(d => !favorites.size || favorites.has(String(d.id || d.name)))
    return render(summarize(combined, selected.map(d => d.id)), age, favorites.size ? 'saved' : 'region')
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', event => {
      const button = event.target.closest('button[data-trend-age]')
      const section = button?.closest('.trends')
      if (!section) return
      for (const entry of section.querySelectorAll('[data-trend-age]')) {
        entry.setAttribute('aria-pressed', String(entry === button))
      }
      for (const plot of section.querySelectorAll('[data-trend-plot]')) {
        plot.hidden = plot.dataset.trendPlot !== button.dataset.trendAge
      }
    })
  }
  const api = { hydrate, observe, card, overview, increase, clear }
  if (typeof window !== 'undefined') window.Trends = api
  if (typeof module !== 'undefined') module.exports = { ...api, validArchive, extend, summarize }
})()
