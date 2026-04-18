<script setup>
import { ref, computed, onMounted } from 'vue'
import { STATIC_SHIFTS, BASE_MAP, MONTH_NAMES_IT, parseRosterExcel, getShiftClass, getShiftLabel, countShifts } from './shifts.js'

const STORAGE_KEY = 'portale-ore-shifts'

const shifts = ref({ ...STATIC_SHIFTS })
const theme = ref('dark')
const currentIdx = ref(0)
const importing = ref(false)
const importSuccess = ref(false)

const months = computed(() => Object.keys(shifts.value).sort())

onMounted(() => {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) {
    try { shifts.value = JSON.parse(saved) } catch {}
  }
  const savedTheme = localStorage.getItem('portale-ore-theme') || 'dark'
  theme.value = savedTheme
  document.documentElement.setAttribute('data-theme', savedTheme)

  // Jump to current month
  const today = new Date()
  const ym = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`
  const idx = months.value.indexOf(ym)
  if (idx !== -1) currentIdx.value = idx
})

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  document.documentElement.setAttribute('data-theme', theme.value)
  localStorage.setItem('portale-ore-theme', theme.value)
}

function changeMonth(dir) {
  currentIdx.value = Math.max(0, Math.min(months.value.length - 1, currentIdx.value + dir))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function goToMonth(i) {
  currentIdx.value = i
}

const currentYM = computed(() => months.value[currentIdx.value])
const currentData = computed(() => shifts.value[currentYM.value] || {})
const currentBase = computed(() => BASE_MAP[currentYM.value] || 'MXP')

const monthLabel = computed(() => {
  const [year, mon] = currentYM.value.split('-').map(Number)
  return MONTH_NAMES_IT[mon - 1] + ' ' + year
})

const tabLabel = (ym) => {
  const [year, mon] = ym.split('-').map(Number)
  return MONTH_NAMES_IT[mon - 1].slice(0, 3) + " '" + String(year).slice(2)
}

// Calendar
const calendarDays = computed(() => {
  const [year, mon] = currentYM.value.split('-').map(Number)
  const daysInMonth = new Date(year, mon, 0).getDate()
  let firstDow = new Date(year, mon - 1, 1).getDay()
  firstDow = (firstDow + 6) % 7 // Mon=0

  const today = new Date()
  const todayYM = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`
  const todayDay = today.getDate()

  const cells = []
  for (let i = 0; i < firstDow; i++) cells.push({ empty: true })
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = (firstDow + d - 1) % 7
    const shift = currentData.value[String(d)] || ''
    cells.push({
      empty: false,
      day: d,
      isWeekend: dow >= 5,
      isToday: currentYM.value === todayYM && d === todayDay,
      shift,
      shiftClass: getShiftClass(shift),
      shiftLabel: getShiftLabel(shift),
    })
  }
  // Fill trailing
  const rem = cells.length % 7
  if (rem > 0) for (let i = rem; i < 7; i++) cells.push({ empty: true })
  return cells
})

const summary = computed(() => {
  const c = countShifts(currentData.value)
  const [year, mon] = currentYM.value.split('-').map(Number)
  const daysInMonth = new Date(year, mon, 0).getDate()
  const worked = Object.values(currentData.value).filter(Boolean).length
  c.off = daysInMonth - worked
  return c
})

// Excel import
async function handleFile(e) {
  const file = e.target.files[0]
  if (!file) return
  importing.value = true
  importSuccess.value = false
  try {
    const buffer = await file.arrayBuffer()
    const parsed = parseRosterExcel(new Uint8Array(buffer))
    shifts.value = parsed
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed))
    importSuccess.value = true
    setTimeout(() => { importSuccess.value = false }, 3000)
  } catch (err) {
    alert('Errore durante il parsing del file: ' + err.message)
  } finally {
    importing.value = false
    e.target.value = ''
  }
}

function resetToStatic() {
  shifts.value = { ...STATIC_SHIFTS }
  localStorage.removeItem(STORAGE_KEY)
}
</script>

<template>
  <nav class="navbar">
    <div class="navbar__logo">✈ Portale <span>Ore</span></div>
    <div class="navbar__sub">Riccardo Lollino — JAE Mech</div>

    <label class="btn-import" :class="{ loading: importing, success: importSuccess }">
      <input type="file" accept=".xlsx" @change="handleFile" style="display:none" />
      <template v-if="importing">⏳ Caricamento…</template>
      <template v-else-if="importSuccess">✓ Aggiornato!</template>
      <template v-else>📂 Aggiorna Roster</template>
    </label>

    <button class="btn-theme" @click="toggleTheme">
      {{ theme === 'dark' ? '☀' : '☾' }}
    </button>
  </nav>

  <div class="page">

    <!-- Month tabs -->
    <div class="month-tabs">
      <button
        v-for="(ym, i) in months"
        :key="ym"
        class="month-tab"
        :class="{ active: i === currentIdx }"
        @click="goToMonth(i)"
      >{{ tabLabel(ym) }}</button>
    </div>

    <!-- Month nav -->
    <div class="month-nav">
      <button class="btn-nav" :disabled="currentIdx === 0" @click="changeMonth(-1)">‹</button>
      <div class="month-nav__label">{{ monthLabel }}</div>
      <div class="month-nav__base">{{ currentBase }}</div>
      <button class="btn-nav" :disabled="currentIdx === months.length - 1" @click="changeMonth(1)">›</button>
    </div>

    <!-- Summary -->
    <div class="summary-bar">
      <div v-if="summary.night  > 0" class="summary-chip chip-night" >🌙 Notti × {{ summary.night }}</div>
      <div v-if="summary.day    > 0" class="summary-chip chip-day"   >☀ Giorni × {{ summary.day }}</div>
      <div v-if="summary.dh     > 0" class="summary-chip chip-dh"    >☀ Giorni DH × {{ summary.dh }}</div>
      <div v-if="summary.leave  > 0" class="summary-chip chip-leave" >🌴 Ferie × {{ summary.leave }}</div>
      <div v-if="summary.absent > 0" class="summary-chip chip-absent">✗ Assente × {{ summary.absent }}</div>
      <div v-if="summary.train  > 0" class="summary-chip chip-train" >📚 Form. × {{ summary.train }}</div>
      <div v-if="summary.deploy > 0" class="summary-chip chip-deploy">✈ Distacco × {{ summary.deploy }}</div>
      <div class="summary-chip chip-off">Riposo × {{ summary.off }}</div>
    </div>

    <!-- Calendar -->
    <div class="calendar card">
      <div class="cal-header">
        <div class="cal-header__cell">Lun</div>
        <div class="cal-header__cell">Mar</div>
        <div class="cal-header__cell">Mer</div>
        <div class="cal-header__cell">Gio</div>
        <div class="cal-header__cell">Ven</div>
        <div class="cal-header__cell weekend">Sab</div>
        <div class="cal-header__cell weekend">Dom</div>
      </div>
      <div class="cal-grid">
        <div
          v-for="(cell, i) in calendarDays"
          :key="i"
          class="cal-cell"
          :class="{
            empty: cell.empty,
            weekend: !cell.empty && cell.isWeekend,
            today: cell.isToday
          }"
        >
          <template v-if="!cell.empty">
            <div class="cal-cell__day">{{ cell.day }}</div>
            <div v-if="cell.shift" class="cal-cell__shift" :class="cell.shiftClass" :title="cell.shift">
              {{ cell.shiftLabel }}
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- Legend -->
    <div class="legend card" style="margin-top:20px; padding:16px 20px;">
      <div class="legend__title">Legenda turni</div>
      <div class="legend__grid">
        <div class="legend__item"><div class="legend__dot shift-night">N</div><span>Notte (MXP)</span></div>
        <div class="legend__item"><div class="legend__dot shift-night">H</div><span>Notte (BGY)</span></div>
        <div class="legend__item"><div class="legend__dot shift-day">D</div><span>Giorno</span></div>
        <div class="legend__item"><div class="legend__dot shift-dh">DH</div><span>Giorno BGY</span></div>
        <div class="legend__item"><div class="legend__dot shift-leave">L</div><span>Ferie</span></div>
        <div class="legend__item"><div class="legend__dot shift-absent">A</div><span>Assente</span></div>
        <div class="legend__item"><div class="legend__dot shift-train">T</div><span>Formazione</span></div>
        <div class="legend__item"><div class="legend__dot shift-standby">STN</div><span>Standby</span></div>
        <div class="legend__item"><div class="legend__dot shift-deploy">BRI</div><span>Distaccato</span></div>
      </div>
    </div>

  </div>
</template>

<style scoped>
/* ── Navbar ── */
.navbar {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 0 20px;
  display: flex;
  align-items: center;
  height: 56px;
  gap: 12px;
  position: sticky;
  top: 0;
  z-index: 100;
}
.navbar__logo { font-weight: 800; font-size: 16px; letter-spacing: -.02em; }
.navbar__logo span { color: var(--primary); }
.navbar__sub { font-size: 12px; color: var(--muted); flex: 1; }

.btn-import {
  background: var(--surface2);
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 8px;
  padding: 6px 14px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition: all .15s;
  white-space: nowrap;
}
.btn-import:hover { background: var(--primary); color: #fff; border-color: var(--primary); }
.btn-import.loading { opacity: .6; cursor: wait; }
.btn-import.success { background: var(--leave-bg); color: var(--leave-text); border-color: var(--leave-border); }

.btn-theme {
  background: var(--surface2);
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 8px;
  padding: 6px 12px;
  cursor: pointer;
  font-size: 14px;
  transition: background .15s;
}
.btn-theme:hover { background: var(--primary); color: #fff; border-color: var(--primary); }

/* ── Month tabs ── */
.month-tabs { display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 20px; }
.month-tab {
  padding: 5px 10px;
  border-radius: 7px;
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--muted);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition: all .15s;
  white-space: nowrap;
}
.month-tab:hover { background: var(--surface2); color: var(--text); }
.month-tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }

/* ── Month nav ── */
.month-nav { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.month-nav__label { font-size: 22px; font-weight: 800; letter-spacing: -.03em; flex: 1; }
.month-nav__base {
  font-size: 11px; font-weight: 700; letter-spacing: .08em;
  padding: 3px 10px; border-radius: 99px;
  background: var(--primary); color: #fff; opacity: .85;
}
.btn-nav {
  width: 36px; height: 36px; border-radius: 8px;
  background: var(--surface); border: 1px solid var(--border);
  color: var(--text); cursor: pointer; font-size: 18px;
  display: flex; align-items: center; justify-content: center;
  transition: background .15s;
}
.btn-nav:hover { background: var(--primary); color: #fff; border-color: var(--primary); }
.btn-nav:disabled { opacity: .3; cursor: not-allowed; }

/* ── Summary ── */
.summary-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
.summary-chip {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 14px; border-radius: 99px;
  font-size: 13px; font-weight: 700;
}
.chip-night  { background: var(--night-bg);    color: var(--night-text);    border: 1px solid var(--night-border); }
.chip-day    { background: var(--day-bg);      color: var(--day-text);      border: 1px solid var(--day-border); }
.chip-dh     { background: var(--dh-bg);       color: var(--dh-text);       border: 1px solid var(--dh-border); }
.chip-leave  { background: var(--leave-bg);    color: var(--leave-text);    border: 1px solid var(--leave-border); }
.chip-absent { background: var(--absent-bg);   color: var(--absent-text);   border: 1px solid var(--absent-border); }
.chip-train  { background: var(--train-bg);    color: var(--train-text);    border: 1px solid var(--train-border); }
.chip-deploy { background: var(--deploy-bg);   color: var(--deploy-text);   border: 1px solid var(--deploy-border); }
.chip-off    { background: var(--surface2);    color: var(--muted);         border: 1px solid var(--border); }

/* ── Calendar ── */
.calendar { overflow: hidden; }
.cal-header {
  display: grid; grid-template-columns: repeat(7, 1fr);
  border-bottom: 1px solid var(--border);
}
.cal-header__cell {
  text-align: center; padding: 8px 4px;
  font-size: 11px; font-weight: 700; letter-spacing: .06em;
  color: var(--muted); text-transform: uppercase;
}
.cal-header__cell.weekend { color: var(--primary); opacity: .7; }
.cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); }
.cal-cell {
  min-height: 80px;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  padding: 6px;
  display: flex; flex-direction: column; gap: 4px;
}
.cal-cell:nth-child(7n) { border-right: none; }
.cal-cell.empty { background: var(--bg); opacity: .35; }
.cal-cell.today { background: var(--surface2); outline: 2px solid var(--primary); outline-offset: -2px; }
.cal-cell.weekend:not(.empty) { background: color-mix(in srgb, var(--surface) 85%, var(--primary) 15%); }
.cal-cell__day { font-size: 12px; font-weight: 700; color: var(--muted); line-height: 1; }
.cal-cell.today .cal-cell__day { color: var(--primary); }
.cal-cell__shift {
  flex: 1; display: flex; align-items: center; justify-content: center;
  border-radius: 6px; font-size: 11px; font-weight: 800;
  letter-spacing: .04em; padding: 4px 2px; text-align: center; line-height: 1.2;
}
.shift-night   { background: var(--night-bg);    color: var(--night-text); }
.shift-day     { background: var(--day-bg);      color: var(--day-text); }
.shift-dh      { background: var(--dh-bg);       color: var(--dh-text); }
.shift-leave   { background: var(--leave-bg);    color: var(--leave-text); }
.shift-absent  { background: var(--absent-bg);   color: var(--absent-text); }
.shift-train   { background: var(--train-bg);    color: var(--train-text); }
.shift-standby { background: var(--standby-bg);  color: var(--standby-text); }
.shift-deploy  { background: var(--deploy-bg);   color: var(--deploy-text); }

/* ── Legend ── */
.legend__title {
  font-size: 11px; font-weight: 700; text-transform: uppercase;
  letter-spacing: .08em; color: var(--muted); margin-bottom: 12px;
}
.legend__grid { display: flex; flex-wrap: wrap; gap: 8px; }
.legend__item { display: flex; align-items: center; gap: 6px; font-size: 12px; }
.legend__dot {
  width: 32px; height: 20px; border-radius: 5px;
  display: flex; align-items: center; justify-content: center;
  font-size: 10px; font-weight: 800; flex-shrink: 0;
}

@media (max-width: 600px) {
  .cal-cell { min-height: 58px; padding: 3px; }
  .cal-cell__shift { font-size: 10px; }
  .month-nav__label { font-size: 18px; }
}
</style>
