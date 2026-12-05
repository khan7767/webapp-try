(function () {
    const STORAGE_KEYS = {
        BIZ: 'ak_biz_profile_v1',
        QUOTATION: 'ak_draft_quotation_v1',
        BILL: 'ak_draft_bill_v1',
        PARTICULARS: 'ak_draft_particulars_v1',
        HISTORY: 'ak_saved_docs_v1',
        CATALOG: 'ak_rate_catalog_v1'
    };

    const BIZ_PRESETS = {
        abdullah: {
            name: 'ABDULLAH KHAN',
            subtext: 'Control Panel Wiring, Rewiring & All Types of Industrial & Commercial Electricians Works',
            address: 'Naim Nagar, Koparli Road, Chhiri, G.I.D.C., VAPI - 396 191.',
            mobile: '9998773389',
            proprietor: 'Abdullah Khan'
        },
        irshad: {
            name: 'IRSHAD AHMAD H. KHAN',
            subtext: 'Control Panel Wiring, Rewiring & All Types of Industrial & Commercial Electricians Works',
            address: 'Naim Nagar, Koparli Road, Chhiri, G.I.D.C., VAPI - 396 195.',
            mobile: '9824783622',
            proprietor: 'Irshad Ahmad H. Khan'
        }
    };

    const DEFAULT_QUOTATION_ITEMS = [
        ['Light Point', '₹225'],
        ['Two-Way Point', '₹240'],
        ['6 Amp Socket Point', '₹230'],
        ['AC Point', '₹320'],
        ['16 Amp Socket', '₹250'],
        ['1.5mm main Line', '₹23/mtr'],
        ['2.5 main Line', '₹25/mtr'],
        ['6mm main Line', '₹35/mtr'],
        ['10mm main Line', '₹40/mtr'],
        ['Light Fitting', '₹110'],
        ['U.P.S Line', '₹30/mtr'],
        ['CAT 6 Cable', '₹30/mtr'],
        ['Fan Regulator Fitting', '₹60'],
        ['Profile Fitting', '₹60/mtr'],
        ['Strip Fitting', '₹25/mtr'],
        ['Fan Fitting', '₹130'],
        ['Anchor Fashnar Fitting', '₹140'],
        ['Hanging Light Fitting', '₹200'],
        ['MCB Box 12-way to 18-way', '₹1800'],
        ['MCB SP Fitting', '₹80/pcs'],
        ['MCB 2-Pole to 4-Pole Fitting', '₹450/pcs'],
        ['JHUMAR Fitting', '₹1000']
    ];

    const DEFAULT_PARTICULARS_ITEMS = [
        ['12 Model Box', '13'],
        ['18 Model Box', '3'],
        ['6 Model Box', '3'],
        ['6 Amp Switch', '60'],
        ['6 Amp Socket', '25'],
        ['MCB Box', '2'],
        ['1 mm Wire Bundle Red 🔴', '4'],
        ['1 mm Wire Bundle Yellow 🟡', '4'],
        ['1 mm Wire Bundle Black ⚫', '4'],
        ['2.5 mm Wire Bundle Red 🔴', '4'],
        ['2.5 mm Wire Bundle Black ⚫', '4'],
        ['1 mm Wire Bundle Green 🟢', '4'],
        ['', ''],
        ['', ''],
        ['HAVE A NICE DAY 😊', ''],
        ['', ''],
        ['', ''],
        ['', ''],
        ['', ''],
        ['', '']
    ];

    let uidCounter = Date.now();
    function nextId() {
        uidCounter += 1;
        return uidCounter;
    }

    function todayISO() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatDisplayDate(iso) {
        if (!iso || !iso.includes('-')) return iso || '';
        const [y, m, d] = iso.split('-');
        return `${d}/${m}/${y}`;
    }

    function extractNumericRate(rateStr) {
        if (rateStr === null || rateStr === undefined) return '';
        const match = String(rateStr).replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
        return match ? match[1] : '';
    }

    function buildSeedCatalog() {
        const list = DEFAULT_QUOTATION_ITEMS.map(([desc, rateText]) => ({
            desc,
            rateText,
            rateNum: extractNumericRate(rateText)
        }));
        DEFAULT_PARTICULARS_ITEMS.forEach(([desc]) => {
            if (desc && desc !== 'HAVE A NICE DAY 😊' && !list.some(x => x.desc.toLowerCase() === desc.toLowerCase())) {
                list.push({ desc, rateText: '', rateNum: '' });
            }
        });
        return list;
    }

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            // Ignore storage quota errors cleanly
        }
    }

    function makeBlankBillRows(count) {
        return Array.from({ length: count }, () => ({
            uniqueId: nextId(),
            desc: '',
            qty: '',
            rate: '',
            amount: ''
        }));
    }

    function makeBlankQuoteRows(count) {
        return Array.from({ length: count }, () => ({
            id: nextId(),
            desc: '',
            rate: ''
        }));
    }

    function makeDefaultQuoteRows() {
        return DEFAULT_QUOTATION_ITEMS.map(([desc, rate]) => ({
            id: nextId(),
            desc,
            rate
        }));
    }

    function makeDefaultParticularsRows() {
        return DEFAULT_PARTICULARS_ITEMS.map(([desc, qty]) => ({
            id: nextId(),
            desc,
            qty
        }));
    }

    function makeBlankParticularsRows(count) {
        return Array.from({ length: count }, () => ({
            id: nextId(),
            desc: '',
            qty: ''
        }));
    }

    function amountToIndianWords(n) {
        if (!n || n <= 0) return 'Zero Only';
        const ones = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ',
            'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
        const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

        const conv = (num) => {
            const strNum = String(Math.floor(num));
            if (strNum.length > 9) return 'Amount Too Large ';
            const m = ('000000000' + strNum).slice(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
            if (!m) return '';
            let out = '';
            const pair = (s) => Number(s) ? (ones[Number(s)] || (tens[s[0]] + (s[1] !== '0' ? ' ' + ones[s[1]] : ' '))) : '';
            if (Number(m[1])) out += pair(m[1]) + 'Crore ';
            if (Number(m[2])) out += pair(m[2]) + 'Lakh ';
            if (Number(m[3])) out += pair(m[3]) + 'Thousand ';
            if (Number(m[4])) out += ones[Number(m[4])] + 'Hundred ';
            if (Number(m[5])) out += (out ? 'and ' : '') + pair(m[5]);
            return out;
        };

        const [rupeesStr, paiseStr] = n.toFixed(2).split('.');
        const rupees = Number(rupeesStr);
        const paise = Number(paiseStr);
        let result = (rupees > 0 ? conv(rupees) + 'Rupees ' : '');
        if (paise > 0) result += (result ? 'and ' : '') + conv(paise) + 'Paise ';
        return (result.trim() || 'Zero') + ' Only';
    }

    function chunkArray(arr, size) {
        const pages = [];
        for (let i = 0; i < arr.length; i += size) {
            pages.push(arr.slice(i, i + size));
        }
        return pages.length ? pages : [[]];
    }

    function normalizeDateInput(val) {
        if (!val) return '';
        const str = String(val).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
        const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        if (dmy) {
            return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
        }
        return str;
    }

    function pickField(obj, keys, fallback = '') {
        if (!obj || typeof obj !== 'object') return fallback;
        for (const k of keys) {
            if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
        }
        return fallback;
    }

    function extractRawRows(data) {
        if (Array.isArray(data)) return data;
        if (!data || typeof data !== 'object') return [];
        const keys = ['items', 'rows', 'particulars', 'products', 'list', 'entries', 'data'];
        for (const k of keys) {
            if (Array.isArray(data[k])) return data[k];
        }
        return [];
    }

    function buildSampleJson(mode) {
        if (mode === 'quotation') {
            return {
                type: 'quotation',
                clientName: 'Sharma Enterprises',
                date: todayISO(),
                totalMode: 'zero',
                items: [
                    { particulars: 'Light Point', rate: '₹225' },
                    { particulars: 'Two-Way Point', rate: '₹240' },
                    { particulars: '1.5mm main Line', rate: '₹23/mtr' },
                    { particulars: 'MCB Box 12-way to 18-way', rate: '₹1800' }
                ]
            };
        }
        if (mode === 'bill') {
            return {
                type: 'bill',
                clientName: 'Akhtar Bhai',
                billNo: '105',
                date: todayISO(),
                items: [
                    { particulars: 'Light Point', qty: 10, rate: 225 },
                    { particulars: 'AC Point', qty: 2, rate: 320 },
                    { particulars: '2.5 main Line', qty: 40, rate: 25 }
                ]
            };
        }
        return {
            type: 'particulars',
            clientName: 'Akhtar Bhai..',
            date: todayISO(),
            items: [
                { particulars: '12 Model Box', qty: 13 },
                { particulars: '18 Model Box', qty: 3 },
                { particulars: '1 mm Wire Bundle Red 🔴', qty: 4 }
            ]
        };
    }

    function renderAppShell(el) {
        el.innerHTML = `
<div v-cloak>
    <!-- TOP NAVIGATION BAR (HIDDEN ON PRINT) -->
    <nav class="app-navbar no-print">
        <div class="navbar-inner">
            <div class="brand-group">
                <div class="brand-badge">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z"/>
                    </svg>
                </div>
                <div>
                    <div class="brand-title">{{ biz.name || 'ABDULLAH KHAN' }}</div>
                    <div class="brand-sub">Electrical Billing, Quotation &amp; Particulars Suite</div>
                </div>
            </div>

            <div class="nav-tabs" v-if="!isStandalone">
                <button class="nav-tab" :class="{ active: activeView === 'home' }" @click="setView('home')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>
                    Home
                </button>
                <button class="nav-tab" :class="{ active: activeView === 'quotation' }" @click="setView('quotation')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                    Quotation
                </button>
                <button class="nav-tab" :class="{ active: activeView === 'bill' }" @click="setView('bill')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>
                    Bill Generator
                </button>
                <button class="nav-tab" :class="{ active: activeView === 'particulars' }" @click="setView('particulars')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                    Particulars
                </button>
                <button class="nav-tab" :class="{ active: activeView === 'history' }" @click="setView('history')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                    Saved ({{ history.length }})
                </button>
                <button class="nav-tab" :class="{ active: activeView === 'settings' }" @click="setView('settings')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                    Settings
                </button>
            </div>

            <div class="nav-tabs" v-else>
                <a href="index.html" class="nav-tab">← All Tools</a>
                <a href="quotation.html" class="nav-tab" :class="{ active: activeView === 'quotation' }">Quotation</a>
                <a href="bill.html" class="nav-tab" :class="{ active: activeView === 'bill' }">Bill</a>
                <a href="particulars.html" class="nav-tab" :class="{ active: activeView === 'particulars' }">Particulars</a>
            </div>

            <div class="nav-actions">
                <template v-if="isDocView">
                    <button class="btn btn-secondary btn-sm" @click="saveToHistory">Save</button>
                    <button class="btn btn-gold btn-sm" @click="printCurrent">Print / PDF</button>
                </template>
                <button v-if="isHttpHosted" class="btn btn-outline btn-sm" @click="logoutAdmin" title="Sign out of Admin session">Logout</button>
            </div>
        </div>

        <!-- DOCUMENT SUB-TOOLBAR -->
        <div class="doc-toolbar" v-if="isDocView">
            <div class="doc-toolbar-inner">
                <div class="doc-toolbar-meta">
                    <strong style="color:#f8fafc;font-size:13.5px">{{ docViewLabel }}</strong>
                    <span class="mode-pill" :class="'mode-pill-' + activeView">Manual or JSON</span>
                    <span v-if="activeView === 'bill'">Total: ₹{{ billTotal.toFixed(2) }} · {{ billPages.length }} page{{ billPages.length > 1 ? 's' : '' }}</span>
                    <span v-if="activeView === 'quotation'">{{ quote.items.length }} rows · {{ quotePages.length }} page{{ quotePages.length > 1 ? 's' : '' }}</span>
                    <span v-if="activeView === 'particulars'">{{ part.items.length }} rows · {{ partPages.length }} page{{ partPages.length > 1 ? 's' : '' }}</span>
                </div>

                <div class="nav-actions">
                    <label class="btn btn-sm"
                           :class="activeView === 'bill' ? 'btn-success' : (activeView === 'particulars' ? 'btn-orange' : 'btn-primary')"
                           style="cursor:pointer"
                           title="Upload a .json file to auto-fill this document">
                        Upload JSON
                        <input type="file" accept=".json,application/json" @change="handleJsonFileUpload($event, activeView)" style="display:none">
                    </label>
                    <button class="btn btn-outline btn-sm" @click="openJsonModal(activeView)" title="Paste JSON or download sample JSON">Paste / Sample JSON</button>

                    <template v-if="activeView === 'quotation'">
                        <select v-model="quote.totalMode" class="field-input" style="width:auto;padding:6px 10px;font-size:12px;border-radius:9px">
                            <option value="zero">Total: 0.00 (Rate Card)</option>
                            <option value="sum">Total: Auto Sum Rates</option>
                            <option value="custom">Total: Custom</option>
                        </select>
                        <button class="btn btn-outline btn-sm" @click="loadDefaultQuote">Load 22 Rates</button>
                        <button class="btn btn-outline btn-sm" @click="addQuoteRow">+ Row</button>
                        <button class="btn btn-outline btn-sm" @click="resetQuote">Clear</button>
                        <a v-if="!isStandalone" href="quotation.html" target="_blank" class="btn btn-outline btn-sm">Separate Tab</a>
                    </template>

                    <template v-if="activeView === 'bill'">
                        <button class="btn btn-outline btn-sm" @click="addBillRow">+ Add Row</button>
                        <button class="btn btn-outline btn-sm" @click="shareWhatsApp('bill')">Copy Text</button>
                        <button class="btn btn-outline btn-sm" @click="resetBill">New Bill</button>
                        <a v-if="!isStandalone" href="bill.html" target="_blank" class="btn btn-outline btn-sm">Separate Tab</a>
                    </template>

                    <template v-if="activeView === 'particulars'">
                        <button class="btn btn-outline btn-sm" @click="loadSampleParticulars">Load Sample</button>
                        <button class="btn btn-outline btn-sm" @click="addPartRow">+ Add Row</button>
                        <button class="btn btn-outline btn-sm" @click="shareWhatsApp('particulars')">Copy Text</button>
                        <button class="btn btn-outline btn-sm" @click="resetParticulars">Clear</button>
                        <a v-if="!isStandalone" href="particulars.html" target="_blank" class="btn btn-outline btn-sm">Separate Tab</a>
                    </template>
                </div>
            </div>
        </div>
    </nav>

    <!-- =========================================================
         HOME HUB VIEW
         ========================================================= -->
    <section class="portal-wrap no-print" v-if="activeView === 'home'">
        <div class="hero-showcase">
            <div>
                <div class="hero-pill">All-in-One Online &amp; Offline Workspace</div>
                <h1 class="hero-heading font-serif-display">{{ displayTitle }}</h1>
                <p style="margin:0 0 10px;color:#cbd5e1;font-size:15px;line-height:1.55;max-width:520px">{{ biz.subtext }}</p>
                <p style="margin:0 0 22px;color:#7c8aa5;font-size:12.5px">{{ biz.address }} · Mob: {{ biz.mobile }}</p>
                <div style="display:flex;gap:10px;flex-wrap:wrap">
                    <button class="btn btn-gold" @click="setView('quotation')">Create a quotation</button>
                    <button class="btn btn-secondary" @click="setView('settings')">Edit business info</button>
                    <button class="btn btn-outline" @click="setView('history')">Saved documents ({{ history.length }})</button>
                </div>
            </div>

            <div class="hero-preview-wrap" @click="setView('quotation')" style="cursor:pointer" title="Click to open Quotation">
                <div class="hero-preview-card">
                    <div style="text-align:center;font-weight:800;font-size:15px;color:#173575;letter-spacing:0.03em">{{ biz.name || 'ABDULLAH KHAN' }}</div>
                    <div style="text-align:center;font-size:9px;font-weight:700;color:#64748b;letter-spacing:0.12em;margin:3px 0 8px">QUOTATION</div>
                    <div style="height:2px;background:#f5c344;margin-bottom:10px"></div>
                    <div style="display:flex;justify-content:space-between;font-size:11.5px;padding:6px 0;border-bottom:1px solid #e2e8f0;color:#1e293b">
                        <span>Light Point</span><strong style="color:#0f172a">₹225</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:11.5px;padding:6px 0;border-bottom:1px solid #e2e8f0;color:#1e293b">
                        <span>Two-Way Point</span><strong style="color:#0f172a">₹240</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:11.5px;padding:6px 0;border-bottom:1px solid #e2e8f0;color:#1e293b">
                        <span>AC Point</span><strong style="color:#0f172a">₹320</strong>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:11.5px;padding:6px 0;color:#1e293b">
                        <span>2.5 main Line</span><strong style="color:#0f172a">₹25/mtr</strong>
                    </div>
                </div>
                <div class="hero-preview-badge">
                    <div style="width:28px;height:28px;border-radius:8px;background:rgba(34,197,116,0.16);color:#4ade97;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px">✓</div>
                    <div>
                        <div style="font-size:12px;font-weight:700;color:#f8fafc">{{ quote.items.length }} rates preloaded</div>
                        <div style="font-size:10.5px;color:#8b98b2">Ready to edit and print</div>
                    </div>
                </div>
            </div>
        </div>

        <div class="cards-grid">
            <!-- CARD 1: QUOTATION -->
            <div class="tool-card">
                <div>
                    <div class="tool-icon" style="background:rgba(91,141,239,0.14);color:#7aa7ff">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                    </div>
                    <h2 style="margin:0 0 8px;font-size:18px;font-weight:800;color:#fff">Quotation</h2>
                    <p style="margin:0;color:#8b98b2;font-size:12.5px;line-height:1.55">
                        Rate card quotation matching your exact A4 PDF layout with all 22 electrical work rates preloaded and editable.
                    </p>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px">
                    <div style="display:flex;gap:8px">
                        <button class="btn btn-primary" style="flex:1;justify-content:center" @click="setView('quotation')">Open Quotation</button>
                        <label class="btn btn-outline" style="cursor:pointer" title="Upload Quotation JSON">
                            JSON
                            <input type="file" accept=".json,application/json" @change="handleJsonFileUpload($event, 'quotation', true)" style="display:none">
                        </label>
                    </div>
                    <div>
                        <a href="quotation.html" class="btn btn-outline btn-sm" title="Open standalone Quotation page">Separate</a>
                    </div>
                </div>
            </div>

            <!-- CARD 2: BILL GENERATOR -->
            <div class="tool-card">
                <div>
                    <div class="tool-icon" style="background:rgba(34,197,116,0.14);color:#4ade97">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>
                    </div>
                    <h2 style="margin:0 0 8px;font-size:18px;font-weight:800;color:#fff">Bill Generator</h2>
                    <p style="margin:0;color:#8b98b2;font-size:12.5px;line-height:1.55">
                        Multi-page A4 invoice (20 rows/page) with Qty, Rate, Rs./P., auto total in Indian words, and smart rate suggestions.
                    </p>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px">
                    <div style="display:flex;gap:8px">
                        <button class="btn btn-success" style="flex:1;justify-content:center" @click="setView('bill')">Open Bill Generator</button>
                        <label class="btn btn-outline" style="cursor:pointer" title="Upload Bill JSON">
                            JSON
                            <input type="file" accept=".json,application/json" @change="handleJsonFileUpload($event, 'bill', true)" style="display:none">
                        </label>
                    </div>
                    <div>
                        <a href="bill.html" class="btn btn-outline btn-sm" title="Open standalone Bill page">Separate</a>
                    </div>
                </div>
            </div>

            <!-- CARD 3: PARTICULARS -->
            <div class="tool-card">
                <div>
                    <div class="tool-icon" style="background:rgba(245,138,46,0.14);color:#fb9f4e">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                    </div>
                    <h2 style="margin:0 0 8px;font-size:18px;font-weight:800;color:#fff">Particulars</h2>
                    <p style="margin:0;color:#8b98b2;font-size:12.5px;line-height:1.55">
                        Material particulars sheet (Sr., Particulars, Qty., Signature) formatted for crisp single or multi-page A4 print.
                    </p>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px">
                    <div style="display:flex;gap:8px">
                        <button class="btn btn-orange" style="flex:1;justify-content:center" @click="setView('particulars')">Open Particulars</button>
                        <label class="btn btn-outline" style="cursor:pointer" title="Upload Particulars JSON">
                            JSON
                            <input type="file" accept=".json,application/json" @change="handleJsonFileUpload($event, 'particulars', true)" style="display:none">
                        </label>
                    </div>
                    <div>
                        <a href="particulars.html" class="btn btn-outline btn-sm" title="Open standalone Particulars page">Separate</a>
                    </div>
                </div>
            </div>
        </div>

        <div class="panel-card">
            <h3 style="margin:0 0 6px;font-size:15px;font-weight:700;color:#fff">Direct links for separate use anywhere</h3>
            <p style="margin:0 0 14px;color:#8b98b2;font-size:12.5px">
                Each tool works independently and saves its own draft automatically in your browser. Bookmark any link below once hosted online.
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:10px">
                <a href="quotation.html" class="filter-pill" style="text-decoration:none">quotation.html · Quotation only</a>
                <a href="bill.html" class="filter-pill" style="text-decoration:none">bill.html · Bill Generator only</a>
                <a href="particulars.html" class="filter-pill" style="text-decoration:none">particulars.html · Particulars only</a>
            </div>
        </div>
    </section>

    <!-- =========================================================
         SAVED HISTORY VIEW
         ========================================================= -->
    <section class="portal-wrap no-print" v-if="activeView === 'history'">
        <div class="page-header-row">
            <div>
                <h1 class="page-serif-title font-serif-display">Saved documents</h1>
                <p style="margin:0;font-size:13px;color:#8b98b2">Click Load to open any saved quotation, bill or particulars back in its editor and print it.</p>
            </div>
            <div class="filter-pills">
                <button class="filter-pill" :class="{ active: historyFilter === 'all' }" @click="historyFilter = 'all'">All {{ history.length }}</button>
                <button class="filter-pill" :class="{ active: historyFilter === 'quotation' }" @click="historyFilter = 'quotation'">Quotations {{ historyCounts.quotation }}</button>
                <button class="filter-pill" :class="{ active: historyFilter === 'bill' }" @click="historyFilter = 'bill'">Bills {{ historyCounts.bill }}</button>
                <button class="filter-pill" :class="{ active: historyFilter === 'particulars' }" @click="historyFilter = 'particulars'">Particulars {{ historyCounts.particulars }}</button>
                <button v-if="history.length" class="btn btn-danger btn-sm" @click="clearAllHistory">Delete All</button>
            </div>
        </div>

        <div class="panel-card">
            <div v-if="!filteredHistory.length" style="padding:48px 16px;text-align:center;color:#8b98b2">
                <div style="width:52px;height:52px;border-radius:14px;background:rgba(245,195,68,0.1);border:1px solid rgba(245,195,68,0.22);color:#f5c344;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
                </div>
                <h3 style="margin:0 0 6px;font-size:17px;font-weight:700;color:#fff">
                    {{ history.length ? 'No matching saved documents' : 'No saved snapshots yet' }}
                </h3>
                <p style="margin:0 auto 18px;max-width:340px;font-size:12.5px;line-height:1.5">
                    Open a Quotation, Bill or Particulars and press Save. It will appear here, ready to reload.
                </p>
                <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap">
                    <button class="btn btn-gold btn-sm" @click="setView('quotation')">New quotation</button>
                    <button class="btn btn-secondary btn-sm" @click="setView('bill')">New bill</button>
                    <button class="btn btn-secondary btn-sm" @click="setView('particulars')">New particulars</button>
                </div>
            </div>

            <div v-else style="display:grid;gap:10px">
                <div v-for="entry in filteredHistory" :key="entry.id"
                     style="background:#090d16;border:1px solid rgba(148,163,184,0.16);border-radius:12px;padding:15px 16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">
                    <div>
                        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                            <span class="mode-pill" :class="'mode-pill-' + entry.type" style="text-transform:uppercase;font-size:10px">{{ entry.type }}</span>
                            <strong style="font-size:15px;color:#fff">{{ entry.clientName || 'Unnamed Client' }}</strong>
                        </div>
                        <div style="font-size:12px;color:#8b98b2">
                            Date: {{ formatDisplayDate(entry.docDate) || '-' }}
                            <span v-if="entry.billNo"> · No: {{ entry.billNo }}</span>
                            <span v-if="entry.summary"> · {{ entry.summary }}</span>
                            · Saved {{ entry.savedAt }}
                        </div>
                    </div>
                    <div style="display:flex;gap:8px">
                        <button class="btn btn-gold btn-sm" @click="loadFromHistory(entry)">Open &amp; Edit</button>
                        <button class="btn btn-outline btn-sm" @click="deleteHistory(entry.id)">Delete</button>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- =========================================================
         SETTINGS & BACKUP VIEW
         ========================================================= -->
    <section class="portal-wrap no-print" v-if="activeView === 'settings'">
        <div class="page-header-row">
            <div>
                <h1 class="page-serif-title font-serif-display">Settings</h1>
                <p style="margin:0;font-size:13px;color:#8b98b2">Your business details and backups, in one place.</p>
            </div>
        </div>

        <div class="panel-card" style="margin-bottom:18px">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px">
                <div>
                    <h2 style="margin:0;font-size:17px;font-weight:800;color:#fff">Business header</h2>
                    <p style="margin:4px 0 0;font-size:12px;color:#8b98b2">Applies to the Quotation, Bill Generator and Particulars headers.</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button class="btn btn-outline btn-sm" @click="applyPreset('abdullah')">Preset: Abdullah Khan</button>
                    <button class="btn btn-outline btn-sm" @click="applyPreset('irshad')">Preset: Irshad Ahmad H. Khan</button>
                </div>
            </div>

            <div class="form-grid">
                <div class="field-group">
                    <label>Business name</label>
                    <input v-model="biz.name" class="field-input">
                </div>
                <div class="field-group">
                    <label>Mobile number</label>
                    <input v-model="biz.mobile" class="field-input">
                </div>
                <div class="field-group">
                    <label>Proprietor name (on bill footer)</label>
                    <input v-model="biz.proprietor" class="field-input">
                </div>
                <div class="field-group" style="grid-column: 1 / -1">
                    <label>Service details / subtext</label>
                    <input v-model="biz.subtext" class="field-input">
                </div>
                <div class="field-group" style="grid-column: 1 / -1">
                    <label>Address</label>
                    <input v-model="biz.address" class="field-input">
                </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px">
                <button class="btn btn-outline btn-sm" @click="applyPreset('abdullah')">Reset</button>
                <button class="btn btn-gold btn-sm" @click="saveSettingsExplicit">Save changes</button>
            </div>
        </div>

        <div class="panel-card">
            <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:16px">
                <div class="tool-icon" style="background:rgba(91,141,239,0.14);color:#7aa7ff;margin-bottom:0;flex-shrink:0">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </div>
                <div>
                    <h2 style="margin:0 0 4px;font-size:17px;font-weight:800;color:#fff">Backup &amp; transfer across devices</h2>
                    <p style="margin:0;font-size:12.5px;color:#8b98b2">
                        Export your saved bills, rate catalog and settings as a file to move between mobile and computer.
                    </p>
                </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
                <button class="btn btn-primary btn-sm" @click="exportBackup">Export Backup (.json)</button>
                <label class="btn btn-outline btn-sm" style="cursor:pointer">
                    Import Backup (.json)
                    <input type="file" accept=".json" @change="importBackup" style="display:none">
                </label>
                <span style="font-size:12px;color:#8b98b2">Learned catalog items: {{ catalog.length }}</span>
            </div>
        </div>
    </section>

    <!-- =========================================================
         MOBILE / TABLET QUICK-EDIT SWITCH & TOUCH FORM
         ========================================================= -->
    <div class="mobile-mode-bar no-print" v-if="isDocView && isCompactViewport">
        <div class="mobile-mode-tabs">
            <button class="mobile-mode-btn" :class="{ active: mobileFormOpen }" @click="mobileFormOpen = true">Edit Form</button>
            <button class="mobile-mode-btn" :class="{ active: !mobileFormOpen }" @click="mobileFormOpen = false">A4 Preview</button>
        </div>
        <span style="font-size:11.5px;color:#8b98b2">
            {{ mobileFormOpen ? 'Touch-friendly input' : 'Exact A4 layout' }}
        </span>
    </div>

    <section class="mobile-editor-wrap no-print" v-if="isDocView && isMobileFormActive">
        <!-- QUOTATION MOBILE FORM -->
        <template v-if="activeView === 'quotation'">
            <div class="mobile-section-card">
                <div style="font-size:14px;font-weight:800;margin-bottom:12px;color:#fff">Client &amp; Date</div>
                <div class="form-grid">
                    <div class="field-group">
                        <label>M/s. (Client Name)</label>
                        <input v-model="quote.clientName" class="field-input" placeholder="Enter client name">
                    </div>
                    <div class="field-group">
                        <label>Date</label>
                        <input type="date" v-model="quote.date" class="field-input">
                    </div>
                    <div class="field-group">
                        <label>Total Display Mode</label>
                        <select v-model="quote.totalMode" class="field-input">
                            <option value="zero">Total: 0.00 (Rate Card)</option>
                            <option value="sum">Total: Auto Sum (₹{{ quoteNumericSum.toFixed(2) }})</option>
                            <option value="custom">Total: Custom</option>
                        </select>
                    </div>
                    <div class="field-group" v-if="quote.totalMode === 'custom'">
                        <label>Custom Total</label>
                        <input v-model="quote.customTotal" class="field-input" placeholder="0.00">
                    </div>
                </div>
            </div>

            <div class="mobile-section-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <strong style="font-size:14px">Particulars &amp; Rates ({{ quote.items.length }})</strong>
                    <button class="btn btn-primary btn-sm" @click="addQuoteRow">+ Add Row</button>
                </div>

                <div v-for="(row, idx) in quote.items" :key="'mq-' + row.id" class="mobile-row-card">
                    <div class="mobile-row-head">
                        <span>#{{ idx + 1 }}</span>
                        <button class="btn btn-outline btn-sm" style="padding:3px 9px;font-size:11px;color:#fca5a5" @click="removeQuoteRow(row.id)">Remove</button>
                    </div>
                    <div class="field-group">
                        <label>Particulars</label>
                        <input v-model="row.desc" @input="onCatalogInput('mquote', row)" @blur="hideSuggestions" class="field-input" placeholder="Item description">
                        <div v-if="activeSuggestId === ('mquote-' + row.id) && suggestions.length" class="mobile-suggest-list">
                            <div v-for="s in suggestions" :key="s.desc" class="mobile-suggest-item" @mousedown="pickSuggestion('quote', row, s)">
                                <strong>{{ s.desc }}</strong>
                                <span style="color:#f5c344">{{ s.rateText || (s.rateNum ? '₹' + s.rateNum : '') }}</span>
                            </div>
                        </div>
                    </div>
                    <div class="field-group" style="margin-top:8px">
                        <label>Rate (e.g. ₹225 or ₹23/mtr)</label>
                        <input v-model="row.rate" class="field-input" placeholder="₹0">
                    </div>
                </div>

                <button class="btn btn-primary" style="width:100%;justify-content:center;margin-top:6px" @click="addQuoteRow">+ Add Another Row</button>
            </div>
        </template>

        <!-- BILL MOBILE FORM -->
        <template v-if="activeView === 'bill'">
            <div class="mobile-section-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <strong style="font-size:14px;color:#fff">Bill Details</strong>
                    <span style="font-size:14px;font-weight:800;color:#4ade97">₹{{ billTotal.toFixed(2) }}</span>
                </div>
                <div class="form-grid">
                    <div class="field-group">
                        <label>M/s. (Client Name)</label>
                        <input v-model="bill.client.name" class="field-input" placeholder="Client Name">
                    </div>
                    <div class="field-group">
                        <label>Bill No.</label>
                        <input v-model="bill.client.no" class="field-input">
                    </div>
                    <div class="field-group">
                        <label>Date</label>
                        <input type="date" v-model="bill.client.date" class="field-input">
                    </div>
                </div>
                <div style="margin-top:10px;padding:10px;border-radius:10px;background:#090d16;border:1px solid rgba(148,163,184,0.14);font-size:12px;color:#cbd5e1">
                    <strong>In Words:</strong> {{ billAmountInWords }}
                </div>
            </div>

            <div class="mobile-section-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <strong style="font-size:14px">Bill Items ({{ bill.items.length }} rows)</strong>
                    <button class="btn btn-success btn-sm" @click="addBillRow">+ Add Row</button>
                </div>

                <div v-for="(item, idx) in bill.items" :key="'mb-' + item.uniqueId" class="mobile-row-card">
                    <div class="mobile-row-head">
                        <span>Row #{{ idx + 1 }}</span>
                        <div style="display:flex;align-items:center;gap:8px">
                            <strong v-if="item.amount" style="color:#4ade97">₹{{ item.amount }}</strong>
                            <button class="btn btn-outline btn-sm" style="padding:3px 9px;font-size:11px;color:#fca5a5" @click="clearBillRow(item)">Clear</button>
                        </div>
                    </div>
                    <div class="field-group">
                        <label>Particulars</label>
                        <input v-model="item.desc" @input="onCatalogInput('mbill', item)" @blur="hideSuggestions" class="field-input" placeholder="Item description">
                        <div v-if="activeSuggestId === ('mbill-' + item.uniqueId) && suggestions.length" class="mobile-suggest-list">
                            <div v-for="s in suggestions" :key="s.desc" class="mobile-suggest-item" @mousedown="pickSuggestion('bill', item, s)">
                                <strong>{{ s.desc }}</strong>
                                <span style="color:#4ade97">{{ s.rateNum ? '₹' + s.rateNum : s.rateText }}</span>
                            </div>
                        </div>
                    </div>
                    <div class="mobile-row-fields">
                        <div class="field-group">
                            <label>Qty.</label>
                            <input type="number" step="any" inputmode="decimal" v-model="item.qty" @input="calcBillRow(item)" class="field-input" placeholder="0">
                        </div>
                        <div class="field-group">
                            <label>Rate (₹)</label>
                            <input type="number" step="any" inputmode="decimal" v-model="item.rate" @input="calcBillRow(item)" class="field-input" placeholder="0">
                        </div>
                    </div>
                </div>

                <button class="btn btn-success" style="width:100%;justify-content:center;margin-top:6px" @click="addBillRow">+ Add Another Row</button>
            </div>
        </template>

        <!-- PARTICULARS MOBILE FORM -->
        <template v-if="activeView === 'particulars'">
            <div class="mobile-section-card">
                <div style="font-size:14px;font-weight:800;margin-bottom:12px;color:#fff">Customer &amp; Date</div>
                <div class="form-grid">
                    <div class="field-group">
                        <label>M/s. (Customer Name)</label>
                        <input v-model="part.client.name" class="field-input" placeholder="Customer name">
                    </div>
                    <div class="field-group">
                        <label>Date</label>
                        <input type="date" v-model="part.client.date" class="field-input">
                    </div>
                </div>
            </div>

            <div class="mobile-section-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
                    <strong style="font-size:14px">Particulars ({{ part.items.length }} rows)</strong>
                    <button class="btn btn-orange btn-sm" @click="addPartRow">+ Add Row</button>
                </div>

                <div v-for="(item, idx) in part.items" :key="'mp-' + item.id" class="mobile-row-card">
                    <div class="mobile-row-head">
                        <span>Row #{{ idx + 1 }}</span>
                        <button class="btn btn-outline btn-sm" style="padding:3px 9px;font-size:11px;color:#fca5a5" @click="clearPartRow(item)">Clear</button>
                    </div>
                    <div class="mobile-row-fields" style="grid-template-columns: 1fr 92px; margin-top:0">
                        <div class="field-group">
                            <label>Particulars</label>
                            <input v-model="item.desc" @input="onCatalogInput('mpart', item)" @blur="hideSuggestions" class="field-input" placeholder="Item">
                            <div v-if="activeSuggestId === ('mpart-' + item.id) && suggestions.length" class="mobile-suggest-list">
                                <div v-for="s in suggestions" :key="s.desc" class="mobile-suggest-item" @mousedown="pickSuggestion('part', item, s)">
                                    <strong>{{ s.desc }}</strong>
                                </div>
                            </div>
                        </div>
                        <div class="field-group">
                            <label>Qty.</label>
                            <input v-model="item.qty" class="field-input" placeholder="Qty">
                        </div>
                    </div>
                </div>

                <button class="btn btn-orange" style="width:100%;justify-content:center;margin-top:6px" @click="addPartRow">+ Add Another Row</button>
            </div>
        </template>

        <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-outline" style="flex:1;justify-content:center" @click="mobileFormOpen = false">Preview A4 Sheet</button>
            <button class="btn btn-gold" style="flex:1;justify-content:center" @click="printCurrent">Print / Save PDF</button>
        </div>
    </section>

    <!-- =========================================================
         1. QUOTATION VIEW (MATCHES ATTACHED PDF)
         ========================================================= -->
    <main class="workspace-stage" :class="{ 'screen-hidden-for-mobile-form': isMobileFormActive }" v-if="activeView === 'quotation'">
        <div v-for="(pageRows, pIdx) in quotePages" :key="'q-' + pIdx"
             class="page-slot" :style="pageSlotStyle">
        <div class="page-scale-wrapper" :style="scaleWrapperStyle">
            <div class="a4-page">
                <!-- Header -->
                <header class="doc-header">
                    <input v-model="biz.name" class="doc-biz-name" aria-label="Business name">
                    <textarea v-model="biz.subtext" class="doc-biz-sub" aria-label="Service details"></textarea>
                    <textarea v-model="biz.address" class="doc-biz-addr" aria-label="Address"></textarea>
                    <div class="doc-biz-mob">
                        Mob. : <input v-model="biz.mobile" aria-label="Mobile">
                    </div>
                    <div class="doc-title-banner">QUOTATION</div>
                    <hr class="doc-rule">
                </header>

                <!-- Client Line -->
                <section class="client-row">
                    <div class="client-left">
                        <span class="client-ms">M/s.</span>
                        <input v-model="quote.clientName" class="client-name-input" placeholder="." aria-label="Client name">
                    </div>
                    <div class="client-right">
                        <div class="meta-line">
                            <span class="meta-label">Date :</span>
                            <input type="date" v-model="quote.date" class="meta-input date-input-screen" aria-label="Quotation date">
                            <span class="date-print">{{ formatDisplayDate(quote.date) }}</span>
                        </div>
                    </div>
                </section>

                <!-- Quotation Table -->
                <div class="quote-table-wrap">
                    <table class="quote-table">
                        <colgroup>
                            <col class="q-sr">
                            <col>
                            <col class="q-rate">
                        </colgroup>
                        <thead>
                            <tr>
                                <th>Sr.</th>
                                <th>Particulars</th>
                                <th>Rate</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(row, rIdx) in pageRows" :key="row.id" style="position:relative">
                                <td>
                                    {{ (pIdx * quoteRowsPerPage) + rIdx + 1 }}
                                    <button class="row-del-btn no-print" title="Remove row" @click="removeQuoteRow(row.id)">×</button>
                                </td>
                                <td style="position:relative">
                                    <input v-model="row.desc"
                                           @input="onCatalogInput('quote', row)"
                                           @blur="hideSuggestions"
                                           class="quote-desc-input"
                                           :aria-label="'Particular ' + ((pIdx * quoteRowsPerPage) + rIdx + 1)">
                                    <div v-if="activeSuggestId === ('quote-' + row.id) && suggestions.length" class="suggestions-box no-print">
                                        <div v-for="s in suggestions" :key="s.desc" class="suggestion-item" @mousedown="pickSuggestion('quote', row, s)">
                                            <strong>{{ s.desc }}</strong>
                                            <span>{{ s.rateText || (s.rateNum ? '₹' + s.rateNum : '') }}</span>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <input v-model="row.rate" class="quote-rate-input" :aria-label="'Rate ' + ((pIdx * quoteRowsPerPage) + rIdx + 1)">
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <!-- Footer inside box on last page -->
                    <div v-if="pIdx === quotePages.length - 1" class="quote-footer-area">
                        <div class="quote-total-box">
                            <span>Total:</span>
                            <span v-if="quote.totalMode === 'zero'">0.00</span>
                            <span v-else-if="quote.totalMode === 'sum'">{{ quoteNumericSum.toFixed(2) }}</span>
                            <input v-else v-model="quote.customTotal" style="width:28mm;font-weight:700;font-size:9pt" placeholder="0.00">
                        </div>
                        <div>AUTHORIZED SIGNATURE</div>
                    </div>
                    <div v-else class="quote-footer-area" style="justify-content:flex-end;color:#64748b;font-style:italic;font-weight:500">
                        Continued on next page...
                    </div>
                </div>

                <div class="page-footer-bar no-print">
                    <span>Page {{ pIdx + 1 }} of {{ quotePages.length }}</span>
                    <button v-if="pIdx === quotePages.length - 1" class="btn btn-light btn-sm" @click="addQuoteRow">+ Add Row</button>
                </div>
            </div>
        </div>
        </div>
    </main>

    <!-- =========================================================
         2. BILL GENERATOR VIEW (20 ROWS/PAGE)
         ========================================================= -->
    <main class="workspace-stage" :class="{ 'screen-hidden-for-mobile-form': isMobileFormActive }" v-if="activeView === 'bill'">
        <div v-for="(pageItems, pageIndex) in billPages" :key="'b-' + pageIndex"
             class="page-slot" :style="pageSlotStyle">
        <div class="page-scale-wrapper" :style="scaleWrapperStyle">
            <div class="a4-page">
                <!-- Header -->
                <header class="doc-header">
                    <input v-model="biz.name" class="doc-biz-name" aria-label="Business name">
                    <textarea v-model="biz.subtext" class="doc-biz-sub" aria-label="Service details"></textarea>
                    <textarea v-model="biz.address" class="doc-biz-addr" aria-label="Address"></textarea>
                    <div class="doc-biz-mob">
                        Mob. : <input v-model="biz.mobile" aria-label="Mobile">
                    </div>
                    <hr class="doc-rule">
                </header>

                <!-- Client + Bill No + Date -->
                <section class="client-row">
                    <div class="client-left">
                        <span class="client-ms">M/s.</span>
                        <input v-model="bill.client.name" class="client-name-input" placeholder="Client Name">
                    </div>
                    <div class="client-right">
                        <div class="meta-line">
                            <span class="meta-label">Bill No.</span>
                            <input v-model="bill.client.no" class="meta-input" style="color:#dc2626;font-weight:800">
                        </div>
                        <div class="meta-line">
                            <span class="meta-label">Date :</span>
                            <input type="date" v-model="bill.client.date" class="meta-input date-input-screen">
                            <span class="date-print">{{ formatDisplayDate(bill.client.date) }}</span>
                        </div>
                    </div>
                </section>

                <!-- Bill Table -->
                <div class="bill-box">
                    <div class="bill-head">
                        <div class="c-sr">Sr.</div>
                        <div class="c-desc" style="display:flex;align-items:center;justify-content:center">Particulars</div>
                        <div class="c-qty" style="display:flex;align-items:center;justify-content:center">Qty.</div>
                        <div class="c-rate" style="display:flex;align-items:center;justify-content:center">Rate</div>
                        <div class="c-amt" style="flex-direction:column">
                            <div style="border-bottom:1px solid var(--navy);height:4.5mm;font-size:8pt;display:flex;align-items:center;justify-content:center">Amount</div>
                            <div style="display:flex;flex:1;font-size:8pt">
                                <div class="c-amt-rs" style="justify-content:center">Rs.</div>
                                <div class="c-amt-p" style="color:var(--navy);font-weight:800">P.</div>
                            </div>
                        </div>
                    </div>

                    <div style="position:relative;z-index:2">
                        <div v-for="(item, idx) in pageItems" :key="item.uniqueId" class="bill-row">
                            <button class="row-del-btn no-print" title="Clear row" @click="clearBillRow(item)">×</button>
                            <div class="c-sr" style="color:#94a3b8;font-size:9.5pt;font-weight:600">
                                {{ (pageIndex * billRowsPerPage) + idx + 1 }}
                            </div>
                            <div class="c-desc">
                                <input v-model="item.desc"
                                       @input="onCatalogInput('bill', item)"
                                       @blur="hideSuggestions"
                                       class="bill-input-desc">
                                <div v-if="activeSuggestId === ('bill-' + item.uniqueId) && suggestions.length" class="suggestions-box no-print">
                                    <div v-for="s in suggestions" :key="s.desc" class="suggestion-item" @mousedown="pickSuggestion('bill', item, s)">
                                        <strong>{{ s.desc }}</strong>
                                        <span>{{ s.rateNum ? '₹' + s.rateNum : s.rateText }}</span>
                                    </div>
                                </div>
                            </div>
                            <div class="c-qty">
                                <input type="number" step="any" v-model="item.qty" @input="calcBillRow(item)" class="bill-input-num" style="text-align:center">
                            </div>
                            <div class="c-rate">
                                <input type="number" step="any" v-model="item.rate" @input="calcBillRow(item)" class="bill-input-num" style="text-align:right">
                            </div>
                            <div class="c-amt">
                                <div class="c-amt-rs">{{ splitAmount(item.amount).rs }}</div>
                                <div class="c-amt-p">{{ splitAmount(item.amount).p }}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Background Grid -->
                    <div class="bill-bg-grid">
                        <div class="c-sr"></div>
                        <div class="c-desc"></div>
                        <div class="c-qty"></div>
                        <div class="c-rate"></div>
                        <div class="c-amt">
                            <div class="c-amt-rs"></div>
                        </div>
                    </div>
                </div>

                <!-- Footer on Last Page -->
                <div v-if="pageIndex === billPages.length - 1" class="bill-footer">
                    <div class="bill-footer-left">
                        <div>
                            <div style="font-size:8pt;font-weight:800;color:#64748b;text-transform:uppercase">Rupees in words</div>
                            <div style="border-bottom:1px dashed #94a3b8;margin-top:2mm;padding-bottom:1mm;font-style:italic;font-weight:700;font-size:9.5pt;line-height:1.35">
                                {{ billAmountInWords }}
                            </div>
                        </div>
                        <div style="font-size:8pt;color:#64748b">* E. & O.E.</div>
                    </div>
                    <div class="bill-footer-right">
                        <div class="bill-total-row">
                            <div class="bill-total-label">TOTAL</div>
                            <div class="bill-total-val">{{ billTotal.toFixed(2) }}</div>
                        </div>
                        <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:2mm 3mm">
                            <div style="font-size:8pt;font-weight:800;text-align:right;display:flex;align-items:center;justify-content:flex-end;gap:3px">
                                <span>For</span>
                                <input v-model="biz.proprietor" style="width:36mm;text-align:right;font-weight:800;font-size:8pt" placeholder="Proprietor">
                            </div>
                            <div style="text-align:right;font-size:8pt;font-weight:800;text-transform:uppercase">Proprietor</div>
                        </div>
                    </div>
                </div>
                <div v-else class="bill-continued">Continued on next page...</div>

                <div class="page-footer-bar no-print">
                    <span>Page {{ pageIndex + 1 }} of {{ billPages.length }}</span>
                    <button v-if="pageIndex === billPages.length - 1" class="btn btn-light btn-sm" @click="addBillRow">+ Add Row</button>
                </div>
            </div>
        </div>
        </div>
    </main>

    <!-- =========================================================
         3. PARTICULARS VIEW
         ========================================================= -->
    <main class="workspace-stage" :class="{ 'screen-hidden-for-mobile-form': isMobileFormActive }" v-if="activeView === 'particulars'">
        <div v-for="(pageItems, pIdx) in partPages" :key="'p-' + pIdx"
             class="page-slot" :style="pageSlotStyle">
        <div class="page-scale-wrapper" :style="scaleWrapperStyle">
            <div class="a4-page">
                <!-- Header -->
                <header class="doc-header">
                    <input v-model="biz.name" class="doc-biz-name" aria-label="Business name">
                    <textarea v-model="biz.subtext" class="doc-biz-sub" aria-label="Business service details"></textarea>
                    <textarea v-model="biz.address" class="doc-biz-addr" aria-label="Business address"></textarea>
                    <div class="doc-biz-mob">
                        Mob. : <input v-model="biz.mobile" aria-label="Mobile number">
                    </div>
                    <hr class="doc-rule">
                </header>

                <!-- Client Line -->
                <section class="client-row">
                    <div class="client-left">
                        <span class="client-ms">M/s.</span>
                        <input v-model="part.client.name" class="client-name-input" aria-label="Customer name">
                    </div>
                    <div class="client-right" style="width:48mm">
                        <div class="meta-line">
                            <span class="meta-label">Date :</span>
                            <input type="date" v-model="part.client.date" class="meta-input date-input-screen" aria-label="Date">
                            <span class="date-print">{{ formatDisplayDate(part.client.date) }}</span>
                        </div>
                    </div>
                </section>

                <!-- Particulars Table -->
                <div class="part-table-wrap">
                    <table class="part-table">
                        <colgroup>
                            <col class="p-sr">
                            <col>
                            <col class="p-qty">
                        </colgroup>
                        <thead>
                            <tr>
                                <th>Sr.</th>
                                <th>Particulars</th>
                                <th>Qty.</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(item, index) in pageItems" :key="item.id" style="position:relative">
                                <td>
                                    {{ (pIdx * partRowsPerPage) + index + 1 }}
                                    <button class="row-del-btn no-print" title="Clear row" @click="clearPartRow(item)">×</button>
                                </td>
                                <td style="position:relative">
                                    <input v-model="item.desc"
                                           @input="onCatalogInput('part', item)"
                                           @blur="hideSuggestions"
                                           :style="isGreeting(item.desc) ? 'text-align:center;font-weight:700;letter-spacing:0.2px' : 'font-weight:600;font-size:10pt'"
                                           :aria-label="'Particular ' + ((pIdx * partRowsPerPage) + index + 1)">
                                    <div v-if="activeSuggestId === ('part-' + item.id) && suggestions.length" class="suggestions-box no-print">
                                        <div v-for="s in suggestions" :key="s.desc" class="suggestion-item" @mousedown="pickSuggestion('part', item, s)">
                                            <strong>{{ s.desc }}</strong>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <input v-model="item.qty" style="text-align:center;font-size:10pt;font-weight:600" :aria-label="'Quantity ' + ((pIdx * partRowsPerPage) + index + 1)">
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <div class="bill-bg-grid">
                        <div style="width:10.5mm;border-right:1.2px solid var(--navy);flex:none"></div>
                        <div style="flex:1"></div>
                        <div style="width:21mm;border-left:1.5px solid var(--navy);flex:none"></div>
                    </div>
                </div>

                <footer v-if="pIdx === partPages.length - 1" class="part-footer">
                    <div class="part-signature">SIGNATURE</div>
                </footer>
                <div v-else class="bill-continued">Continued on next page...</div>

                <div class="page-footer-bar no-print">
                    <span>Page {{ pIdx + 1 }} of {{ partPages.length }}</span>
                    <button v-if="pIdx === partPages.length - 1" class="btn btn-light btn-sm" @click="addPartRow">+ Add Row</button>
                </div>
            </div>
        </div>
        </div>
    </main>

    <!-- JSON UPLOAD / PASTE / SAMPLE MODAL -->
    <div v-if="jsonModal.open" class="modal-backdrop no-print" @click.self="jsonModal.open = false">
        <div class="modal-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
                <div>
                    <h3 style="margin:0;font-size:18px;font-weight:800">JSON Auto-Fill — {{ jsonModal.mode.toUpperCase() }}</h3>
                    <p style="margin:3px 0 0;font-size:12px;color:#94a3b8">
                        Upload a .json file or paste JSON below to auto-fill the form. You can still edit everything manually afterwards.
                    </p>
                </div>
                <button class="btn btn-secondary btn-sm" @click="jsonModal.open = false">✕</button>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">
                <label class="btn btn-primary btn-sm" style="cursor:pointer">
                    Choose .json File
                    <input type="file" accept=".json,application/json" @change="handleJsonFileInModal" style="display:none">
                </label>
                <button class="btn btn-outline btn-sm" @click="fillModalWithSample">Load Sample JSON</button>
                <button class="btn btn-outline btn-sm" @click="downloadSampleJson(jsonModal.mode)">Download Sample</button>
                <button class="btn btn-outline btn-sm" @click="downloadCurrentJson(jsonModal.mode)">Export Current JSON</button>
            </div>

            <textarea v-model="jsonModal.text" class="json-textarea" placeholder='Paste JSON here...'></textarea>

            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-top:12px">
                <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:#cbd5e1;cursor:pointer">
                    <input type="checkbox" v-model="jsonModal.append" style="width:auto">
                    Append rows instead of replacing existing rows
                </label>
                <div style="display:flex;gap:8px">
                    <button class="btn btn-outline btn-sm" @click="jsonModal.open = false">Cancel</button>
                    <button class="btn btn-gold btn-sm" @click="applyPastedJson">Auto-Fill Form</button>
                </div>
            </div>
        </div>
    </div>

    <!-- SITE FOOTER (NEVER PRINTED) -->
    <footer class="no-print" style="border-top:1px solid rgba(148,163,184,0.1);padding:16px 22px;font-size:11.5px;color:#7c8aa5;background:#070a12">
        <div style="max-width:1320px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
            <span>© 2026 Abdullah Khan. All rights reserved.</span>
            <span>Developed by <strong style="color:#f5c344">SANAULLAH KHAN</strong></span>
        </div>
    </footer>

    <!-- TOAST FEEDBACK -->
    <div v-if="toast" class="toast-banner no-print">{{ toast }}</div>
</div>
        `;
    }

    function redirectToLogin() {
        const next = `${window.location.pathname}${window.location.search}`;
        window.location.replace(`/login?next=${encodeURIComponent(next || '/')}`);
    }

    async function verifyHttpSession() {
        try {
            const res = await fetch('/api/session', { cache: 'no-store', credentials: 'same-origin' });
            if (!res.ok) return false;
            const data = await res.json().catch(() => null);
            return Boolean(data && data.authenticated);
        } catch (e) {
            return false;
        }
    }

    window.mountAbdullahApp = async function (selector) {
        const host = document.querySelector(selector);
        if (!host) return;

        const isHttpHosted = window.location.protocol.startsWith('http');
        if (isHttpHosted) {
            host.style.visibility = 'hidden';
            const ok = await verifyHttpSession();
            if (!ok) {
                redirectToLogin();
                return;
            }
            host.style.visibility = '';
            window.addEventListener('pageshow', async (e) => {
                if (!e.persisted) return;
                const stillOk = await verifyHttpSession();
                if (!stillOk) redirectToLogin();
            });
        }

        const initialView = host.dataset.initialView || 'home';
        const isStandalone = host.dataset.standalone === 'true';
        renderAppShell(host);

        const { createApp } = Vue;
        createApp({
            data() {
                const savedBiz = readJSON(STORAGE_KEYS.BIZ, null);
                const savedQuote = readJSON(STORAGE_KEYS.QUOTATION, null);
                const savedBill = readJSON(STORAGE_KEYS.BILL, null);
                const savedPart = readJSON(STORAGE_KEYS.PARTICULARS, null);
                const savedHistory = readJSON(STORAGE_KEYS.HISTORY, []);
                const savedCatalog = readJSON(STORAGE_KEYS.CATALOG, null);

                return {
                    isStandalone,
                    isHttpHosted: window.location.protocol.startsWith('http'),
                    activeView: initialView,
                    quoteRowsPerPage: 22,
                    billRowsPerPage: 20,
                    partRowsPerPage: 20,
                    scale: 1,
                    viewportWidth: window.innerWidth,
                    mobileFormOpen: window.innerWidth <= 768,
                    toast: '',
                    toastTimer: null,
                    historyFilter: 'all',
                    activeSuggestId: '',
                    suggestions: [],
                    jsonModal: {
                        open: false,
                        mode: 'quotation',
                        text: '',
                        append: false
                    },

                    biz: savedBiz || { ...BIZ_PRESETS.abdullah },

                    quote: savedQuote || {
                        clientName: '',
                        date: todayISO(),
                        totalMode: 'zero',
                        customTotal: '0.00',
                        items: makeDefaultQuoteRows()
                    },

                    bill: savedBill || {
                        client: { name: '', no: '101', date: todayISO() },
                        items: makeBlankBillRows(20)
                    },

                    part: savedPart || {
                        client: { name: 'Akhtar Bhai..', date: todayISO() },
                        items: makeDefaultParticularsRows()
                    },

                    history: Array.isArray(savedHistory) ? savedHistory : [],
                    catalog: Array.isArray(savedCatalog) && savedCatalog.length ? savedCatalog : buildSeedCatalog()
                };
            },

            computed: {
                isDocView() {
                    return ['quotation', 'bill', 'particulars'].includes(this.activeView);
                },
                isCompactViewport() {
                    return this.viewportWidth <= 900;
                },
                isMobileFormActive() {
                    return this.isCompactViewport && this.mobileFormOpen;
                },
                pageSlotStyle() {
                    if (this.scale >= 0.995) return {};
                    return {
                        width: `${Math.floor(794 * this.scale)}px`,
                        height: `${Math.ceil(1122.5 * this.scale)}px`,
                        overflow: 'hidden'
                    };
                },
                scaleWrapperStyle() {
                    if (this.scale >= 0.995) return {};
                    return {
                        transform: `scale(${this.scale})`
                    };
                },
                docViewLabel() {
                    if (this.activeView === 'quotation') return 'Quotation';
                    if (this.activeView === 'bill') return 'Bill Generator';
                    if (this.activeView === 'particulars') return 'Particulars';
                    return '';
                },
                displayTitle() {
                    const raw = (this.biz.name || 'Abdullah Khan').trim();
                    return raw.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
                },
                historyCounts() {
                    const counts = { quotation: 0, bill: 0, particulars: 0 };
                    this.history.forEach(h => {
                        if (counts[h.type] !== undefined) counts[h.type] += 1;
                    });
                    return counts;
                },
                filteredHistory() {
                    if (this.historyFilter === 'all') return this.history;
                    return this.history.filter(h => h.type === this.historyFilter);
                },
                quotePages() {
                    return chunkArray(this.quote.items, this.quoteRowsPerPage);
                },
                quoteNumericSum() {
                    return this.quote.items.reduce((sum, row) => {
                        const val = parseFloat(extractNumericRate(row.rate));
                        return sum + (isNaN(val) ? 0 : val);
                    }, 0);
                },
                billPages() {
                    return chunkArray(this.bill.items, this.billRowsPerPage);
                },
                billTotal() {
                    return this.bill.items.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
                },
                billAmountInWords() {
                    return amountToIndianWords(this.billTotal);
                },
                partPages() {
                    return chunkArray(this.part.items, this.partRowsPerPage);
                }
            },

            watch: {
                biz: { deep: true, handler(v) { writeJSON(STORAGE_KEYS.BIZ, v); } },
                quote: { deep: true, handler(v) { writeJSON(STORAGE_KEYS.QUOTATION, v); } },
                bill: { deep: true, handler(v) { writeJSON(STORAGE_KEYS.BILL, v); } },
                part: { deep: true, handler(v) { writeJSON(STORAGE_KEYS.PARTICULARS, v); } },
                history: { deep: true, handler(v) { writeJSON(STORAGE_KEYS.HISTORY, v); } },
                catalog: { deep: true, handler(v) { writeJSON(STORAGE_KEYS.CATALOG, v); } }
            },

            mounted() {
                this.updateScale();
                window.addEventListener('resize', this.updateScale);

                if (!this.isStandalone) {
                    this.syncViewFromHash();
                    window.addEventListener('hashchange', this.syncViewFromHash);
                }
            },

            beforeUnmount() {
                window.removeEventListener('resize', this.updateScale);
                window.removeEventListener('hashchange', this.syncViewFromHash);
            },

            methods: {
                formatDisplayDate,

                showToast(msg) {
                    this.toast = msg;
                    clearTimeout(this.toastTimer);
                    this.toastTimer = setTimeout(() => { this.toast = ''; }, 2600);
                },

                updateScale() {
                    this.viewportWidth = document.documentElement.clientWidth || window.innerWidth;
                    const available = this.viewportWidth - 16;
                    this.scale = available < 794 ? Math.max(0.30, available / 794) : 1;
                },

                setView(view) {
                    this.activeView = view;
                    if (!this.isStandalone) {
                        window.location.hash = view === 'home' ? '' : `#${view}`;
                    }
                    window.scrollTo({ top: 0, behavior: 'instant' });
                },

                syncViewFromHash() {
                    const h = (window.location.hash || '').replace('#', '').toLowerCase();
                    const valid = ['home', 'quotation', 'bill', 'particulars', 'history', 'settings'];
                    if (valid.includes(h)) {
                        this.activeView = h;
                    }
                },

                applyPreset(key) {
                    if (!BIZ_PRESETS[key]) return;
                    this.biz = { ...BIZ_PRESETS[key] };
                    this.showToast(`Loaded ${this.biz.name} preset`);
                },

                saveSettingsExplicit() {
                    writeJSON(STORAGE_KEYS.BIZ, this.biz);
                    this.showToast('Business settings saved!');
                },

                async logoutAdmin() {
                    try {
                        await fetch('/api/logout', { method: 'POST' });
                    } catch (e) {}
                    window.location.replace('/login');
                },

                isGreeting(text) {
                    return /have a nice day/i.test(text || '');
                },

                // ---- AUTOCOMPLETE & LEARNED CATALOG ----
                learnCatalog() {
                    const upsert = (desc, rateText, rateNum) => {
                        const clean = (desc || '').trim();
                        if (!clean || this.isGreeting(clean)) return;
                        const existing = this.catalog.find(c => c.desc.toLowerCase() === clean.toLowerCase());
                        if (existing) {
                            if (rateText) existing.rateText = rateText;
                            if (rateNum) existing.rateNum = String(rateNum);
                        } else {
                            this.catalog.push({ desc: clean, rateText: rateText || '', rateNum: rateNum ? String(rateNum) : '' });
                        }
                    };

                    this.bill.items.forEach(i => {
                        if (i.desc && i.rate) upsert(i.desc, `₹${i.rate}`, i.rate);
                    });
                    this.quote.items.forEach(q => {
                        if (q.desc && q.rate) upsert(q.desc, q.rate, extractNumericRate(q.rate));
                    });
                },

                onCatalogInput(mode, row) {
                    const key = mode === 'bill' ? row.uniqueId : row.id;
                    this.activeSuggestId = `${mode}-${key}`;
                    const query = (row.desc || '').trim().toLowerCase();
                    if (!query) {
                        this.suggestions = [];
                        return;
                    }
                    this.suggestions = this.catalog
                        .filter(item => item.desc.toLowerCase().includes(query))
                        .slice(0, 6);
                },

                pickSuggestion(mode, row, s) {
                    row.desc = s.desc;
                    if (mode === 'bill') {
                        if (s.rateNum) row.rate = s.rateNum;
                        this.calcBillRow(row);
                    } else if (mode === 'quote') {
                        if (s.rateText) row.rate = s.rateText;
                        else if (s.rateNum) row.rate = `₹${s.rateNum}`;
                    }
                    this.activeSuggestId = '';
                    this.suggestions = [];
                },

                hideSuggestions() {
                    setTimeout(() => { this.activeSuggestId = ''; }, 180);
                },

                // ---- QUOTATION ACTIONS ----
                addQuoteRow() {
                    this.quote.items.push({ id: nextId(), desc: '', rate: '' });
                },
                removeQuoteRow(id) {
                    if (this.quote.items.length <= 1) {
                        this.quote.items[0].desc = '';
                        this.quote.items[0].rate = '';
                        return;
                    }
                    this.quote.items = this.quote.items.filter(r => r.id !== id);
                },
                loadDefaultQuote() {
                    if (!confirm('Load the 22 default Abdullah Khan quotation rates?')) return;
                    this.quote.items = makeDefaultQuoteRows();
                    this.quote.totalMode = 'zero';
                    this.showToast('Default 22 quotation rates loaded');
                },
                resetQuote() {
                    if (!confirm('Clear all quotation rows and client name?')) return;
                    this.quote.clientName = '';
                    this.quote.date = todayISO();
                    this.quote.items = makeBlankQuoteRows(22);
                    this.showToast('Quotation cleared');
                },

                // ---- BILL GENERATOR ACTIONS ----
                calcBillRow(item) {
                    const q = parseFloat(item.qty);
                    const r = parseFloat(item.rate);
                    item.amount = (!isNaN(q) && !isNaN(r)) ? (q * r).toFixed(2) : '';
                },
                splitAmount(amt) {
                    if (!amt) return { rs: '', p: '' };
                    const num = parseFloat(amt);
                    if (isNaN(num)) return { rs: '', p: '' };
                    const [rs, p] = num.toFixed(2).split('.');
                    return { rs, p };
                },
                addBillRow() {
                    this.bill.items.push({ uniqueId: nextId(), desc: '', qty: '', rate: '', amount: '' });
                },
                clearBillRow(item) {
                    Object.assign(item, { desc: '', qty: '', rate: '', amount: '' });
                },
                resetBill() {
                    if (!confirm('Start a new blank bill?')) return;
                    const currentNo = parseInt(this.bill.client.no, 10);
                    const nextNo = isNaN(currentNo) ? '101' : String(currentNo + 1);
                    this.bill.client = { name: '', no: nextNo, date: todayISO() };
                    this.bill.items = makeBlankBillRows(20);
                    this.showToast(`New Bill #${nextNo} ready`);
                },

                // ---- PARTICULARS ACTIONS ----
                addPartRow() {
                    this.part.items.push({ id: nextId(), desc: '', qty: '' });
                },
                clearPartRow(item) {
                    item.desc = '';
                    item.qty = '';
                },
                loadSampleParticulars() {
                    if (!confirm('Load sample electrical materials list?')) return;
                    this.part.items = makeDefaultParticularsRows();
                    this.showToast('Sample particulars loaded');
                },
                resetParticulars() {
                    if (!confirm('Clear all particulars entries?')) return;
                    this.part.client = { name: '', date: todayISO() };
                    this.part.items = makeBlankParticularsRows(20);
                    this.showToast('Particulars cleared');
                },

                // ---- PRINT & SHARE ----
                printCurrent() {
                    this.learnCatalog();
                    window.print();
                },

                shareWhatsApp(mode) {
                    let lines = [`*${this.biz.name}*`, `Mob: ${this.biz.mobile}`, ''];
                    if (mode === 'bill') {
                        lines.push(`*BILL #${this.bill.client.no}* | Date: ${formatDisplayDate(this.bill.client.date)}`);
                        lines.push(`M/s. ${this.bill.client.name || '-'}`);
                        lines.push('----------------');
                        this.bill.items.filter(i => i.desc).forEach((i, idx) => {
                            lines.push(`${idx + 1}. ${i.desc} (${i.qty || 0} x ₹${i.rate || 0}) = ₹${i.amount || '0.00'}`);
                        });
                        lines.push('----------------');
                        lines.push(`*TOTAL: ₹${this.billTotal.toFixed(2)}*`);
                    } else if (mode === 'particulars') {
                        lines.push(`*PARTICULARS* | Date: ${formatDisplayDate(this.part.client.date)}`);
                        lines.push(`M/s. ${this.part.client.name || '-'}`);
                        lines.push('----------------');
                        this.part.items.filter(i => i.desc && !this.isGreeting(i.desc)).forEach((i, idx) => {
                            lines.push(`${idx + 1}. ${i.desc}${i.qty ? ' — Qty: ' + i.qty : ''}`);
                        });
                    }
                    const text = lines.join('\n');
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(text).then(() => this.showToast('Summary copied for WhatsApp!'));
                    } else {
                        prompt('Copy summary:', text);
                    }
                },

                // ---- HISTORY SNAPSHOTS ----
                saveToHistory() {
                    this.learnCatalog();
                    const nowLabel = new Date().toLocaleString();
                    let snapshot;
                    if (this.activeView === 'quotation') {
                        const nonEmpty = this.quote.items.filter(i => i.desc.trim()).length;
                        snapshot = {
                            id: nextId(),
                            type: 'quotation',
                            clientName: this.quote.clientName,
                            docDate: this.quote.date,
                            summary: `${nonEmpty} items`,
                            savedAt: nowLabel,
                            payload: JSON.parse(JSON.stringify(this.quote))
                        };
                    } else if (this.activeView === 'bill') {
                        snapshot = {
                            id: nextId(),
                            type: 'bill',
                            clientName: this.bill.client.name,
                            docDate: this.bill.client.date,
                            billNo: this.bill.client.no,
                            summary: `₹${this.billTotal.toFixed(2)}`,
                            savedAt: nowLabel,
                            payload: JSON.parse(JSON.stringify(this.bill))
                        };
                    } else if (this.activeView === 'particulars') {
                        const nonEmpty = this.part.items.filter(i => i.desc.trim() && !this.isGreeting(i.desc)).length;
                        snapshot = {
                            id: nextId(),
                            type: 'particulars',
                            clientName: this.part.client.name,
                            docDate: this.part.client.date,
                            summary: `${nonEmpty} items`,
                            savedAt: nowLabel,
                            payload: JSON.parse(JSON.stringify(this.part))
                        };
                    }
                    if (snapshot) {
                        this.history.unshift(snapshot);
                        this.showToast('Saved to History!');
                    }
                },

                loadFromHistory(entry) {
                    const copy = JSON.parse(JSON.stringify(entry.payload));
                    if (entry.type === 'quotation') this.quote = copy;
                    else if (entry.type === 'bill') this.bill = copy;
                    else if (entry.type === 'particulars') this.part = copy;
                    this.setView(entry.type);
                    this.showToast(`Loaded ${entry.type} for ${entry.clientName || 'client'}`);
                },

                deleteHistory(id) {
                    this.history = this.history.filter(h => h.id !== id);
                },

                clearAllHistory() {
                    if (!confirm('Delete all saved documents from history?')) return;
                    this.history = [];
                },

                // ---- BACKUP EXPORT / IMPORT ----
                exportBackup() {
                    const payload = {
                        version: 1,
                        exportedAt: new Date().toISOString(),
                        biz: this.biz,
                        quote: this.quote,
                        bill: this.bill,
                        part: this.part,
                        history: this.history,
                        catalog: this.catalog
                    };
                    this.downloadJsonFile(`abdullah-khan-billing-backup-${todayISO()}.json`, payload);
                    this.showToast('Backup exported');
                },

                importBackup(event) {
                    const file = event.target.files && event.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                        try {
                            const data = JSON.parse(reader.result);
                            if (data.biz) this.biz = data.biz;
                            if (data.quote) this.quote = data.quote;
                            if (data.bill) this.bill = data.bill;
                            if (data.part) this.part = data.part;
                            if (Array.isArray(data.history)) this.history = data.history;
                            if (Array.isArray(data.catalog)) this.catalog = data.catalog;
                            this.showToast('Backup restored successfully!');
                        } catch (e) {
                            alert('Invalid backup JSON file.');
                        }
                    };
                    reader.readAsText(file);
                    event.target.value = '';
                },

                // ---- JSON AUTO-FILL FOR QUOTATION, BILL & PARTICULARS ----
                downloadJsonFile(filename, data) {
                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = filename;
                    a.click();
                    URL.revokeObjectURL(url);
                },

                openJsonModal(mode) {
                    this.jsonModal.mode = mode;
                    this.jsonModal.append = false;
                    this.jsonModal.text = JSON.stringify(this.buildCurrentJson(mode), null, 2);
                    this.jsonModal.open = true;
                },

                fillModalWithSample() {
                    this.jsonModal.text = JSON.stringify(buildSampleJson(this.jsonModal.mode), null, 2);
                },

                downloadSampleJson(mode) {
                    this.downloadJsonFile(`sample-${mode}.json`, buildSampleJson(mode));
                    this.showToast(`Downloaded sample-${mode}.json`);
                },

                buildCurrentJson(mode) {
                    if (mode === 'quotation') {
                        return {
                            type: 'quotation',
                            clientName: this.quote.clientName,
                            date: this.quote.date,
                            totalMode: this.quote.totalMode,
                            customTotal: this.quote.customTotal,
                            items: this.quote.items
                                .filter(r => (r.desc || '').trim() || (r.rate || '').trim())
                                .map(r => ({ particulars: r.desc, rate: r.rate }))
                        };
                    }
                    if (mode === 'bill') {
                        return {
                            type: 'bill',
                            clientName: this.bill.client.name,
                            billNo: this.bill.client.no,
                            date: this.bill.client.date,
                            items: this.bill.items
                                .filter(i => (i.desc || '').trim() || i.qty !== '' || i.rate !== '')
                                .map(i => ({ particulars: i.desc, qty: i.qty, rate: i.rate, amount: i.amount }))
                        };
                    }
                    return {
                        type: 'particulars',
                        clientName: this.part.client.name,
                        date: this.part.client.date,
                        items: this.part.items
                            .filter(i => (i.desc || '').trim() || String(i.qty || '').trim())
                            .map(i => ({ particulars: i.desc, qty: i.qty }))
                    };
                },

                downloadCurrentJson(mode) {
                    this.downloadJsonFile(`${mode}-${todayISO()}.json`, this.buildCurrentJson(mode));
                    this.showToast(`Exported ${mode} JSON`);
                },

                handleJsonFileUpload(event, targetMode, switchView = false) {
                    const file = event.target.files && event.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                        try {
                            const parsed = JSON.parse(reader.result);
                            const usedMode = this.parseAndApplyJson(targetMode, parsed, { append: false });
                            if (switchView && usedMode && !this.isStandalone) {
                                this.setView(usedMode);
                            }
                        } catch (e) {
                            alert('Could not read JSON file. Please check the JSON format.');
                        }
                    };
                    reader.readAsText(file);
                    event.target.value = '';
                },

                handleJsonFileInModal(event) {
                    const file = event.target.files && event.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                        this.jsonModal.text = reader.result;
                        this.applyPastedJson();
                    };
                    reader.readAsText(file);
                    event.target.value = '';
                },

                applyPastedJson() {
                    try {
                        const parsed = JSON.parse(this.jsonModal.text);
                        this.parseAndApplyJson(this.jsonModal.mode, parsed, { append: this.jsonModal.append });
                        this.jsonModal.open = false;
                    } catch (e) {
                        alert('Invalid JSON text. Please check commas, quotes, and brackets.');
                    }
                },

                applyBizFromJson(data) {
                    const b = data && (data.biz || data.business);
                    if (!b || typeof b !== 'object') return;
                    if (b.name !== undefined) this.biz.name = String(b.name);
                    if (b.subtext !== undefined) this.biz.subtext = String(b.subtext);
                    if (b.address !== undefined) this.biz.address = String(b.address);
                    if (b.mobile !== undefined) this.biz.mobile = String(b.mobile);
                    if (b.proprietor !== undefined) this.biz.proprietor = String(b.proprietor);
                },

                parseAndApplyJson(targetMode, data, options = { append: false }) {
                    const append = Boolean(options && options.append);

                    if (data && typeof data === 'object' && !Array.isArray(data)) {
                        this.applyBizFromJson(data);

                        const hasMulti = Boolean(data.quote || data.quotation || data.bill || data.part || data.particulars);
                        if (hasMulti && !Array.isArray(data.particulars)) {
                            let filledCount = 0;
                            if (data.quote || data.quotation) {
                                this.applyQuoteJson(data.quote || data.quotation, append);
                                filledCount += 1;
                            }
                            if (data.bill) {
                                this.applyBillJson(data.bill, append);
                                filledCount += 1;
                            }
                            if (data.part || (data.particulars && typeof data.particulars === 'object' && !Array.isArray(data.particulars))) {
                                this.applyPartJson(data.part || data.particulars, append);
                                filledCount += 1;
                            }
                            if (filledCount > 0) {
                                this.learnCatalog();
                                this.showToast(`Auto-filled ${filledCount} section(s) from JSON!`);
                                return targetMode;
                            }
                        }
                    }

                    const explicitType = (data && !Array.isArray(data) && typeof data.type === 'string')
                        ? data.type.toLowerCase()
                        : '';
                    const resolvedMode = ['quotation', 'bill', 'particulars'].includes(explicitType) && targetMode === 'home'
                        ? explicitType
                        : targetMode;

                    if (resolvedMode === 'quotation') this.applyQuoteJson(data, append);
                    else if (resolvedMode === 'bill') this.applyBillJson(data, append);
                    else if (resolvedMode === 'particulars') this.applyPartJson(data, append);

                    this.learnCatalog();
                    return resolvedMode;
                },

                applyQuoteJson(data, append) {
                    if (data && !Array.isArray(data)) {
                        const cObj = data.client && typeof data.client === 'object' ? data.client : data;
                        const name = pickField(cObj, ['clientName', 'name', 'customer', 'ms'], null);
                        if (name !== null) this.quote.clientName = String(name);
                        const dt = pickField(cObj, ['date'], null);
                        if (dt !== null) this.quote.date = normalizeDateInput(dt);
                        if (['zero', 'sum', 'custom'].includes(data.totalMode)) this.quote.totalMode = data.totalMode;
                        if (data.customTotal !== undefined) this.quote.customTotal = String(data.customTotal);
                    }

                    const raw = extractRawRows(data);
                    const mapped = raw.map(r => {
                        if (Array.isArray(r)) {
                            return { id: nextId(), desc: String(r[0] ?? ''), rate: String(r[1] ?? '') };
                        }
                        if (typeof r === 'string') {
                            return { id: nextId(), desc: r, rate: '' };
                        }
                        return {
                            id: nextId(),
                            desc: String(pickField(r, ['desc', 'particulars', 'particular', 'item', 'name', 'title', 'description'], '')),
                            rate: String(pickField(r, ['rate', 'price', 'unitPrice', 'unit_price'], ''))
                        };
                    });

                    if (mapped.length) {
                        if (append) {
                            const existing = this.quote.items.filter(i => (i.desc || '').trim() || (i.rate || '').trim());
                            this.quote.items = existing.concat(mapped);
                        } else {
                            this.quote.items = mapped;
                        }
                    }
                    this.showToast(`Quotation auto-filled (${mapped.length} row${mapped.length === 1 ? '' : 's'})`);
                },

                applyBillJson(data, append) {
                    if (data && !Array.isArray(data)) {
                        const cObj = data.client && typeof data.client === 'object' ? data.client : data;
                        const name = pickField(cObj, ['clientName', 'name', 'customer', 'ms'], null);
                        if (name !== null) this.bill.client.name = String(name);
                        const billNo = pickField(cObj, ['billNo', 'bill_no', 'invoiceNo', 'no'], null);
                        if (billNo !== null) this.bill.client.no = String(billNo);
                        const dt = pickField(cObj, ['date'], null);
                        if (dt !== null) this.bill.client.date = normalizeDateInput(dt);
                    }

                    const raw = extractRawRows(data);
                    const mapped = raw.map(r => {
                        if (Array.isArray(r)) {
                            const qty = r[1] ?? '';
                            const rate = r[2] ?? '';
                            const q = parseFloat(qty);
                            const rt = parseFloat(extractNumericRate(rate));
                            return {
                                uniqueId: nextId(),
                                desc: String(r[0] ?? ''),
                                qty: qty === '' ? '' : Number(qty) || qty,
                                rate: rt || rate,
                                amount: (!isNaN(q) && !isNaN(rt)) ? (q * rt).toFixed(2) : ''
                            };
                        }
                        const desc = String(pickField(r, ['desc', 'particulars', 'particular', 'item', 'name', 'title', 'description'], ''));
                        const qty = pickField(r, ['qty', 'quantity', 'count', 'pcs'], '');
                        const rawRate = pickField(r, ['rate', 'price', 'unitPrice', 'unit_price'], '');
                        const numRate = extractNumericRate(rawRate);
                        const rateVal = numRate !== '' ? numRate : rawRate;
                        const q = parseFloat(qty);
                        const rt = parseFloat(rateVal);
                        const rawAmt = pickField(r, ['amount', 'total'], '');
                        const amount = (!isNaN(q) && !isNaN(rt))
                            ? (q * rt).toFixed(2)
                            : (rawAmt !== '' && !isNaN(parseFloat(rawAmt)) ? parseFloat(rawAmt).toFixed(2) : '');
                        return { uniqueId: nextId(), desc, qty, rate: rateVal, amount };
                    });

                    if (mapped.length) {
                        const base = append
                            ? this.bill.items.filter(i => (i.desc || '').trim() || i.qty !== '' || i.rate !== '')
                            : [];
                        const combined = base.concat(mapped);
                        const padNeeded = Math.max(0, 20 - combined.length);
                        this.bill.items = combined.concat(makeBlankBillRows(padNeeded));
                    }
                    this.showToast(`Bill auto-filled (${mapped.length} row${mapped.length === 1 ? '' : 's'})`);
                },

                applyPartJson(data, append) {
                    if (data && !Array.isArray(data)) {
                        const cObj = data.client && typeof data.client === 'object' ? data.client : data;
                        const name = pickField(cObj, ['clientName', 'name', 'customer', 'ms'], null);
                        if (name !== null) this.part.client.name = String(name);
                        const dt = pickField(cObj, ['date'], null);
                        if (dt !== null) this.part.client.date = normalizeDateInput(dt);
                    }

                    const raw = extractRawRows(data);
                    const mapped = raw.map(r => {
                        if (Array.isArray(r)) {
                            return { id: nextId(), desc: String(r[0] ?? ''), qty: String(r[1] ?? '') };
                        }
                        if (typeof r === 'string') {
                            return { id: nextId(), desc: r, qty: '' };
                        }
                        return {
                            id: nextId(),
                            desc: String(pickField(r, ['desc', 'particulars', 'particular', 'item', 'name', 'title', 'description'], '')),
                            qty: String(pickField(r, ['qty', 'quantity', 'count', 'pcs'], ''))
                        };
                    });

                    if (mapped.length) {
                        const base = append
                            ? this.part.items.filter(i => (i.desc || '').trim() || String(i.qty || '').trim())
                            : [];
                        const combined = base.concat(mapped);
                        const padNeeded = Math.max(0, 20 - combined.length);
                        this.part.items = combined.concat(makeBlankParticularsRows(padNeeded));
                    }
                    this.showToast(`Particulars auto-filled (${mapped.length} row${mapped.length === 1 ? '' : 's'})`);
                }
            }
        }).mount(host);
    };
})();
