'use strict'
// Shareable, separate from the official availability directory and its sitemap.
const assert = require('node:assert/strict')
const contact = require('../contact.js')
const listingContact = require('../listing-contact.js')
const MaonCategories = require('../categories.js')
const h = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const ministries = {family:'משרד העבודה', private:'משרד החינוך', other:'משרד החינוך'}
const mobile = /(?:^|[^0-9])(?:05\d|\+972[- ]?5\d)[- ]?\d{3}[- ]?\d{4}(?!\d)/
function external(url,label,cls=''){
  if (!url || !label) return ''
  try {
    const u = new URL(url)
    if (u.protocol!=='https:' || u.username || u.password || mobile.test(decodeURIComponent(url))) return ''
    return '<a class="'+h(cls)+'" rel="noopener noreferrer" href="'+h(url)+'">'+h(label)+'</a>'
  } catch { return '' }
}
const item = (label,body) => body ? '<div><dt>'+label+'</dt><dd>'+body+'</dd></div>' : ''
const placement = (r,family) => {
  if (family) return 'מוצג אזור כללי בלבד כדי לשמור על פרטיות המשפחתון. אפשר לברר כתובת מדויקת אצל הרכזת.'
  if (r.addressConflict || r.caution) return 'יש לברר את הכתובת מול המסגרת לפני ההגעה.'
  if (!r.pos) return 'מיקום המסגרת לא אומת. כדאי לברר כתובת לפני ההגעה.'
  if (r.level==='town') return 'הסימון במפה מציין את מרכז היישוב בלבד.'
  if (r.level==='near') return 'המיקום משוער. קישורי הניווט פותחים חיפוש כתובת.'
  return ''
}
function page(r,version,contacts,municipal,guide) {
  const office=listingContact.lookup(r,contacts)
  const family = r.kind==='family'
  const id = r.id, label = MaonCategories.label(r), hint = MaonCategories.hint(r)
  const ownership = r.kind==='private'?'הפעלה פרטית':r.kind==='other'?'לא מסווגת':''
  const deep = '/#daycare='+id
  const canonical = 'https://maon-karov.pages.dev/care/'+id+'/'
  const address = !r.addressConflict && r.addr && r.addr!=='כתובת לא מאומתת' &&
    (!family || !/\d/.test(r.addr)) ? r.addr : ''
  const route = !family && address && Array.isArray(r.pos) && r.pos.length===2 &&
    r.pos.every(Number.isFinite) && contact.route(r,r.addressConflict || r.caution || r.note)
  const phoneType = !family && contact.type(r)
  const landline = phoneType==='line' ? String(r.phone) : ''
  const dial = phoneType ? `<div class="dial" data-nosnippet>
  <a class="primary" id="callCenter" ${landline?'href="tel:'+landline.replace(/\D/g,'')+'"':'hidden'}>חיוג <bdi dir="ltr">${h(landline)}</bdi></a>
  <button type="button" id="copyNumber" aria-label="העתקה של מספר הטלפון" hidden>העתקה</button>
  <span role="status" id="phoneStatus">${landline?'':'<noscript>להצגת מספר הנייד נדרש JavaScript.</noscript>'}</span></div>` : ''
  const links = [
    route && external(route.waze,r.level==='exact'?'Waze':'חיפוש ב־Waze','soft'),
    route && external(route.maps,r.level==='exact'?'Google Maps':'חיפוש ב־Google Maps','soft'),
    r.pos && `<a class="soft" href="${deep}&amp;tab=map">${family || r.level==='town'?'מרכז היישוב במפה':'הצגה במפה'}</a>`
  ].filter(Boolean).join('')
  const caution = placement(r,family)
  const source = external(r.source,family?'איתור מסגרות במשרד העבודה':'מאגר משרד החינוך · תשפ״ז')
  const gallery = external(r.gallery?.url,r.gallery?.label || 'לתמונות באתר המסגרת','soft')
  const about = [
    item('סוג מסגרת',h(label)),
    item('בסיס הסיווג',h(hint)),
    item('בעלות',h(ownership)),
    item('מפעיל',h(r.owner)),
    item('סמל משפחתון',family && h(r.symbol || id.slice(1))),
    item(r.alsoMoe?.length?'סמלי מוסד':'סמל מוסד',!family && h([r.moe,...(r.alsoMoe || [])].filter(Boolean).join(', '))),
    item('מקור לסיווג הבעלות',r.brand && (external(r.brandSource,r.brand) || h(r.brand))),
    item('גילים',h(r.ages)),
    item('שעות פעילות',r.hours && (h(r.hours)+' '+external(r.hoursSource,'מקור לשעות'))),
    item('רישוי לפי המקור',!family && r.license && h(r.license)+(r.date?' · <bdi>'+h(r.date)+'</bdi>':'')),
    item('מקור הנתונים',source),
    item(family?'עדכון קובץ המקור':'מועד בדיקת המקור',r.date && '<bdi>'+h(r.date)+'</bdi>')
  ].join('')
  const title = h(r.name)+' · '+h(r.city)+' | מעון קרוב'
  const description = h(label+' ביישוב '+r.city+'. פרטי המסגרת ומקורות המידע. יש לברר זמינות ישירות עם המסגרת.')
  return `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="maon-build" content="${version}">
<meta name="robots" content="noindex,follow">
<meta name="theme-color" content="#fff4d1">
<title>${title}</title><meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
<meta property="og:site_name" content="מעון קרוב">
<meta property="og:locale" content="he_IL"><meta property="og:type" content="website">
<meta property="og:title" content="${title}"><meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="https://maon-karov.pages.dev/shared/icon-512.png">
<link rel="icon" href="/shared/icon.svg" type="image/svg+xml">
<link rel="preload" href="/shared/rubik-hebrew-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${['directory','center','providers','guide'].map(file=>'<link rel="stylesheet" href="/'+file+'.css?v='+version+'">').join('\n')}
${['directory','contact','care','listing-contact','providers','guide'].map(file=>'<script src="/'+file+'.js?v='+version+'" defer></script>').join('\n')}
</head>
<body><a class="skip" href="#main">דילוג לתוכן</a>
<header><div class="wrap mast"><a class="brand" href="/"><img src="/shared/icon.svg" width="42" height="42" alt="">מעון קרוב</a>
<nav aria-label="ניווט ראשי"><a href="/cities/">יישובים</a><a href="/networks/">רשתות ומפעילים</a><a href="/guides/">מדריכים להורים</a></nav>
<a class="primary" href="/">לחיפוש במפה</a></div></header>
<main class="wrap" id="main" tabindex="-1">
<nav class="crumbs" aria-label="מיקום באתר"><a href="/">מעון קרוב</a><i aria-hidden="true">‹</i><span aria-current="page">${h(label)} · ${h(r.city)}</span></nav>
<section class="hero centerHero" id="contactCenter" data-center="${id}" data-moe="${h(r.moe)}" data-owner="${h(r.owner)}" data-city="${h(r.city)}">
<div class="introCenter"><div class="row"><div class="actions">
<span class="tag">${h(label)}</span><span class="frameTag ${family?'family':'other'}">${ministries[r.kind]}</span>
${r.kind==='private'?'<span class="frameTag private">הפעלה פרטית</span>':''}</div>
<div class="shareCenter"><button type="button" id="share" hidden>שיתוף</button><span role="status" id="shared"></span></div></div>
<div class="centerName"><i class="pal p${Number(id.slice(1))%6}" aria-hidden="true"></i><div><h1>${h(r.name)}</h1>
<p>${h([address && (family?'אזור ':'')+address,r.city].filter(Boolean).join(', '))}</p></div></div>
${dial}${listingContact.panel(r,office,r.moe?municipal?.[r.city]:null)}
${links?'<div class="actions directions">'+links+'</div>':''}
${caution?'<p class="placeNote">'+h(caution)+'</p>':''}
</div><img src="/shared/landscape.svg" width="260" height="170" alt=""></section>
<nav class="jumpCenter" aria-label="מעבר בין חלקי עמוד המסגרת">
<a href="#availability">זמינות ורישום</a><a href="#aboutCenter">פרטים ומקורות</a><a href="#photos">תמונות</a><a href="#careOpinions">חוות דעת</a>
<a class="mapLink" href="${deep}">לכרטיס במפה</a></nav>
<div class="centerGrid"><div>
<section class="box" id="availability"><h2>זמינות ורישום</h2>
<p>אין דיווח רשמי על מקומות פנויים לפי גיל במסגרת הזו. ייתכן שיש מקום פנוי. אין התראות זמינות לכרטיס זה.</p>
<p>${family?'יש לברר אצל רכזת המשפחתונים אם המסגרת פעילה, לאילו גילים היא מתאימה ואיך נרשמים.':'לאיתור פרטי הסניף במאגר משרד החינוך חפשו לפי סמל המוסד '+h(r.moe)+'. כדאי לבדוק מול המסגרת את קבוצות הגיל, שעות הפעילות, המחיר ומועד הכניסה.'}</p>
${family?external('https://www.gov.il/he/service/nursery-registration','הנחיות רישום למשפחתונים באתר משרד העבודה'):''}
</section>
<section class="box" data-provider="${id}"><h2 id="photos">תמונות המסגרת</h2>
${gallery?'<div class="actions">'+gallery+'</div><p class="muted">התמונות מתפרסמות באתר חיצוני. כדאי לוודא שהן עדכניות.</p>':'<p class="muted">תמונות ששלח נציג המסגרת יוצגו כאן לאחר אישור.</p>'}
<noscript>לתמונות שאושרו באתר ולבקשת אימות נציג נדרש JavaScript.</noscript></section>
</div><div>
${require('../guide.js').panel(guide)}
<section class="box" id="aboutCenter"><h2>פרטים ומקורות</h2><dl>${about}</dl>
<p class="muted">${family?'הכותרת כוללת את שם המפעיל וסמל המשפחתון. הסמל אינו מעיד על פעילות או על רישוי עדכני. הקישור למפעיל עשוי לכלול עוד משפחתונים.':(r.kind==='other'?'לא ניתן לקבוע מהמקור אם זו מסגרת פרטית. ':'')+'המידע משקף את המקור במועד הבדיקה. לפני הרשמה כדאי לוודא את הרישוי ואת פרטי הפעילות מול המסגרת.'}</p>
<a href="/info#contact/${id}">דיווח על טעות או בקשה להסרה</a></section>
<section class="box" id="careOpinions"><h2>חוות דעת</h2>
<p class="muted">טרם שויכו לכרטיס הזה חוות דעת חיצוניות שאומתו מול זהות המסגרת. כדאי לוודא את שם הסניף והיישוב כשקוראים ביקורות.</p>
${!family&&!r.name.includes('· מוסד ')?external('https://www.google.com/search?q='+encodeURIComponent([r.name,r.city,'חוות דעת'].join(' ')),'חיפוש חוות דעת בגוגל'):''}</section>
<section class="box center-personal"><h2>המעקב שלי</h2>
<p>אפשר לתעד שיחה או ביקור במכשיר הזה. ההערות נשארות מחוץ לקישור השיתוף.</p>
<div class="actions"><a class="soft" href="${deep}&amp;tab=track">עריכת מעקב וביקור</a><a class="soft" href="${deep}">מועדפים והשוואה</a></div></section>
</div></div></main>
<footer><div class="wrap"><nav aria-label="מידע ועזרה"><a href="/info#contact">יצירת קשר ותיקונים</a><a href="/info#privacy">פרטיות</a><a href="/info#accessibility">נגישות</a><a href="/info#terms">תנאי שימוש</a><a href="/info#sources">מקורות ורישיונות</a></nav><p>מעון קרוב · גרסה ${version}</p></div></footer></body></html>`
}
module.exports = (entries,rows,version,contacts,municipal) => {
  const guides=JSON.parse(entries.get('guides-data.json')||'{}')
  assert(/^\d+\.\d+\.\d+$/.test(version))
  for (const r of rows) {
    assert(Object.hasOwn(ministries,r.kind) && (r.kind==='family'?/^f\d+$/:/^p\d+$/).test(r.id))
    const path='care/'+r.id+'/index.html'
    assert(!entries.has(path),'Duplicate listing '+r.id)
    const html=page(r,version,contacts,municipal,guides[r.id])
    assert(!mobile.test(html),'Mobile number in generated page '+r.id)
    entries.set(path,html)
  }
}
