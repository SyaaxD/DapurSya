import './style.css'

// =========================================================
// CONSTANTS & STORAGE KEYS
// =========================================================

const SESSION_STORAGE_KEY = 'dapursya_admin_session'
const KEY_STORAGE_KEY = 'dapursya_admin_key'
const FAILS_STORAGE_KEY = 'dapursya_login_fails'
const THEME_STORAGE_KEY = 'dapursya_theme'

const MAX_FAILS = 5
const LOCKOUT_MS = 60 * 1000 // 60 seconds
const SESSION_VALIDITY_MS = 30 * 24 * 60 * 60 * 1000 // 30 days

const PAYMENT_STATUSES = [
  'Belum Lunas',
  'Lunas',
  'Sebagian',
  'Dibatalkan',
  'Refund',
]
const PAYMENT_METHODS = ['', 'Tunai', 'Transfer', 'QRIS', 'Lainnya']

const now = new Date()

// =========================================================
// DOM REFERENCES
// =========================================================

const adminLoginSection = document.getElementById('adminLoginSection')
const adminDashboard = document.getElementById('adminDashboard')
const passwordInput = document.getElementById('password')
const togglePasswordBtn = document.getElementById('togglePasswordBtn')
const passwordEyeIcon = document.getElementById('passwordEyeIcon')
const rememberMeCheckbox = document.getElementById('rememberMe')
const loginBtn = document.getElementById('loginBtn')
const loginBtnText = document.getElementById('loginBtnText')
const loginBtnArrow = document.getElementById('loginBtnArrow')
const loginError = document.getElementById('loginError')
const logoutBtn = document.getElementById('logoutBtn')
const refreshBtn = document.getElementById('refreshBtn')
const refreshIcon = document.getElementById('refreshIcon')

const monthFilter = document.getElementById('monthFilter')
const yearFilter = document.getElementById('yearFilter')
const dateFilter = document.getElementById('dateFilter')
const clearDateBtn = document.getElementById('clearDateBtn')
const resetDateBtn = document.getElementById('resetDateBtn')

const searchInput = document.getElementById('searchInput')
const clearSearchBtn = document.getElementById('clearSearchBtn')
const statusFilterPills = document.getElementById('statusFilterPills')

const paymentSummary = document.getElementById('paymentSummary')
const paymentTable = document.getElementById('paymentTable')
const menuFavoritTable = document.getElementById('menuFavoritTable')
const summaryTable = document.getElementById('summaryTable')

const adminThemeToggle = document.getElementById('adminThemeToggle')
const adminThemeIcon = document.getElementById('adminThemeIcon')
const adminLogoImg = document.getElementById('adminLogoImg')

let currentResult = null
let activeStatusFilter = 'ALL'
let activeSearchQuery = ''
let cooldownTimer = null
const collapsedDaySections = new Set()
const collapsedRekapDays = new Set()

// =========================================================
// PHASE 1: STRICT AUTHENTICATION & SCROLL ISOLATION
// =========================================================

function setAuthState(isLoggedIn) {
  if (isLoggedIn) {
    if (adminLoginSection) adminLoginSection.style.setProperty('display', 'none', 'important')
    if (adminDashboard) adminDashboard.style.removeProperty('display')
    if (logoutBtn) logoutBtn.style.removeProperty('display')
    document.body.classList.remove('admin-locked')
  } else {
    if (adminDashboard) adminDashboard.style.setProperty('display', 'none', 'important')
    if (logoutBtn) logoutBtn.style.setProperty('display', 'none', 'important')
    if (adminLoginSection) adminLoginSection.style.removeProperty('display')
    document.body.classList.add('admin-locked')
  }
}

// Persistent session check
function getStoredSessionKey() {
  // 1. Check persistent 30-day session in localStorage
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.key && parsed.timestamp) {
        const age = Date.now() - Number(parsed.timestamp)
        if (age < SESSION_VALIDITY_MS) {
          return parsed.key
        } else {
          localStorage.removeItem(SESSION_STORAGE_KEY)
        }
      }
    }
  } catch (_) {}

  // 2. Fallback to tab-only session in sessionStorage
  try {
    const sessionKey = sessionStorage.getItem(KEY_STORAGE_KEY)
    if (sessionKey) return sessionKey
  } catch (_) {}

  return null
}

function saveSessionKey(key, remember) {
  try {
    sessionStorage.setItem(KEY_STORAGE_KEY, key)
  } catch (_) {}

  try {
    if (remember) {
      const sessionData = {
        key,
        timestamp: Date.now(),
        status: 'authenticated',
      }
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData))
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY)
    }
  } catch (_) {}
}

function purgeAllSessions() {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY)
  } catch (_) {}
  try {
    sessionStorage.removeItem(KEY_STORAGE_KEY)
  } catch (_) {}
}

// =========================================================
// BRUTE-FORCE RATE LIMITING SHIELD
// =========================================================

function getFailRecord() {
  try {
    const raw = localStorage.getItem(FAILS_STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch (_) {}
  return { count: 0, lockUntil: 0 }
}

function setFailRecord(record) {
  try {
    localStorage.setItem(FAILS_STORAGE_KEY, JSON.stringify(record))
  } catch (_) {}
}

function clearFailRecord() {
  try {
    localStorage.removeItem(FAILS_STORAGE_KEY)
  } catch (_) {}
  if (cooldownTimer) {
    clearInterval(cooldownTimer)
    cooldownTimer = null
  }
}

function checkRateLimitLock() {
  const record = getFailRecord()
  const remaining = Number(record.lockUntil || 0) - Date.now()
  if (remaining > 0) {
    applyCooldown(record.lockUntil)
    return true
  }
  return false
}

function registerLoginFailure() {
  const record = getFailRecord()
  record.count = (Number(record.count) || 0) + 1
  if (record.count >= MAX_FAILS) {
    record.lockUntil = Date.now() + LOCKOUT_MS
    setFailRecord(record)
    applyCooldown(record.lockUntil)
  } else {
    setFailRecord(record)
  }
}

function applyCooldown(lockUntil) {
  if (cooldownTimer) clearInterval(cooldownTimer)

  const step = () => {
    const remainingMs = lockUntil - Date.now()
    if (remainingMs <= 0) {
      clearInterval(cooldownTimer)
      cooldownTimer = null
      clearFailRecord()
      if (passwordInput) passwordInput.disabled = false
      if (loginBtn) loginBtn.disabled = false
      if (loginBtnText) loginBtnText.textContent = 'Masuk ke Dashboard'
      if (loginBtnArrow) loginBtnArrow.style.removeProperty('display')
      if (loginError) loginError.hidden = true
      return
    }

    const seconds = Math.ceil(remainingMs / 1000)
    if (passwordInput) passwordInput.disabled = true
    if (loginBtn) loginBtn.disabled = true
    if (loginBtnText) loginBtnText.textContent = `Terkunci (${seconds}s)`
    if (loginBtnArrow) loginBtnArrow.style.display = 'none'
    if (loginError) {
      loginError.textContent = `⚠️ Terlalu banyak percobaan. Coba lagi dalam ${seconds}s`
      loginError.hidden = false
    }
  }

  step()
  cooldownTimer = setInterval(step, 1000)
}

// =========================================================
// THEME MANAGEMENT (HARMONIZED WITH CLIENT PORTAL)
// =========================================================

function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch (_) {}
  return getSystemTheme()
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch (_) {}

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#121611' : '#F7F4EB')

  if (adminThemeIcon) adminThemeIcon.textContent = theme === 'dark' ? '☀️' : '🌙'
  if (adminLogoImg) {
    adminLogoImg.src = theme === 'dark' ? '/dapursya-logo.png' : '/dapursya-logo-light.png'
  }
}

function initTheme() {
  const current = getStoredTheme()
  applyTheme(current)

  adminThemeToggle?.addEventListener('click', () => {
    const active = document.documentElement.getAttribute('data-theme') || getStoredTheme()
    const next = active === 'dark' ? 'light' : 'dark'
    applyTheme(next)
  })
}

// =========================================================
// FORMATTING HELPERS
// =========================================================

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString('id-ID')}`
}

function normalizeWhatsapp(value) {
  let digits = String(value ?? '').replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`
  if (digits.startsWith('8')) digits = `62${digits}`
  return digits
}

function toInputDate(value) {
  const isoMatch = String(value || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`
  }

  const match = String(value || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (!match) return ''
  return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
}

function formatDateHeading(dateKey, fallback = '') {
  if (!dateKey || dateKey === 'unknown') return fallback || 'Tanggal tidak tercatat'
  const date = new Date(`${dateKey}T00:00:00`)
  if (Number.isNaN(date.getTime())) return fallback || dateKey

  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function sortDateGroups(entries) {
  return entries.sort(([dateA], [dateB]) => {
    if (dateA === 'unknown') return 1
    if (dateB === 'unknown') return -1
    return dateB.localeCompare(dateA)
  })
}

// =========================================================
// API CLIENT
// =========================================================

async function fetchRekap(key) {
  const params = new URLSearchParams({
    bulan: monthFilter.value,
    tahun: yearFilter.value,
  })
  const response = await fetch(`/api/rekap?${params}`, {
    headers: { 'x-admin-key': key },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || 'Kode admin salah atau terjadi kesalahan server')
  }

  return response.json()
}

// =========================================================
// METRIC CARDS ROW RENDERING
// =========================================================

function renderSummary(result) {
  const summary = result.paymentSummary || {}
  const totalPayments = result.payments?.length || 0
  const paidCount = summary.statusCounts?.Lunas || 0
  const partialCount = summary.statusCounts?.Sebagian || 0
  const unpaidCount = summary.statusCounts?.['Belum Lunas'] || 0
  const cancelledCount = summary.statusCounts?.Dibatalkan || 0

  paymentSummary.innerHTML = `
    <!-- Card 1: Total Tagihan -->
    <div class="admin-metric-card">
      <div class="metric-card-header">
        <span class="metric-title">Total Tagihan</span>
        <span class="metric-pill metric-pill-default">${totalPayments} Box / Porsi</span>
      </div>
      <div class="metric-value">${formatRupiah(summary.totalBilled)}</div>
      <div class="metric-subtext">Akumulasi nilai seluruh pesanan periode ini</div>
    </div>

    <!-- Card 2: Sudah Dibayar (Soft Green) -->
    <div class="admin-metric-card metric-card-success">
      <div class="metric-card-header">
        <span class="metric-title">Sudah Dibayar</span>
        <span class="metric-pill metric-pill-success">✓ ${paidCount} Lunas</span>
      </div>
      <div class="metric-value text-success">${formatRupiah(summary.totalPaid)}</div>
      <div class="metric-subtext">${partialCount > 0 ? `Termasuk ${partialCount} pembayaran sebagian` : 'Pembayaran terkonfirmasi'}</div>
    </div>

    <!-- Card 3: Belum Diterima (Soft Amber) -->
    <div class="admin-metric-card metric-card-warning">
      <div class="metric-card-header">
        <span class="metric-title">Belum Diterima</span>
        <span class="metric-pill metric-pill-warning">⏳ ${unpaidCount} Menunggu</span>
      </div>
      <div class="metric-value text-warning">${formatRupiah(summary.outstanding)}</div>
      <div class="metric-subtext">Menunggu pelunasan dari orang tua</div>
    </div>
  `

  // Update Status Pill Badges Counter
  const countAll = document.getElementById('countAll')
  const countUnpaid = document.getElementById('countUnpaid')
  const countPaid = document.getElementById('countPaid')
  const countPartial = document.getElementById('countPartial')
  const countCancelled = document.getElementById('countCancelled')

  if (countAll) countAll.textContent = totalPayments
  if (countUnpaid) countUnpaid.textContent = unpaidCount
  if (countPaid) countPaid.textContent = paidCount
  if (countPartial) countPartial.textContent = partialCount
  if (countCancelled) countCancelled.textContent = cancelledCount
}

// =========================================================
// PHASE 4: COLLAPSIBLE DAILY GROUPS & DATA TABLE RENDERING
// =========================================================

function makeStatusSelect(status) {
  return `
    <select class="payment-status-select" data-status="${escapeHtml(status)}">
      ${PAYMENT_STATUSES.map(
        (s) => `<option value="${escapeHtml(s)}" ${s === status ? 'selected' : ''}>${escapeHtml(s)}</option>`
      ).join('')}
    </select>
  `
}

function makeMethodSelect(selected) {
  return `
    <select class="payment-method-select">
      ${PAYMENT_METHODS.map(
        (m) => `<option value="${escapeHtml(m)}" ${m === selected ? 'selected' : ''}>${escapeHtml(m || '— Pilih —')}</option>`
      ).join('')}
    </select>
  `
}

function filterAndRenderPayments() {
  if (!currentResult) return

  const allPayments = currentResult.payments || []
  const selectedDate = dateFilter.value
  const query = activeSearchQuery.trim().toLowerCase()

  const filtered = allPayments.filter((payment) => {
    // 1. Date Filter
    if (selectedDate && toInputDate(payment.serviceDate) !== selectedDate) {
      return false
    }

    // 2. Status Filter
    if (activeStatusFilter !== 'ALL' && payment.status !== activeStatusFilter) {
      return false
    }

    // 3. Search Query
    if (query) {
      const customer = String(payment.customerName || '').toLowerCase()
      const child = String(payment.childName || '').toLowerCase()
      const menu = String(payment.menu || '').toLowerCase()
      const addons = String(payment.addons || '').toLowerCase()
      const orderId = String(payment.orderId || '').toLowerCase()
      const note = String(payment.adminNote || '').toLowerCase()
      const wa = String(payment.whatsapp || '').toLowerCase()

      const match =
        customer.includes(query) ||
        child.includes(query) ||
        menu.includes(query) ||
        addons.includes(query) ||
        orderId.includes(query) ||
        note.includes(query) ||
        wa.includes(query)

      if (!match) return false
    }

    return true
  }).sort((a, b) => b.rowNumber - a.rowNumber)

  if (!filtered.length) {
    paymentTable.innerHTML = `
      <div class="admin-empty-state">
        <div class="empty-icon">🍱</div>
        <h4>Tidak Ada Pesanan yang Sesuai</h4>
        <p>Tidak ditemukan data pembayaran dengan kriteria filter atau pencarian saat ini.</p>
      </div>
    `
    return
  }

  // Kelompokkan per tanggal kirim
  const groups = new Map()
  filtered.forEach((payment) => {
    const dateKey = toInputDate(payment.serviceDate || payment.orderedAt) || 'unknown'
    if (!groups.has(dateKey)) groups.set(dateKey, [])
    groups.get(dateKey).push(payment)
  })

  paymentTable.innerHTML = sortDateGroups([...groups.entries()])
    .map(([dateKey, dailyPayments]) => {
      const headingDate = formatDateHeading(dateKey, dailyPayments[0]?.serviceDate)
      const isCollapsed = collapsedDaySections.has(dateKey)
      const chevron = isCollapsed ? '▶' : '▼'

      return `
        <div class="admin-day-section ${isCollapsed ? 'is-collapsed' : ''}" data-day-section="${escapeHtml(dateKey)}">
          <div
            class="admin-day-header"
            role="button"
            tabindex="0"
            title="Klik untuk melipat atau membuka daftar pesanan tanggal ini"
            aria-expanded="${!isCollapsed}"
          >
            <div class="day-title">
              <span class="day-chevron" aria-hidden="true">${chevron}</span>
              <span class="day-calendar-icon" aria-hidden="true">📅</span>
              <strong>${escapeHtml(headingDate)}</strong>
            </div>
            <div class="day-header-right">
              <span class="day-badge-count">${dailyPayments.length} pesanan</span>
              <span class="day-collapse-cue">${isCollapsed ? 'Buka' : 'Lipat'}</span>
            </div>
          </div>

          <div class="admin-table-responsive day-content" ${isCollapsed ? 'style="display: none;"' : ''}>
            <table class="admin-data-table">
              <thead>
                <tr>
                  <th style="width: 170px;">Pemesan & WhatsApp</th>
                  <th style="min-width: 220px;">Rincian Anak & Menu</th>
                  <th class="text-right" style="width: 110px;">Tagihan</th>
                  <th style="width: 140px;">Status</th>
                  <th style="width: 120px;">Jml Dibayar</th>
                  <th style="width: 120px;">Metode</th>
                  <th style="min-width: 150px;">Catatan</th>
                  <th class="text-center" style="width: 80px;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${dailyPayments
                  .map((payment) => {
                    const wa = normalizeWhatsapp(payment.whatsapp)
                    const waLink = wa
                      ? `<a class="admin-wa-pill" href="https://wa.me/${wa}" target="_blank" rel="noopener" title="Kirim pesan WhatsApp">
                          <span aria-hidden="true">💬</span>
                          <span>${escapeHtml(payment.whatsapp)}</span>
                        </a>`
                      : '<span class="text-muted small">Nomor tidak ada</span>'

                    return `
                      <tr data-payment-row="${payment.rowNumber}" data-total="${payment.total}">
                        <td>
                          <div class="cell-customer">
                            <strong class="customer-name">${escapeHtml(payment.customerName || 'Data lama')}</strong>
                            ${waLink}
                          </div>
                        </td>
                        <td>
                          <div class="cell-child-menu">
                            <div class="child-row">
                              <span class="child-name">👦 ${escapeHtml(payment.childName)}</span>
                              <span class="badge-order-id">#${escapeHtml(payment.orderId || '-')}</span>
                            </div>
                            <div class="menu-badges-row">
                              <span class="badge-menu">🍱 ${escapeHtml(payment.menu)}</span>
                              ${payment.addons ? `<span class="badge-addon">＋ ${escapeHtml(payment.addons)}</span>` : ''}
                            </div>
                          </div>
                        </td>
                        <td class="text-right">
                          <strong class="total-tagihan-text">${formatRupiah(payment.total)}</strong>
                        </td>
                        <td>
                          <div class="status-cell-wrap">
                            ${makeStatusSelect(payment.status)}
                          </div>
                        </td>
                        <td>
                          <input
                            class="payment-paid-input"
                            type="number"
                            min="0"
                            max="${payment.total}"
                            step="1000"
                            value="${payment.paidAmount || 0}"
                          >
                        </td>
                        <td>
                          ${makeMethodSelect(payment.method)}
                        </td>
                        <td>
                          <input
                            class="payment-note-input"
                            type="text"
                            maxlength="200"
                            value="${escapeHtml(payment.adminNote || '')}"
                            placeholder="Catatan admin..."
                          >
                        </td>
                        <td class="text-center">
                          <button type="button" class="admin-btn-save" title="Simpan perubahan baris ini">
                            Simpan
                          </button>
                        </td>
                      </tr>
                    `
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
    })
    .join('')

  // Accordion click handlers for table headers
  paymentTable.querySelectorAll('.admin-day-header').forEach((header) => {
    const toggleCollapse = () => {
      const section = header.closest('.admin-day-section')
      const dateKey = section.dataset.daySection
      const content = section.querySelector('.day-content')
      const chevron = section.querySelector('.day-chevron')
      const cue = section.querySelector('.day-collapse-cue')

      const isNowCollapsed = !section.classList.contains('is-collapsed')
      section.classList.toggle('is-collapsed', isNowCollapsed)
      content.style.display = isNowCollapsed ? 'none' : ''
      chevron.textContent = isNowCollapsed ? '▶' : '▼'
      if (cue) cue.textContent = isNowCollapsed ? 'Buka' : 'Lipat'
      header.setAttribute('aria-expanded', !isNowCollapsed)

      if (isNowCollapsed) {
        collapsedDaySections.add(dateKey)
      } else {
        collapsedDaySections.delete(dateKey)
      }
    }

    header.addEventListener('click', toggleCollapse)
    header.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        toggleCollapse()
      }
    })
  })

  // Status Select Quick Actions
  paymentTable.querySelectorAll('.payment-status-select').forEach((select) => {
    select.addEventListener('change', () => {
      select.setAttribute('data-status', select.value)
      const row = select.closest('[data-payment-row]')
      const paidInput = row.querySelector('.payment-paid-input')
      const total = Number(row.dataset.total)

      if (select.value === 'Lunas') {
        paidInput.value = total
      } else if (select.value === 'Belum Lunas' || select.value === 'Dibatalkan') {
        paidInput.value = 0
      }
    })
  })

  // Save Buttons Handlers
  paymentTable.querySelectorAll('.admin-btn-save').forEach((button) => {
    button.addEventListener('click', () => savePayment(button))
  })
}

// =========================================================
// SAVE PAYMENT ROW HANDLER
// =========================================================

async function savePayment(button) {
  const row = button.closest('[data-payment-row]')
  const key = getStoredSessionKey() || passwordInput.value.trim()
  const rowNumber = Number(row.dataset.paymentRow)
  const status = row.querySelector('.payment-status-select').value
  const paidAmount = Number(row.querySelector('.payment-paid-input').value) || 0
  const method = row.querySelector('.payment-method-select').value
  const adminNote = row.querySelector('.payment-note-input').value

  button.disabled = true
  button.innerHTML = `<span class="spinner-sm" aria-hidden="true"></span>`

  try {
    const response = await fetch('/api/payment', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-key': key,
      },
      body: JSON.stringify({
        rowNumber,
        status,
        paidAmount,
        method,
        adminNote,
      }),
    })
    const result = await response.json().catch(() => ({}))

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Gagal menyimpan pembayaran')
    }

    button.innerHTML = '✓'
    button.classList.add('is-saved')

    // Update memory state
    if (currentResult && Array.isArray(currentResult.payments)) {
      const match = currentResult.payments.find((p) => p.rowNumber === rowNumber)
      if (match) {
        match.status = status
        match.paidAmount = paidAmount
        match.method = method
        match.adminNote = adminNote
      }
    }

    setTimeout(() => {
      button.disabled = false
      button.textContent = 'Simpan'
      button.classList.remove('is-saved')
      loadAdminData(true) // Silent reload to refresh totals
    }, 1200)
  } catch (error) {
    button.disabled = false
    button.textContent = 'Ulangi'
    button.classList.add('is-error')
    window.alert(error.message)
    setTimeout(() => button.classList.remove('is-error'), 2000)
  }
}

// =========================================================
// PHASE 5: COMPARATIVE HORIZONTAL BAR CHART & KITCHEN SUMMARY
// =========================================================

function renderSupportingTables(result) {
  // 1. Modern Vertical Column Bar Chart inspired by Hallmark ("Peringkat Menu Terfavorit")
  const menuEntries = Object.entries(result.rekapMenu || {}).sort((a, b) => b[1] - a[1])
  const maxCount = menuEntries.length > 0 ? Math.max(...menuEntries.map(([, qty]) => qty), 1) : 1

  menuFavoritTable.innerHTML = menuEntries.length
    ? `
      <div class="vertical-chart-card">
        <div class="vertical-chart-container">
          ${menuEntries
            .map(([menu, jumlah], index) => {
              const heightPercent = Math.max(20, Math.round((jumlah / maxCount) * 100))
              const isTop = index === 0
              const barClass = isTop ? 'chart-bar is-top-rank' : 'chart-bar'

              return `
                <div class="chart-column-wrapper">
                  <span class="chart-count-badge">${jumlah} porsi</span>
                  <div class="chart-bar-track">
                    <div class="chart-bar ${barClass}" style="height: ${heightPercent}%;" title="${escapeHtml(menu)}: ${jumlah} porsi"></div>
                  </div>
                  <span class="chart-menu-label" title="${escapeHtml(menu)}">${escapeHtml(menu)}</span>
                </div>
              `
            })
            .join('')}
        </div>
      </div>
    `
    : '<div class="admin-empty-state"><p>Belum ada pesanan menu pada periode ini.</p></div>'

  // 2. Collapsible Kitchen Summary ("Rekap Anak & Pilihan Menu")
  const selectedDate = dateFilter.value
  const dailyEntries = sortDateGroups(
    Object.entries(result.rekapHarian || {}).filter(
      ([dateKey]) => !selectedDate || dateKey === selectedDate
    )
  )

  summaryTable.innerHTML = dailyEntries.length
    ? dailyEntries
        .map(([dateKey, daily], groupIndex) => {
          const children = Object.entries(daily.children || {}).sort(
            ([nameA], [nameB]) => nameA.localeCompare(nameB, 'id')
          )
          const isCollapsed = collapsedRekapDays.has(dateKey)
          const chevron = isCollapsed ? '▶' : '▼'

          return `
            <div class="rekap-day-card ${groupIndex === 0 ? 'first' : ''} ${isCollapsed ? 'is-collapsed' : ''}" data-rekap-day="${escapeHtml(dateKey)}">
              <div
                class="rekap-day-title"
                role="button"
                tabindex="0"
                title="Klik untuk melipat atau membuka rekap tanggal ini"
                aria-expanded="${!isCollapsed}"
              >
                <div class="rekap-title-left">
                  <span class="rekap-chevron" aria-hidden="true">${chevron}</span>
                  <strong>📅 ${escapeHtml(formatDateHeading(dateKey, daily.label))}</strong>
                </div>
                <div class="rekap-title-right">
                  <span class="badge-pill">${children.length} anak</span>
                  <span class="rekap-collapse-cue">${isCollapsed ? 'Buka' : 'Lipat'}</span>
                </div>
              </div>

              <div class="rekap-children-grid rekap-content" ${isCollapsed ? 'style="display: none;"' : ''}>
                ${children
                  .map(([nama, detail]) => {
                    const menus = Object.keys(detail.menus || {})
                      .sort((a, b) => a.localeCompare(b, 'id'))
                      .map((menu) => escapeHtml(menu))
                      .join(' · ')
                    const addons = Object.keys(detail.addons || {})
                      .sort((a, b) => a.localeCompare(b, 'id'))
                      .map((addon) => escapeHtml(addon))
                      .join(' · ')

                    return `
                      <div class="rekap-child-item">
                        <strong class="child-heading">👦 ${escapeHtml(nama)}</strong>
                        <div class="child-menu-detail">🍱 ${menus || 'Menu tidak tercatat'}</div>
                        ${addons ? `<div class="child-addon-detail">＋ ${addons}</div>` : ''}
                      </div>
                    `
                  })
                  .join('')}
              </div>
            </div>
          `
        })
        .join('')
    : '<div class="admin-empty-state"><p>Belum ada rekap anak pada tanggal atau periode ini.</p></div>'

  // Accordion click handlers for kitchen summary
  summaryTable.querySelectorAll('.rekap-day-title').forEach((header) => {
    const toggleCollapse = () => {
      const card = header.closest('.rekap-day-card')
      const dateKey = card.dataset.rekapDay
      const content = card.querySelector('.rekap-content')
      const chevron = card.querySelector('.rekap-chevron')
      const cue = card.querySelector('.rekap-collapse-cue')

      const isNowCollapsed = !card.classList.contains('is-collapsed')
      card.classList.toggle('is-collapsed', isNowCollapsed)
      content.style.display = isNowCollapsed ? 'none' : ''
      chevron.textContent = isNowCollapsed ? '▶' : '▼'
      if (cue) cue.textContent = isNowCollapsed ? 'Buka' : 'Lipat'
      header.setAttribute('aria-expanded', !isNowCollapsed)

      if (isNowCollapsed) {
        collapsedRekapDays.add(dateKey)
      } else {
        collapsedRekapDays.delete(dateKey)
      }
    }

    header.addEventListener('click', toggleCollapse)
    header.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        toggleCollapse()
      }
    })
  })
}

// =========================================================
// DATA LOAD & BINDING
// =========================================================

function renderData(result) {
  currentResult = result
  renderSummary(result)
  filterAndRenderPayments()
  renderSupportingTables(result)
}

async function loadAdminData(isSilent = false) {
  if (checkRateLimitLock()) return

  const key = getStoredSessionKey() || passwordInput.value.trim()
  if (!key) {
    setAuthState(false)
    return
  }

  if (!isSilent) {
    refreshBtn.disabled = true
    refreshIcon.classList.add('is-spinning')
    if (loginBtn) loginBtn.disabled = true
  }

  try {
    const result = await fetchRekap(key)

    // Successful login: persist session if remember checked or already authenticated
    const remember = rememberMeCheckbox ? rememberMeCheckbox.checked : true
    saveSessionKey(key, remember)
    clearFailRecord()

    setAuthState(true)
    if (loginError) loginError.hidden = true
    renderData(result)
  } catch (error) {
    registerLoginFailure()
    if (!checkRateLimitLock()) {
      if (loginError) {
        loginError.textContent = '❌ ' + error.message
        loginError.hidden = false
      }
    }
    purgeAllSessions()
    setAuthState(false)
  } finally {
    if (!isSilent) {
      refreshBtn.disabled = false
      refreshIcon.classList.remove('is-spinning')
      if (loginBtn && !checkRateLimitLock()) loginBtn.disabled = false
    }
  }
}

// =========================================================
// INITIALIZE DROPDOWNS & FILTER OPTIONS
// =========================================================

function initFilterControls() {
  const currentMonth = now.getMonth() + 1
  monthFilter.innerHTML = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1
    const label = new Date(2026, index, 1).toLocaleDateString('id-ID', {
      month: 'long',
    })
    return `<option value="${month}" ${month === currentMonth ? 'selected' : ''}>${label}</option>`
  }).join('')

  yearFilter.value = String(now.getFullYear())
}

// =========================================================
// EVENT LISTENERS
// =========================================================

// Password visibility toggle
togglePasswordBtn?.addEventListener('click', () => {
  const isPassword = passwordInput.type === 'password'
  passwordInput.type = isPassword ? 'text' : 'password'
  passwordEyeIcon.textContent = isPassword ? '🙈' : '👁️'
  passwordInput.focus()
})

// Login Trigger
loginBtn?.addEventListener('click', () => {
  if (checkRateLimitLock()) return
  loadAdminData(false)
})

passwordInput?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    if (checkRateLimitLock()) return
    loginBtn.click()
  }
})

// Refresh Trigger
refreshBtn?.addEventListener('click', () => loadAdminData(false))

// Month & Year Filter
monthFilter?.addEventListener('change', () => loadAdminData(false))
yearFilter?.addEventListener('change', () => loadAdminData(false))

// Date Picker Filter
function handleDateChange() {
  const hasDate = Boolean(dateFilter.value)
  if (clearDateBtn) clearDateBtn.hidden = !hasDate
  filterAndRenderPayments()
  if (currentResult) renderSupportingTables(currentResult)
}

dateFilter?.addEventListener('change', handleDateChange)

clearDateBtn?.addEventListener('click', () => {
  dateFilter.value = ''
  if (clearDateBtn) clearDateBtn.hidden = true
  filterAndRenderPayments()
  if (currentResult) renderSupportingTables(currentResult)
})

resetDateBtn?.addEventListener('click', () => {
  dateFilter.value = ''
  if (clearDateBtn) clearDateBtn.hidden = true
  filterAndRenderPayments()
  if (currentResult) renderSupportingTables(currentResult)
})

// Instant Search
searchInput?.addEventListener('input', () => {
  activeSearchQuery = searchInput.value
  if (clearSearchBtn) clearSearchBtn.hidden = !activeSearchQuery
  filterAndRenderPayments()
})

clearSearchBtn?.addEventListener('click', () => {
  searchInput.value = ''
  activeSearchQuery = ''
  clearSearchBtn.hidden = true
  filterAndRenderPayments()
  searchInput.focus()
})

// Status Filter Pills
statusFilterPills?.querySelectorAll('.status-pill-btn').forEach((pill) => {
  pill.addEventListener('click', () => {
    statusFilterPills.querySelectorAll('.status-pill-btn').forEach((p) => p.classList.remove('is-active'))
    pill.classList.add('is-active')
    activeStatusFilter = pill.dataset.status
    filterAndRenderPayments()
  })
})

// Logout Trigger
logoutBtn?.addEventListener('click', () => {
  purgeAllSessions()
  currentResult = null
  setAuthState(false)
  if (passwordInput) passwordInput.value = ''
  if (loginError) loginError.hidden = true
})

// =========================================================
// INITIALIZATION
// =========================================================

initTheme()
initFilterControls()
checkRateLimitLock()

// Check if persistent or tab session is valid (< 30 days)
const existingKey = getStoredSessionKey()
if (existingKey) {
  if (passwordInput) passwordInput.value = existingKey
  loadAdminData(true)
} else {
  setAuthState(false)
}

