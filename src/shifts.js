import * as XLSX from 'xlsx'

export const MONTH_NAMES_IT = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno',
  'Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre']

export const STATIC_SHIFTS = {"2026-01":{"3":"H","4":"H","5":"H","6":"H","11":"A","12":"A","13":"H","14":"H","18":"stn","19":"T","20":"T","21":"T","22":"T","23":"T","27":"L","28":"L","29":"DH","30":"DH"},"2026-02":{"4":"H","5":"H","6":"H","7":"H","12":"DH","13":"DH","14":"DH","15":"DH","20":"H","21":"H","22":"H","23":"A","27":"T","28":"DH"},"2026-03":{"1":"DH","2":"DH","3":"DH","8":"DH","9":"DH","10":"DH","11":"DH","16":"DH","17":"DH","18":"DH","19":"DH","24":"H","25":"H","26":"H","27":"H","31":"T"},"2026-04":{"1":"DH","2":"bri","3":"DH","4":"L","9":"H","10":"vrn","11":"H","12":"H","17":"N","18":"N","19":"N","20":"N","25":"N","26":"N","27":"N","28":"N"},"2026-05":{"3":"N","4":"N","7":"N","8":"N","9":"N","10":"N","15":"N","16":"N","17":"N","18":"N","23":"N","24":"N","25":"N","26":"N","31":"N"},"2026-06":{"1":"N","2":"N","3":"N","8":"N","9":"N","10":"N","11":"N","16":"N","17":"N","18":"N","19":"N","24":"L","25":"L","26":"L","27":"L"},"2026-07":{"2":"N","3":"N","4":"N","5":"N","9":"D","10":"D","11":"D","12":"D","18":"N","19":"N","20":"N","21":"N","26":"N","27":"N","28":"N","29":"N"},"2026-08":{"3":"N","4":"N","5":"N","6":"N","11":"trn","12":"trn","13":"trn","14":"trn","19":"N","20":"N","21":"N","22":"N","27":"N","28":"N","29":"N","30":"N"},"2026-09":{"4":"N","5":"N","6":"N","7":"N","12":"N","13":"N","14":"N","15":"N","20":"N","21":"N","22":"N","23":"N","28":"N","29":"N","30":"N"},"2026-10":{"1":"N","6":"N","7":"N","8":"N","9":"N","14":"N","15":"N","16":"N","17":"N","22":"N","23":"N","24":"N","25":"N","30":"N","31":"N"},"2026-11":{"1":"N","2":"N","7":"N","8":"N","9":"N","10":"N","15":"N","16":"N","17":"N","18":"N","23":"N","24":"N","25":"N","26":"N"},"2026-12":{"1":"N","2":"N","3":"N","4":"N","9":"N","10":"N","11":"N","12":"N","17":"N","18":"N","19":"N","20":"N","25":"N","26":"N","27":"N","28":"N"},"2027-01":{"2":"N","3":"N","4":"N","5":"N","10":"N","11":"N","12":"N","13":"N","18":"N","19":"N","20":"N","21":"N","26":"N","27":"N","28":"N","29":"N"}}

export const BASE_MAP = {
  "2026-01":"BGY","2026-02":"BGY","2026-03":"BGY",
  "2026-04":"BGY→MXP","2026-05":"MXP","2026-06":"MXP",
  "2026-07":"MXP","2026-08":"MXP","2026-09":"MXP",
  "2026-10":"MXP","2026-11":"MXP","2026-12":"MXP","2027-01":"MXP"
}

export function getShiftClass(code) {
  if (!code) return ''
  const c = code.toUpperCase()
  if (c === 'N' || c === 'H') return 'shift-night'
  if (c === 'D')   return 'shift-day'
  if (c === 'DH')  return 'shift-dh'
  if (c === 'L')   return 'shift-leave'
  if (c === 'A')   return 'shift-absent'
  if (c === 'T')   return 'shift-train'
  if (c === 'STN') return 'shift-standby'
  return 'shift-deploy'
}

export function getShiftLabel(code) {
  if (!code) return ''
  const c = code.toUpperCase()
  if (c === 'N' || c === 'H') return 'NOTTE'
  if (c === 'D')   return 'GIORNO'
  if (c === 'DH')  return 'GIORNO'
  if (c === 'L')   return 'FERIE'
  if (c === 'A')   return 'ASSENTE'
  if (c === 'T')   return 'FORM.'
  if (c === 'STN') return 'STANDBY'
  return code.toUpperCase()
}

export function countShifts(monthData) {
  const c = { night:0, day:0, dh:0, leave:0, absent:0, train:0, standby:0, deploy:0 }
  Object.values(monthData).forEach(v => {
    const u = (v||'').toUpperCase()
    if (u==='N'||u==='H') c.night++
    else if (u==='D')  c.day++
    else if (u==='DH') c.dh++
    else if (u==='L')  c.leave++
    else if (u==='A')  c.absent++
    else if (u==='T')  c.train++
    else if (u==='STN') c.standby++
    else if (v)        c.deploy++
  })
  return c
}

export function parseRosterExcel(buffer) {
  const wb = XLSX.read(buffer, { type: 'array' })

  const monthsConfig = [
    ['Jan 26', ['BGY'], 2026, 1],
    ['Feb 26', ['BGY'], 2026, 2],
    ['Mar 26', ['BGY'], 2026, 3],
    ['Apr 26', ['BGY','MXP'], 2026, 4],
    ['May 26', ['MXP'], 2026, 5],
    ['Jun 26', ['MXP'], 2026, 6],
    ['Jul 26', ['MXP'], 2026, 7],
    ['Aug 26', ['MXP','TRN'], 2026, 8],
    ['Sept 26', ['MXP'], 2026, 9],
    ['Oct 26', ['MXP'], 2026, 10],
    ['Nov 26', ['MXP'], 2026, 11],
    ['Dec 26', ['MXP'], 2026, 12],
    ['Jan 27', ['MXP'], 2027, 1],
  ]

  const result = {}

  for (const [sheetName, bases, year, month] of monthsConfig) {
    const ws = wb.Sheets[sheetName]
    if (!ws) continue

    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null })

    // Row index 2 = day numbers (col 7+ = days)
    const dayRow = rows[2] || []

    // Find Lollino rows matching target bases
    const lollinoRows = []
    for (const row of rows) {
      const name = row[1]
      const base = (row[0] || '').toString().trim()
      if (typeof name === 'string' && name.includes('Lollino')) {
        if (!bases.length || bases.includes(base)) {
          lollinoRows.push(row)
        }
      }
    }

    const monthShifts = {}
    for (const row of lollinoRows) {
      for (let col = 7; col < dayRow.length; col++) {
        const dayNum = dayRow[col]
        if (typeof dayNum !== 'number') continue
        const day = Math.round(dayNum)
        if (day in monthShifts) continue
        const val = row[col]
        if (val !== null && val !== undefined && String(val).trim()) {
          monthShifts[day] = String(val).trim()
        }
      }
    }

    result[`${year}-${String(month).padStart(2,'0')}`] = monthShifts
  }

  return result
}
