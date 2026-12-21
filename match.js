'use strict'

// This file is also used from the Node tests. All computations are local and
// depend only on their inputs. The result is a match to stated requirements,
// not a rating, a probability of admission or an assessment of safety.
;(function (root) {
  const groups = ['תינוקות','פעוטות','בוגרים']
  const types = new Map([['religious','דתי'], ['secular','חילוני'], ['mixed','משולב']])
  const clock = x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x)
  const point = x => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite) &&
    Math.abs(x[0]) <= 90 && Math.abs(x[1]) <= 180
  function distanceKm(a,b) {
    if (!point(a) || !point(b)) return null
    const r = Math.PI / 180
    const t = Math.sin((a[0]-b[0])*r/2)**2 +
      Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((a[1]-b[1])*r/2)**2
    return 12742 * Math.asin(Math.min(1, Math.sqrt(t)))
  }

  function hours(facts,record) {
    // Only accept a standalone day range. Prior-year hours, optional extras,
    // after-school programmes and branch caveats must not turn into promises.
    const info = facts?.hours
    const text = String(info?.text || '').replace(/[\u2066-\u2069\u200e\u200f]/g,'').trim()
    const range = info?.by && /^https:\/\//.test(info.url) &&
      /^(\d\d:\d\d)\s*[-–—]\s*(\d\d:\d\d)$/.exec(text)
    const valid = range && clock(range[1]) && clock(range[2]) && range[1] < range[2]
    const fromRecord = clock(record?.opens)
    const untilRecord = clock(record?.closes)
    const opens = fromRecord ? record.opens : valid ? range[1] : null
    const closes = untilRecord ? record.closes : valid ? range[2] : null
    return {opens,closes,fromRecord,untilRecord,conflict:!!(opens && closes && opens >= closes)}
  }

  const dateISO = raw => {
    const m = /^(\d\d?)[./](\d\d?)[./](\d{4})$/.exec(raw)
    return m ? [m[3],m[2].padStart(2,'0'),m[1].padStart(2,'0')].join('-') : ''
  }
  const prettyDate = iso => iso.split('-').reverse().join('.')
  const validDate = iso => /^\d{4}-\d\d-\d\d$/.test(iso) &&
    Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().slice(0,10) === iso
  const countList = values => Array.isArray(values) && values.length === 3 &&
    values.every(n => Number.isSafeInteger(n) && n >= 0)
  const label = n => n === 1 ? 'מקום פנוי אחד' : n === 0 ? 'אין מקום פנוי' : n+' מקומות פנויים'

  function calculate(center,settings,facts,stories,record,increase) {
    const d = center || {}, s = settings || {}, mine = record || {}
    const reasons = []
    const add = (key,name,detail,status,weight=1) => reasons.push({key,name,detail,status,weight})
    const age = Number.isInteger(s.age) && groups[s.age] ? s.age : -1
    const withinYear = !s.entry || (validDate(s.entry) && s.entry >= '2026-09-01' && s.entry < '2027-09-01')
    const source = dateISO(d.date)
    const totals = countList(d.total)
    const reliable = totals && countList(d.available) && validDate(source) &&
      d.available.every((n,i) => n <= d.total[i])
    const noClass = age >= 0 && totals && d.total[age] === 0
    if (age >= 0) {
      const desc = !withinYear ? 'יש לבדוק את שנת הלימודים למועד המבוקש' :
        !totals ? 'אין נתונים על הכיתה' : noClass ? 'אין כיתה מדווחת' :
        'דווחה כיתה בתשפ״ז'
      add('age','קבוצת גיל',groups[age]+' · '+desc,
        !withinYear || !totals ? 'unknown' : noClass ? 'no' : 'yes')
    }
    if (s.availability || s.entry) {
      const free = reliable ? (age < 0 ? d.available.reduce((a,b)=>a+b,0) : d.available[age]) : null
      const report = free == null ? 'אין נתוני זמינות מאומתים' :
        (noClass ? 'אין כיתה מדווחת' : label(free)) +
        (age < 0 ? ' בכלל הקבוצות' : ' בקבוצת '+groups[age])+' ב־'+prettyDate(source)
      if (s.entry && (!withinYear || s.entry !== source)) {
        const when = validDate(s.entry) ? prettyDate(s.entry) : 'המועד המבוקש'
        add('entry','מועד כניסה','נדרש בירור לגבי '+when+'. '+report+'.','unknown')
      } else {
        add('availability','זמינות מדווחת',report,free == null ? 'unknown' : free > 0 ? 'yes' : 'no')
      }
    }

    function location(key,title,max) {
      if (!point(s[key])) return null
      const km = distanceKm(s[key],d.pos)
      const limit = Number.isFinite(+max) && +max > 0 ? +max : 0
      const rough = d.level !== 'exact' || !!s[key+'Approx']
      let info = km == null ? 'חסר מיקום לחישוב מרחק' :
        (rough ? 'כ־' : '') + Number(km.toFixed(2))+' ק״מ בקו אווירי'
      if (limit) info += ' · עד '+limit+' ק״מ'
      if (rough && km != null) info += ' · מיקום משוער'
      const status = km == null ? 'unknown' : rough || !limit ? 'partial' : km <= limit ? 'yes' : 'no'
      add(key,title,info,status,limit ? 1 : 0)
      return km
    }
    const homeKm = location('home','מרחק מהבית',s.radius)
    const workKm = location('work','מרחק מהעבודה',s.workRadius)

    const times = hours(facts,mine)
    const invalidRange = clock(s.start) && clock(s.end) && s.start >= s.end
    function time(key,title,value,personal) {
      const target = s[key]
      if (!clock(target)) return
      if (times.conflict || invalidRange) return add(key,title,'יש לבדוק את סדר השעות','unknown')
      const bound = key === 'start' ? 'עד ' : 'מ־'
      if (!value) return add(key,title,bound+target+' · יש לברר את השעות במעון','unknown')
      const pass = key === 'start' ? value <= target : value >= target
      add(key,title,value+(personal ? ' לפי הבירור שלי' : ' לפי המפעיל')+' · מבוקש '+bound+target,pass ? 'yes' : 'no')
    }
    time('start','פתיחה',times.opens,times.fromRecord)
    time('end','סגירה',times.closes,times.untilRecord)
    if (types.has(s.orientation)) {
      const known = types.get(mine.orientation)
      const detail = known ? 'לפי הבירור שלי, '+known : 'יש לברר מול המעון'
      add('orientation','אופי המסגרת',detail+' · מבוקש '+types.get(s.orientation),
        !known ? 'unknown' : mine.orientation === s.orientation ? 'yes' : 'no')
    }
    if (s.shelter) {
      const answer = mine.shelterStatus
      if (answer === 'yes' || answer === 'no') {
        add('shelter','מיגון','לפי הבירור שלי, '+(answer === 'yes' ? 'קיים מיגון' : 'אין מיגון'),answer)
      } else {
        // An older operator report is a lead for the family to check.
        const lead = facts?.shelter?.text && facts.shelter.url
        add('shelter','מיגון',lead ? 'קיים דיווח של המפעיל. יש לאמת את המצב הנוכחי' :
          'יש לברר את המיגון עם המעון',lead ? 'partial' : 'unknown')
      }
    }
    if (s.recentOpen) {
      const text=increase ? (increase.n ? 'נוספו '+increase.n+' מקומות' : 'לא נרשמה תוספת')+
        ' בין '+prettyDate(increase.from)+' ל־'+prettyDate(increase.to) : 'דרושים שני דיווחים בני השוואה ב־14 הימים האחרונים'
      add('recentOpen','מקומות שנוספו',text,increase ? (increase.n?'yes':'no') : 'unknown')
    }
    if (s.reviews) {
      // No rating inference, quantity bonus, or penalty for a lack of reports.
      const found = Array.isArray(stories) && stories.some(x => x?.kind === 'חוות דעת' &&
        x.by && x.txt && /^https:\/\//.test(x.url))
      add('reviews','חוות דעת', (found ? 'יש חוות דעת עם מקור' : 'לא נמצאה חוות דעת עצמאית')+
        ' · למידע בלבד',found ? 'yes' : 'unknown',0)
    }

    // Equal shares for all chosen requirements. The displayed percentage is
    // the confirmed part, with a separate possible upper bound for unknowns.
    const scored = reasons.filter(r=>r.weight)
    const criteria = scored.length
    const matched = scored.filter(r=>r.status==='yes').length
    const failed = scored.filter(r=>r.status==='no').length
    const unknown = criteria-matched-failed
    const pct = count => criteria ? Math.round(100*count/criteria) : 0
    return {
      score:matched+failed ? pct(matched) : null,
      upperScore:criteria ? pct(matched+unknown) : null,
      coverage:pct(matched+failed),
      criteria,matched,failed,unknown,reasons,homeKm,workKm
    }
  }
  function compare(a,b) {
    // Use as Array.sort's comparator on match results; equal items stay stable.
    const distance = x => (x.homeKm ?? 0) + (x.workKm ?? 0)
    return (b.score ?? -1) - (a.score ?? -1) || a.failed-b.failed ||
      b.coverage-a.coverage || Number(a.homeKm == null)-Number(b.homeKm == null) ||
      Number(a.workKm == null)-Number(b.workKm == null) || distance(a)-distance(b)
  }
  const api = {calculate,compare,distanceKm,hours}
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.DaycareMatch = api
})(typeof window !== 'undefined' ? window : globalThis)
