import html2canvas from "html2canvas";

// =====================================
// CONFIG & CONSTANTS
// =====================================

const API_URL = "/api/submit";
const SUGGESTION_API_URL = "/api/suggestion";
const CHANNEL_URL = "https://whatsapp.com/channel/0029Vb8XERa1SWt4lel3mY23";
const WA_NUMBER = "6281389490706";
const WA_MESSAGE = encodeURIComponent("Halo, saya mau tanya soal DapurSya");
const MAX_ANAK = 10;
const CUSTOMER_STORAGE_KEY = "dapursya_customer";
const THEME_STORAGE_KEY = "dapursya_theme";

// Fallback data resmi sesuai tab SETTING Google Sheets (bebas halusinasi)
const MOCK_CONFIG = {
  status: "BUKA",
  closeTime: "18:00",
  openTime: "18:00",
  message: "",
  menus: ["Ayam Goreng", "Rendang"],
  menuDetails: {
    "Ayam Goreng": "Kangkung, kerupuk, sosis",
    "Rendang": "Perkedel, Telur, Kerupuk",
  },
  menu1Foto: "",
  menu2Foto: "",
  basePrice: 18000,
  addons: [
    { nama: "Yakult", harga: 2000 },
    { nama: "Melon", harga: 3000 },
  ],
};

const currentInitialTheme =
  document.documentElement.getAttribute("data-theme") ||
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const initialLogoSrc =
  currentInitialTheme === "dark" ? "/dapursya-logo.png" : "/dapursya-logo-light.png";

// =====================================
// APPLICATION TEMPLATE
// =====================================

document.querySelector("#app").innerHTML = `
  <div id="loadingBar"></div>
  <a
    id="waFloat"
    class="wa-float"
    href="https://wa.me/${WA_NUMBER}?text=${WA_MESSAGE}"
    target="_blank"
    rel="noopener"
    aria-label="Chat admin WhatsApp Dapur Sya"
  >💬 Chat Admin</a>

  <div class="container">
    <header class="site-header">
      <div class="header-top-row">
        <a class="brand-lockup" href="/" aria-label="Dapur Sya — kembali ke halaman utama">
          <img
            id="brandLogoImg"
            src="${initialLogoSrc}"
            alt="Dapur Sya — Cita Rasa Resep Keluarga"
            width="770"
            height="224"
          >
        </a>

        <div class="header-actions">
          <div id="headerStatusPill" class="header-status-pill status-pill loading" title="Status Pemesanan">
            <span class="status-dot"></span>
            <span id="headerStatusText">Memuat...</span>
          </div>

          <button
            type="button"
            id="themeToggleBtn"
            class="theme-toggle-btn theme-toggle"
            aria-label="Ganti tema tampilan terang atau gelap"
            title="Ganti Tema"
          >
            <span id="themeToggleIcon" aria-hidden="true">☀️</span>
          </button>
        </div>
      </div>

      <!-- Compact header pill for Steps 2 & 3 to maximize vertical space -->
      <div id="compactHeaderBadge" class="compact-header-badge" hidden>
        <span class="compact-pill-tag">Menu Besok</span>
        <span class="compact-pill-dot" aria-hidden="true">•</span>
        <span id="compactCutoffText" class="compact-pill-cutoff">Tutup 18:00 WIB</span>
      </div>
    </header>

    <button
      type="button"
      id="referralPromoTrigger"
      class="referral-promo-bar"
      aria-haspopup="dialog"
      aria-controls="referralPromoModal"
    >
      <span class="referral-promo-icon" aria-hidden="true">🎁</span>
      <span class="referral-promo-copy">
        <strong>Program Ajak Teman</strong>
        <small>Ajak teman menetap, dapat 1 box gratis</small>
      </span>
      <span class="referral-promo-action">
        Lihat promo <span aria-hidden="true">›</span>
      </span>
    </button>

    <div class="order-layout-grid">
      <!-- Side-Rail Stepper for Wider Screens & Compact Mobile -->
      <nav class="order-progress order-stepper-card" aria-label="Tahapan pemesanan">
        <ol>
          <li class="is-active" data-progress-step="1" aria-current="step">
            <div class="step-pill">
              <span class="step-num">1</span>
              <span class="step-label">Data</span>
            </div>
          </li>
          <li data-progress-step="2">
            <div class="step-pill">
              <span class="step-num">2</span>
              <span class="step-label">Menu</span>
            </div>
          </li>
          <li data-progress-step="3">
            <div class="step-pill">
              <span class="step-num">3</span>
              <span class="step-label">Konfirmasi</span>
            </div>
          </li>
        </ol>
      </nav>

      <main class="card order-card">
        <p id="wizardAnnouncement" class="visually-hidden" aria-live="polite"></p>

      <div class="wizard-viewport">
        <!-- ================= STEP 1: DATA PEMESAN ================= -->
        <section
          class="wizard-step is-active"
          data-wizard-step="1"
          aria-label="Langkah 1: Data pemesan dan anak"
          tabindex="-1"
        >
          <div class="hero-step-heading">
            <h2 class="hero-title">Pilih Menu Besok</h2>
            <div class="hero-meta">
              <div id="tanggal" class="hero-date">Memuat tanggal...</div>
              <div id="statusOrder" class="hero-status"></div>
            </div>
          </div>

          <form id="customerForm" action="about:blank" target="autofill_sink" method="POST" autocomplete="on">
            <section class="order-form-section">
              <div class="form-section-heading">
                <h3>Data Pemesan</h3>
                <p>Cukup diisi sekali. Tanpa perlu membuat akun.</p>
              </div>

              <div id="rememberedCustomer" class="remembered-customer" hidden></div>

              <div id="customerEditor" class="customer-editor">
                <div class="form-group">
                  <label for="namaPemesan">Nama orang tua/pemesan</label>
                  <input
                    id="namaPemesan"
                    name="nama_pemesan"
                    type="text"
                    maxlength="100"
                    autocomplete="name"
                    placeholder="Contoh: Ibu Dina"
                  >
                </div>

                <div class="form-group">
                  <label for="whatsapp">Nomor WhatsApp aktif</label>
                  <input
                    id="whatsapp"
                    name="whatsapp"
                    type="tel"
                    inputmode="numeric"
                    maxlength="20"
                    autocomplete="tel"
                    placeholder="Contoh: 0812 3456 7890"
                  >
                  <p class="form-helper">Digunakan untuk konfirmasi pesanan dan bukti struk.</p>
                </div>

                <label class="remember-customer-option">
                  <input id="rememberCustomer" name="remember_customer" type="checkbox">
                  <span>
                    Ingat data saya di perangkat ini
                    <small>Jangan dicentang jika menggunakan perangkat bersama.</small>
                  </span>
                </label>
              </div>
            </section>

            <section class="order-form-section">
              <div class="form-section-heading">
                <h3>Nama Anak</h3>
                <p>Masukkan nama dan kelas setiap anak.</p>
              </div>

              <div id="namaAnakContainer"></div>

              <button type="button" id="tambahAnak" class="tambah-anak-btn">
                + Tambah Anak
              </button>
            </section>

            <div class="sticky-action-bar">
              <div class="sticky-action-inner">
                <button type="submit" id="nextToMenu" class="wizard-btn wizard-btn-primary">
                  Lanjut ke Menu <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </form>
        </section>

        <!-- ================= STEP 2: PILIH MENU ================= -->
        <section
          class="wizard-step"
          data-wizard-step="2"
          aria-label="Langkah 2: Pilih menu dan add-ons"
          tabindex="-1"
          hidden
        >
          <section class="order-form-section">
            <div class="form-section-heading">
              <h3>Pilih Menu Favorit</h3>
              <p class="form-helper">Menu yang dipilih berlaku untuk semua nama anak di atas.</p>
            </div>

            <div id="emptyState" class="empty-state" style="display:none">
              Belum ada yang memilih menu hari ini 🍱
            </div>

            <div id="menuPilihan" class="menu-grid"></div>

            <div id="addonsContainer" class="addons-wrapper"></div>
          </section>

          <div class="sticky-action-bar">
            <div class="sticky-action-inner">
              <button type="button" id="backToData" class="wizard-btn wizard-btn-secondary">
                <span aria-hidden="true">←</span> Kembali
              </button>
              <button type="button" id="nextToReview" class="wizard-btn wizard-btn-primary">
                Periksa Pesanan <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>

        <!-- ================= STEP 3: KONFIRMASI ================= -->
        <section
          class="wizard-step"
          data-wizard-step="3"
          aria-label="Langkah 3: Periksa dan kirim pesanan"
          tabindex="-1"
          hidden
        >
          <section class="order-form-section">
            <div class="form-section-heading">
              <h3>Periksa Pesanan</h3>
              <p>Pastikan nama anak dan menu sudah sesuai sebelum dikirim.</p>
            </div>

            <div id="orderReview" class="order-review-receipt"></div>

            <div class="form-group notes-group">
              <label for="catatan">Catatan Khusus</label>
              <textarea id="catatan" placeholder="Opsional, misalnya pantangan alergi atau catatan untuk dapur..."></textarea>
            </div>
            <section class="menu-suggestion-card">
              <button
                type="button"
                id="suggestionToggle"
                class="suggestion-toggle"
                aria-expanded="false"
                aria-controls="suggestionPanel"
              >
                <span class="suggestion-toggle-left">
                  <span class="suggestion-toggle-icon" aria-hidden="true">💡</span>
                  <span class="suggestion-toggle-copy">
                    <strong>Punya ide menu untuk besok?</strong>
                    <small>Klik untuk menyarankan menu favorit anak.</small>
                  </span>
                </span>
                <span class="suggestion-chevron" aria-hidden="true">▾</span>
              </button>

              <form id="suggestionPanel" class="suggestion-panel" hidden>
                <textarea
                  id="menuSuggestion"
                  aria-label="Saran menu favorit"
                  maxlength="120"
                  rows="2"
                  placeholder="Contoh: nasi kuning, ayam katsu, atau sop makaroni..."
                ></textarea>
                <div class="suggestion-footer">
                  <span id="suggestionCharCount" class="suggestion-counter">0/120</span>
                  <button type="submit" id="submitSuggestion" class="suggestion-submit">
                    Kirim Saran
                  </button>
                </div>
                <p id="suggestionStatus" class="suggestion-status" aria-live="polite"></p>
              </form>
            </section>
          </section>

          <div class="sticky-action-bar">
            <div class="sticky-action-inner">
              <button type="button" id="backToMenu" class="wizard-btn wizard-btn-secondary">
                <span aria-hidden="true">←</span> Kembali
              </button>
              <button id="kirim" class="wizard-btn wizard-btn-primary" disabled>
                <span id="btnText">Memuat Menu...</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
    </div>
  </div>

  <div id="toast"></div>

  <!-- Modal Promo Ajak Teman -->
  <div
    id="referralPromoModal"
    class="referral-modal"
    role="dialog"
    aria-modal="true"
    aria-labelledby="referralPromoTitle"
    aria-hidden="true"
    hidden
  >
    <div class="referral-modal-content">
      <h2 id="referralPromoTitle" class="visually-hidden">
        Program Ajak Teman Dapur Sya
      </h2>
      <button
        type="button"
        id="referralPromoClose"
        class="referral-modal-close"
        aria-label="Tutup poster program ajak teman"
      >×</button>
      <img
        src="/promo-referral-dapur-sya.webp"
        alt="Program Ajak Teman Dapur Sya. Ajak satu teman baru yang menyelesaikan lima pesanan berbayar dan dapatkan satu box reguler gratis senilai Rp18.000."
        width="1122"
        height="1402"
        loading="lazy"
        decoding="async"
      >
    </div>
  </div>

  <!-- Modal Sukses Pemesanan (Thermal Receipt Printer Experience) -->
  <div
    id="successNotice"
    class="success-modal-overlay"
    role="dialog"
    aria-modal="true"
    aria-labelledby="printerStatusText"
    aria-hidden="true"
    hidden
  >
    <div class="success-modal-backdrop" id="successModalBackdrop"></div>
    <div class="success-modal-container">
      <div class="success-modal-card modal-content" id="successModalCard">
        <!-- 1. Thermal Printer Slot Frame (Top Machine Card) -->
        <div class="printer-machine-header">
          <div class="printer-status-bar">
            <span class="printer-led" aria-hidden="true"></span>
            <span id="printerStatusText" class="printer-status-text">Pesanan Diterima • Mencetak Resi...</span>
          </div>
          <div class="printer-slit-groove">
            <div class="printer-slit"></div>
          </div>
        </div>

        <!-- 2. Sliding Thermal Receipt Paper Viewport -->
        <div class="receipt-viewport">
          <div id="modalText" class="receipt-paper"></div>
        </div>

        <!-- 3. Minimalist Action Cards (Positioned Directly Underneath Receipt) -->
        <div class="success-modal-actions">
          <a id="btnWhatsappReceipt" class="wa-primary-btn" target="_blank" rel="noopener">
            <span aria-hidden="true">💬</span> Simpan Resi ke WhatsApp
          </a>
          <a
            class="channel-btn"
            href="${CHANNEL_URL}"
            target="_blank"
            rel="noopener"
          >
            <span class="channel-icon" aria-hidden="true">📢</span>
            <span class="channel-text">
              <strong>Saluran WhatsApp Dapur Sya</strong>
              <small>Lihat aktivitas dan momen harian</small>
            </span>
            <span class="channel-arrow" aria-hidden="true">→</span>
          </a>
          <button type="button" id="tutupModal" class="modal-secondary-btn">
            Tutup & Kembali
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- Modal Toko Tutup / Di Luar Jam -->
  <div id="closedModal" class="modal">
    <div class="modal-backdrop" id="closedModalBackdrop"></div>
    <div class="modal-content">
      <div class="closed-icon">🕒</div>
      <h2>Belum Bisa Pesan</h2>
      <p id="closedModalText"></p>
      <a
        class="wa-primary-btn"
        href="https://wa.me/${WA_NUMBER}?text=${WA_MESSAGE}"
        target="_blank"
        rel="noopener"
      >💬 Chat Admin</a>
    </div>
  </div>
`;

// =====================================
// DOM ELEMENTS & STATE
// =====================================

const tombolKirim = document.getElementById("kirim");
const toast = document.getElementById("toast");
const successNotice = document.getElementById("successNotice");
const successModalBackdrop = document.getElementById("successModalBackdrop");
const modalText = document.getElementById("modalText");
const btnWhatsappReceipt = document.getElementById("btnWhatsappReceipt") || document.getElementById("waConfirmBtn");
const waConfirmBtn = btnWhatsappReceipt;
const tutupModal = document.getElementById("tutupModal");
const loadingBar = document.getElementById("loadingBar");
const statusOrder = document.getElementById("statusOrder");
const tanggal = document.getElementById("tanggal");
const btnText = document.getElementById("btnText");
const emptyState = document.getElementById("emptyState");
const customerForm = document.getElementById("customerForm");
const namaAnakContainer = document.getElementById("namaAnakContainer");
const tambahAnak = document.getElementById("tambahAnak");
const menuPilihan = document.getElementById("menuPilihan");
const addonsContainer = document.getElementById("addonsContainer");
const catatanInput = document.getElementById("catatan");
const closedModal = document.getElementById("closedModal");
const closedModalText = document.getElementById("closedModalText");
const closedModalBackdrop = document.getElementById("closedModalBackdrop");
const namaPemesanInput = document.getElementById("namaPemesan");
const whatsappInput = document.getElementById("whatsapp");
const rememberCustomerInput = document.getElementById("rememberCustomer");
const rememberedCustomer = document.getElementById("rememberedCustomer");
const customerEditor = document.getElementById("customerEditor");
const suggestionToggle = document.getElementById("suggestionToggle");
const suggestionPanel = document.getElementById("suggestionPanel");
const menuSuggestionInput = document.getElementById("menuSuggestion");
const suggestionCharCount = document.getElementById("suggestionCharCount");
const submitSuggestion = document.getElementById("submitSuggestion");
const suggestionStatus = document.getElementById("suggestionStatus");
const referralPromoTrigger = document.getElementById("referralPromoTrigger");
const referralPromoModal = document.getElementById("referralPromoModal");
const referralPromoClose = document.getElementById("referralPromoClose");
const orderCard = document.querySelector(".order-card");
const wizardSteps = [...document.querySelectorAll("[data-wizard-step]")];
const wizardProgressItems = [...document.querySelectorAll("[data-progress-step]")];
const wizardAnnouncement = document.getElementById("wizardAnnouncement");
const nextToMenu = document.getElementById("nextToMenu");
const backToData = document.getElementById("backToData");
const nextToReview = document.getElementById("nextToReview");
const backToMenu = document.getElementById("backToMenu");
const orderReview = document.getElementById("orderReview");

const themeToggleBtn = document.getElementById("themeToggleBtn");
const themeToggleIcon = document.getElementById("themeToggleIcon");
const headerStatusPill = document.getElementById("headerStatusPill");
const headerStatusText = document.getElementById("headerStatusText");
const compactHeaderBadge = document.getElementById("compactHeaderBadge");
const compactCutoffText = document.getElementById("compactCutoffText");

const state = {
  currentStep: 1,
  namaAnak: [""],
  selectedMenu: "",
  selectedAddons: [],
  menuNames: [],
  menuDetails: {},
  menu1Foto: "",
  menu2Foto: "",
  basePrice: 18000,
  addonsMaster: [],
  stats: {},
  sedangMengirim: false,
  configLoaded: false,
  orderStatus: "BUKA",
  statusMessage: "",
  openTime: "18:00",
  closeTime: "18:00",
  sedangMengirimSaran: false,
  configLoading: false,
  configRetryAttempts: 0,
};

let configRetryTimer = null;
let rememberedCustomerSnapshot = null;

// =====================================
// THEME SWITCHER
// =====================================

function getSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getStoredTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch (_) {}
  return getSystemTheme();
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (_) {}

  if (themeToggleIcon) {
    themeToggleIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute("content", theme === "dark" ? "#121611" : "#F7F4EB");
  }

  // Dynamic Dual-Logo Swapping
  const logoImg = document.getElementById("brandLogoImg") || document.querySelector(".brand-lockup img");
  if (logoImg) {
    logoImg.src = theme === "dark" ? "/dapursya-logo.png" : "/dapursya-logo-light.png";
  }
}

function initTheme() {
  const current = getStoredTheme();
  applyTheme(current);

  themeToggleBtn?.addEventListener("click", () => {
    themeToggleBtn.classList.remove("popping");
    void themeToggleBtn.offsetWidth; // Force reflow
    themeToggleBtn.classList.add("popping");

    const active = document.documentElement.getAttribute("data-theme") || getStoredTheme();
    const next = active === "dark" ? "light" : "dark";
    applyTheme(next);
  });
}

// =====================================
// HELPERS
// =====================================

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function arraysEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString("id-ID")}`;
}

function normalizeWhatsapp(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }
  return digits;
}

function maskWhatsapp(value) {
  const digits = normalizeWhatsapp(value);
  return digits ? `•••• ${digits.slice(-4)}` : "";
}

// =====================================
// INLINE FORM VALIDATION ("DI SINI LOH")
// =====================================

function clearFieldErrors() {
  document.querySelectorAll(".input-error").forEach((el) => {
    el.classList.remove("input-error", "shake-error");
  });
  document.querySelectorAll(".inline-error-badge").forEach((el) => {
    el.remove();
  });
}

function setFieldError(inputElement, message) {
  if (!inputElement) return;

  inputElement.classList.remove("input-error", "shake-error");
  const existingBadge = inputElement.parentElement?.querySelector(".inline-error-badge");
  existingBadge?.remove();

  inputElement.classList.add("input-error", "shake-error");
  setTimeout(() => inputElement.classList.remove("shake-error"), 450);

  const badge = document.createElement("div");
  badge.className = "inline-error-badge";
  badge.innerHTML = `<span class="error-badge-icon" aria-hidden="true">⚠️</span><span>${escapeHtml(message)}</span>`;
  inputElement.parentElement?.appendChild(badge);

  inputElement.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => inputElement.focus(), 150);

  const onInput = () => {
    inputElement.classList.remove("input-error", "shake-error");
    badge.remove();
    inputElement.removeEventListener("input", onInput);
  };
  inputElement.addEventListener("input", onInput);
}

// =====================================
// DATA PEMESAN (LOCALSTORAGE)
// =====================================

function normalizeCustomerName(val) {
  return String(val ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function normalizeCustomerPhone(val) {
  let digits = String(val ?? "").replace(/\D/g, "");
  if (digits.startsWith("0")) {
    digits = `62${digits.slice(1)}`;
  } else if (digits.startsWith("8")) {
    digits = `62${digits}`;
  }
  return digits;
}

function hasCustomerChanged() {
  if (!rememberedCustomerSnapshot) return false;
  const currentName = normalizeCustomerName(namaPemesanInput.value);
  const currentPhone = normalizeCustomerPhone(whatsappInput.value);
  const snapshotName = normalizeCustomerName(rememberedCustomerSnapshot.nama);
  const snapshotPhone = normalizeCustomerPhone(rememberedCustomerSnapshot.whatsapp);
  return currentName !== snapshotName || currentPhone !== snapshotPhone;
}

function updateChangeCustomerBtnState() {
  const changeCustomerBtn = document.getElementById("changeCustomerBtn");
  if (!changeCustomerBtn || customerEditor.hidden) return;

  if (hasCustomerChanged()) {
    changeCustomerBtn.textContent = "Konfirmasi";
    changeCustomerBtn.classList.add("is-confirm");
  } else {
    changeCustomerBtn.textContent = "Batal";
    changeCustomerBtn.classList.remove("is-confirm");
  }
}

function loadRememberedCustomer() {
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOMER_STORAGE_KEY) || "null");
    const normalizedWhatsapp = normalizeCustomerPhone(saved?.whatsapp);

    if (!saved?.nama || !/^628\d{8,11}$/.test(normalizedWhatsapp)) {
      localStorage.removeItem(CUSTOMER_STORAGE_KEY);
      rememberedCustomerSnapshot = null;
      rememberedCustomer.hidden = true;
      customerEditor.hidden = false;
      return;
    }

    namaPemesanInput.value = saved.nama;
    whatsappInput.value = normalizedWhatsapp;
    rememberCustomerInput.checked = true;
    rememberedCustomerSnapshot = {
      nama: saved.nama,
      whatsapp: normalizedWhatsapp,
    };
    rememberedCustomer.hidden = false;
    customerEditor.hidden = true;
    rememberedCustomer.innerHTML = `
      <span class="remembered-summary-text"><b aria-hidden="true">✓</b> Data terakhir: <strong>${escapeHtml(saved.nama)}</strong> · ${maskWhatsapp(normalizedWhatsapp)}</span>
      <button type="button" id="changeCustomerBtn" aria-expanded="false" aria-controls="customerEditor">Ganti</button>
    `;

    const changeCustomerBtn = document.getElementById("changeCustomerBtn");
    changeCustomerBtn?.addEventListener("click", () => {
      const willEdit = customerEditor.hidden;

      if (willEdit) {
        customerEditor.hidden = false;
        rememberedCustomer.classList.add("editing");
        changeCustomerBtn.setAttribute("aria-expanded", "true");
        updateChangeCustomerBtnState();

        window.setTimeout(() => {
          namaPemesanInput.focus();
          namaPemesanInput.select();
        }, 50);
        return;
      }

      if (hasCustomerChanged()) {
        const newName = namaPemesanInput.value.trim();
        const newWa = normalizeCustomerPhone(whatsappInput.value);

        if (!newName) {
          setFieldError(namaPemesanInput, "Bagian ini wajib diisi ya, Ayah/Bunda");
          return;
        }
        if (!/^628\d{8,11}$/.test(newWa)) {
          setFieldError(whatsappInput, "Periksa kembali nomor WhatsApp (contoh: 081234567890)");
          return;
        }

        clearFieldErrors();
        rememberedCustomerSnapshot = {
          nama: newName,
          whatsapp: newWa,
        };
        saveRememberedCustomer(rememberedCustomerSnapshot);

        customerEditor.hidden = true;
        rememberedCustomer.classList.remove("editing");
        changeCustomerBtn.textContent = "Ganti";
        changeCustomerBtn.classList.remove("is-confirm");
        changeCustomerBtn.setAttribute("aria-expanded", "false");

        const summaryText = rememberedCustomer.querySelector(".remembered-summary-text");
        if (summaryText) {
          summaryText.innerHTML = `<b aria-hidden="true">✓</b> Data terakhir: <strong>${escapeHtml(newName)}</strong> · ${maskWhatsapp(newWa)}`;
        }
        showToast("Data pemesan diperbarui", "success");
      } else {
        clearFieldErrors();
        namaPemesanInput.value = rememberedCustomerSnapshot.nama;
        whatsappInput.value = rememberedCustomerSnapshot.whatsapp;
        rememberCustomerInput.checked = true;

        customerEditor.hidden = true;
        rememberedCustomer.classList.remove("editing");
        changeCustomerBtn.textContent = "Ganti";
        changeCustomerBtn.classList.remove("is-confirm");
        changeCustomerBtn.setAttribute("aria-expanded", "false");
      }
    });
  } catch {
    localStorage.removeItem(CUSTOMER_STORAGE_KEY);
    rememberedCustomerSnapshot = null;
    rememberedCustomer.hidden = true;
    customerEditor.hidden = false;
  }
}

function saveRememberedCustomer(customer) {
  try {
    if (rememberCustomerInput.checked) {
      localStorage.setItem(CUSTOMER_STORAGE_KEY, JSON.stringify(customer));
    } else {
      localStorage.removeItem(CUSTOMER_STORAGE_KEY);
    }
  } catch {
    // Jalankan tanpa error jika browser memblokir localStorage
  }
}

namaPemesanInput.addEventListener("input", updateChangeCustomerBtnState);
whatsappInput.addEventListener("input", () => {
  whatsappInput.value = whatsappInput.value.replace(/[^\d+\s-]/g, "");
  updateChangeCustomerBtnState();
});

// =====================================
// STEPPER & WIZARD NAVIGATION
// =====================================

const WIZARD_STEP_LABELS = {
  1: "Data pemesan dan anak",
  2: "Pilih menu favorit",
  3: "Periksa dan kirim pesanan",
};

function updateHeaderSpace(step) {
  if (step === 1) {
    compactHeaderBadge.hidden = true;
  } else {
    compactHeaderBadge.hidden = false;
    if (state.closeTime) {
      compactCutoffText.textContent = `Tutup ${state.closeTime} WIB`;
    } else if (state.orderStatus === "BUKA") {
      compactCutoffText.textContent = "Buka";
    } else {
      compactCutoffText.textContent = state.orderStatus || "Info Menu";
    }
  }
}

function showWizardStep(step, options = {}) {
  const { scroll = true, focus = true } = options;
  const nextStep = Math.min(3, Math.max(1, Number(step) || 1));
  state.currentStep = nextStep;

  updateHeaderSpace(nextStep);

  wizardSteps.forEach((stepPanel) => {
    const panelStep = Number(stepPanel.dataset.wizardStep);
    const isActive = panelStep === nextStep;
    stepPanel.hidden = !isActive;
    stepPanel.classList.toggle("is-active", isActive);
  });

  wizardProgressItems.forEach((item) => {
    const itemStep = Number(item.dataset.progressStep);
    const isActive = itemStep === nextStep;
    item.classList.toggle("is-active", isActive);
    item.classList.toggle("is-complete", itemStep < nextStep);

    if (isActive) {
      item.setAttribute("aria-current", "step");
    } else {
      item.removeAttribute("aria-current");
    }
  });

  if (nextStep === 3) {
    renderOrderReview();
  }

  wizardAnnouncement.textContent = `Langkah ${nextStep} dari 3: ${WIZARD_STEP_LABELS[nextStep]}`;

  const activeStep = wizardSteps.find(
    (stepPanel) => Number(stepPanel.dataset.wizardStep) === nextStep
  );

  window.requestAnimationFrame(() => {
    if (focus) activeStep?.focus({ preventScroll: true });
    if (!scroll) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    orderCard?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  });
}

// Navigasi wizard melalui bar progress
wizardProgressItems.forEach((item) => {
  item.addEventListener("click", () => {
    const targetStep = Number(item.dataset.progressStep);
    if (targetStep < state.currentStep) {
      showWizardStep(targetStep);
    } else if (targetStep === 2 && state.currentStep === 1) {
      if (customerForm && typeof customerForm.requestSubmit === "function") {
        customerForm.requestSubmit();
      } else if (validateCustomerStep()) {
        showWizardStep(2);
      }
    } else if (targetStep === 3 && state.currentStep === 2) {
      if (validateMenuStep()) showWizardStep(3);
    }
  });
});

if (customerForm) {
  customerForm.addEventListener("submit", (e) => {
    if (!validateCustomerStep()) {
      e.preventDefault();
      return;
    }
    // Form submits to hidden autofill_sink iframe so browser caches input entries in autocomplete
    showWizardStep(2);
  });
} else {
  nextToMenu.addEventListener("click", () => {
    if (validateCustomerStep()) showWizardStep(2);
  });
}

backToData.addEventListener("click", () => showWizardStep(1));

nextToReview.addEventListener("click", () => {
  if (validateMenuStep()) showWizardStep(3);
});

backToMenu.addEventListener("click", () => showWizardStep(2));

// =====================================
// NAMA ANAK
// =====================================

function renderNamaAnak() {
  namaAnakContainer.innerHTML = state.namaAnak
    .map(
      (nama, index) => `
        <div class="nama-anak-row">
          <div class="form-group nama-anak-field">
            <label for="anakNama${index}">Anak ${index + 1}</label>
            <input
              id="anakNama${index}"
              name="nama_anak"
              class="anak-nama-input"
              data-index="${index}"
              type="text"
              maxlength="100"
              placeholder="Contoh: Andi - 3B"
              autocomplete="name"
              value="${escapeHtml(nama)}"
            >
          </div>
          ${
            state.namaAnak.length > 1
              ? `<button type="button" class="hapus-anak-btn" data-index="${index}" title="Hapus nama anak">✕</button>`
              : ""
          }
        </div>
      `
    )
    .join("");

  namaAnakContainer.querySelectorAll(".anak-nama-input").forEach((input) => {
    input.addEventListener("input", () => {
      state.namaAnak[Number(input.dataset.index)] = input.value;
    });
  });

  namaAnakContainer.querySelectorAll(".hapus-anak-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.namaAnak.splice(Number(button.dataset.index), 1);
      renderNamaAnak();
    });
  });

  tambahAnak.disabled = state.namaAnak.length >= MAX_ANAK;
}

tambahAnak.addEventListener("click", () => {
  if (state.namaAnak.length >= MAX_ANAK) {
    showToast(`⚠ Maksimal ${MAX_ANAK} anak per pengiriman`, "warning");
    return;
  }

  state.namaAnak.push("");
  renderNamaAnak();

  const lastInput = namaAnakContainer.querySelector(
    `.anak-nama-input[data-index="${state.namaAnak.length - 1}"]`
  );
  lastInput?.focus();
});

// =====================================
// KARTU MENU DENGAN FOTO & FALLBACK
// =====================================

function getMenuPhoto(menu, index) {
  if (typeof menu === "object" && menu !== null) {
    const directPhoto = menu.foto || menu.gambar || menu.image || "";
    if (directPhoto) return directPhoto;
  }
  if (index === 0 && state.menu1Foto) return state.menu1Foto;
  if (index === 1 && state.menu2Foto) return state.menu2Foto;
  return "";
}

function getBadgeText(menu, total, maxCount, winners) {
  if (total === 0 || maxCount === 0) return "";
  if (state.menuNames.length === 1) return "🍱 Menu Hari Ini";

  const count = Number(state.stats[menu] || 0);
  if (count === 0 || count !== maxCount) return "";
  return winners.length > 1 ? "⚖ Sama Populer" : "🔥 Favorit Hari Ini";
}

function renderMenuPilihan() {
  // Skeleton Loading Shimmer jika menu masih dimuat
  if (!state.configLoaded) {
    menuPilihan.innerHTML = `
      <div class="menu-card skeleton-menu-card" aria-hidden="true">
        <div class="menu-card-top">
          <div class="menu-card-visual skeleton-shimmer"></div>
          <div class="menu-card-info">
            <div class="skeleton-line skeleton-shimmer" style="width: 42%; height: 16px; margin-bottom: 8px;"></div>
            <div class="skeleton-line skeleton-shimmer" style="width: 80%; height: 20px; margin-bottom: 6px;"></div>
            <div class="skeleton-line skeleton-shimmer" style="width: 65%; height: 14px;"></div>
          </div>
        </div>
        <div class="menu-card-footer">
          <div class="skeleton-line skeleton-shimmer" style="width: 38%; height: 14px;"></div>
          <div class="skeleton-line skeleton-shimmer" style="width: 24%; height: 16px;"></div>
        </div>
      </div>
      <div class="menu-card skeleton-menu-card" aria-hidden="true">
        <div class="menu-card-top">
          <div class="menu-card-visual skeleton-shimmer"></div>
          <div class="menu-card-info">
            <div class="skeleton-line skeleton-shimmer" style="width: 42%; height: 16px; margin-bottom: 8px;"></div>
            <div class="skeleton-line skeleton-shimmer" style="width: 75%; height: 20px; margin-bottom: 6px;"></div>
            <div class="skeleton-line skeleton-shimmer" style="width: 58%; height: 14px;"></div>
          </div>
        </div>
        <div class="menu-card-footer">
          <div class="skeleton-line skeleton-shimmer" style="width: 38%; height: 14px;"></div>
          <div class="skeleton-line skeleton-shimmer" style="width: 24%; height: 16px;"></div>
        </div>
      </div>
    `;
    return;
  }

  if (state.menuNames.length === 0) {
    menuPilihan.innerHTML = `
      <div class="menu-config-error">
        Menu belum tersedia. Silakan hubungi admin lewat tombol WhatsApp.
      </div>
    `;
    return;
  }

  const counts = state.menuNames.map((menu) => Number(state.stats[menu] || 0));
  const total = counts.reduce((sum, count) => sum + count, 0);
  const maxCount = Math.max(...counts, 0);
  const winners = state.menuNames.filter(
    (menu) => Number(state.stats[menu] || 0) === maxCount && maxCount > 0
  );

  menuPilihan.innerHTML = state.menuNames
    .map((menu, index) => {
      const badge = getBadgeText(menu, total, maxCount, winners);
      const sideDish = state.menuDetails[menu] || "";
      const isSelected = state.selectedMenu === menu;
      const photoUrl = getMenuPhoto(menu, index);
      const hasPhoto = Boolean(photoUrl && (/^https?:\/\//i.test(photoUrl) || photoUrl.startsWith("/")));

      return `
        <div
          class="menu-card menu-choice ${isSelected ? "selected" : ""}"
          data-menu-index="${index}"
          role="button"
          tabindex="0"
          aria-pressed="${isSelected ? "true" : "false"}"
        >
          <span class="menu-select-ring" aria-hidden="true">
            <span class="menu-select-check">✓</span>
          </span>

          <div class="menu-card-top">
            <div class="menu-card-visual">
              ${
                hasPhoto
                  ? `<img
                      src="${escapeHtml(photoUrl)}"
                      alt="${escapeHtml(menu)}"
                      class="menu-thumb-img"
                      width="72"
                      height="72"
                      loading="lazy"
                      onerror="this.parentElement.innerHTML='<div class=\\'menu-thumb-fallback\\'><span class=\\'fallback-icon\\'>🍱</span></div>'"
                    >`
                  : `<div class="menu-thumb-fallback">
                      <span class="fallback-icon" aria-hidden="true">🍱</span>
                    </div>`
              }
            </div>

            <div class="menu-card-info">
              ${badge ? `<div class="menu-card-meta"><span class="badge ${badge.includes("Favorit") ? "badge-popular" : ""}">${badge}</span></div>` : ""}
              <strong class="menu-choice-title">${escapeHtml(menu)}</strong>
              ${
                sideDish
                  ? `<span class="menu-side-dish" title="${escapeHtml(sideDish)}">Pelengkap: ${escapeHtml(sideDish)}</span>`
                  : ""
              }
            </div>
          </div>

          <div class="menu-card-footer">
            <span class="menu-count">
              ${Number(state.stats[menu] || 0) > 0 ? `👥 ${Number(state.stats[menu])} orang memilih` : `🍱 Pilihan menu hari ini`}
            </span>
            ${state.basePrice ? `<span class="menu-price-tag">${formatRupiah(state.basePrice)}</span>` : ""}
          </div>
        </div>
      `;
    })
    .join("");

  menuPilihan.querySelectorAll(".menu-choice").forEach((card) => {
    const handleSelect = () => {
      const menu = state.menuNames[Number(card.dataset.menuIndex)];
      if (!menu) return;
      state.selectedMenu = menu;
      renderMenuPilihan();
    };

    card.addEventListener("click", handleSelect);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelect();
      }
    });
  });
}

// =====================================
// MENU TAMBAHAN (ADD-ONS)
// =====================================

function renderAddons() {
  if (state.addonsMaster.length === 0) {
    addonsContainer.innerHTML = "";
    return;
  }

  addonsContainer.innerHTML = `
    <div class="form-group addons-group">
      <button
        type="button"
        id="addonsToggle"
        class="addons-toggle"
        aria-expanded="false"
        aria-controls="addonsPanel"
      >
        <span class="addons-toggle-left">
          <span class="addons-icon-badge" aria-hidden="true">🥗</span>
          <span>
            <strong>Menu Tambahan (Buah / Minuman)</strong>
            <small>Opsional untuk melengkapi nutrisi anak</small>
          </span>
        </span>
        <span class="addons-toggle-chevron" aria-hidden="true">▾</span>
      </button>

      <div id="addonsPanel" class="addons-panel" hidden>
        <div class="addons-list">
          ${state.addonsMaster
            .map((addon, index) => {
              const isChecked = state.selectedAddons.includes(addon.nama);
              return `
                <label class="addons-item ${isChecked ? "checked" : ""}">
                  <span class="addons-item-left">
                    <input
                      type="checkbox"
                      class="addons-checkbox"
                      data-addon-index="${index}"
                      ${isChecked ? "checked" : ""}
                    >
                    <span class="addons-checkbox-indicator" aria-hidden="true">✓</span>
                    <span class="addons-item-name">${escapeHtml(addon.nama)}</span>
                  </span>
                  <span class="addons-item-price">
                    +${formatRupiah(addon.harga)}
                  </span>
                </label>
              `;
            })
            .join("")}
        </div>
        <p class="form-helper">Pilihan tambahan berlaku untuk setiap anak.</p>
      </div>
    </div>
  `;

  const toggle = document.getElementById("addonsToggle");
  const panel = document.getElementById("addonsPanel");

  toggle?.addEventListener("click", () => {
    const willOpen = panel.hidden;
    panel.hidden = !willOpen;
    toggle.setAttribute("aria-expanded", String(willOpen));
    toggle.querySelector(".addons-toggle-chevron").textContent = willOpen ? "▴" : "▾";
  });

  panel?.querySelectorAll(".addons-item").forEach((label) => {
    const checkbox = label.querySelector(".addons-checkbox");
    checkbox?.addEventListener("change", () => {
      const addon = state.addonsMaster[Number(checkbox.dataset.addonIndex)];
      if (!addon) return;

      if (checkbox.checked) {
        if (!state.selectedAddons.includes(addon.nama)) {
          state.selectedAddons.push(addon.nama);
        }
        label.classList.add("checked");
      } else {
        state.selectedAddons = state.selectedAddons.filter((n) => n !== addon.nama);
        label.classList.remove("checked");
      }
    });
  });
}

function renderStats() {
  if (state.menuNames.length === 0) {
    emptyState.style.display = "none";
    renderMenuPilihan();
    return;
  }

  const counts = state.menuNames.map((menu) => Number(state.stats[menu] || 0));
  const total = counts.reduce((sum, count) => sum + count, 0);

  emptyState.style.display = total === 0 ? "block" : "none";
  renderMenuPilihan();
}

async function loadStats() {
  try {
    const response = await fetch("/api/stats");
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Bukan respons JSON");
    }
    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Gagal mengambil statistik");
    }

    state.stats = data.perMenu || {};
    renderStats();
  } catch (error) {
    // Pada dev lokal atau jika API belum aktif, jangan halusinasi statistik palsu
    state.stats = state.stats || {};
    renderStats();
  }
}

// =====================================
// LOAD CONFIG DARI SPREADSHEET
// =====================================

function applyConfigData(data) {
  const nextMenus = Array.isArray(data.menus)
    ? data.menus.filter((menu) => typeof menu === "string" && menu.trim())
    : [];
  const nextMenuDetails =
    data.menuDetails && typeof data.menuDetails === "object"
      ? data.menuDetails
      : {};
  const nextAddons = Array.isArray(data.addons) ? data.addons : [];
  const nextMenu1Foto = String(data.menu1Foto || "").trim();
  const nextMenu2Foto = String(data.menu2Foto || "").trim();
  const nextBasePrice = Number(data.basePrice) || 18000;

  state.configLoaded = true;
  state.configRetryAttempts = 0;
  clearTimeout(configRetryTimer);
  configRetryTimer = null;

  state.orderStatus = data.status || "BUKA";
  state.statusMessage = data.message || "";
  state.openTime = data.openTime || "18:00";
  state.closeTime = data.closeTime || "18:00";
  state.menu1Foto = nextMenu1Foto;
  state.menu2Foto = nextMenu2Foto;
  state.basePrice = nextBasePrice;
  state.menuNames = nextMenus;
  state.menuDetails = nextMenuDetails;
  state.addonsMaster = nextAddons;

  if (!state.menuNames.includes(state.selectedMenu)) {
    state.selectedMenu = state.menuNames[0] || "";
  }

  updateTanggal();
  renderMenuPilihan();
  renderAddons();
  checkOrderingTime();
  updateHeaderSpace(state.currentStep);
}

async function loadConfig() {
  if (state.configLoading) return;
  state.configLoading = true;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch("/api/config", { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Bukan respons JSON");
    }

    const data = await response.json();
    if (!data || !data.success) {
      throw new Error(data?.message || "Format data tidak valid");
    }

    applyConfigData(data);
  } catch (error) {
    console.warn("API /api/config tidak merespons (mengaktifkan mode fallback dev):", error.message);
    // Gunakan fallback mock data agar development lokal tidak pernah freeze
    applyConfigData(MOCK_CONFIG);
  } finally {
    state.configLoading = false;
  }
}

// =====================================
// STEP 3: DIGITAL STRUK KASIR REVIEW
// =====================================

function renderOrderReview() {
  orderReview.replaceChildren();

  const receipt = document.createElement("div");
  receipt.className = "review-receipt";

  const count = state.namaAnak.length;
  const basePrice = state.basePrice || 18000;
  const boxTotal = basePrice * count;

  let addonsTotal = 0;
  const addonsBreakdown = state.selectedAddons.map((addonName) => {
    const master = state.addonsMaster.find((a) => a.nama === addonName);
    const price = master ? master.harga : 0;
    const sub = price * count;
    addonsTotal += sub;
    return { name: addonName, price, sub };
  });

  const estimatedGrandTotal = boxTotal + addonsTotal;
  const sideDish = state.menuDetails[state.selectedMenu];

  receipt.innerHTML = `
    <div class="receipt-items-block">
      <div class="receipt-block-title">MENU UTAMA</div>
      <div class="receipt-item-line main-menu-line">
        <div class="item-details">
          <strong class="item-name">Nasi Box (${count}x)</strong>
          <span class="item-menu-desc">${escapeHtml(state.selectedMenu || "Belum dipilih")}</span>
          ${sideDish ? `<small class="item-side-desc">Pelengkap: ${escapeHtml(sideDish)}</small>` : ""}
        </div>
        <div class="item-price">${formatRupiah(boxTotal)}</div>
      </div>

      ${
        addonsBreakdown.length > 0
          ? `
            <div class="receipt-block-title" style="margin-top: 12px;">TAMBAHAN (${count} PORSI)</div>
            ${addonsBreakdown
              .map(
                (addon) => `
                  <div class="receipt-item-line addon-line">
                    <div class="item-details">
                      <span class="item-name">${escapeHtml(addon.name)} (${count}x)</span>
                    </div>
                    <div class="item-price">${formatRupiah(addon.sub)}</div>
                  </div>
                `
              )
              .join("")}
          `
          : `
            <div class="receipt-item-line" style="color: var(--text-muted); font-size: 13px;">
              <span>Menu tambahan</span>
              <span>Tanpa tambahan</span>
            </div>
          `
      }
    </div>

    <div class="receipt-dashed-separator"></div>

    <div class="receipt-children-block">
      <div class="receipt-block-title">NAMA ANAK</div>
      <div class="receipt-children-tags">
        ${state.namaAnak
          .map(
            (nama, idx) => `
              <span class="child-pill">
                <b aria-hidden="true">${idx + 1}.</b> ${escapeHtml(nama.trim())}
              </span>
            `
          )
          .join("")}
      </div>
    </div>

    <div class="receipt-dashed-separator"></div>

    <div class="receipt-grand-total-row">
      <div>
        <strong class="total-label">Total Tagihan</strong>
        <small class="total-sub">${count} porsi katering</small>
      </div>
      <div class="total-amount">${formatRupiah(estimatedGrandTotal)}</div>
    </div>
  `;

  orderReview.append(receipt);
}

// =====================================
// VALIDASI FORM ("DI SINI LOH")
// =====================================

function validateCustomerStep() {
  clearFieldErrors();

  const customerName = namaPemesanInput.value.trim();
  const rawWhatsapp = whatsappInput.value.trim();
  const whatsapp = normalizeWhatsapp(rawWhatsapp);

  if (!customerName) {
    showWizardStep(1);
    setFieldError(namaPemesanInput, "Bagian ini wajib diisi ya, Ayah/Bunda");
    return false;
  }

  if (!rawWhatsapp) {
    showWizardStep(1);
    setFieldError(whatsappInput, "Bagian ini wajib diisi ya, Ayah/Bunda");
    return false;
  }

  if (!/^628\d{8,11}$/.test(whatsapp)) {
    showWizardStep(1);
    setFieldError(whatsappInput, "Periksa kembali nomor WhatsApp (contoh: 081234567890)");
    return false;
  }

  const namesSeen = new Set();
  for (let index = 0; index < state.namaAnak.length; index++) {
    const input = namaAnakContainer.querySelector(`.anak-nama-input[data-index="${index}"]`);
    const nama = state.namaAnak[index].trim();

    if (!nama) {
      showWizardStep(1);
      setFieldError(input, `Nama anak ke-${index + 1} wajib diisi ya, Ayah/Bunda`);
      return false;
    }

    const normalized = nama.toLocaleLowerCase("id-ID");
    if (namesSeen.has(normalized)) {
      showWizardStep(1);
      setFieldError(input, `Nama "${nama}" sudah ditulis sebelumnya ya, Ayah/Bunda`);
      return false;
    }

    namesSeen.add(normalized);
  }

  return true;
}

function validateMenuStep() {
  if (!state.configLoaded) {
    showToast("⏳ Menu masih dimuat. Tunggu sebentar ya.", "warning");
    return false;
  }

  if (state.menuNames.length === 0) {
    showToast("⚠ Menu belum tersedia. Silakan chat admin untuk konfirmasi.", "warning");
    return false;
  }

  if (!state.selectedMenu || !state.menuNames.includes(state.selectedMenu)) {
    showToast("⚠ Pilih salah satu menu favorit anak untuk melanjutkan", "warning");
    const firstMenu = menuPilihan.querySelector(".menu-choice");
    firstMenu?.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }

  return true;
}

function validateForm() {
  return validateCustomerStep() && validateMenuStep();
}

// =====================================
// SUBMIT PESANAN
// =====================================

async function handleSubmit() {
  if (tombolKirim.disabled || state.sedangMengirim) return;
  if (!validateForm()) return;

  state.sedangMengirim = true;
  setLoading(true);
  startLoading();

  const slowRequestTimer = setTimeout(() => {
    if (state.sedangMengirim) {
      btnText.innerHTML = `<span class="spinner"></span> Masih memproses, jangan kirim ulang...`;
    }
  }, 8000);

  const sharedNote = catatanInput.value.trim();
  const customer = {
    nama: namaPemesanInput.value.trim(),
    whatsapp: normalizeWhatsapp(whatsappInput.value),
  };
  const orders = state.namaAnak.map((nama) => ({
    nama: nama.trim(),
    menu: state.selectedMenu,
    catatan: sharedNote,
    addons: [...state.selectedAddons],
  }));

  const isLocalhost =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".local") ||
    window.location.port === "5173";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customer, orders }),
    });

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Bukan respons JSON");
    }

    const result = await response.json();

    if (!response.ok || !result.success) {
      showToast(`⚠ ${result.message || "Pesanan gagal dikirim"}`, "warning");
      return;
    }

    saveRememberedCustomer(customer);
    loadRememberedCustomer();
    showSuccessNotice(result);
    loadStats();
  } catch (error) {
    console.error("Gagal mengirim pesanan:", error);
    showToast("❌ Koneksi terputus. Periksa internet lalu coba lagi.", "error");
  } finally {
    clearTimeout(slowRequestTimer);
    state.sedangMengirim = false;
    setLoading(false);
    stopLoading();
    checkOrderingTime();
  }
}

tombolKirim.addEventListener("click", handleSubmit);

// =====================================
// MODAL SUKSES (CENTERED BOTTOM SHEET)
// =====================================

function showSuccessNotice(result) {
  const orders = Array.isArray(result.orders) ? result.orders : [];
  modalText.replaceChildren();

  const customerName = result.customer?.nama || namaPemesanInput.value.trim();
  const serviceDate = result.serviceDate || tanggal.textContent || "Besok";

  const barcodeSvg = `
    <svg class="thermal-barcode-svg" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="5" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="8" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="15" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="19" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="22" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="27" y="0" width="5" height="40" fill="#1A1A1A"/>
      <rect x="34" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="37" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="42" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="48" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="52" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="57" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="62" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="68" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="72" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="77" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="81" y="0" width="5" height="40" fill="#1A1A1A"/>
      <rect x="88" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="91" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="96" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="100" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="106" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="110" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="115" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="119" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="125" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="128" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="133" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="138" y="0" width="5" height="40" fill="#1A1A1A"/>
      <rect x="145" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="148" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="154" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="158" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="162" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="167" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="171" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="177" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="180" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="185" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="189" y="0" width="5" height="40" fill="#1A1A1A"/>
      <rect x="196" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="199" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="205" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="209" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="212" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="217" y="0" width="4" height="40" fill="#1A1A1A"/>
      <rect x="223" y="0" width="1" height="40" fill="#1A1A1A"/>
      <rect x="226" y="0" width="3" height="40" fill="#1A1A1A"/>
      <rect x="231" y="0" width="2" height="40" fill="#1A1A1A"/>
      <rect x="235" y="0" width="5" height="40" fill="#1A1A1A"/>
    </svg>
  `;

  modalText.className = "receipt-paper";
  modalText.innerHTML = `
    <div class="thermal-header">
      <div class="thermal-stamp-circle">
        <img src="/dapursya-icon-512.png" alt="" class="thermal-logo-stamp" width="36" height="36" aria-hidden="true">
      </div>
      <h3 class="thermal-brand-name">DAPUR SYA</h3>
      <p class="thermal-brand-tagline">CITA RASA RESEP KELUARGA</p>
      <div class="thermal-order-badge">BUKTI PEMESANAN RESMI</div>
    </div>

    <div class="thermal-dashed-line"></div>

    <div class="thermal-meta-section">
      <div class="thermal-meta-row">
        <span>NO. PESANAN</span>
        <strong>#${escapeHtml(result.orderId || "-")}</strong>
      </div>
      <div class="thermal-meta-row">
        <span>TANGGAL</span>
        <strong>${escapeHtml(serviceDate)}</strong>
      </div>
      <div class="thermal-meta-row">
        <span>PEMESAN</span>
        <strong>${escapeHtml(customerName)}</strong>
      </div>
    </div>

    <div class="thermal-dashed-line"></div>

    <div class="thermal-items-section">
      <div class="thermal-section-title">RINCIAN PESANAN</div>
      <div class="thermal-items-table">
        ${orders
          .map(
            (order, idx) => `
              <div class="thermal-item-row">
                <div class="thermal-item-desc">
                  <div class="thermal-child-name">${idx + 1}. ${escapeHtml(order.nama)}</div>
                  <div class="thermal-menu-name">${escapeHtml(order.menu)}</div>
                  ${order.addons ? `<div class="thermal-addons-name">+ ${escapeHtml(order.addons)}</div>` : ""}
                </div>
                <div class="thermal-item-price">${formatRupiah(order.total)}</div>
              </div>
            `
          )
          .join("")}
      </div>
    </div>

    <div class="thermal-dashed-line"></div>

    <div class="thermal-total-section">
      <div class="thermal-total-labels">
        <strong class="thermal-total-title">TOTAL TAGIHAN</strong>
        <span class="thermal-total-count">${orders.length} porsi katering</span>
      </div>
      <div class="thermal-total-val">${formatRupiah(result.grandTotal)}</div>
    </div>

    <div class="thermal-dashed-line"></div>

    <div class="thermal-barcode-section">
      ${barcodeSvg}
      <div class="thermal-barcode-id">* ${escapeHtml(result.orderId || "DAPUR-SYA")} *</div>
      <div class="thermal-footer-msg">Simpan resi ini sebagai bukti pemesanan.<br>Terima kasih atas kepercayaannya!</div>
    </div>
  `;

  const confirmText = orders
    .map(
      (order, idx) =>
        `${idx + 1}. ${order.nama} - ${order.menu}${order.addons ? ` (+${order.addons})` : ""} - ${formatRupiah(order.total)}`
    )
    .join("\n");

  const waMessage =
    `✅ *Pesanan Dapur Sya Sudah Masuk!*\n` +
    `📋 ID: #${result.orderId || "-"}\n` +
    `📅 Tanggal: ${serviceDate}\n` +
    `👤 Pemesan: ${customerName}\n` +
    `─────────────────────\n` +
    `${confirmText}\n` +
    `─────────────────────\n` +
    `💰 *Total: ${formatRupiah(result.grandTotal)}*`;

  waConfirmBtn.href = `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  // Update status printer & picu animasi
  const printerStatusText = document.getElementById("printerStatusText");
  if (printerStatusText) {
    printerStatusText.textContent = "Pesanan Diterima • Mencetak Resi...";
    setTimeout(() => {
      if (printerStatusText) printerStatusText.textContent = "Pesanan Diterima • Resi Tercetak";
    }, 1250);
  }

  // Picu ulang animasi slide-down receipt paper & fade-in actions
  modalText.classList.remove("printing");
  void modalText.offsetWidth; // Force reflow
  modalText.classList.add("printing");

  const successActions = document.querySelector(".success-modal-actions");
  if (successActions) {
    successActions.classList.remove("printing");
    void successActions.offsetWidth; // Force reflow
    successActions.classList.add("printing");
  }

  // Tampilkan modal di tengah layar / native bottom sheet
  successNotice.hidden = false;
  successNotice.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");

  window.requestAnimationFrame(() => {
    successNotice.classList.add("show");
    waConfirmBtn.focus();
  });

  // Picu auto-download resi begitu animasi slide-down struk selesai
  let downloadTriggered = false;
  const triggerAutoDownload = () => {
    if (downloadTriggered) return;
    downloadTriggered = true;
    modalText.removeEventListener("animationend", handleAnimationEnd);
    clearTimeout(fallbackTimer);
    autoDownloadReceipt(result.orderId);
  };

  const handleAnimationEnd = (e) => {
    if (e.target === modalText) {
      triggerAutoDownload();
    }
  };

  const fallbackTimer = setTimeout(triggerAutoDownload, 1300);
  modalText.addEventListener("animationend", handleAnimationEnd, { once: true });
}

let isDownloadingReceipt = false;

async function autoDownloadReceipt(orderId) {
  if (!modalText || isDownloadingReceipt) return;
  isDownloadingReceipt = true;

  const originalContent = `<span aria-hidden="true">💬</span> Simpan Resi ke WhatsApp`;
  const cleanId = String(orderId || "DAPUR-SYA").replace(/[^a-zA-Z0-9_-]/g, "");
  const filename = `Resi-DapurSya-${cleanId}.png`;

  // Phase 1 (Downloading): Disable clicks & show rotating spinner with downloading label
  if (btnWhatsappReceipt) {
    btnWhatsappReceipt.classList.add("is-downloading");
    btnWhatsappReceipt.setAttribute("aria-disabled", "true");
    btnWhatsappReceipt.style.pointerEvents = "none";
    btnWhatsappReceipt.innerHTML = `<span class="spinner" aria-hidden="true"></span> <span>📥 Mengunduh Resi...</span>`;
  }

  try {
    const canvas = await html2canvas(modalText, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#FAFAF7",
      logging: false,
      onclone: (clonedDoc) => {
        const clonedReceipt = clonedDoc.getElementById("modalText");
        if (clonedReceipt) {
          clonedReceipt.style.animation = "none";
          clonedReceipt.style.transform = "none";
          clonedReceipt.style.clipPath = "none";
          clonedReceipt.style.border = "1px solid #E5E5E0";
          clonedReceipt.style.borderRadius = "12px";
        }
      },
    });

    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast("✓ Resi berhasil diunduh!", "success");
  } catch (err) {
    console.error("Gagal mengunduh resi otomatis:", err);
  } finally {
    // Phase 2 (Completed): Smoothly restore full interactivity and WhatsApp CTA label
    setTimeout(() => {
      if (btnWhatsappReceipt) {
        btnWhatsappReceipt.classList.remove("is-downloading");
        btnWhatsappReceipt.removeAttribute("aria-disabled");
        btnWhatsappReceipt.style.pointerEvents = "";
        btnWhatsappReceipt.innerHTML = originalContent;
      }
      isDownloadingReceipt = false;
    }, 700);
  }
}

btnWhatsappReceipt?.addEventListener("click", (e) => {
  if (isDownloadingReceipt) {
    e.preventDefault();
  }
});

function closeSuccessModal() {
  successNotice.classList.remove("show");
  successNotice.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");

  setTimeout(() => {
    successNotice.hidden = true;
    resetForm();
  }, 220);
}

tutupModal.addEventListener("click", closeSuccessModal);
successModalBackdrop?.addEventListener("click", closeSuccessModal);

// =====================================
// REFERRAL PROMO MODAL
// =====================================

let referralPreviousFocus = null;
let referralCloseTimer = null;

function openReferralPromo() {
  window.clearTimeout(referralCloseTimer);
  referralPreviousFocus = document.activeElement;
  referralPromoModal.hidden = false;
  referralPromoModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  window.requestAnimationFrame(() => {
    referralPromoModal.classList.add("show");
    referralPromoClose.focus();
  });
}

function closeReferralPromo() {
  referralPromoModal.classList.remove("show");
  referralPromoModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");

  referralCloseTimer = window.setTimeout(() => {
    referralPromoModal.hidden = true;
    referralPreviousFocus?.focus?.();
  }, 220);
}

referralPromoTrigger.addEventListener("click", openReferralPromo);
referralPromoClose.addEventListener("click", closeReferralPromo);

referralPromoModal.addEventListener("click", (event) => {
  if (event.target === referralPromoModal) closeReferralPromo();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!referralPromoModal.hidden) closeReferralPromo();
    if (!successNotice.hidden) closeSuccessModal();
  }
});

// =====================================
// FORM SARAN MENU
// =====================================

suggestionToggle.addEventListener("click", () => {
  const willOpen = suggestionPanel.hidden;
  suggestionPanel.hidden = !willOpen;
  suggestionToggle.setAttribute("aria-expanded", String(willOpen));
  suggestionToggle.querySelector(".suggestion-chevron").textContent = willOpen ? "▴" : "▾";

  if (willOpen) {
    window.setTimeout(() => menuSuggestionInput.focus(), 50);
  }
});

if (menuSuggestionInput && suggestionCharCount) {
  menuSuggestionInput.addEventListener("input", () => {
    suggestionCharCount.textContent = `${menuSuggestionInput.value.length}/120`;
  });
}

suggestionPanel.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (state.sedangMengirimSaran) return;

  const suggestion = menuSuggestionInput.value.trim();
  if (suggestion.length < 3) {
    suggestionStatus.className = "suggestion-status error";
    suggestionStatus.textContent = "Tulis nama menu minimal 3 karakter ya.";
    menuSuggestionInput.focus();
    return;
  }

  state.sedangMengirimSaran = true;
  submitSuggestion.disabled = true;
  submitSuggestion.textContent = "Mengirim...";
  suggestionStatus.className = "suggestion-status";
  suggestionStatus.textContent = "";

  const isLocalhost =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".local") ||
    window.location.port === "5173";

  try {
    const response = await fetch(SUGGESTION_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suggestion }),
    });

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Bukan respons JSON");
    }

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Saran belum berhasil dikirim.");
    }

    menuSuggestionInput.value = "";
    if (suggestionCharCount) suggestionCharCount.textContent = "0/120";
    suggestionStatus.className = "suggestion-status success";
    suggestionStatus.textContent = result.message;
  } catch (error) {
    suggestionStatus.className = "suggestion-status error";
    suggestionStatus.textContent =
      error.message || "Saran belum berhasil dikirim. Coba lagi ya.";
  } finally {
    state.sedangMengirimSaran = false;
    submitSuggestion.disabled = false;
    submitSuggestion.textContent = "Kirim Saran";
  }
});

// =====================================
// TANGGAL & STATUS JADWAL
// =====================================

function updateTanggal() {
  const targetDate = new Date();
  const nowMinutes = targetDate.getHours() * 60 + targetDate.getMinutes();
  const [openHour, openMinute] = (state.openTime || "18:00").split(":").map(Number);
  const [closeHour, closeMinute] = (state.closeTime || "18:00").split(":").map(Number);
  const openTotal = openHour * 60 + openMinute;
  const closeTotal = closeHour * 60 + closeMinute;
  const validSchedule = [openTotal, closeTotal].every(Number.isFinite);

  if (validSchedule && openTotal === closeTotal) {
    // 24-Hour Cycle: roll over target date at closeTotal (18:00 daily)
    if (nowMinutes >= closeTotal) {
      targetDate.setDate(targetDate.getDate() + 2);
    } else {
      targetDate.setDate(targetDate.getDate() + 1);
    }
  } else {
    const morningPart =
      validSchedule && openTotal > closeTotal && nowMinutes < closeTotal;

    if (!morningPart) {
      targetDate.setDate(targetDate.getDate() + 1);
    }
  }

  tanggal.textContent = targetDate.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function showClosedModal(pesan) {
  closedModalText.textContent = pesan;
  closedModal.classList.add("show");
  document.body.classList.add("modal-open");
  closedModal.scrollTop = 0;
}

function hideClosedModal() {
  closedModal.classList.remove("show");
  document.body.classList.remove("modal-open");
}

closedModalBackdrop?.addEventListener("click", hideClosedModal);

function isOrderOpen(now = new Date()) {
  const statusValue = String(state.orderStatus || "BUKA")
    .trim()
    .toLocaleLowerCase("id-ID");

  // Jika status secara eksplisit bertuliskan tutup/libur/off/closed
  if (["tutup", "libur", "off", "closed"].includes(statusValue)) {
    return false;
  }

  // Jika status bukan buka (dan tidak kosong)
  if (statusValue !== "buka" && statusValue !== "") {
    return false;
  }

  const openTime = state.openTime || "18:00";
  const closeTime = state.closeTime || "18:00";

  // 24-Hour Cycle Handling: Jika openTime === closeTime (misal 18:00 dan 18:00),
  // perlakukan siklus pemesanan sebagai 24 JAM BUKA secara berkesinambungan
  if (openTime === closeTime) {
    return true;
  }

  const [openJam, openMenit] = openTime.split(":").map(Number);
  const [closeJam, closeMenit] = closeTime.split(":").map(Number);
  const openTotal = openJam * 60 + openMenit;
  const closeTotal = closeJam * 60 + closeMenit;

  if (![openTotal, closeTotal].every(Number.isFinite)) {
    // Format jam tidak valid tapi status BUKA -> izinkan
    return true;
  }

  const sekarangMenit = now.getHours() * 60 + now.getMinutes();

  if (openTotal < closeTotal) {
    // Standard daytime window: misal 08:00 - 17:00
    return sekarangMenit >= openTotal && sekarangMenit < closeTotal;
  } else {
    // Overnight window: misal buka 18:00, tutup 06:00
    return sekarangMenit >= openTotal || sekarangMenit < closeTotal;
  }
}

function checkOrderingTime() {
  if (state.sedangMengirim) return;

  if (!state.configLoaded) {
    statusOrder.textContent = "⏳ Menghubungkan jadwal...";
    headerStatusText.textContent = "Memuat...";
    headerStatusPill.className = "header-status-pill loading";
    tombolKirim.disabled = true;
    btnText.textContent = "Memuat Menu...";
    hideClosedModal();
    return;
  }

  if (state.menuNames.length === 0) {
    statusOrder.textContent = "⚠ Menu belum tersedia";
    headerStatusText.textContent = "Menu Kosong";
    headerStatusPill.className = "header-status-pill closed";
    tombolKirim.disabled = true;
    btnText.textContent = "Menu Tidak Tersedia";
    return;
  }

  const statusValue = String(state.orderStatus || "BUKA")
    .trim()
    .toLocaleLowerCase("id-ID");
  const manuallyClosed = ["tutup", "libur", "off", "closed"].includes(statusValue);

  if (manuallyClosed) {
    const isLibur = statusValue === "libur";
    statusOrder.textContent = isLibur ? "🔴 DapurSya sedang libur" : "🔴 Pemesanan Ditutup";
    headerStatusText.textContent = isLibur ? "Sedang Libur" : "Tutup";
    headerStatusPill.className = "header-status-pill closed";
    tombolKirim.disabled = true;
    btnText.textContent = isLibur ? "Sedang Libur" : "Pemesanan Ditutup";
    showClosedModal(
      state.statusMessage ||
        "Pemesanan sedang ditutup. Kalau ada pertanyaan, langsung chat kami lewat WhatsApp ya."
    );
    return;
  }

  const openNow = isOrderOpen();

  if (!openNow) {
    const dynamicOpen = state.openTime || "18:00";
    statusOrder.textContent = `⏳ Dibuka kembali pukul ${dynamicOpen} WIB`;
    headerStatusText.textContent = `Buka ${dynamicOpen}`;
    headerStatusPill.className = "header-status-pill closed";
    tombolKirim.disabled = true;
    btnText.textContent = "Belum Dibuka";
    showClosedModal(
      state.statusMessage ||
        `Pemesanan dibuka kembali pukul ${dynamicOpen} WIB.`
    );
  } else {
    statusOrder.textContent = `🟢 Pemesanan Dibuka — tutup ${state.closeTime} WIB`;
    headerStatusText.textContent = `Buka (Tutup ${state.closeTime})`;
    headerStatusPill.className = "header-status-pill open";
    tombolKirim.disabled = false;
    btnText.textContent = "Kirim Pilihan";
    hideClosedModal();
  }
}

// =====================================
// UTILITIES & STATE RESET
// =====================================

function showToast(pesan, tipe) {
  toast.textContent = pesan;
  toast.className = "";

  if (tipe === "success") toast.style.background = "#16a34a";
  if (tipe === "warning") toast.style.background = "#f59e0b";
  if (tipe === "error") toast.style.background = "#dc2626";

  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

function resetForm() {
  clearFieldErrors();
  state.namaAnak = [""];
  state.selectedMenu = "";
  state.selectedAddons = [];
  catatanInput.value = "";
  renderNamaAnak();
  renderMenuPilihan();
  renderAddons();
  showWizardStep(1);
}

function setLoading(isLoading) {
  tombolKirim.disabled = isLoading;
  btnText.innerHTML = isLoading
    ? `<span class="spinner"></span> Mengirim...`
    : "Kirim Pilihan";
}

function startLoading() {
  loadingBar.style.opacity = "1";
  loadingBar.style.width = "25%";
  setTimeout(() => (loadingBar.style.width = "65%"), 80);
  setTimeout(() => (loadingBar.style.width = "85%"), 250);
}

function stopLoading() {
  loadingBar.style.width = "100%";
  setTimeout(() => (loadingBar.style.opacity = "0"), 200);
  setTimeout(() => (loadingBar.style.width = "0%"), 500);
}

// =====================================
// INITIALIZATION
// =====================================

initTheme();
renderNamaAnak();
renderMenuPilihan();
loadRememberedCustomer();
showWizardStep(1, { scroll: false, focus: false });
updateTanggal();
loadConfig();
loadStats();

setInterval(() => {
  if (!document.hidden) loadStats();
}, 15000);

setInterval(() => {
  if (!document.hidden) loadConfig();
}, 30000);

setInterval(checkOrderingTime, 1000);
