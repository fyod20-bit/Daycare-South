'use strict'

// Public sources only. Reuse the same matches and source groups as the map.
// Private notes and community submissions are not inputs to the static build.
const snapshot = new Map(require('../snapshot.json').map(d => [d.id, d]))
const registry = require('../registry.json')
const extension = require('../branches.json')
const notes = require('../../notes.json')
const facts = require('../../facts.json')
const h = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('"','&quot;')
  .replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll("'",'&#39;')
const sameCenter = r => {
  const d = snapshot.get(r.id)
  return d && d.owner === r.owner && d.moe === r.moe
}
function branch(r) {
  const b = extension.centers[r.id]
  return b && b.moe === r.moe && b.owner === r.owner ? b : {}
}
function link(raw, label, chip=false) {
  let url
  try { url = new URL(raw) } catch { return '' }
  if (url.protocol !== 'https:' || url.username || url.password) return ''
  return `<a href="${h(url.href)}" target="_blank" rel="noopener noreferrer"${chip?' class="soft"':''}>${h(label)}</a>`
}

function registryRows(r) {
  const record = registry.entries[r.id]
  const reg = record && record.moe === r.moe ? record : {}
  const rows = []
  const year = sameCenter(r) && notes.years[r.id]
  if (!reg.opened && year) rows.push(['שנת פתיחה',link(year[1],year[0]+' · eduGO')])
  if (reg.symbolDate && reg.symbolDate !== reg.opened) {
    rows.push(['קבלת הסמל',link(registry.labor,reg.symbolDate.split('-').reverse().join('.'))])
  }
  if (r.corrected && reg.sources) {
    rows.push(['מקור המיקום',reg.sources.map(([label,url])=>link(url,label)).filter(Boolean).join('<br>')])
  }
  return rows.filter(([,value])=>value)
}

function renderPractical(r) {
  const b = branch(r)
  const legacy = sameCenter(r) && facts[r.id]
  const fields = [['hours','שעות פעילות'],['shelter','מיגון'],['ratio','יחס צוות וילדים']]
  const rows = fields.map(([key,label])=>{
    const data = key === 'hours' ? r.hours : b[key] || legacy?.[key]
    let value = '<span class="muted">יש לברר מול המעון</span>'
    if (data?.text) {
      const network = data.scope === 'network' || /תקנון|מדיניות רשת/.test(data.by)
      const source = data.url === r.website ? '' : link(data.url,data.by)
      value = (network ? '<span class="flag">מידע כללי של הרשת</span><br>' : '') +
        h(data.text) + (source ? '<br>'+source : '')
    }
    return `<div><dt>${label}</dt><dd>${value}</dd></div>`
  })
  return `<section class="box" id="practical"><h2>שעות, מיגון וצוות</h2><dl>${rows.join('')}</dl></section>`
}

// These are branch contacts already linked in public operator announcements.
// The main mobile contact is provided by the page's runtime, never here.
function publicText(text) {
  return text.split(/([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|0(?:[23489]|7\d)-\d{3}-?\d{4})/ig)
    .map((part,i)=>{
      if (i % 2 === 0) return h(part)
      const url = part.includes('@') ? 'mailto:'+part : 'tel:'+part.replace(/\D/g,'')
      return `<span data-nosnippet><a href="${h(url)}"><bdi>${h(part)}</bdi></a></span>`
    }).join('')
}
function section(label, items) {
  if (!items.length) return ''
  return '<h3>'+h(label)+'</h3>'+items.map(s=>
    `<article class="story"><small class="muted">${h(s.kind)} · ${h(s.date || 'ללא תאריך פרסום')}</small><p>${publicText(s.txt)}</p>${link(s.url,s.by)}</article>`
  ).join('')
}

// The map merges by network name, giving the original profile precedence.
const profiles = new Map()
for (const network of [...notes.networks,...extension.networks]) {
  if (!profiles.has(network.name)) profiles.set(network.name,{...network,ids:new Set()})
  const profile = profiles.get(network.name)
  for (const id of network.ids) profile.ids.add(id)
}
function channelsFor(id) {
  const groups = [...profiles.values()].filter(o=>o.ids.has(id))
  if (!groups.length) return ''
  return '<h3>עמודים רשמיים ברשתות</h3><p class="muted">עמודי המפעיל או הרשות עשויים לכלול גם מסגרות אחרות.</p>'+
    groups.map(o=>`<div class="actions">${link(o.url,o.name,true)}${Object.entries(o.social).map(([label,url])=>link(url,label,true)).join('')}</div>`).join('')
}
function searchLinks(r) {
  const term = (r.name.startsWith('מעון')?'':'מעון ')+r.name+(r.name.includes(r.city)?'':' '+r.city)
  const q = encodeURIComponent(term)
  const google = prefix => 'https://www.google.com/search?q='+encodeURIComponent(prefix+' '+term)
  const links = [
    ['https://www.facebook.com/search/posts/?q='+q,'פייסבוק'],[google('site:instagram.com'),'אינסטגרם'],
    ['https://x.com/search?q='+q+'&src=typed_query&f=live','X'],['https://www.tiktok.com/search?q='+q,'טיקטוק'],
    ['https://www.youtube.com/results?search_query='+q,'יוטיוב'],[google('site:t.me'),'טלגרם'],
    ['https://www.google.com/maps/search/?api=1&query='+q,'Google Maps'],
    ['https://www.google.com/search?tbm=nws&q='+q,'חדשות'],[google('חוות דעת'),'ביקורות']
  ]
  return `<details class="searchweb"><summary>חיפוש נוסף ברשתות ובחדשות</summary>
    <p class="muted">חיפוש חיצוני לפי ״${h(term)}״. ייתכן שתידרש כניסה לחשבון. כדאי לוודא שהכתובת והמפעיל תואמים למעון.</p>
    <div class="actions">${links.map(([url,label])=>link(url,label,true)).join('')}</div></details>`
}
function renderEvidence(r) {
  const k = String(r.id)
  const matched = sameCenter(r)
  const b = branch(r)
  const links = new Map()
  const refs = matched ? notes.refs[k] || [] : []
  for (const url of [...refs,b.directory].filter(Boolean)) {
    const label = url.includes('baderechlagan')?'בדרך לגן':url.includes('edudata')?'מפתח החינוך':url.includes('edugo')?'eduGO':'Israel.com'
    links.set(url,label)
  }
  if (b.listing) links.set(b.listing[1],b.listing[0])
  const legacy = matched ? notes.stories[k] || [] : []
  const stories = legacy.concat((b.stories||[]).filter(s=>!legacy.some(t=>t.kind===s.kind&&t.url===s.url)))
  const policies = Object.hasOwn(extension.policies,r.owner) ? extension.policies[r.owner] : []
  const reviews=[], posts=[], news=[], testimonials=[], official=[], other=[]
  for (const s of stories) {
    if (['חוות דעת','דירוג גולשים','ביקורת היסטורית'].includes(s.kind)) reviews.push(s)
    else if (['פוסט בארכיון','יוטיוב','טלגרם','פייסבוק','אינסטגרם','X','טיקטוק'].includes(s.kind)) posts.push(s)
    else if (['כתבה','מידע לבדיקה'].includes(s.kind)) news.push(s)
    else if (['מידע מהמפעיל','פרסום הרשות','פרסום המפעיל','מידע מהיישוב','פרסום עמותה','מידע קהילתי','עלון הקיבוץ'].includes(s.kind)) official.push(s)
    else if (s.kind==='עדות באתר הרשת') testimonials.push(s)
    else other.push(s)
  }
  const channels = matched ? channelsFor(k) : ''
  const badges = [
    reviews.length && 'חוות דעת ממקורות חיצוניים · '+new Set(reviews.map(r=>r.url)).size, news.length && 'כתבות ודיווחים', posts.length && 'פוסטים וסרטונים',
    policies.length && 'מידע מהרשת'
  ].filter(Boolean)
  const hasSources = stories.length || policies.length || links.size || channels
  return `<section class="box" id="evidence"><h2>ביקורות ומידע נוסף</h2>
    ${badges.length?'<p>'+badges.map(label=>'<span class="flag">'+label+'</span>').join(' ')+'</p>':''}
    ${hasSources?'<p class="muted">איסוף מקורות עד '+h(extension.checked||notes.reviewed)+'. פרסומים ישנים עשויים להתייחס לצוות קודם. רענון הזמינות אינו מעדכן את הפרסומים.</p>':''}
    ${section('חוות דעת ודירוגים ממקורות חיצוניים',reviews) || '<p class="muted">טרם נמצאה חוות דעת עצמאית ממקור חיצוני למעון הזה. אין בכך עדות לאיכות הטיפול.</p>'}
    ${section('כתבות ודיווחים',news)}${section('פוסטים וסרטונים',posts)}
    ${section('פרסומי מפעילים, יישובים ורשויות',official)}${section('עדויות שפרסם המפעיל',testimonials)}
    ${section('מדיניות הרשת · יש לוודא מול הסניף',policies)}${section('מדריכים ומקורות נוספים',other)}
    ${links.size?'<h3>פרטי המסגרת במאגרים</h3><div class="actions">'+[...links].map(([url,label])=>link(url,label,true)).join('')+'</div>':''}
    ${channels}
    ${searchLinks(r)}
    <p class="muted">כיסוי הרשתות חלקי ואינו כולל קבוצות פרטיות.</p></section>`
}

const renderFacts = r => renderPractical(r)+renderEvidence(r)
module.exports = {renderPractical,renderEvidence,registryRows,renderFacts}
