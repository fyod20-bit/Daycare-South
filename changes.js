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
  const dateOf = typeof stamp === 'function' ? stamp : require('./feed.js').stamp
  const byId = new Map()
  const ids = new Set()
  const current = before.filter(d => d.available != null)
  const validCounts = list => Array.isArray(list) && list.length === 3 &&
    list.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 9999)
  for (const d of after) {
    const key = String(d.id || d.name)
    if (!d.name || !d.city || ids.has(key)) throw Error('Invalid or duplicate daycare')
    ids.add(key)
    if (d.available === null) continue
    if (!Number.isSafeInteger(d.id) || d.id <= 0 ||
        String(d.year).replace(/[^א-ת]/g, '') !== 'תשפז' || !dateOf(d.date) ||
        !validCounts(d.available) || !validCounts(d.total) ||
        d.available.some((x, i) => x > d.total[i])) throw Error('Invalid record in feed')
    byId.set(String(d.id), d)
  }
  const overlap = current.filter(d => byId.has(String(d.id)))
  if (byId.size < 75 || overlap.length < current.length * 0.95 ||
      ['שדרות', 'אשקלון', 'נתיבות'].some(town =>
        Array.from(byId.values()).filter(d => d.city === town).length < 12)) {
    throw Error('Partial file')
  }
  if (Math.max(...Array.from(byId.values(), d => dateOf(d.date))) < Math.max(...current.map(d => dateOf(d.date))) ||
      overlap.some(d => dateOf(byId.get(String(d.id)).date) < dateOf(d.date))) throw Error('old')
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
