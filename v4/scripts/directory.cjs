'use strict'
// Canonical public HTML. Personal details and live reports are loaded separately.
const assert = require('node:assert/strict')
const {buildDirectory} = require('./directory-data.cjs')
const MaonCategories = require('../categories.js')
const {registryRows,renderPractical,renderEvidence} = require('./center-facts.cjs')
const personal = require('../directory/center-personal.js')
const Insights = require('../insights.js')
const Timeline = require('../timeline.js')
const TrendView = require('../trend-view.js')
const guides = require('./guides.json')
const {towns} = require('../towns.json')
const site = 'https://maon-karov.pages.dev'
const brand = 'מעון קרוב'
const year = 'תשפ״ז · \u20662026–2027\u2069'
const datePublished = '2026-12-23'
const ageLabels = ['תינוקות','פעוטות','בוגרים']
const routes = {
  cities:'יישובים', networks:'רשתות ומפעילים', daycares:'כל המעונות', guides:'מדריכים להורים'
}
const home = ['/',brand]
const h = str => String(str ?? '').replaceAll('&','&amp;').replaceAll('"','&quot;')
  .replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll("'",'&#39;')
const format = new Intl.NumberFormat('he-IL')
const num = n => format.format(n)
const count = n => n===1 ? 'מעון אחד' : num(n)+' מעונות'
const frameCount = n => n===1 ? 'מסגרת אחת' : num(n)+' מסגרות'
const json = data => `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>`
const href = (url,body,cls='') => `<a href="${h(url)}"${cls?` class="${cls}"`:''}>${body}</a>`
const link = (url,label,cls) => href(url,h(label),cls)
const external = (url,label,cls='') => {
  const parsed = new URL(url)
  assert(parsed.protocol==='https:' && !parsed.username && !parsed.password)
  return `<a href="${h(url)}" class="${cls}" rel="noopener noreferrer">${h(label)}</a>`
}
const urlFor = (dir,slug='') => `/${dir}/${slug ? slug+'/' : ''}`
const centerUrl = row => urlFor('daycares',row.id)
const cityUrl = row => urlFor('cities',row.citySlug)
const guideUrl = article => urlFor('guides',article.slug)
const version='5.8.2'
const css = '/directory.css?v='+version
const source5=require('../listings/sources.json')
const detailAssets = ['guide.css','guide.js','providers.js','providers.css','insights.css','community.css','center.css','contact.js','center.js','shared/match.js',
  'unified-match.js','center-personal.js','community.js','center-community.js'].map(name=>name.endsWith('.css')?
  `<link rel="stylesheet" href="/${name}?v=${version}">`:`<script src="/${name}?v=${version}" defer></script>`).join('\n')
const logo = `<img src="/shared/icon.svg" width="42" height="42" alt="">${brand}`
const icons = {
  call:'M7 3H4a2 2 0 0 0-2 2c.9 8.6 8.4 16.1 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2a17 17 0 0 1-7-7l2-2z',
  copy:'M9 9h12v12H9z M5 15H3V3h12v2',
  refresh:'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6',
  bell:'M18 9a6 6 0 0 0-12 0c0 5-2 6-3 8h18c-1-2-3-3-3-8M10 20a2.3 2.3 0 0 0 4 0',
  map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  share:'M8 12h.1M8 11l8-5m-8 7 8 5M8 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0M22 5a3 3 0 1 0-6 0 3 3 0 1 0 6 0M22 19a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  search:'M20.5 20.5 16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  arrow:'M20 12H4m7-7-7 7 7 7',
  book:'M12 6q-4-3-10-2v14q5-1 10 2 5-3 10-2V4q-6-1-10 2v14',
  calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4'
}
const icon = key => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[key]}"/></svg>`
const share = `<button type="button" hidden id="share">${icon('share')}שיתוף</button><span role="status" id="shared"></span>`
const nav = (dir,active) => Object.entries(routes).map(([key,label])=>
  `<a href="/${key}/"${key===dir ? ` aria-current="${active?'page':'true'}"` : ''}>${label}</a>`).join('')
const search = href('/',icon('map')+'לחיפוש במפה','primary')
const footer = `<footer><div class="wrap">
<nav aria-label="מידע ועזרה">${link('/info#contact','יצירת קשר ותיקונים')}${link('/info#privacy','פרטיות')}${link('/info#accessibility','נגישות')}${link('/info#terms','תנאי שימוש')}${link('/info#sources','מקורות ורישיונות')}</nav>
<p>מעון קרוב · מיזם עצמאי להורים · גרסה ${version}</p>
<p>נתונים מ<a href="https://daycareclasssearch.labor.gov.il/" rel="noreferrer">משרד העבודה</a> דרך <a href="https://opendata.hasadna.org.il/dataset/tamat-facilities" rel="noreferrer">הסדנא לידע ציבורי</a>
ברישיון <a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noreferrer">ODbL 1.0</a> · <a href="/snapshot.json" download>הורדת המאגר</a></p></div></footer>`
const website = {'@type':'WebSite','@id':site+'/#website',name:brand,url:site+'/',inLanguage:'he-IL'}
const siteRef = {'@id':website['@id']}
function metadata(url,title,desc,graph,isArticle=false) {
  const canonical = site+url
  return `<title>${h(title)}</title>
<meta name="description" content="${h(desc)}">
<link rel="canonical" href="${canonical}">
<meta property="og:site_name" content="${brand}">
<meta property="og:locale" content="he_IL">
<meta property="og:type" content="${isArticle?'article':'website'}">
<meta property="og:title" content="${h(title)}">
<meta property="og:description" content="${h(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${site}/shared/icon-512.png">
<meta property="og:image:alt" content="השמש של מעון קרוב">
<meta name="twitter:card" content="summary">
${json({'@context':'https://schema.org','@graph':graph})}`
}
function decorate(original,url,title,desc) {
  const page = {'@type':'WebPage',url:site+url,name:title,description:desc,isPartOf:siteRef,inLanguage:'he-IL'}
  // Keep the public ownership token, if present, only on the canonical homepage.
  const verification = process.env.GOOGLE_SITE_VERIFICATION || 'jiTvVstA7bNRxoGUkGN5NfLqmOT_EA28R2qEMy10ULQ'
  if (verification) assert(/^[a-zA-Z0-9_-]{12,160}$/.test(verification),'Invalid Search Console token')
  const meta = verification && url==='/' && !original.includes('name="google-site-verification"')
    ? `<meta name="google-site-verification" content="${verification}">\n` : ''
  return original.replace(/<title>[^<]*<\/title>|<meta (?:property="og:[^"]+"|name="description")[^>]*>|<link rel="canonical"[^>]*>/g,'')
    .replace('</head>',()=>meta+metadata(url,title,desc,[website,page])+'\n</head>')
}
function page({url,title,description,trail,body,entity,metricCity,metricCenter,collection=false,error=false}) {
  const fullTitle = title+' | '+brand
  const crumbs = [home,...trail]
  const dir = url.split('/')[1]
  const bread = {'@type':'BreadcrumbList','@id':site+url+'#breadcrumb',
    itemListElement:crumbs.map(([u,name],i)=>({'@type':'ListItem',position:i+1,name,item:site+u}))}
  const webPage = {'@type':collection?'CollectionPage':'WebPage','@id':site+url+'#page',url:site+url,
    name:fullTitle,description,inLanguage:'he-IL',isPartOf:siteRef,breadcrumb:{'@id':bread['@id']},mainEntity:entity}
  const head = error ? `<title>${fullTitle}</title><meta name="robots" content="noindex">` :
    metadata(url,fullTitle,description,[website,bread,webPage],entity?.['@type']==='Article')
  return `<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="maon-build" content="${version}">
<meta name="theme-color" content="#fff4d1">
${head}
<link rel="icon" href="/shared/icon.svg" type="image/svg+xml">
<link rel="preload" href="/shared/rubik-hebrew-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${css}">
<link rel="stylesheet" href="/trend-view.css?v=${version}">
${metricCity?'<meta name="maon-city" content="'+h(metricCity)+'">':metricCenter?'<meta name="maon-center" content="'+h(metricCenter)+'">':''}
<script src="/metrics.js?v=${version}" defer></script>
<script src="/directory.js?v=${version}" defer></script>
${metricCenter?detailAssets:''}</head>
<body><a class="skip" href="#main">דילוג לתוכן</a>
<header><div class="wrap mast">${href('/',logo,'brand')}<nav aria-label="ניווט ראשי">${nav(dir,trail.length===1)}</nav>${search}</div></header>
<main class="wrap" id="main" tabindex="-1">
<nav class="crumbs" aria-label="מיקום באתר">${crumbs.map(([u,n],i)=>i===crumbs.length-1 ? `<span aria-current="page">${h(n)}</span>` : link(u,n)).join('<i aria-hidden="true">‹</i>')}</nav>
${body}
</main>${footer}</body></html>`
}
function hero(tag,title,lead,actions='',kind='') {
  return `<section class="hero ${kind}"><div><span class="tag">${h(tag)}</span><h1>${h(title)}</h1>${lead?`<p>${lead}</p>`:''}
  ${actions ? `<div class="actions">${actions}</div>`:''}</div><img src="/shared/${kind==='read'?'lookout.webp':'landscape.svg'}" width="260" height="170" alt="" fetchpriority="high"></section>`
}
function filters(prompt,withAge=false) {
  return `<div class="filter" hidden id="filter"><label>${icon('search')}<input id="find" type="search" aria-label="${prompt}" placeholder="${prompt}" autocomplete="off"></label>
  ${withAge?`<select id="age" aria-label="סינון לפי גיל או שינוי בזמינות"><option value="">כל המעונות</option>
  <option value="more">נוספו מקומות בשבוע האחרון</option><option value="filled">אזלו המקומות בשבוע האחרון</option><option value="changed">שינוי בין דיווחים</option>
  <option value="all">רק פנויים</option>${ageLabels.map((age,i)=>`<option value="${i}">מקום ל${age}</option>`).join('')}</select>`:''}
  <span id="status" role="status"></span><button id="clear" type="button" hidden>ניקוי</button></div>`
}
function reading(slugs) {
  return `<section class="more"><h2>עוד כלים להורים</h2><div class="grid">${slugs.map(slug=>{
    const a=guides.find(g=>g.slug===slug)
    assert(a,'Missing guide '+slug)
    return href(guideUrl(a),icon('book')+'<b>'+h(a.title)+'</b>'+icon('arrow'),'smallcard')
  }).join('')}</div></section>`
}
function listSchema(rows) {
  return {'@type':'ItemList',numberOfItems:rows.length,itemListElement:rows.map(([url,name],i)=>
    ({'@type':'ListItem',position:i+1,url:site+url,name}))}
}
function freeLabel(r) {
  return r.free===0 ? (r.total.some(Boolean)?'אין מקום מדווח':'אין דיווח על כיתות') :
    (r.free===1?'מקום פנוי אחד':r.free+' מקומות פנויים')
}
const cityName = r => [r.addr,r.city].filter(Boolean).join(', ')
const stats = (r,large=false) => `<div class="stats">${ageLabels.map((age,i)=>{
  const has = r.total[i]>0
  const n = has?r.available[i]:'—'
  return `<div${r.available[i]?' class="open"':''}><span>${age}</span><strong>${n}</strong>${large?`<small>${has?'מתוך '+r.total[i]:'אין דיווח'}</small>`:''}</div>`
}).join('')}</div>`
function centerCard(r) {
  const change=Timeline.last(r.points)
  return `<a class="card" href="${centerUrl(r)}" data-row data-free="${r.available.join(',')}" data-day="${change?.date||''}" data-change="${change?.kind||''}" data-extra="${h(r.owner+' '+r.id)}">
  <div class="line"><i class="pal p${r.id%6}" aria-hidden="true"></i><div><h3>${h(r.name)}</h3><span>${h(cityName(r))}</span></div></div>
  <div class="row"><b class="flag ${r.free?'yes':''}">${freeLabel(r)}</b><small>${h(MaonCategories.label(r))} · סמל ${r.id}</small></div>
  ${stats(r)}${TrendView.badge(r.points)}<div class="next">פרטי המעון ${icon('arrow')}</div></a>`
}
const report = date => `<span class="date">${icon('calendar')}דיווח מ־<bdi>${h(date.replaceAll('/','.'))}</bdi></span>`
const hint = `<p class="muted">המספרים מציינים מקומות פנויים לפי קבוצת גיל. מקף מציין שאין דיווח על כיתה. הזמינות עשויה להשתנות, לכן כדאי לוודא אותה ישירות עם המעון.</p>`
const heading = (title,date) => `<div class="row headline"><h2>${h(title)}</h2>${report(date)}</div>`
const guideTrail = (dir,url,name) => [[urlFor(dir),routes[dir]],[url,name]]
function nearby(group,cities) {
  const pt=towns[group.name]
  if(!pt)return ''
  const distance = p => Math.hypot((p[0]-pt[0])*111,(p[1]-pt[1])*94)
  const close=cities.filter(c=>c!==group && towns[c.name] && distance(towns[c.name])<=25)
    .sort((a,b)=>distance(towns[a.name])-distance(towns[b.name])).slice(0,6)
  return close.length ? `<section class="more"><h2>יישובים בסביבה</h2><p class="muted">לפי מרחק בקו אווירי בין מרכזי היישובים. כדאי לבדוק את מסלול הנסיעה בפועל.</p><div class="chips">${close.map(c=>link(urlFor('cities',c.slug),c.name+' · '+frameCount(c.frameCount))).join('')}</div></section>`:''
}
function moreFrames(data,town=''){
  const filters=data.byFrame.get(town)
  if(!filters)return ''
  const scope=town?'&town='+encodeURIComponent(town):''
  function group(name,title,labels){
    const buttons=Object.entries(labels).filter(([id])=>filters[name].has(id))
      .map(([id,label])=>link('/#'+name+'='+id+scope,label)).join('')
    return buttons?'<div class="chips" role="group" aria-label="'+title+'"><strong>'+title+'</strong>'+buttons+'</div>':''
  }
  return group('category','סוגי מסגרות במפה',MaonCategories.titles)+
    group('frame','מקור ובעלות',{official:'עם דיווח זמינות',family:'סמל משפחתון',private:'הפעלה פרטית',other:'משרד החינוך · בעלות לא מסווגת'})
}
function groupPage(group,dir,data) {
  const city = dir==='cities'
  const url = urlFor(dir,group.slug)
  const {rows,name,open}=group
  const title = city?'מעונות יום ב'+name:'מעונות יום של '+name
  const coverage = city ? frameCount(group.frameCount)+' במאגר · '+count(rows.length)+' עם דיווח זמינות' : ''
  const a = coverage || count(rows.length)
  const lead = a+' · '+(!open ? 'ללא מקומות פנויים מדווחים' : rows.length===1 ? 'דווח על מקום פנוי' :
    open===1 ? 'במעון אחד דווח על מקום פנוי' : `ב־${open} מהם דווח על מקום פנוי`)
  const deep = city ? '/#town='+encodeURIComponent(name)+'&age=-1&free=0':'/#owner='+encodeURIComponent(name)
  const action = href(deep,icon('map')+'פתיחה במפה','primary')
  if (city && !rows.length) {
    const summary = frameCount(group.frameCount)+' במאגר · אין דיווח זמינות ליישוב'
    return page({url,metricCity:name,title:title+' – מסגרות לגיל הרך בתשפ״ז',trail:guideTrail(dir,url,name),
      description:title+' בתשפ״ז. '+summary+'. אפשר לפתוח את החיפוש במפה ולברר מקום פנוי ישירות מול המסגרת.',
      collection:true,body:hero(year,title,h(summary),action+share)+
        '<section class="box"><h2>בירור מקום פנוי</h2><p>המסגרות ביישוב מופיעות במפה. לקבלת מידע על מקום פנוי בקבוצת הגיל המבוקשת יש לפנות למסגרת.</p></section>'+
        nearby(group,data.cities)+reading(['vacancies','first-call','visit'])})
  }
  const policies = !city && group.policies?.length ? `<section class="more"><h2>מידע כללי מהמפעיל</h2><p>כדאי לוודא מה חל על הסניף שבחרתם.</p>${group.policies.map(p=>`<p>${h(p.text)} · ${external(p.url,p.by)}</p>`).join('')}</section>`:''
  const networks = city ? [...new Set(rows.map(r=>r.networkSlug).filter(Boolean))].map(slug=>data.networks.find(n=>n.slug===slug)) : []
  const more = networks.length ? `<section class="more"><h2>רשתות ומפעילים ב${h(name)}</h2><div class="chips">${networks.map(n=>link(urlFor('networks',n.slug),n.name)).join('')}</div></section>` : ''
  const list = city ? rows : [...rows].sort((a,b)=>a.city.localeCompare(b.city,'he'))
  return page({url,metricCity:city?name:null,title:title+' – מקומות פנויים לפי גיל בתשפ״ז',trail:guideTrail(dir,url,name),
    description:`${title} לשנת תשפ״ז (2026–2027). ${lead} נכון ל־${data.date}. בדקו כתובות, זמינות לתינוקות, פעוטות ובוגרים ופרטי קשר.`,
    collection:true,entity:listSchema(list.map(r=>[centerUrl(r),r.name+' · '+r.city])),
    body:hero(year,title,h(lead),action+share)+(city?moreFrames(data,name):'')+
      `${heading('מקומות פנויים לפי גיל',data.date)}${hint}
      ${!city?'<p class="muted">השמות והשיוך למפעיל מופיעים כפי שדווחו במאגר, לעיתים בקיצור. '+(group.website?external(group.website,'אתר המפעיל'):'')+'</p>':''}
      ${filters(city?'שם מעון, רחוב, מפעיל או סמל':'יישוב, שם מעון או סמל',true)}
      <section aria-label="מעונות" class="grid">${list.map(centerCard).join('')}</section>${policies}${more}
      ${city?nearby(group,data.cities):''}${reading(['vacancies',city?'cities':'networks','comparison'])}`})
}

function centerPage(r,group,data,review) {
  const url=centerUrl(r), deep='/#daycare='+r.id
  const display = x => (/^(?:מעון|פעוטון)/.test(x.name)?'':'מעון ')+x.name.replace(/\s+/g,' ').trim()
  const localName = x => display(x).endsWith(' '+x.city) || display(x).endsWith(' ב'+x.city)
    ? display(x) : display(x)+' ב'+x.city
  const name = localName(r)
  const unique = group.rows.filter(x=>localName(x)===name).length===1
  const label = name+(unique?'':' · סמל '+r.id)
  const extras = [(r.phone||r.mobile)&&'טלפון',r.reviews.length&&'ביקורות',r.hours?.scope==='branch'&&'שעות פעילות'].filter(Boolean)
  const title = label+' – '+[...extras,'מקומות פנויים'].join(', ')
  const description = `${r.name}, ${cityName(r)} (סמל ${r.id}). ${freeLabel(r)} לפי הדיווח מ־${r.date}. באתר אפשר לבדוק זמינות לפי גיל, ${r.points.length>1?'שינויים בין דיווחים, ':''}פרטי מפעיל ומעונות נוספים באזור.`
  const entity = {'@type':'ChildCare','@id':site+url+'#center',name:r.name,url:site+url,
    identifier:String(r.id),address:{'@type':'PostalAddress',addressLocality:r.city,addressCountry:'IL',
      ...(r.pos && {streetAddress:r.addr})},
    ...(r.phone && {telephone:r.phone}),...(r.website && {sameAs:r.website}),
    ...(r.pos && {geo:{'@type':'GeoCoordinates',latitude:r.pos[0],longitude:r.pos[1]}})}
  const action = href(deep,icon('map')+'לכרטיס במפה','mapLink')
  const notify = href('/#alert='+r.id,icon('bell')+'<span id="alertCaption">התראה כשמתפנה מקום</span>','soft')
  const dial = r.phone || r.mobile ? `<div class="dial" data-nosnippet>
    <a class="primary" id="callCenter" ${r.phone?'href="tel:'+r.phone.replace(/\D/g,'')+'"':'hidden'}>${icon('call')}חיוג <bdi dir="ltr">${h(r.phone)}</bdi></a>
    <button id="copyNumber" type="button" hidden>${icon('copy')}העתקה</button>
    <span id="phoneStatus" role="status">${r.mobile?'<noscript>לצפייה במספר הנייד נדרש JavaScript.</noscript>':''}</span></div>`
    : '<p class="no-number">אין מספר מאומת לחיוג. אפשר לברר דרך המפעיל.</p>'
  const directions = [
    r.route && external(r.route.waze,'Waze','soft'),
    r.route && external(r.route.maps,'Google Maps','soft'),
    r.website && external(r.website,'אתר המעון','soft branchSite'),
    r.hasPin && href(deep+'&tab=map',icon('pin')+(r.level==='town'?'הצגת מרכז היישוב במפה':'הצגה במפה'),'soft')
  ].filter(Boolean).join('')
  const location = {near:'המיקום במפה משוער.',town:'הסימון במפה הוא מרכז היישוב. יש לברר את הכתובת לפני ההגעה.',unknown:'יש לוודא את הכתובת מול המעון.'}[r.level]
  const caution = [location,r.note].filter(Boolean).join(' ')
  const owner = r.networkSlug ? link(urlFor('networks',r.networkSlug),r.owner) : h(r.owner||'לא ידוע')
  const g=source5.galleries[r.id],proof=source5.owners[r.id]
  const same=x=>x&&x.moe===r.moe&&x.owner===r.owner
  const category=h(MaonCategories.label(r))
  const details = [
    ['סוג מסגרת',category],['בסיס הסיווג',h(MaonCategories.hint(r))],
    ['בעלות',same(proof)&&('הפעלה פרטית · '+external(proof.brandSource,proof.brand))],
    ['מפעיל',owner],['סמל מעון',r.id],['סמל מוסד',h(r.moe||'לא אומת')],['תוכנית במעון',h(r.program)],
    ['ועדת קבלה',r.committee===null?'':r.committee?'מסומנת במאגר':'לא מסומנת במאגר'],
    ['רישוי מדווח',r.license?h(r.license)+' · <bdi>'+h(r.date)+'</bdi>':'אין מידע'],
    ['סוג פיקוח',r.supervision&&external(data.edu,r.supervision+' · משרד החינוך')],['מעמד מוסד',h(r.status)],
    ['פתיחה לפי המאגר',r.opened&&external(data.labor,r.opened.split('-').reverse().join('.')+' · משרד העבודה')],
    ...registryRows(r)
  ].filter(pair=>pair[1])
  const alternatives=group.rows.filter(d=>d.id!==r.id)
  if(r.pos) {
    const distance = d => d.pos?Math.hypot((d.pos[0]-r.pos[0])*111,(d.pos[1]-r.pos[1])*94):Infinity
    alternatives.sort((a,b)=>distance(a)-distance(b))
  }
  const others = alternatives.length?
    `<section class="more"><div class="row"><h2>עוד מעונות ב${h(r.city)}</h2>${link(cityUrl(r),'לכל המעונות ביישוב')}</div><div class="grid">${alternatives.slice(0,3).map(centerCard).join('')}</div></section>`:nearby(group,data.cities)
  const addressLine=icon('pin')+' '+(r.addr?h(r.addr)+', ':'')+link(cityUrl(r),r.city)
  const identity=`<section class="hero centerHero" id="contactCenter" data-center="${r.id}" data-moe="${h(r.moe)}" data-owner="${h(r.owner)}" data-mobile="${r.mobile}">
    <div class="introCenter">
      <div class="row"><div class="actions"><span class="tag">${category}</span><span class="frameTag">סמל מעון ${r.id} · ${year}</span>${same(proof)?'<span class="frameTag private">הפעלה פרטית</span>':''}</div><div class="shareCenter">${share}</div></div>
      <div class="centerName"><i class="pal p${r.id%6}" aria-hidden="true"></i><div><h1>${h(r.name)}</h1>
      <p>${addressLine} <span id="fromMap" hidden data-nosnippet></span></p></div></div>
      ${dial}${require('../listing-contact.js').supplement(review)}
      ${directions?`<div class="actions directions">${directions}</div>`:''}
      ${caution?`<p class="placeNote">${r.addressConflict?'<span id="addressConflict" data-nosnippet></span>':''}${h(caution)}</p>`:''}
    </div><img src="/shared/landscape.svg" width="260" height="170" alt=""></section>`
  const jumps=`<nav class="jumpCenter" aria-label="מעבר בין חלקי עמוד המעון">
    ${link('#availability','זמינות')}${link('#photos','תמונות ואימות')}${link('#practical','שעות ומיגון')}${link('#centerCommunity','דיווחי הורים')}
    ${link('#evidence','ביקורות ומקורות')}${link('#aboutCenter','על המעון')}${action}</nav>`
  const availability=`<section class="box" id="availability">
    <div class="row"><h2>מקומות פנויים לפי גיל</h2>${report(r.date)}</div>${stats(r,true)}
    <p class="muted">מקומות פנויים מתוך סך המקומות שדווחו. כדאי לוודא זמינות עם המעון. ${link('/guides/age-groups/','איך בוחרים קבוצת גיל?')}</p>
    <div class="actions">${notify}${href(deep+'&tab=refresh',icon('refresh')+'רענון בכרטיס','refreshCenter')}</div>
    <details class="historyCenter"><summary>היסטוריה ומגמות לפי גיל</summary>
    ${Insights.details(r.points)}${TrendView.panel(r.points)}${link('/#updates','לכל השינויים בזמינות')}</details></section>`
  const community=`<section class="box" id="centerCommunity" data-center="${r.id}" data-name="${h(r.name)}" data-address="${h([r.city,r.addr].filter(Boolean).join(' · '))}">
    <h2>דיווחי הורים</h2><p>${link(deep,'לדיווחי הורים ולהוספת עדכון בכרטיס המעון')}</p></section>`
  const about=`<section class="box" id="aboutCenter"><h2>על המעון</h2>
    <dl>${details.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <p class="muted">המידע מבוסס על הדיווח מ־${h(r.date)} ועל מאגרי ${external(data.labor,'משרד העבודה')} ו${external(data.edu,'משרד החינוך')}. לפני הרישום כדאי לבדוק את הרישוי והפיקוח גם ב${external('https://daycareclasssearch.labor.gov.il/','אתר משרד העבודה')}.</p>
    ${link('/info#contact/'+r.id,'דיווח על טעות או בקשה להסרה')}</section>`
  const photos='<section class="box" id="photos" data-provider="'+r.id+'"><h2>תמונות המסגרת</h2>'+
    (same(g)?'<a class="pvExternal" target="_blank" rel="noopener noreferrer" href="'+h(g.url)+'">'+h(g.label)+'</a>':'<small>תמונות של נציג המסגרת יוצגו כאן לאחר אישור.</small>')+'</section>'
  const body=identity+jumps+`<div class="centerGrid">
    <div>${availability}${require('../guide.js').panel(data.guides?.[r.id])}${photos}${community}${personal.panel(r,r.points)}</div>
    <div>${renderPractical(r)}${about}</div></div>${renderEvidence(r)}
    ${others}${reading(['first-call','visit','supervision'])}`
  return page({url,metricCenter:r.id,title,description,trail:[[urlFor('cities'),routes.cities],[cityUrl(r),r.city],[url,r.name]],body,entity})
}
function guidePage(g) {
  assert(g.sections.length>1 && g.description && g.sources.length)
  const url=guideUrl(g)
  const entity={'@type':'Article',headline:g.title,inLanguage:'he-IL',datePublished,description:g.description,
    mainEntityOfPage:site+url,author:{'@type':'Organization',name:brand,url:site+'/'},
    publisher:{'@type':'Organization',name:brand,url:site+'/'}}
  const body=hero('מדריך להורים · 23.12.2026',g.title,h(g.description),share,'read')+
    `<article class="box article">${g.sections.map(s=>`<section><h2>${h(s.heading)}</h2><p>${h(s.text)}</p>
    ${s.items?.length?`<ul>${s.items.map(t=>`<li>${h(t)}</li>`).join('')}</ul>`:''}</section>`).join('')}
    <h2>קישורים שימושיים</h2><ul>${g.sources.map(s=>`<li>${external(s.url,s.label)}</li>`).join('')}</ul>
    ${search}</article>${reading(g.related)}`
  return page({url,title:g.title,description:g.description,trail:guideTrail('guides',url,g.title),entity,body})
}
function guideIndex() {
  const url='/guides/',title='מדריכים להורים לבחירת מעון יום'
  const description='מהשיחה הראשונה ועד שבוע ההסתגלות, מדריכים מעשיים לבדיקת מקום פנוי, השוואת מעונות, הרשמה ובירור עלויות וסבסוד.'
  const cards=guides.map((g,i)=>href(guideUrl(g),`<span class="tag">מדריך ${i+1}</span><h2>${h(g.title)}</h2><p>${h(g.description)}</p><span class="next">לקריאה ${icon('arrow')}</span>`,'card story')).join('')
  return page({url,title,description,trail:[[url,routes.guides]],collection:true,
    entity:listSchema(guides.map(g=>[guideUrl(g),g.title])),
    body:hero('מדריכים להורים','איך בוחרים מעון יום?',description,'','read')+`<div class="grid stories">${cards}</div>`})
}
function directoryIndex(dir,data) {
  const all=dir==='daycares', cities=dir==='cities',url=urlFor(dir)
  const groups=all?data.centers:data[dir]
  const title=all?'כל מעונות היום עם סמל לפי שם':cities?'מעונות יום לפי יישוב':'רשתות ומפעילי מעונות יום בישראל'
  const lead=all?`${count(groups.length)} ב־${data.reportingCities} יישובים. חפשו לפי שם, יישוב או סמל מעון.`:
    cities?`בחרו מתוך ${groups.length} יישובים כדי לראות כמה מסגרות מופיעות במאגר ובאילו מעונות יש דיווח זמינות לפי גיל.`:
    `${groups.length} רשתות, רשויות ומפעילים שמופיעים במאגר עם שני מעונות לפחות. שמות המפעילים מוצגים כפי שדווחו במאגר.`
  const prompt = all?'שם, יישוב או סמל מעון':cities?'חיפוש יישוב':'חיפוש רשת או מפעיל'
  const buckets=new Map()
  for(const item of groups) {
    const letter=item.name.match(/[א-ת]/)?.[0] || 'אחר'
    if(!buckets.has(letter))buckets.set(letter,[])
    buckets.get(letter).push(item)
  }
  const sorted=[...buckets].sort(([a],[b])=>a.localeCompare(b,'he'))
  const alpha=`<nav aria-label="קפיצה לאות" class="alphabet">${sorted.map(([l],i)=>link('#letter-'+i,l)).join('')}</nav>`
  const section=sorted.map(([l,items],i)=>`<section class="bucket" id="letter-${i}"><div class="row"><h2>${l}</h2><a href="#main">למעלה ↑</a></div><div class="entries">${items.map(item=>
    `<a data-row href="${all?centerUrl(item):urlFor(dir,item.slug)}"><b>${h(item.name)}</b><span>${all?h(item.city)+' · '+item.id:cities?frameCount(item.frameCount):count(item.rows.length)}</span></a>`
  ).join('')}</div></section>`).join('')
  return page({url,title,description:title+' בתשפ״ז. '+lead,trail:[[url,routes[dir]]],collection:true,
    body:hero(year,title,h(lead))+(all||cities?moreFrames(data):'')+filters(prompt)+alpha+section})
}
function addDirectory(entries,rows,archive,listings=[],sources={}) {
  const supplement=JSON.parse(entries.get('supplement.json')||'[]')
  const data=buildDirectory(rows,[...listings,...supplement])
  data.guides=JSON.parse(entries.get('guides-data.json')||'{}')
  data.byFrame=new Map()
  function include(r,frame){
    const category=MaonCategories.id(r),proof=sources.owners?.[r.id]
    for(const town of ['',r.city]){
      if(!data.byFrame.has(town))data.byFrame.set(town,{category:new Set(),frame:new Set()})
      const filters=data.byFrame.get(town)
      filters.category.add(category)
      filters.frame.add(frame)
      if(frame==='official'&&proof&&proof.owner===r.owner&&proof.moe===r.moe)filters.frame.add('private')
    }
  }
  for(const r of listings)include(r,r.kind)
  for(const r of rows)include(r,'official')
  // Match the map's precedence when a legacy listing joins the official feed.
  for(const r of supplement){
    if(!rows.some(d=>String(d.id)===String(r.id)||r.moe&&String(d.moe)===String(r.moe)))include(r,'south')
  }
  for(const r of data.centers)r.points=Timeline.points(archive,r)
  const urls=['/','/info']
  const add = (url,html)=>{
    assert(/^\/(?:[a-z0-9-]+\/){1,2}$/.test(url),'Invalid path '+url)
    const file=url.slice(1)+'index.html'
    assert(!entries.has(file),'Duplicate route '+url)
    entries.set(file,html)
    urls.push(url)
  }
  entries.set('index.html',decorate(entries.get('index.html'),'/','מעון קרוב – חיפוש מעונות יום ומקומות פנויים לפי גיל | תשפ״ז',
    `מעונות יום ומשפחתונים ב־${num(data.cities.length)} יישובים, כולל ${count(rows.length)} עם דיווח זמינות לשנת 2026–2027. חפשו מעון קרוב לפי כתובת, בדקו זמינות לפי גיל והשוו בין מעונות.`))
  entries.set('info.html',decorate(entries.get('info.html'),'/info','מידע ועזרה | מעון קרוב',
    'פרטיות, נגישות, תנאי שימוש ומקורות המידע של מעון קרוב. כאן אפשר לפנות למפעיל האתר ולבקש תיקון פרטים.'))
  const cityBySlug=new Map(data.cities.map(c=>[c.slug,c]))
  for(const dir of ['cities','networks','daycares'])add(urlFor(dir),directoryIndex(dir,data))
  for(const dir of ['cities','networks']){
    for(const group of data[dir])add(urlFor(dir,group.slug),groupPage(group,dir,data))
  }
  for(const r of data.centers)add(centerUrl(r),centerPage(r,cityBySlug.get(r.citySlug),data,sources.reviewed?.[r.id]))
  add('/guides/',guideIndex())
  for(const g of guides)add(guideUrl(g),guidePage(g))
  entries.set('404.html',page({url:'/404',error:true,title:'העמוד לא נמצא',trail:[['/404','עמוד לא נמצא']],
    body:hero(brand,'העמוד לא נמצא','אפשר לחפש את המעון במפה או לבחור יישוב מהרשימה.',search+link('/cities/','לרשימת היישובים','soft'))}))
  entries.set('robots.txt',`User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`)
  entries.set('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url=>`<url><loc>${site}${url}</loc></url>`).join('\n')}\n</urlset>\n`)
  console.log(`${urls.length} canonical URLs: ${data.centers.length} daycares, ${data.cities.length} cities, ${data.networks.length} operators, ${guides.length} guides, 4 indexes, home and info.`)
}
module.exports={addDirectory}
