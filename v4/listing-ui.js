'use strict'
// The Ministry of Education code and a family-care symbol belong to different namespaces.
const frameNames={'':'כל המקורות',official:'עם דיווח זמינות',private:'פרטי',family:'משפחתונים עם סמל',other:'משרד החינוך · בעלות לא מסווגת',south:'מידע מהדרום'}
const categoryNames=MaonCategories.titles
const needsReport=q=>q.reportOnly||q.frame==='official'
const noReport=q=>['family','other','south'].includes(q.frame)||!!q.category&&q.category!=='daycare'
const isReported=d=>!d.supplemental&&!d.kind
const matchesCategory=(d,q)=>!q.category||MaonCategories.id(d)===q.category
const matchesFilters=(d,q)=>matchesCategory(d,q)&&frameMatches(d,q.frame)&&(!needsReport(q)||isReported(d))
let newListings=[],extraSources={galleries:{},owners:{}},frameCounts={},privateCount=0,reportCount=0,listingFailed=false
const frameType=d=>d.kind||(d.supplemental?'south':'official')
function crossInfo(d,field){
 const rec=extraSources[field]?.[key(d)]
 return rec&&d.moe===rec.moe&&rec.owner===d.owner?rec:null
}
const privateFlag=d=>d.kind==='private'||!!crossInfo(d,'owners')
const branchGallery=d=>d.gallery||crossInfo(d,'galleries')
const frameMatches=(d,kind)=>!kind||frameType(d)===kind||kind==='private'&&privateFlag(d)
const hasGallery=d=>!!branchGallery(d)||!!Providers.photos(key(d)).length
const frameHint={
 official:'מעונות עם דיווח זמינות לשנת תשפ״ז. תאריך הדיווח מופיע בכל כרטיס.',
 family:'משפחתונים מקובץ הסמלים של משרד העבודה. הכותרת כוללת את שם המפעיל ואת הסמל. המפה מציגה את מרכז היישוב בלבד. יש לבדוק פעילות וזמינות עם הרכזות.',
 private:'המקור מציין בעלות פרטית או שהמפעיל זוהה כחברה פרטית. גם למעון פרטי יכול להיות סמל. פרטי הסיווג מופיעים בכרטיס.',
 other:'מעונות הרשומים במשרד החינוך ללא דיווח זמינות במאגר וללא סיווג ודאי של הבעלות. ייתכן שחלקם פרטיים.',
 south:'כרטיסים מהדרום ללא דיווח זמינות מאומת.'
}
function frameFilters(){
 const group=$('#framePicker'),hint=$('#frameHint')
 group.innerHTML=Object.entries(categoryNames).map(([v,t])=>'<button type="button" data-a="category" data-v="'+v+'" aria-pressed="'+(prefs.category===v)+'" title="'+h(MaonCategories.hints[v]||'כל סוגי המסגרות')+'"><span>'+t+'</span><b>'+frameCounts[v].toLocaleString('he-IL')+'</b></button>').join('')
 for(const [id,selected,n] of [['private',prefs.frame==='private',privateCount],['reported',needsReport(prefs),reportCount]]){
  const control=$('#frameFlags [data-a="only-'+id+'"]')
  control.setAttribute('aria-pressed',String(!!selected))
  control.disabled=!selected&&!n
  control.title=control.disabled?'אין התאמות לסינון הנוכחי':id==='private'?'הפעלה פרטית לפי מקור הסיווג בכרטיס':'כולל מעונות שתפוסתם מלאה'
  control.querySelector('b').textContent=n.toLocaleString('he-IL')
 }
 const note=listingFailed?'לא הצלחנו לטעון את המסגרות הנוספות. נסו לרענן את העמוד.':MaonCategories.hints[prefs.category]||frameHint[prefs.frame]||''
 hint.textContent=note+(prefs.vacant||changeFilter?' הסינון מציג רק מעונות עם דיווח זמינות.':'')+(['verified','gallery'].includes(prefs.source)&&Providers.status()!=='ready'?(Providers.status()==='busy'?' טוענים מידע על נציגים וגלריות.':' שירות האימות אינו זמין כרגע. גלריות חיצוניות עדיין זמינות.'):'')
 hint.hidden=!hint.textContent.trim()
}
function normalizeFilters(){
 if(!Object.hasOwn(categoryNames,prefs.category))prefs.category=''
 if(prefs.frame==='official'){prefs.frame='';prefs.reportOnly=true}
 if(!Object.hasOwn(frameNames,prefs.frame))prefs.frame=''
 if(noReport(prefs)&&(prefs.vacant||changeFilter||prefs.reportOnly)){
  prefs.vacant=false;changeFilter='';prefs.reportOnly=false
  toast('סינון הזמינות הוסר כדי להציג מסגרות ללא דיווח.')
 }
}
function allowReports(){
 if(noReport(prefs))toast('כדי להציג דיווחי זמינות הוסר הסינון למסגרות ללא דיווח.')
 if(prefs.category!=='daycare')prefs.category=''
 if(['family','other','south'].includes(prefs.frame))prefs.frame=''
}
function changeCategory(v){
 if(!Object.hasOwn(categoryNames,v))return
 prefs.category=v
 if(v&&((prefs.frame==='family'&&v!=='family')||(prefs.frame==='south'&&v!=='unknown')))prefs.frame=''
 normalizeFilters()
 remember();draw(!area)
 $('#framePicker [data-v="'+v+'"]')?.focus({preventScroll:true})
}
function toggleFlag(flag){
 normalizeFilters()
 if(flag==='reported'){
  prefs.reportOnly=!prefs.reportOnly
  if(prefs.reportOnly)allowReports()
 }else prefs.frame=prefs.frame==='private'?'':'private'
 remember();draw(!area)
}
function frameTags(d){
 const type=MaonCategories.id(d)
 return '<span class="frameTag '+type+'">'+h(MaonCategories.label(d))+'</span>'+
  (privateFlag(d)?'<span class="frameTag private">מפעיל פרטי</span>':'')+
  (Providers.verified(key(d))?'<span class="pvVerified">✓ נציג מאומת</span>':'')+
  (hasGallery(d)?'<span class="pvChip">גלריה</span>':'')
}
function frameSource(d,showHours=false){
 const family=d.kind==='family'
 const origin=family?'קובץ הסמלים של משרד העבודה':'משרד החינוך · תשפ״ז'
 const contact=showHours&&d.contactUrl?link(d.contactUrl,h(d.contactLabel||'פרטי המפעיל')+icon('ext')):''
 const brand=d.brand?'<p>'+h(d.brand)+' '+(d.brandSource?link(d.brandSource,'מקור הסיווג'):'')+'</p>':''
 const hours=showHours&&d.hours?'<p>שעות לפי המקור · '+h(d.hours)+' '+(d.hoursSource?link(d.hoursSource,'מקור'):'')+'</p>':''
 return '<section class="frameInfo"><strong>'+origin+'</strong>'+(family?'':'<p>'+h(MaonCategories.hint(d))+'</p>')+'<p>'+h(family?'עדכון הקובץ · ':'מועד הבדיקה · ')+h(d.date)+'</p><p>'+h(frameHint[d.kind])+'</p>'+brand+hours+
  (d.ages?'<p>גילים לפי המקור · '+h(d.ages)+'</p>':'')+(d.notes?'<p>'+h(d.notes)+'</p>':'')+
  '<div class="wrap">'+link(d.source,family?'איתור מסגרות במשרד העבודה':'מקור המידע')+contact+(family?link('https://www.gov.il/he/service/nursery-registration','מידע ארצי על רישום'):'')+'</div></section>'
}
function providerCard(d){
 if(localFile||(!d.kind&&d.supplemental)||!publishedCenters.has(key(d)))return ''
 const g=branchGallery(d),proof=crossInfo(d,'owners')
 return (proof?'<p class="help">'+h(proof.brand)+' '+link(proof.brandSource,'מקור הסיווג')+'</p>':'')+
  '<section data-provider="'+h(key(d))+'"><h3>תמונות המסגרת</h3>'+
  (g?link(g.url,icon('ext')+h(g.label),'pvExternal'):'<small>תמונות של נציג המסגרת יוצגו כאן לאחר אישור.</small>')+'</section>'
}
