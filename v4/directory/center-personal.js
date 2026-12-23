'use strict'

// The build projects public inputs for the same local calculation as the map.
// The browser reads one local profile only on demand, without a network call.
;(function(){
  if(typeof module!=='undefined' && module.exports){
    const sources = new Map(require('../snapshot.json').map(d=>[d.id,d]))
    const branches = require('../branches.json')
    const facts = require('../../facts.json')
    const notes = require('../../notes.json')
    function panel(r,points){
      const {id,moe,owner,date,available,total}=r
      if(!Number.isSafeInteger(id)||id<1)throw new Error('Invalid daycare id')
      const src=sources.get(id), b=branches.centers[id]
      const original=src && src.moe===moe && src.owner===owner
      const branch=b && b.moe===moe && b.owner===owner ? b : {}
      const old=original && facts[id] || {}
      const shelter=branch.shelter || old.shelter
      const stories=[...(original && notes.stories[id] || []),...(branch.stories || []),...(branches.policies[owner] || [])]
      const review=stories.find(s=>s.kind==='חוות דעת' && s.txt && s.by && /^https:\/\//.test(s.url))
      // A center of town may be used as an estimate only. It is not a
      // destination for routing, nor is it the street address for JSON-LD.
      const data={
        id,date,available,total,
        pos:original ? src.pos : r.pos, level:branch.caution?'near':r.level,
        points:points.slice(-2),
        facts:{
          hours:r.hours?.scope==='branch'?r.hours:undefined,
          shelter:shelter?.text && shelter.url ? {text:true,url:true}:undefined
        },
        stories:review?[{kind:review.kind,txt:true,by:true,url:review.url}]:[]
      }
      const attr=JSON.stringify(data).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      return `<details class="box center-personal" data-center-match="${attr}" data-nosnippet>
        <summary><strong>המעקב שלי והתאמה אישית</strong></summary>
        <p class="muted">הפרטים האישיים מוצגים בדפדפן הזה בלבד ואינם כלולים בקישור השיתוף.</p>
        <div data-my-center translate="no"></div>
        <noscript>כדי לראות את המעקב האישי יש להפעיל JavaScript.</noscript>
        <div class="actions">
          <a class="soft" href="/#daycare=${id}&amp;tab=track">עריכת מעקב וביקור</a>
          <a class="soft" href="/#daycare=${id}">מועדפים והשוואה</a>
          <a class="soft" href="/#family">ללוח המשפחתי</a>
        </div>
      </details>`
    }
    module.exports={panel}
    return
  }

  const box=document.querySelector('[data-center-match]')
  if(!box)return
  const target=box.querySelector('[data-my-center]')
  const key='maon-national-27:profile41'
  const stages=['טרם בדקתי','התקשרתי','נקבע ביקור','מעוניין','לא מתאים']
  const questions=['ביררתי שיש מקום לקבוצת הגיל ולמועד הכניסה שלנו','ראיתי את הכיתה, החצר ואזורי השינה','שאלתי כמה אנשי צוות נמצאים עם הילדים בכל משמרת','בדקתי את הרישיון ואת פרטי המפעיל','שאלתי על מרחב מוגן ועל פינוי כל הילדים בשעת הצורך','ביררתי על הכשרת הצוות ועזרה ראשונה','שאלתי על הסתגלות, שינה, תזונה ואלרגיות','ביררתי איך מתקבלים דיווחים ועדכונים מהצוות','וידאתי שעות, ימי שישי, חופשות ועלויות']
  const ages=['תינוקות','פעוטות','בוגרים']
  const statuses={yes:'מתאים',no:'לא מתאים',partial:'לבירור',unknown:'לבירור'}
  const node=(tag,text='')=>{
    const el=document.createElement(tag)
    el.textContent=text
    return el
  }
  const field=(list,label,value)=>{
    if(typeof value!=='string'||!value.trim())return
    const row=node('div')
    row.append(node('dt',label),node('dd',value))
    list.append(row)
  }

  function render(){
    target.replaceChildren()
    if(!box.open||document.hidden)return
    let profile
    try{profile=JSON.parse(localStorage.getItem(key))}
    catch{target.append(node('p','אין גישה לנתונים האישיים בדפדפן הזה.'));return}
    const d=JSON.parse(box.dataset.centerMatch)
    const rec=profile?.records?.[d.id] || {}
    const prefs=profile?.prefs || {}
    const age=Number.isInteger(prefs.age) && ages[prefs.age] ? prefs.age : -1
    if(age!==-1){
      const free=d.total[age]?'מקומות פנויים '+d.available[age]+' מתוך '+d.total[age]:'אין דיווח על כיתה'
      target.append(node('p','קבוצת הגיל שבחרתי · '+ages[age]+' · '+free+' · '+d.date))
    }
    const mine=node('dl')
    if(rec.star===true)field(mine,'מועדפים','המעון שמור')
    if(Array.isArray(profile?.compare) && profile.compare.includes(String(d.id)))field(mine,'השוואה','המעון ברשימת ההשוואה')
    if(Number.isInteger(rec.stage))field(mine,'סטטוס',stages[rec.stage])
    if(/^\d{4}-\d\d-\d\d$/.test(rec.visit))field(mine,'תאריך הביקור',rec.visit.split('-').reverse().join('.'))
    for(const [k,label] of [['visitTime','שעת הביקור'],['notes','הערות אישיות'],['opens','פתיחה'],['closes','סגירה'],['hours','שעות פעילות'],['shelter','מיגון'],['ratio','יחס צוות וילדים']])field(mine,label,rec[k])
    field(mine,'אופי המסגרת',({religious:'דתי',secular:'חילוני',mixed:'משולב'})[rec.orientation])
    field(mine,'קיים מיגון',({yes:'כן',no:'לא'})[rec.shelterStatus])
    if(mine.childElementCount)target.append(node('h3','פרטי המעקב שלי'),mine)
    {
      const checks=Array.isArray(rec.checks)?rec.checks:[]
      const list=node('ul')
      const done=questions.filter((q,i)=>checks.includes(i)).length
      questions.forEach((q,i)=>list.append(node('li',(checks.includes(i)?'נבדק · ':'טרם נבדק · ')+q)))
      const visit=node('details')
      visit.append(node('summary','רשימת בדיקה לביקור · '+done+' מתוך '+questions.length+' נבדקו'),list)
      if(!mine.childElementCount&&!prefs.match)target.append(node('p','אפשר לשמור מעקב ולסמן מה כבר ביררתם במהלך הביקור.'))
      target.append(visit)
    }
    if(prefs.match && (!window.UnifiedMatch||!window.DaycareMatch)){
      target.append(node('p','חישוב ההתאמה אינו זמין כרגע. נסו לרענן את העמוד.'))
      return
    }
    const p=window.UnifiedMatch?.portable(prefs.match)
    if(p){
      const gain=p.recentOpen?window.UnifiedMatch.gain(d.points,age):null
      const s=window.DaycareMatch.calculate(d,{...p,age},d.facts,d.stories,rec,gain)
      if(s.reasons.length){
        const list=node('dl')
        for(const reason of s.reasons)field(list,reason.name,(reason.weight?statuses[reason.status]+' · ':'')+reason.detail)
        target.append(node('h3',s.score==null?'התאמה להעדפות שלי':s.score+'% התאמה להעדפות שלי'),list)
        if(s.criteria)target.append(node('p',s.matched+' מתוך '+s.criteria+' דרישות אושרו. לכל דרישה משקל שווה. הנתון מתייחס להעדפות שלכם בלבד.'))
      }
      if(p.refill)target.append(node('p','כתובות החיפוש האישי לא נשמרו. לחישוב מרחק זמני חזרו לחיפוש במפה.'))
    }

  }
  box.addEventListener('toggle',render)
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)render()})
  window.addEventListener('pagehide',()=>target.replaceChildren())
  window.addEventListener('pageshow',render)
  document.addEventListener('visibilitychange',render)
  if(box.open)render()
})()
