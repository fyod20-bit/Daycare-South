'use strict'

// This editor only returns a new set of preferences on explicit save. The
// caller controls storage and must remove location fields unless opted in.
;(function () {
  const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
  const pointKeys = ['home','work']
  const ages = ['כל הגילים','תינוקות','פעוטות','בוגרים']
  const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jerusalem'}).format(new Date())
  const heading = (glyph,text) => '<h3>'+icon(glyph)+text+'</h3>'
  const tick = (id,label,note='') => `<label class="mpTick"><input id="mp-${id}" type="checkbox"><span>${label}${note?'<small>'+note+'</small>':''}</span></label>`
  function locationBlock(key,label,useOrigin) {
    return `<div class="mpLocation" id="mp-block-${key}">
      <div class="mpLabel"><label for="mp-${key}">${label}</label>
      ${useOrigin?`<button type="button" class="mpOrigin">${icon('pin')}שימוש בנקודת החיפוש</button>`:''}</div>
      <div class="mpAddress">
        <div class="mpBox">
          <input type="text" id="mp-${key}" autocomplete="off" maxlength="140" spellcheck="false" enterkeyhint="search"
            role="combobox" aria-controls="mp-list-${key}" aria-expanded="false" aria-autocomplete="list" placeholder="רחוב, מספר ויישוב">
          <button type="button" class="mpRemove" hidden aria-label="ניקוי ${label}">${icon('close')}</button>
        </div>
        <select class="mpRadius" aria-label="מרחק מרבי ליד ${label}" disabled>
          <option value="0">ללא הגבלה</option>
          ${[1,2,3,5,10,15,20,30].map(n=>`<option value="${n}">עד ${n} ק״מ</option>`).join('')}
        </select>
      </div>
      <div id="mp-list-${key}" class="mpSuggestions" role="listbox" aria-label="הצעות עבור ${label}" hidden></div>
      <small class="mpHint" role="status"></small>
    </div>`
  }

  function show({profile,geo,age,origin,originLabel,originHint,dialog,close,save,notice,lookup}) {
    const p = profile || {}
    const html = `<form id="mpForm" autocomplete="off" novalidate dir="rtl">
      <div class="mpBody">
        <div class="mpIntro"><b>מה חשוב לכם במעון?</b>
          <p>בחרו רק את מה שחשוב למשפחה שלכם. ליד כל מעון תראו מה מתאים ומה עדיין כדאי לברר.</p></div>
        <section>
          ${heading('baby','קבוצת גיל ומועד כניסה')}
          <div class="mpAges" role="group" aria-label="קבוצת גיל לחיפוש האישי">
            ${ages.map((label,i)=>`<button type="button" data-mpage="${i-1}" aria-pressed="false">${label}</button>`).join('')}
          </div>
          <details id="mpBirthHelp">
            <summary>בחירת קבוצה לפי תאריך לידה</summary>
            <label>תאריך לידה<input type="date" id="mp-birth" dir="ltr" autocomplete="off" max="${today()}"></label>
            <small>התאריך משמש לחישוב בלבד. רק קבוצת הגיל תישמר.</small>
            <p id="mp-suggestion" role="status"></p>
          </details>
          <label class="mpEntry">כניסה רצויה <span>לא חובה</span><input id="mp-entry" type="date" dir="ltr" min="2026-09-01" max="2027-08-31"></label>
          <small id="mp-entry-note" hidden>הזמינות מפורטת לפי מועד הפרסום. יש לוודא עם המעון שיש מקום בתאריך שבחרתם.</small>
          ${tick('availability','להתחשב במקומות פנויים לפי הפרסום האחרון')}
        </section>
        <section>
          ${heading('pin','קרוב לבית או לעבודה')}
          <small>אפשר לבחור כתובת אחת, שתיים או לדלג. המרחק בקו אווירי.</small>
          ${locationBlock('home','כתובת הבית',validPoint(origin))}
          ${locationBlock('work','כתובת העבודה',validPoint(origin))}
          ${tick('persistLocation','לזכור את הכתובות בדפדפן הזה','הכתובות נשארות במכשיר ולא ייכללו בשיתוף. ללא סימון הן יימחקו בטעינה מחדש.')}
        </section>
        <section>
          ${heading('clock','שעות והעדפות')}
          <div class="mpPair">
            <label>הגעה בבוקר<input id="mp-start" type="time" dir="ltr"></label>
            <label>איסוף<input id="mp-end" type="time" dir="ltr"></label>
          </div>
          <label>אופי המסגרת
            <select id="mp-orientation"><option value="any">אין העדפה</option><option value="religious">דתי</option><option value="secular">חילוני</option><option value="mixed">משולב</option></select>
          </label>
          ${tick('shelter','חשוב לי שיהיה מיגון','ההתאמה נקבעת לפי מה שביררתם עם המעון.')}
          ${tick('recentOpen','עדיפות למעונות שנוספו בהם מקומות','ההשוואה דורשת שני דיווחים בתוך 14 יום. אם חסר דיווח, תופיע הערה.')}
          ${tick('reviews','לציין אם יש חוות דעת עצמאית','חוות הדעת מוצגות למידע בלבד ואינן משנות את הציון.')}
        </section>
        <details class="mpAbout"><summary>איך מחושבת ההתאמה?</summary>
          <p>האחוז מראה כמה מהדרישות שנבחרו אושרו לפי הנתונים הזמינים. לכל דרישה משקל שווה. מידע חסר או משוער מסומן לבירור. בחירת כתובת בלי טווח משמשת למיון בלבד.</p></details>
        ${profile?`<details class="mpDelete"><summary>מחיקת ההעדפות שלי</summary>
          <p>החיפוש האישי והכתובות שנשמרו בו יימחקו. המועדפים והמעקב יישארו.</p>
          <button class="danger" type="button" id="mp-delete">מחיקת החיפוש האישי</button></details>`:''}
      </div>
      <div class="mpBottom">
        <p id="mp-error" role="alert" hidden></p>
        <div><button type="submit" class="primary">${icon('check')}שמירה והצגת התאמות</button>
        <button type="button" id="mp-reset">איפוס</button></div>
      </div>
    </form>`
    dialog('profile','החיפוש שלי',html,'profileModal')
    const form = document.getElementById('mpForm')
    const get = id => form.querySelector('#mp-'+id)
    const selectAge = n => {
      for(const b of form.querySelectorAll('[data-mpage]')) b.setAttribute('aria-pressed',String(+b.dataset.mpage===n))
    }
    const currentAge = () => +form.querySelector('[data-mpage][aria-pressed=true]').dataset.mpage
    const initialAge = p.age ?? age
    selectAge([0,1,2].includes(initialAge)?initialAge:-1)
    for(const b of form.querySelectorAll('[data-mpage]')) b.onclick=()=>{
      selectAge(+b.dataset.mpage)
      get('birth').value=''
      get('suggestion').textContent=''
      form.querySelector('#mpBirthHelp').open=false
      clearError()
    }
    const clearError = () => { get('error').hidden=true }
    function error(msg,field){
      get('error').textContent=msg
      get('error').hidden=false
      field.focus({preventScroll:true})
      field.scrollIntoView({block:'center'})
    }
    form.addEventListener('input',clearError)
    get('birth').oninput=()=>{
      const r=ageForDOB(get('birth').value)
      get('suggestion').textContent=r.message||''
      selectAge(r.age)
    }
    for(const k of ['entry','start','end']) get(k).value=p[k]||''
    if(['religious','secular','mixed'].includes(p.orientation)) get('orientation').value=p.orientation
    for(const k of ['reviews','recentOpen','shelter','persistLocation'])get(k).checked=p[k]===true
    get('availability').checked=p.availability??true
    const updateEntry=()=>{
      get('entry-note').hidden=!get('entry').value
      get('availability').closest('label').hidden=!!get('entry').value
    }
    get('entry').oninput=updateEntry
    updateEntry()

    const addresses={}
    function bindLocation(key) {
      const field=get(key),block=get('block-'+key),list=get('list-'+key)
      const erase=block.querySelector('.mpRemove'),hint=block.querySelector('.mpHint')
      const use=block.querySelector('.mpOrigin'),range=block.querySelector('.mpRadius')
      const distanceKey=key==='home'?'radius':'workRadius'
      let choices=[],cursor=-1,selection=null
      function dismiss(){
        list.hidden=true
        field.setAttribute('aria-expanded','false')
        field.removeAttribute('aria-activedescendant')
        cursor=-1
      }
      function setLocation(option){
        selection=option
        field.value=option?.name||''
        erase.hidden=!field.value
        range.disabled=!selection
        block.classList.toggle('mpSet',!!selection)
        hint.textContent=option?(option.approx?'המיקום משוער. כדאי לדייק את הכתובת.':'כתובת נבחרה'):''
        dismiss()
        clearError()
      }
      function choose(i){
        const option=choices[i]
        if(!option)return
        setLocation({name:option.name,p:option.p,approx:!!option.s||option.type!=='מספר בית'})
        field.blur()
      }
      function suggest(){
        if(!field.value.trim()||selection){dismiss();return}
        const refresh=()=>{
          if(field.isConnected&&field===document.activeElement&&!selection&&cursor<0)suggest()
        }
        choices=(lookup?lookup(field.value,refresh):suggestions(field.value,geo,'')).filter(x=>validPoint(x.p))
        list.replaceChildren()
        cursor=-1
        field.removeAttribute('aria-activedescendant')
        choices.forEach((it,i)=>{
          const b=document.createElement('button')
          b.type='button'
          b.id='mp-'+key+'-option-'+i
          b.setAttribute('role','option')
          b.setAttribute('aria-selected','false')
          const name=document.createElement('span'),type=document.createElement('small')
          name.textContent=it.name
          type.textContent=it.type
          b.append(name,type)
          b.onclick=()=>choose(i)
          list.append(b)
        })
        list.hidden=!choices.length
        field.setAttribute('aria-expanded',String(!!choices.length))
        hint.textContent=choices.length?'בחרו מיקום מהרשימה':'לא נמצאה כתובת. נסו רחוב ויישוב, או בחרו נקודה במפה לפני פתיחת החיפוש האישי.'
      }
      field.oninput=()=>{
        selection=null
        erase.hidden=!field.value
        range.disabled=true
        hint.textContent=''
        block.classList.remove('mpSet')
        suggest()
      }
      field.onfocus=()=>{if(selection)field.select();else suggest()}
      field.onkeydown=e=>{
        if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();dismiss();return}
        if(e.key==='Enter'){
          e.preventDefault()
          if(selection){field.blur();return}
          if(list.hidden)suggest()
          if(cursor>=0)choose(cursor)
          else if(!list.hidden&&choices.length===1)choose(0)
          else if(!list.hidden)error('בחרו כתובת מהרשימה',field)
          return
        }
        if(!['ArrowDown','ArrowUp'].includes(e.key)||list.hidden)return
        e.preventDefault()
        const direction=e.key==='ArrowDown'?1:-1
        cursor=cursor<0?(direction===1?0:choices.length-1):(cursor+direction+choices.length)%choices.length
        for(const b of list.children)b.setAttribute('aria-selected','false')
        const current=list.children[cursor]
        current.setAttribute('aria-selected','true')
        field.setAttribute('aria-activedescendant',current.id)
        current.scrollIntoView({block:'nearest'})
      }
      form.addEventListener('pointerdown',e=>{if(!block.contains(e.target))dismiss()})
      form.addEventListener('focusin',e=>{if(!block.contains(e.target))dismiss()})
      erase.onclick=()=>{setLocation(null);field.focus()}
      if(use){
        use.title=originLabel||'נקודת החיפוש במפה'
        use.onclick=()=>setLocation({name:originLabel||'נקודה במפה',p:origin,approx:!!originHint})
      }
      if(validPoint(p[key])) setLocation({name:p[key+'Label']||'נקודה במפה',p:p[key],approx:!!p[key+'Approx']})
      const limit=Number(p[distanceKey]??3)
      if(Number.isFinite(limit)&&limit>=0){
        if(![...range.options].some(o=>+o.value===limit))range.add(new Option('עד '+limit+' ק״מ',String(limit)))
        range.value=String(limit)
      }
      return {
        reset(){setLocation(null);range.value='3'},
        store(result){
          if(!field.value.trim())selection=null
          if(field.value.trim()&&(!selection||selection.name!==field.value)){
            suggest()
            error('יש לבחור כתובת מהרשימה או לנקות את השדה',field)
            return false
          }
          result[key]=selection ? selection.p.slice() : null
          result[key+'Label']=selection?.name||''
          result[key+'Approx']=!!selection?.approx
          result[distanceKey]=+range.value
          return true
        }
      }
    }
    for(const key of pointKeys)addresses[key]=bindLocation(key)
    get('reset').onclick=()=>{
      form.reset()
      selectAge(-1)
      for(const k of ['availability','persistLocation','reviews','shelter','recentOpen'])get(k).checked=false
      for(const k of ['entry','birth','start','end'])get(k).value=''
      get('orientation').value='any'
      get('suggestion').textContent=''
      for(const key of pointKeys)addresses[key].reset()
      for(const el of form.querySelectorAll('details'))el.open=false
      updateEntry()
      form.parentElement.scrollTop=0
      if(notice)notice('הטופס אופס. ההעדפות יתעדכנו לאחר שמירה.')
    }
    const modal=form.closest('dialog')
    modal.addEventListener('close',()=>{form.remove()},{once:true})
    if(get('delete'))get('delete').onclick=()=>{close();save(null)}
    form.onsubmit=e=>{
      e.preventDefault()
      const output={age:currentAge(),entry:get('entry').value,start:get('start').value,end:get('end').value,
        orientation:get('orientation').value,shelter:get('shelter').checked,reviews:get('reviews').checked,recentOpen:get('recentOpen').checked,
        availability:get('availability').checked,persistLocation:get('persistLocation').checked}
      if(!get('birth').validity.valid||(get('birth').value&&output.age<0)){
        form.querySelector('#mpBirthHelp').open=true
        return error('בדקו את התאריך או בחרו קבוצת גיל ידנית',get('birth'))
      }
      if(!get('entry').validity.valid)return error('בחרו מועד כניסה בין ספטמבר 2026 לאוגוסט 2027',get('entry'))
      if(get('birth').value&&output.entry&&output.entry<get('birth').value)return error('מועד הכניסה קודם לתאריך הלידה',get('entry'))
      for(const key of pointKeys)if(!addresses[key].store(output))return
      for(const k of ['start','end'])if(!get(k).validity.valid)return error('בדקו את השעה',get(k))
      if(output.start&&output.end&&output.start>=output.end)return error('שעת האיסוף צריכה להיות אחרי שעת ההגעה',get('end'))
      if(!output.home&&!output.work)output.persistLocation=false
      if(output.age<0&&!output.availability&&!output.home&&!output.work&&!output.entry&&!output.start&&!output.end&&output.orientation==='any'&&!output.shelter&&!output.reviews&&!output.recentOpen){
        return error('בחרו לפחות העדפה אחת לחיפוש',get('availability'))
      }
      close()
      save(output)
    }
  }
  window.MatchProfile={show}
})()
