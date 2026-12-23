'use strict'

// The state and changes here only refer to public daycare records.
function vacancyChanges(before, after) {
  const keyOf = d => String(d.id || d.name)
  const old = new Map(before.map(d => [keyOf(d), d]))
  const changes = []
  const counts = d => d?.available ? [...d.available] : null
  function add(d, kind, a, b) {
    changes.push({ key: keyOf(d), kind, name: d.name, city: d.city, before: a, after: b })
  }
  for (const d of after) {
    const key = keyOf(d)
    const prior = old.get(key)
    const a = counts(prior), b = counts(d)
    if (!prior) add(d, 'new', null, b)
    else if (((a === null) !== (b === null)) || (a && b && b.some((n, i) => n !== a[i]))) {
      add(d, 'changed', a, b)
    }
    old.delete(key)
  }
  for (const d of old.values()) add(d, 'removed', counts(d), null)
  return changes
}

// Use alongside feed.js, after makeData and before replacing a good snapshot.
function validateVacancySnapshot(before, after) {
  const feed = typeof module !== 'undefined' ? require('./feed.js') : { stamp, validPoint, nationalCoverage }
  if (!Array.isArray(before) || !Array.isArray(after)) throw Error('Invalid snapshot')
  const byId = new Map()
  const validCounts = list => Array.isArray(list) && list.length === 3 &&
    list.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 9999)
  const latest = Date.now() + 3 * 3600000
  for (const d of after) {
    const date = feed.stamp(d.date)
    if (!Number.isSafeInteger(d.id) || d.id <= 0 || byId.has(d.id) || !d.name || !d.city ||
        String(d.year).replace(/[^א-ת]/g, '') !== 'תשפז' ||
        !date || date < Date.UTC(2026,0,1) || date > latest ||
        !validCounts(d.available) || !validCounts(d.total) ||
        d.available.some((x, i) => x > d.total[i]) ||
        !['exact', 'near', 'town', 'unknown'].includes(d.level) ||
        (d.level === 'unknown' ? d.pos !== null : !feed.validPoint(d.pos))) {
      throw Error('Invalid record in national snapshot')
    }
    byId.set(d.id, date)
  }
  feed.nationalCoverage(after)
  const overlap = before.filter(d => byId.has(d.id))
  if (overlap.length < before.length * 0.97) throw Error('Partial national update')
  if (Math.max(...byId.values()) < Math.max(...before.map(d => feed.stamp(d.date))) ||
      overlap.some(d => byId.get(d.id) < feed.stamp(d.date))) throw Error('old')
  return after
}

// Compare civil days in Israel, including daylight-saving transitions.
const ilCalendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' })
function needsDailyCheck(lastSuccess, now = Date.now()) {
  return !Number.isFinite(lastSuccess) || lastSuccess <= 0 || lastSuccess > now ||
    ilCalendar.format(now) !== ilCalendar.format(lastSuccess)
}
function checkDue(lastSuccess, extraChecks, now = Date.now()) {
  return needsDailyCheck(lastSuccess, now) || Boolean(extraChecks && now - lastSuccess >= 4 * 3600000)
}
if (typeof module !== 'undefined') module.exports = { needsDailyCheck, checkDue, vacancyChanges, validateVacancySnapshot }
