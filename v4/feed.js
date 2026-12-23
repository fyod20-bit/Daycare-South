'use strict'
const csvUrl='https://opendata.hasadna.org.il/dataset/ba3c931d-18ea-4811-a711-a09a865cc104/resource/47648aad-57a6-4f2f-830d-02fa425e954b/download/tamat-facilities.csv'
function readCSV(text){
 if (typeof text !== 'string' || text.includes('\uFFFD')) throw Error('Invalid CSV encoding')
 const rows=[];let row=[],field='',q=false
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(q&&text[i+1]==='"'){field+='"';i++}else q=!q
  }else if(!q&&(c===','||c==='\n')){
   row.push(field);field=''
   if(c==='\n'){if(row.length>1||row[0].trim())rows.push(row);row=[]}
  }else if(c!=='\r'&&c!=='\uFEFF')field+=c
 }
 if(q)throw Error('Incomplete CSV')
 if(row.length||field.trim())rows.push([...row,field])
 const fields=rows.shift()
 const required = ['symbol_mol', 'name', 'school_year', 'address_city', 'address', 'no_address',
  'lat_WGS84', 'long_WGS84', 'facility_type', 'last_updated', 'phone_main', 'owner_legal',
  'symbol_moe', 'daycare_type', 'admission_committee', 'license_status',
  ...['total', 'available'].flatMap(k => ['babies', 'toddlers', 'adults'].map(a => k + '_places_' + a))]
 if (!fields || new Set(fields).size !== fields.length || required.some(f => !fields.includes(f)) ||
     rows.some(r => r.length !== fields.length))throw Error('Unknown file')
 return rows.map(r=>Object.fromEntries(r.map((x,i)=>[fields[i],x.trim()])))
}
function stamp(s){
 const m=/^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(s)
 if(!m)return 0
 const t=Date.UTC(+m[3],+m[2]-1,+m[1]),d=new Date(t)
 return d.getUTCDate()===+m[1]&&d.getUTCMonth()===+m[2]-1?t:0
}

// The public file sometimes geocodes a rural locality as a street in a distant
// city. Apply a town-level correction only while BOTH the supplied address
// and the regional operator still support that locality. Never infer a street.
const ruralLocations = {
  // symbol: [reported city, estimated locality, street label in file, operator]
  2531: ['קרית מוצקין', 'אושה', 'אושה', 'מ.א. זבולון'],
  2607: ['רמת גן', 'אל-רום', 'אלרום', 'מ.א. גולן'],
  25900: ['חדרה', 'הגושרים', 'הגושרים', 'מ.א. גליל-עליון'],
  82537: ['באר שבע', 'אשלים', 'אשלים', 'מ.א. רמת-נגב'],
  2536: ['חיפה', 'בית אלפא', 'בית אלפא', 'מ.א. הגלבוע'],
  25107: ['ראשון לציון', 'שדה נחום', 'שדה נחום', 'מ.א. עמק המעיינות'],
  2568: ['נתניה', 'גבע', 'גבע', 'מ.א. הגלבוע'],
  6465: ['נהריה', 'דולב', 'דולב', 'מ.א. מטה-בנימין'],
  2093: ['שמשית', 'יובלים', 'יובלים', 'מ.א. משגב'],
  6196: ['ירושלים', 'כפר עציון', 'כפר עציון', 'מ.א. גוש עציון'],
  8614: ['חיפה', 'כרמיה', 'כרמיה', 'מ.א. חוף אשקלון'],
  100000: ['עפולה', 'נורית', 'נורית', 'מרכזים קהילתיים גלבוע'],
  8468: ['כוכב יאיר צור יגאל', 'סוסיא', 'סוסיא', 'מ.א. הר-חברון'],
  2426: ['ראש העין', 'אפק', 'אפק', 'מ.א. מטה-אשר'],
  6139: ['תל אביב-יפו', 'שילה', 'שילה', 'מ.א. מטה-בנימין'],
  53140: ['חיפה', 'חניתה', 'חניתה', 'מ.א. מטה-אשר']
}
// The name or regional operator conflicts with this specific source town.
// Keep the official row, with no map point until the conflict is resolved.
const disputedLocations = {
  100207: 'כוכב יאיר צור יגאל', 6622: 'תל אביב-יפו', 89441: 'שוהם', 4764: 'ערד',
  4477: 'חריש', 60150: 'חולון', 11239: 'רמלה', 100431: 'חיפה', 41042: 'ירושלים',
  6141: 'יהוד מונוסון', 2777: 'הוד השרון', 2503: 'יוקנעם עילית', 86850: 'שוהם'
}

function validPoint(p) {
  return Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    p[0] >= 29.4 && p[0] <= 33.4 && p[1] >= 34.2 && p[1] <= 35.95
}
function nationalCoverage(rows) {
  const counts = new Map()
  for (const {city} of rows) counts.set(city, (counts.get(city) || 0) + 1)
  if (rows.length < 1850 || counts.size < 550 ||
      ['ירושלים', 'חיפה', 'באר שבע', 'אשדוד', 'אשקלון', 'שדרות', 'נתיבות'].some(city => !(counts.get(city) >= 12)) ||
      !counts.has('אילת')) throw Error('Partial national file')
}

function locateDaycare(row, id, geo, fix) {
  const canonical = name => Object.hasOwn(geo.aliases || {}, name) ? geo.aliases[name] : name
  const city = canonical(fix.city || row.address_city)
  const unverified = 'כתובת לא מאומתת'
  const unknown = note => ({city, addr:unverified, pos:null, level:'unknown', note})
  const approximate = (town, note, addr = unverified) => {
    const pos = geo.towns[town]
    return {city:town, addr, pos:validPoint(pos) ? pos : null, level:validPoint(pos) ? 'town' : 'unknown', note}
  }
  const warn = 'יש אי־התאמה בפרטי היישוב במאגר. מומלץ לוודא את המיקום עם המעון לפני ההגעה.'
  const correction = ruralLocations[id]
  const [street, place] = row.address.split(',').map(s => s.trim())
  if (!fix.city && correction && city === canonical(correction[0])) {
    const [, town, label, operator] = correction
    if (row.owner_legal === operator && street.replace(/\s+\d+$/, '') === label) {
      return approximate(town, 'היישוב משוער לפי הכתובת והמפעיל. במאגר מופיע היישוב ' + row.address_city + '. יש לוודא מול המעון.')
    }
    return unknown(warn)
  }
  if (!fix.city && disputedLocations[id] && city === canonical(disputedLocations[id])) return unknown(warn)
  const note = fix.note || ''
  if (/מקלט/.test(row.address)) return approximate(city, note)
  if (validPoint(fix.pos)) {
    return {city, addr:fix.addr || unverified, pos:fix.pos, level:fix.level || 'exact', note}
  }

  const center = geo.towns[city]
  const pos = [Number(row.lat_WGS84), Number(row.long_WGS84)]
  const normalize = s => canonical(s).replace(/[^א-ת]/g, '').replace(/[יו]/g, '')
  const incompatible = place && place !== 'ישראל' && normalize(place) && normalize(place) !== normalize(city)
  if (incompatible || row.no_address !== 'False' || !street || /\||^\d+$|\s0+$/.test(street)) {
    return approximate(city, note)
  }
  if (!validPoint(center) || !validPoint(pos)) return approximate(city, note, street)
  const distance = Math.hypot((pos[0]-center[0])*111, (pos[1]-center[1])*94)
  const limit = ['ירושלים', 'חיפה', 'תל אביב-יפו'].includes(city) ? 12 :
    ['באר שבע', 'ראשון לציון', 'אשדוד', 'אשקלון', 'נתניה', 'פתח תקווה', 'בית שמש'].includes(city) ? 7.5 : 4
  if (distance > limit) return approximate(city, note)
  if (normalize(street) === normalize(city)) return approximate(city, note)
  const numbered = /\d/.test(street) && !street.includes('*') && distance > 0.025
  return {city, addr:street, pos, level:fix.level || (numbered ? 'exact' : 'near'), note}
}

function makeData(text, geo, config = {}) {
  if (!geo || !geo.towns) throw Error('Missing towns')
  const result = [], seen = new Set()
  for (const r of readCSV(text)) {
    if (r.school_year.replace(/[^א-ת]/g, '') !== 'תשפז' || r.facility_type !== 'מעון') continue
    const id = Number(r.symbol_mol)
    const date = stamp(r.last_updated)
    if (!/^\d+$/.test(r.symbol_mol) || !Number.isSafeInteger(id) || id <= 0 || seen.has(id) ||
        !r.name || !r.address_city || date < Date.UTC(2026,0,1) || date > Date.now() + 3*3600000) {
      throw Error('Invalid or duplicate daycare')
    }
    seen.add(id)
    const places = kind => ['babies', 'toddlers', 'adults'].map(age => {
      const n = r[kind + '_places_' + age]
      if (!/^\d{1,4}$/.test(n)) throw Error('Invalid vacancy count')
      return Number(n)
    })
    const available = places('available'), total = places('total')
    if (available.some((n,i) => n > total[i])) throw Error('Vacancies exceed capacity')
    const fix = config.fixed?.[id] || {}
    const rawPhone = fix.phone || r.phone_main
    const phone = /^0[0-9]{8,9}$/.test(rawPhone.replace(/\D/g, '')) ? rawPhone.replace(/[^0-9-]/g, '') : ''
    // Explicit public field list. The upstream CSV also contains manager names.
    result.push({
      id, moe:r.symbol_moe, ...locateDaycare(r, id, geo, fix), name:r.name,
      available, total, date:r.last_updated, year:r.school_year, phone, owner:r.owner_legal,
      program:r.daycare_type, committee:r.admission_committee === 'True' ? true :
        r.admission_committee === 'False' ? false : null, license:r.license_status
    })
  }
  applyLocationUpdates(result,geo)
  // Shared coordinates can mean a geocoder returned the middle of a street.
  // Downgrade conflicting street numbers to nearby rather than precise pins.
  const pointIndex = new Map()
  for (const d of result) {
    if (d.level !== 'exact' && d.level !== 'near') continue
    const key = d.pos.join(',')
    const prior = pointIndex.get(key)
    if (prior && (prior.addr !== d.addr || prior.city !== d.city)) {
      prior.level = d.level = 'near'
    } else if (!prior) pointIndex.set(key, d)
  }
  nationalCoverage(result)
  return result
}
// Keep corrections on reload, daily refresh and user imports, including
// snapshots saved before 4.3. A changed input address or operator wins.
function applyLocationUpdates(rows,geo){
  for (const row of rows) {
    const change=geo?.locations?.[row.id]
    if(!change || change.moe!==row.moe)continue
    const [city,addr,pos,owner]=change.was
    if(row.city!==city || row.addr!==addr || row.owner!==owner ||
      JSON.stringify(pos)!==JSON.stringify(row.pos))continue
    if(!validPoint(change.pos) || !geo.towns[change.city])continue
    Object.assign(row,{city:change.city,addr:change.addr,pos:change.pos,level:change.level,
      note:[row.note && !/(יישוב|מיקום|כתובת)/.test(row.note)?row.note:'',change.note].filter(Boolean).join(' '),
      corrected:true})
  }
  return rows
}
if (typeof module !== 'undefined') module.exports = { applyLocationUpdates, makeData, stamp, csvUrl, readCSV, nationalCoverage, validPoint }
