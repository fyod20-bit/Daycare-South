'use strict'
// The browser and the Pages build enforce the same limits. Drafts carry
// public facts only. Repository authorization is required for any change.
;(function(root){
 const keys=['phone','label','url','webLabel','address','reference','officeHours']
 function check(ok,message){if(!ok)throw Error(message)}
 function clean(value){
  check(typeof value==='string'&&value.trim()===value&&value.length,'יש להסיר רווחים ושדות ריקים')
  check(!/[<>\u0000-\u001f\u007f@\u202a-\u202e\u2066-\u2069]/.test(value),'אין להוסיף טקסט פרטי או תווים מיוחדים')
  check(!/(?:^|\D)(?:0|[+]?972[- ]?)5\d[- .]?\d{3}[- .]?\d{4}(?!\d)/.test(value),'אין לפרסם מספר אישי או נייד')
 }
 function source(raw){
  let u,decoded
  try{u=new URL(raw);decoded=decodeURIComponent(raw)}catch{}
  check(u&&decoded&&raw.length<=500&&/^https:\/\/[^\s\\]+$/.test(raw)&&!u.username&&!u.password&&/\.[a-z]{2,}$/i.test(u.hostname),'נדרש קישור ציבורי מלא המתחיל ב־https://')
  clean(decoded)
  check(!/(^|\.)(?:wa\.me|whatsapp\.com|t\.me|bit\.ly|tinyurl\.com|localhost)$/i.test(u.hostname),'נדרש קישור ישיר למקור הארגוני')
  for(const k of u.searchParams.keys())check(!/key|token|secret|email|phone|origin|^from$|notes?|password|auth|session/i.test(k),'הקישור כולל מידע שאינו מיועד לפרסום')
 }
 function validate(record,row){
  check(record&&typeof record==='object'&&!Array.isArray(record),'מבנה שינוי שגוי')
  const {id,stamp,version,date,fields,restore}=record
  check(Object.keys(record).sort().join()===(fields?'date,fields,id,stamp,version':'date,id,restore,stamp,version'),'שדות לא מוכרים')
  check(id===row.target&&/^[pf]?\d+$/.test(id)&&stamp===row.stamp,'פרטי הזיהוי השתנו. יש לרענן ולבדוק שוב')
  check(Number.isInteger(version)&&version===row.version+1&&version<=99999,'קיים עדכון חדש יותר. יש לרענן')
  check(typeof date==='string'&&/^20\d\d-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'נדרש תאריך אימות תקין')
  if(!fields){
   check(Number.isInteger(restore)&&restore>=0&&restore<row.version,'יש לבחור גרסה קודמת')
   return
  }
  check(typeof fields==='object'&&!Array.isArray(fields)&&fields.url,'נדרש קישור שבו אפשר לאמת את המידע')
  for(const [k,v] of Object.entries(fields)){
   check(keys.includes(k),'שדה שאינו מיועד לפרסום')
   clean(v)
   if(k==='url'||k==='reference')source(v)
   else check(v.length<=90,'שדה ארוך מדי')
  }
  if(fields.phone||fields.label||row.family){
   check(/^(?:0[23489]|07\d)-\d{7}$/.test(fields.phone),'יש להזין טלפון משרדי בפורמט 03-1234567 או 073-1234567')
   check(fields.label&&fields.label.length>=3,'ציינו למי שייך הטלפון')
  }
  check(!row.family||(!fields.address&&!fields.webLabel),'למשפחתון מותר לעדכן רק פרטי משרד משותפים')
  if(fields.address){
   check(!row.blockRoute&&/^[א-תa-zA-Zء-ي][א-תa-zA-Zء-ي\d ,׳״."'\-]{1,72}\s[1-9]\d{0,3}[א-ת]?$/.test(fields.address),'נדרשת כתובת עסקית תואמת הכוללת רחוב ומספר')
  }
  if(fields.officeHours)check(/\d/.test(fields.officeHours)&&!/\d{5}/.test(fields.officeHours),'ציינו את שעות המענה של המשרד')
 }
 function filename(r){return r.id+'-'+String(r.version).padStart(5,'0')+'.json'}
 function values(rec){
  return Object.fromEntries(keys.filter(k=>rec?.[k]).map(k=>[k,rec[k]]))
 }
 const api={keys,validate,filename,values}
 if(typeof module!=='undefined')module.exports=api
 else root.MaonReview=api
})(globalThis)
