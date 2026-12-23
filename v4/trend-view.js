'use strict'

// Shared rendering for the public, script-free HTML and the national app.
// Timeline supplies observations in report order, not in server check order.
;(function (root) {
  const data = typeof module !== 'undefined' ? require('./timeline.js') : Timeline
  const labels = ['תינוקות','פעוטות','בוגרים']
  const time = date => /^\d{4}-\d\d-\d\d$/.test(date)
    ? `<time dir="ltr" datetime="${date}">${date.split('-').reverse().join('.')}</time>` : ''
  const number = n => Number.isInteger(n) && n>=0 ? n : '<span aria-label="אין דיווח" role="img">—</span>'
  const icon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="M3 3v17h18M7 14l4-5 4 3 6-8"/></svg>'

  function wording(change) {
    const {kind, before, after} = change
    switch (kind) {
      case 'opened': return after===1 ? 'התפנה מקום' : 'התפנו מקומות'
      case 'more': return after-before===1 ? 'נוסף מקום פנוי' : 'נוספו מקומות פנויים'
      case 'filled': return 'אזלו המקומות'
      case 'less': return 'פחות מקומות פנויים'
      case 'mix': return 'שינוי בין קבוצות הגיל'
      case 'coverage': return 'שינוי בכיתות המדווחות'
      default: return 'שינוי בזמינות'
    }
  }

  function badge(points,age=-1) {
    if(!points?.length)return ''
    if(points.every(p=>data.value(p,age)===null))return '<span class="tv-badge">אין דיווח</span>'
    if(points.length===1)return '<span class="tv-badge">דיווח ראשון</span>'
    const recent=data.recent(points,age)
    const change=recent || data.last(points,age)
    if(!change)return '<span class="tv-badge">ללא שינוי בדיווחים</span>'
    const tone=recent && ['opened','more'].includes(change.kind) ? ' tv-up' :
      recent?.kind==='filled' ? ' tv-full' : ''
    return `<span class="tv-badge${tone}">${wording(change)} · <span class="tv-on">דיווח מ־${time(change.date)}</span></span>`
  }

  function summary(points,age) {
    const label = age<0 ? '' : labels[age]+' · '
    const change=data.last(points,age)
    if(!change)return label+(data.value(points[0],age)===null?'אין דיווח בתקופה המוצגת':'ללא שינוי בין הדיווחים')
    const {before,after,kind,date}=change
    const delta = Number.isInteger(before) && Number.isInteger(after) && before!==after && kind!=='coverage'
      ? ` מ־<bdi>${before}</bdi> ל־<bdi>${after}</bdi>` : ''
    const desc = delta ? 'מספר המקומות הפנויים השתנה'+delta : wording(change)
    return `${label}השינוי האחרון דווח <span class="tv-on">ב־${time(date)}</span> · ${desc}`
  }

  // A single source report is a breakdown, not a trend.
  function first(point,age) {
    const peak=Math.max(1,...point.slots)
    const bars=labels.map((label,i)=>{
      const n=point.slots[i]
      const width=n===null ? 0 : Math.round(1000*n/peak)/10
      const bar = n===null ? '' : `<svg aria-hidden="true" width="100%" height="10"><rect width="${width}%" height="10" rx="5" fill="currentColor"/></svg>`
      return `<div class="tv-strip tv-group-${i}${i===age?' tv-chosen':''}"><span>${label}</span>
      <span class="tv-track">${bar}</span><b>${number(n)}</b></div>`
    }).join('')
    return `<div class="tv-first">מקומות פנויים בדיווח <span class="tv-on">מ־${time(point.date)}</span></div>${bars}
      <p class="tv-help">השוואה לאורך זמן תופיע כשיתקבל דיווח נוסף.${point.slots.includes(null)?' מקף מציין שאין דיווח על כיתה.':''}</p>`
  }

  // Each strip uses the same scale. Missing observations break the line.
  // The horizontal spacing represents elapsed calendar days between reports.
  function plot(points,i,x,peak) {
    const vals=points.map(p=>p.slots[i])
    if(vals.every(n=>n===null))return '<span class="tv-none">אין דיווח</span>'
    let line='',dots=''
    vals.forEach((n,k)=>{
      if(n===null)return
      const coord=`${x[k]} ${Math.round((85-70*n/peak)*100)/100}`
      const start=k===0 || vals[k-1]===null
      line+=(start?'M':'L')+coord
      // Isolated values must stay visible, even on a dense series.
      if(start || vals[k+1]==null || vals.length<=16)dots+='M'+coord+'h0.01'
    })
    return `<svg class="tv-graph" width="100%" height="48" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
      <path class="tv-base" vector-effect="non-scaling-stroke" d="M0 85H100M0 15H100"/>
      <path stroke-width="2.25" vector-effect="non-scaling-stroke" d="${line}"/>
      <path stroke-width="6" vector-effect="non-scaling-stroke" d="${dots}"/></svg>`
  }

  function history(points,age) {
    const a=points[0], b=points[points.length-1]
    const from=Date.parse(a.date), span=Date.parse(b.date)-from
    const peak=Math.max(1,...points.flatMap(p=>p.slots))
    const x=points.map(p=>Math.round(10000*(Date.parse(p.date)-from)/span)/100)
    const series=labels.map((label,i)=>`<div class="tv-series tv-group-${i}${i===age?' tv-chosen':''}">
      <span>${label}</span><div class="tv-plot" dir="ltr"><b>${number(a.slots[i])}</b>${plot(points,i,x,peak)}<b>${number(b.slots[i])}</b></div></div>`).join('')
    const archive=a.date.startsWith('2026-10-') ? '<p class="tv-help">נתוני אוקטובר 2026 לקוחים מארכיון מפת הטף.</p>' : ''
    return `<p class="tv-change">${summary(points,age)}</p>
      <div aria-hidden="true"><div class="tv-series tv-axis"><span>פנויים</span><div dir="ltr">${time(a.date)}${time(b.date)}</div></div>${series}</div>
      <p class="tv-help">הדיווחים מוצגים משמאל לימין, בסולם של 0 עד ${peak}. אין מידע על הימים שבין הדיווחים.${points.some(p=>p.slots.includes(null))?' מקף מציין שאין דיווח על כיתה.':''}</p>
      ${archive}
      ${table(points)}`
  }

  function table(points) {
    const body=points.slice().reverse().map(p=>`<tr><th scope="row">${time(p.date)}</th>${p.slots.map(n=>`<td>${number(n)}</td>`).join('')}</tr>`).join('')
    return `<details class="tv-data"><summary>כל הדיווחים בטבלה</summary>
      <div class="tv-scroll" tabindex="0" role="region" aria-label="טבלת מקומות פנויים לפי תאריך דיווח וקבוצת גיל">
      <table aria-label="מקומות פנויים מהדיווח האחרון לראשון"><thead><tr><th scope="col">תאריך</th>
      ${labels.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></details>`
  }

  function panel(points,age=-1) {
    const n=points?.length || 0
    const body = !n ? '<p class="tv-help">עדיין אין דיווחים שמורים למעון הזה.</p>' :
      n===1 ? first(points[0],age) : history(points,age)
    return `<section class="tv-panel" aria-label="היסטוריית מקומות פנויים">
      <div class="tv-heading"><h3>${icon}זמינות לאורך זמן</h3>
      ${n?`<span>${n===1?'דיווח ראשון':n+' דיווחים'}</span>`:''}</div>${body}</section>`
  }

  if (typeof module !== 'undefined') module.exports={panel,badge}
  else root.TrendView={panel,badge}
})(globalThis)
