'use strict'
// Only public identifiers, never a visitor's search, profile or notes.
const get=id=>document.getElementById(id)
const address=get('mail').textContent.trim()
const reason=get('reason')
let symbol=''
function draft(){
 const label=reason.value+(symbol?' · סמל '+symbol:'')
 const body=['שלום,','',reason.value,symbol?'סמל מעון '+symbol:'','', 'פרטים נוספים',''].join('\r\n')
 get('send').href='mailto:'+address+'?subject='+encodeURIComponent('מעון קרוב · '+label)+'&body='+encodeURIComponent(body)
}
function destination(){
 const match=location.hash.match(/^#contact\/(\d{1,9})(?:\/(review))?$/)
 if(match){
  symbol=match[1]
  get('symbol').hidden=false
  get('symbol').textContent='סמל מעון '+symbol
  reason.selectedIndex=match[2]?5:1
  get('contact').focus({preventScroll:true})
  get('contact').scrollIntoView({block:'start'})
 }else if(location.hash==='#contact'){
  symbol=''
  get('symbol').hidden=true
  get('symbol').textContent=''
  reason.selectedIndex=0
 }
 draft()
}
get('compose').hidden=false
reason.addEventListener('change',draft)
get('copy').onclick=async()=>{
 try{
  await navigator.clipboard.writeText(address)
  get('copyStatus').textContent='הכתובת הועתקה'
 }catch{
  const range=document.createRange()
  range.selectNodeContents(get('mail'))
  const selection=window.getSelection()
  selection.removeAllRanges();selection.addRange(range)
  get('copyStatus').textContent='הכתובת מסומנת. אפשר להעתיק אותה ידנית.'
 }
}
window.addEventListener('hashchange',destination)
destination()
