'use strict'
// Search labels and government records are separate. Only use the public
// institutional title, never an operator, generated name, address or person.
;(function(root){
 const titles={'':'הכול',daycare:'מעונות',family:'משפחתונים',garden:'גנים',nursery:'פעוטונים',unknown:'לא סווגו'}
 const single={daycare:'מעון יום',family:'משפחתון',garden:'גן',nursery:'פעוטון',unknown:'סוג לא ידוע'}
 const hints={
  daycare:'מעונות עם דיווח זמינות ומסגרות שזוהו כמעון לפי שמן.',
  family:'כולל משפחתונים עם סמל ומסגרות ששמן מתחיל ב״משפחתון״. סוג הזיהוי מצוין בכרטיס.',
  garden:'הזיהוי לפי שם המסגרת בלבד. גם מעון לפעוטות יכול להיקרא גן. בדקו אילו גילים מתקבלים.',
  nursery:'הזיהוי לפי שם המסגרת בלבד. יש לברר את גיל הקבלה ישירות מול המסגרת.',
  unknown:'אין שם ברור לסוג המסגרת, או שהשם מציין כמה סוגים. כל פרטי המקור נשמרו בכרטיס.'
 }
 const terms=new Map([
  ['מעון','daycare'],['מעונות','daycare'],['המעון','daycare'],
  ['גן','garden'],['גני','garden'],['הגן','garden'],['روضة','garden'],
  ['משפחתון','family'],['המשפחתון','family'],
  ['פעוטון','nursery'],['פעוטונים','nursery'],['הפעוטון','nursery'],['حضانة','nursery']
 ])
 function id(d){
  if(d.kind==='family')return 'family'
  if(!d.kind||d.kind==='official')return d.supplemental?'unknown':'daycare'
  const name=String(d.name||'').trim()
  if(!name||name===d.city||name===d.owner||/·\s*מוסד\s+\d+/u.test(name))return 'unknown'
  const words=name.split(/[\s"'״׳:.,/()־–—-]+/u).filter(Boolean)
  const first=terms.get(words[0])
  if(!first||words.length<2)return 'unknown'
  return words.some(word=>terms.has(word)&&terms.get(word)!==first)?'unknown':first
 }
 const inferred=d=>['private','other'].includes(d.kind)&&id(d)!=='unknown'
 function label(d){
  if(d.kind==='family')return 'משפחתון עם סמל'
  return single[id(d)]+(inferred(d)?' · לפי השם':'')
 }
 function hint(d){
  if(inferred(d))return 'הסוג זוהה לפי שם המסגרת במאגר המעונות. יש לברר את גיל הקבלה ואת הרישוי בנפרד.'
  if(id(d)==='unknown')return 'אין מספיק מידע לסיווג מדויק של המסגרת.'
  return d.kind==='family'?'משפחתון לפי קובץ הסמלים של משרד העבודה.':'מעון לפי מאגר דיווחי הזמינות.'
 }
 const api={id,label,hint,titles,hints,single}
 if(typeof module!=='undefined'&&module.exports)module.exports=api
 else root.MaonCategories=api
})(globalThis)
