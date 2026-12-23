'use strict'

// Keep the list controls in its sticky heading, above the cards and the map.
// Their handlers use the same profile, dialog and keyboard paths as the app.
window.SearchComfort=(()=>{
 let mounted=false
 const densityGlyph='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.9" class="i" aria-hidden="true"><path d="M5 10h14M5 14h14M9 4l3 3 3-3M9 20l3-3 3 3"/></svg>'
 function mount(){
  mounted=true
  $('#views').insertAdjacentHTML('afterend',
   '<button type="button" id="compactToggle" data-a="compact-results" aria-controls="rows" aria-label="תצוגה קומפקטית" aria-pressed="false">'+densityGlyph+'<span>קומפקטי</span></button>'+
   '<button type="button" id="dockFilter" data-a="filter" aria-haspopup="dialog" aria-label="סינון מעונות" title="סינון מעונות">'+icon('settings')+'<span>סינון</span></button>')
  // Existing visitors and shared deep links go directly to their results.
  if(profileText||prefs.tourDone||location.hash||prefs.scope||prefs.owner)return
  $('#browse .intro').insertAdjacentHTML('afterbegin',
   '<aside id="welcomeTour" aria-label="היכרות עם האתר">'+
    '<span>'+icon('spark')+'פעם ראשונה כאן?</span>'+
    '<button type="button" data-a="quick-tour" aria-haspopup="dialog">איך מתחילים?'+icon('left')+'</button>'+
    ib('skip-tour','close','דילוג על ההיכרות')+'</aside>')
 }
 function sync(){
  if(!mounted)mount()
  if(prefs.tourDone)$('#welcomeTour')?.remove()
  const compact=prefs.compact===true
  const toggle=$('#compactToggle')
  toggle.hidden=mode==='map'
  toggle.setAttribute('aria-pressed',String(compact))
  toggle.title=compact?'חזרה לכרטיסים מפורטים':'תצוגה קומפקטית'
  $('#rows').classList.toggle('compactResults',compact)
  $('#dockFilter').classList.toggle('on',$('#filterBtn').classList.contains('on')||age!==-1||prefs.vacant)
 }
 function density(){
  // Keep the first card being read in view instead of jumping further
  // down the list when cards above it become shorter.
  const top=$('.resulthead').getBoundingClientRect().bottom
  const anchor=$$('#rows .card').find(c=>c.getBoundingClientRect().bottom>top)
  const offset=anchor?.getBoundingClientRect().top
  prefs.compact=!prefs.compact
  remember()
  sync()
  if(anchor?.isConnected){
   const rect=anchor.getBoundingClientRect()
   const target=Math.max(offset,top-rect.height+36)
   window.scrollBy({top:rect.top-target,behavior:'instant'})
  }
 }
 function scrollResults(){
  // A sticky heading already in view ignores scrollIntoView(). The bottom
  // of the filters is the original start of the results, even far down.
  if(page!=='search')return
  const top=$('#browse .filters').getBoundingClientRect().bottom
  const mast=parseFloat(getComputedStyle(document.body).getPropertyValue('--compact-head'))||0
  window.scrollBy({top:top-mast,behavior:'instant'})
 }
 function skip(){
  const welcome=$('#welcomeTour')
  if(!welcome)return
  const focused=welcome.contains(document.activeElement)
  welcome.remove()
  prefs.tourDone=true
  remember()
  if(focused)focusOn($('#myProfile'))
 }
 function tour(){
  skip()
  const steps=[
   ['pin','איפה מחפשים?','בוחרים יישוב אחד או כמה אזורים יחד. אפשר גם להזין כתובת כדי למיין את המעונות לפי מרחק.'],
   ['baby','למי מחפשים?','בוחרים קבוצת גיל ומפעילים ״רק פנויים״. פותחים כרטיס כדי לראות מתי התקבל הדיווח ולוודא שיש מקום מול המעון.'],
   ['bell','איך נשארים מעודכנים?','דרך ״החיפושים שלי״ שומרים את החיפוש בשם ומחליטים אם לקבל התראות. בלחיצה על הלב שומרים מעון במועדפים.']
  ]
  dialog('quick-tour','איך מתחילים?',
   '<ol class="tourSteps">'+steps.map(([glyph,title,body])=>
    '<li><span>'+icon(glyph)+'</span><div><h3>'+title+'</h3><p>'+body+'</p></div></li>').join('')+'</ol>'+
   '<div class="tourActions">'+button('tour-areas',icon('pin')+'בחירת יישובים ואזורים','primary')+button('close','סגירה','soft')+'</div>',
   'tourDialog')
 }
 function start(){
  closeDialog()
  if(page!=='search')navigate('search')
  window.scrollTo(0,0)
  focusOn($('#myProfile'))
  openAreas()
 }
 return {sync,scrollResults,actions:{'compact-results':density,'quick-tour':tour,'skip-tour':skip,'tour-areas':start}}
})()
