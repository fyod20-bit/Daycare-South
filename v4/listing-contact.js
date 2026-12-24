'use strict'

// Identical actions in search, the map dialog and the static /care/ pages.
// Only reviewed public offices and business branches come from the contact book.
// Do not infer a branch address from a town marker, or an operator from a name.
;(function(root){
 const h=s=>String(s??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const ministry={
  family:{phone:'073-2458356',label:'מוקד משרד העבודה',url:'https://www.gov.il/he/service/nursery-registration'},
  education:{phone:'073-3983960',label:'מוקד המידע של משרד החינוך',url:'https://www.gov.il/he/departments/ministry-of-education/govil-landing-page'}
 }
 function safe(url){
  try {
   const u=new URL(url)
   return u.protocol==='https:' && !u.username && !u.password && !/[\r\n]/.test(url)
  }catch{return false}
 }
 function lookup(d,book){
  if(!book||!d.kind)return null
  const family=d.kind==='family'
  const rec=family?book.offices?.[d.owner]:book.branches?.[d.id]
  if(!rec||!safe(rec.url)||rec.phone&&!/^(?:0[23489]|07\d)-\d{7}$/.test(rec.phone))return null
  if(family){
   if(d.id!=='f'+d.symbol||rec.address||!rec.phone||rec.contactUrl!==(d.contactUrl||''))return null
  }else if(d.id!=='p'+d.moe||d.name!==rec.name||d.city!==rec.city||
    (d.owner||'')!==rec.owner||(d.website||'')!==rec.website)return null
  return rec
 }
 function search(d){
  const query=d.kind==='family'?['רכזת משפחתונים',d.owner,d.city]:
    d.name.includes('· מוסד ')?['מעון',d.owner,'"'+d.moe+'"',d.city]:
    [d.name,d.city,'מעון']
  return 'https://www.google.com/search?q='+encodeURIComponent(query.filter(Boolean).join(' '))
 }
 function route(d,rec){
  if(!rec?.address||!d.moe||d.kind==='family'||d.caution||d.addressConflict)return null
  const q=encodeURIComponent(rec.address+', '+d.city)
  return {maps:'https://www.google.com/maps/search/?api=1&query='+q,waze:'https://www.waze.com/ul?q='+q}
 }
 const link=(url,label,cls='')=>safe(url)?'<a class="'+cls+'" href="'+h(url)+'" target="_blank" rel="noopener noreferrer">'+h(label)+'</a>':''
 const dial=rec=>rec?.phone?'<a class="lcDial" href="tel:'+rec.phone.replace(/\D/g,'')+'">'+h(rec.label)+' <bdi dir="ltr">'+h(rec.phone)+'</bdi></a>':''
 function quick(d,rec,city){
  const family=d.kind==='family'
  return '<div class="lcQuick">'+(dial(rec)||(!rec&&!d.website&&dial(city))||link(rec?.url||d.website||d.contactUrl||city?.url||d.source,
    d.website||rec?.url?rec?.webLabel||'אתר המסגרת':d.contactUrl?'פנייה למפעיל':city?'מידע בעירייה':family?'איתור משפחתון':'איתור לפי סמל '+d.moe,'lcMain'))+
    link(search(d),family?'חיפוש רכזת בגוגל':'חיפוש בגוגל')+'</div>'
 }
 function panel(d,rec,city){
  const family=d.kind==='family',code=family?d.symbol:d.moe
  const help=ministry[family?'family':'education']
  const nav=route(d,rec)
  const alt=d.brandSource&&/^https:\/\/[^/]+\.muni\.il\//.test(d.brandSource)?d.brandSource:''
  const text=family?'לבירור הכתובת והרישום בקשו את הרכזת ביישוב וציינו את סמל המשפחתון.':
    'בפורטל ההורים בחרו ב״חיפוש מורחב״ והדביקו את הסמל בשדה ״סמל ושם מעון״. בחרו בתוצאה ולחצו על ״איתור״.'
  const copy='<button type="button" class="lcCopy" data-copy-code="'+h(code)+'"'+(typeof document==='undefined'?' hidden':'')+'>העתקת סמל</button><span role="status"></span>'
  const municipal=!family&&city&&safe(city.url)?'<div class="lcLine">'+link(city.url,city.webLabel)+dial(city)+'</div><small>מידע עירוני כללי · נבדק ב־'+h(city.checked)+'</small>':''
  const hours=rec?.officeHours?'<p>שעות מענה של המשרד · <bdi>'+h(rec.officeHours)+'</bdi></p>':''
  const details=nav?'<div class="lcLine">'+link(nav.waze,'חיפוש הכתובת ב־Waze')+link(nav.maps,'Google Maps')+'</div>':''
  const owner=family?link(d.contactUrl,d.contactLabel||'אתר הרשות')+(rec?.url!==d.contactUrl?link(rec?.url,'פנייה למשרד'):''):
    link(rec?.url||d.website,rec?.webLabel||'אתר המסגרת','branchSite')+(rec?.url&&d.website&&rec.url!==d.website?link(d.website,'אתר נוסף של המסגרת'):'')+link(alt,'רשימת הרשות המקומית')
  const note=rec?'<div class="lcFoot">'+link(rec.url,rec.url.endsWith('.pdf')?'מקור הטלפון (PDF)':'מקור פרטי הקשר')+link(rec.reference,'מקור נוסף')+'<span>נבדק ב־'+h(rec.checked)+'</span></div>':''
  const action=family?link('https://wa.me/972732458356','WhatsApp למשרד העבודה'):link(d.source,'טלפון וכתובת בפורטל ההורים','lcMain')
  const more=family?link(d.source,'איתור במשרד העבודה'):''
  return '<section class="lcPanel" aria-label="יצירת קשר והגעה">'+
   '<div class="lcTitle"><strong>יצירת קשר והגעה</strong><a href="/info#contact/'+h(d.id)+'" target="_blank" rel="noopener noreferrer">הצעת עדכון</a></div>'+
   (nav?'<p class="lcAddr">'+h(rec.address)+', '+h(d.city)+'</p>':'')+
   '<div class="lcLine">'+dial(rec)+owner+'</div>'+hours+details+municipal+
   '<div class="lcCode"><span>סמל '+(family?'משפחתון':'מוסד')+' <bdi dir="ltr">'+h(code)+'</bdi></span>'+copy+'</div>'+
   '<p>'+text+'</p><div class="lcLine">'+action+link(search(d),family?'חיפוש רכזת בגוגל':'חיפוש בגוגל')+more+'</div>'+
   (rec?.phone&&!family?'':'<div class="lcHelp">'+dial(help)+'<span>מידע כללי בלבד</span></div>')+note+'</section>'
 }
 function supplement(rec){
  if(!rec||!safe(rec.url))return ''
  const info=[rec.address,rec.officeHours?'שעות מענה · '+rec.officeHours:''].filter(Boolean)
  return '<section class="lcPanel"><strong>פרטים שנבדקו · '+h(rec.checked)+'</strong><div class="lcLine">'+dial(rec)+link(rec.url,rec.webLabel||'מקור הפרטים')+link(rec.reference,'מקור נוסף')+'</div>'+info.map(x=>'<p>'+h(x)+'</p>').join('')+'</section>'
 }
 const api={lookup,search,route,quick,panel,dial,ministry,supplement}
 if(typeof module!=='undefined')module.exports=api
 else{
  root.ListingContact=api
  document.querySelectorAll('.lcCopy').forEach(b=>b.hidden=false)
  document.addEventListener('click',async e=>{
   const button=e.target.closest?.('button.lcCopy')
   if(!button)return
   const id=button.dataset.copyCode,status=button.nextElementSibling
   if(!/^\d{1,9}$/.test(id))return
   try{
    await navigator.clipboard.writeText(id)
    status.textContent='הסמל הועתק'
   }catch{
    const field=document.createElement('input')
    field.value=id;field.readOnly=true;field.dir='ltr'
    field.setAttribute('aria-label','סמל להעתקה ידנית')
    status.replaceChildren('העתיקו ידנית ',field)
    field.focus();field.select()
   }
  })
 }
})(globalThis)
