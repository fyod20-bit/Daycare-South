'use strict'

// A suggested class for searching, not an admission decision. The reference
// date is 1 September 2026. A center may have mixed classes and exceptions.
// No logging, storage, or network access. The optional asOf date supports tests.
function ageForDOB(isoString, asOf) {
  const guidance = 'https://www.gov.il/he/pages/tashpav-qa'
  const registration = 'https://www.gov.il/BlobFolder/service/daycare-registration/he/daycare_reg-guidelines.pdf#page=2'
  const result = (age, message, source = guidance) => ({age, message, source})
  if (isoString === '' || isoString == null) return result(-1, '')
  const birth = typeof isoString === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoString)
    ? new Date(isoString + 'T00:00:00Z') : null
  if (!birth || !Number.isFinite(birth.getTime()) || birth.toISOString().slice(0,10) !== isoString || birth.getUTCFullYear() < 1) {
    return result(-1, 'יש להזין תאריך לידה תקין.')
  }
  const today = asOf || new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date())
  if (isoString > today) return result(-1, 'תאריך הלידה בעתיד. אפשר לבחור קבוצת גיל ידנית.')
  if (isoString < '2024-01-01') return result(-1, 'מעל גיל הרישום הרגיל לתשפ״ז. במקרים חריגים כדאי לברר זכאות מול המעון.', registration)
  if (isoString < '2024-09-01') return result(2, 'בוגרים לפי הגיל ב־1.9.2026. יש לאמת את השיבוץ עם המעון.')
  if (isoString < '2025-06-01') return result(1, 'פעוטות לפי הגיל ב־1.9.2026. יש לאמת את השיבוץ עם המעון.')

  // Compute the three-month birthday with calendar months, not 90 days.
  const month = birth.getUTCMonth() + 3
  const endDay = new Date(Date.UTC(birth.getUTCFullYear(), month + 1, 0)).getUTCDate()
  const start = new Date(Date.UTC(birth.getUTCFullYear(), month, Math.min(birth.getUTCDate(), endDay)))
  const startISO = start.toISOString().slice(0,10)
  if (startISO > '2027-08-08') return result(-1, 'גיל שלושה חודשים יחול אחרי מועד הסיום הרגיל של תשפ״ז. כדאי לברר עם המעון או לבדוק את השנה הבאה.', 'https://www.gov.il/he/pages/activity-times-and-vacations')
  if (startISO > today) {
    const date = [start.getUTCDate(),start.getUTCMonth()+1,start.getUTCFullYear()].join('.')
    return result(0, 'תינוקות · לתכנון בלבד. גיל שלושה חודשים יחול ב־' + date + '. יש לברר את מועד הקליטה עם המעון.', registration)
  }
  if (isoString > '2026-06-01') return result(0, 'תינוקות · יש לברר עם המעון את תנאי הקליטה במהלך השנה.')
  return result(0, 'תינוקות לפי הגיל ב־1.9.2026. יש לאמת את השיבוץ עם המעון.')
}
if (typeof module !== 'undefined') module.exports = { ageForDOB }
