const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const AUTH_FILE = path.join(ROOT, '.auth-secret.json');
const COOKIE_NAME = 'ak_admin_sess';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const REMEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

const BLOCKED_FILES = new Set([
    'server.js',
    'local-server.js',
    '.auth-secret.json',
    'start-server.bat',
    'package.json',
    'package-lock.json',
    'vercel.json',
    '.gitignore'
]);

const BLOCKED_PREFIXES = ['api/', 'lib/', 'public/'];

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.pdf': 'application/pdf'
};

function tryLoadAuthConfig() {
    let cfg = null;
    if (process.env.AUTH_SECRET_JSON) {
        cfg = JSON.parse(process.env.AUTH_SECRET_JSON);
    } else if (fs.existsSync(AUTH_FILE)) {
        cfg = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    }
    if (!cfg) return null;
    return {
        N: cfg.N || 16384,
        r: cfg.r || 8,
        p: cfg.p || 1,
        keylen: cfg.keylen || 64,
        userSalt: cfg.userSalt,
        userHashBuf: Buffer.from(cfg.userHash, 'hex'),
        passSalt: cfg.passSalt,
        passHashBuf: Buffer.from(cfg.passHash, 'hex'),
        cookieSecret: cfg.cookieSecret
    };
}

const AUTH = tryLoadAuthConfig();
const revokedJtis = new Map();
const loginFailures = new Map();

function purgeExpired() {
    const now = Date.now();
    for (const [jti, exp] of revokedJtis.entries()) {
        if (exp <= now) revokedJtis.delete(jti);
    }
    for (const [ip, rec] of loginFailures.entries()) {
        if (rec.lockedUntil <= now && now - rec.firstAttempt > FAIL_WINDOW_MS) {
            loginFailures.delete(ip);
        }
    }
}

function getClientIp(req) {
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) {
        return fwd.split(',')[0].trim();
    }
    return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function hashUA(req) {
    const ua = String(req.headers['user-agent'] || '');
    return crypto.createHmac('sha256', AUTH.cookieSecret).update(ua).digest('hex').slice(0, 32);
}

function createSignedToken(req, ttlMs) {
    const payload = Buffer.from(JSON.stringify({
        sub: 'admin',
        exp: Date.now() + ttlMs,
        ua: hashUA(req),
        jti: crypto.randomBytes(12).toString('hex')
    }), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', AUTH.cookieSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
}

function verifySignedToken(req, rawValue) {
    if (!rawValue || typeof rawValue !== 'string') return null;
    const dot = rawValue.indexOf('.');
    if (dot <= 0) return null;
    const payload = rawValue.slice(0, dot);
    const sig = rawValue.slice(dot + 1);
    if (!payload || !sig) return null;

    const expectedSig = crypto.createHmac('sha256', AUTH.cookieSecret).update(payload).digest();
    let actualSig;
    try {
        actualSig = Buffer.from(sig, 'base64url');
    } catch (e) {
        return null;
    }
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    try {
        const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (data.sub !== 'admin') return null;
        if (!data.exp || data.exp <= Date.now()) return null;
        if (data.ua !== hashUA(req)) return null;
        if (data.jti && revokedJtis.has(data.jti)) return null;
        return data;
    } catch (e) {
        return null;
    }
}

function parseCookies(req) {
    const header = req.headers.cookie || '';
    const out = {};
    header.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx > 0) {
            const k = part.slice(0, idx).trim();
            const v = part.slice(idx + 1).trim();
            try {
                out[k] = decodeURIComponent(v);
            } catch (e) {
                out[k] = v;
            }
        }
    });
    return out;
}

function getActiveSession(req) {
    const cookies = parseCookies(req);
    return verifySignedToken(req, cookies[COOKIE_NAME]);
}

function isHttpsRequest(req) {
    return Boolean((req.socket && req.socket.encrypted) || req.headers['x-forwarded-proto'] === 'https');
}

function buildCookieHeader(req, value, maxAgeSeconds) {
    const parts = [
        `${COOKIE_NAME}=${encodeURIComponent(value)}`,
        'HttpOnly',
        'SameSite=Strict',
        'Path=/'
    ];
    if (typeof maxAgeSeconds === 'number') {
        parts.push(`Max-Age=${maxAgeSeconds}`);
    }
    if (isHttpsRequest(req)) parts.push('Secure');
    return parts.join('; ');
}

function setSecurityHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
}

function verifyAdminCredentials(username, password) {
    const u = String(username || '');
    const p = String(password || '');
    const opts = { N: AUTH.N, r: AUTH.r, p: AUTH.p };
    const derivedUser = crypto.scryptSync(u, AUTH.userSalt, AUTH.keylen, opts);
    const derivedPass = crypto.scryptSync(p, AUTH.passSalt, AUTH.keylen, opts);
    const userOk = derivedUser.length === AUTH.userHashBuf.length && crypto.timingSafeEqual(derivedUser, AUTH.userHashBuf);
    const passOk = derivedPass.length === AUTH.passHashBuf.length && crypto.timingSafeEqual(derivedPass, AUTH.passHashBuf);
    return userOk && passOk;
}

function readJsonBody(req, maxBytes = 4096) {
    if (req.body && typeof req.body === 'object') {
        return Promise.resolve(req.body);
    }
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > maxBytes) {
                reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            try {
                const raw = Buffer.concat(chunks).toString('utf8');
                resolve(raw ? JSON.parse(raw) : {});
            } catch (e) {
                reject(Object.assign(new Error('Invalid JSON'), { statusCode: 400 }));
            }
        });
        req.on('error', reject);
    });
}

function safeNextPath(rawNext) {
    if (!rawNext || typeof rawNext !== 'string') return '/';
    if (!rawNext.startsWith('/') || rawNext.startsWith('//') || rawNext.startsWith('/\\')) return '/';
    if (rawNext.startsWith('/login')) return '/';
    return rawNext;
}

function resolveRequestPath(req) {
    const parsed = new URL(req.url || '/', 'http://localhost');
    const vpath = parsed.searchParams.get('__vpath');
    if (vpath) {
        parsed.searchParams.delete('__vpath');
        const cleanPath = decodeURIComponent(vpath.startsWith('/') ? vpath : `/${vpath}`);
        const remainingQs = parsed.searchParams.toString();
        return {
            urlPath: cleanPath === '/api/index' ? '/' : cleanPath,
            rawCleanUrl: remainingQs ? `${cleanPath}?${remainingQs}` : cleanPath
        };
    }
    const urlPath = decodeURIComponent(parsed.pathname);
    return {
        urlPath,
        rawCleanUrl: parsed.search ? `${urlPath}${parsed.search}` : urlPath
    };
}

function renderLoginHtml() {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="theme-color" content="#070a12">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="apple-touch-icon" href="/app-icon-192.png">
<title>Admin Sign In — ABDULLAH KHAN</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23f5c344'/%3E%3Cpath d='M35 12L17 35h13l-2 17 19-23H34l1-17z' fill='%23090d16'/%3E%3C/svg%3E">
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:wght@700;800&display=swap');
*, *::before, *::after { box-sizing: border-box; }
body {
    margin: 0;
    min-height: 100vh;
    font-family: 'Inter', Arial, sans-serif;
    background-color: #070a12;
    background-image:
        radial-gradient(ellipse 55% 45% at 28% 30%, rgba(245, 195, 68, 0.11), transparent),
        radial-gradient(ellipse 50% 45% at 75% 70%, rgba(59, 130, 246, 0.06), transparent);
    color: #f8fafc;
    display: flex;
    flex-direction: column;
    -webkit-font-smoothing: antialiased;
}
.topbar {
    max-width: 1200px;
    width: 100%;
    margin: 0 auto;
    padding: 20px 24px 0;
}
.brand {
    display: flex;
    align-items: center;
    gap: 12px;
}
.badge {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: #f5c344;
    color: #090d16;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 4px 16px rgba(245, 195, 68, 0.25);
}
.page-main {
    flex: 1;
    max-width: 1120px;
    width: 100%;
    margin: 0 auto;
    padding: 36px 24px;
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(300px, 410px);
    align-items: center;
    gap: 48px;
}
.pill {
    display: inline-flex;
    align-items: center;
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: #f5c344;
    background: rgba(245, 195, 68, 0.1);
    border: 1px solid rgba(245, 195, 68, 0.26);
    margin-bottom: 16px;
}
.hero-title {
    margin: 0 0 16px;
    font-family: 'Playfair Display', Georgia, serif;
    font-size: clamp(36px, 5vw, 56px);
    font-weight: 800;
    line-height: 1.04;
    letter-spacing: -0.02em;
    color: #ffffff;
}
.hero-desc {
    margin: 0 0 64px;
    font-size: 14.5px;
    color: #b8c2d6;
    line-height: 1.6;
    max-width: 440px;
}
.hero-meta {
    font-size: 11.5px;
    color: #7c8aa5;
}
.card {
    width: 100%;
    background: #0e1422;
    border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 20px;
    padding: 30px 26px;
    box-shadow: 0 28px 70px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
.lock-icon {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: rgba(245, 195, 68, 0.1);
    border: 1px solid rgba(245, 195, 68, 0.25);
    color: #f5c344;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 14px;
}
.card-title {
    margin: 0 0 6px;
    font-size: 21px;
    font-weight: 800;
    color: #ffffff;
}
.card-sub {
    margin: 0 0 20px;
    font-size: 12.5px;
    color: #8b98b2;
    line-height: 1.5;
}
.field { margin-bottom: 15px; }
.field label {
    display: block;
    font-size: 12px;
    font-weight: 600;
    color: #b8c2d6;
    margin-bottom: 6px;
}
.input-wrap { position: relative; }
.input {
    width: 100%;
    background: #090d16;
    border: 1px solid rgba(148, 163, 184, 0.18);
    color: #f8fafc;
    border-radius: 10px;
    padding: 11px 14px;
    font-size: 13.5px;
    font-family: inherit;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.input::placeholder { color: #5f6c85; }
.input:focus {
    border-color: #f5c344;
    box-shadow: 0 0 0 3px rgba(245, 195, 68, 0.15);
}
.toggle-pw {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: 0;
    color: #8b98b2;
    cursor: pointer;
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
}
.toggle-pw:hover { color: #f8fafc; }
.remember-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #b8c2d6;
    margin: 4px 0 16px;
    cursor: pointer;
}
.remember-row input {
    width: 15px;
    height: 15px;
    accent-color: #f5c344;
    cursor: pointer;
}
.submit-btn {
    width: 100%;
    border: 0;
    border-radius: 11px;
    padding: 12px 16px;
    background: #f5c344;
    color: #090d16;
    font-size: 13.5px;
    font-weight: 800;
    font-family: inherit;
    cursor: pointer;
    box-shadow: 0 6px 20px rgba(245, 195, 68, 0.24);
    transition: transform 0.14s ease, filter 0.14s ease;
}
.submit-btn:hover { transform: translateY(-1px); filter: brightness(1.05); }
.submit-btn:disabled { opacity: 0.65; cursor: not-allowed; transform: none; }
.err {
    margin-bottom: 14px;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.35);
    color: #fca5a5;
    font-size: 12.5px;
    font-weight: 600;
    display: none;
}
.security-note {
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid rgba(148, 163, 184, 0.1);
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 11px;
    color: #7c8aa5;
    line-height: 1.45;
}
.site-footer {
    border-top: 1px solid rgba(148, 163, 184, 0.1);
    padding: 16px 24px;
    font-size: 11.5px;
    color: #7c8aa5;
}
.site-footer-inner {
    max-width: 1200px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}
@media (max-width: 860px) {
    .topbar { padding: 16px 18px 0; }
    .page-main {
        grid-template-columns: 1fr;
        gap: 22px;
        padding: 20px 16px 28px;
    }
    .hero-desc { margin-bottom: 14px; }
    .card { padding: 24px 18px; }
    .input { font-size: 16px; }
}
</style>
</head>
<body>
<header class="topbar">
    <div class="brand">
        <div class="badge">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z"/>
            </svg>
        </div>
        <div>
            <div style="font-weight:800;font-size:14px;letter-spacing:0.03em;color:#fff">ABDULLAH KHAN</div>
            <div style="font-size:11px;color:#7c8aa5">Electrical Billing, Quotation &amp; Particulars Suite</div>
        </div>
    </div>
</header>

<main class="page-main">
    <section>
        <div class="pill">Administrator Access</div>
        <h1 class="hero-title">Welcome back,<br>Admin.</h1>
        <p class="hero-desc">
            Sign in to manage quotations, bills and particulars for Control Panel Wiring, Rewiring and all types of Industrial &amp; Commercial Electricians Works.
        </p>
        <div class="hero-meta">Naim Nagar, Koparli Road, Chhiri, G.I.D.C., VAPI - 396 191. · Mob: 9998773389</div>
    </section>

    <section class="card">
        <div class="lock-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
        </div>
        <h2 class="card-title">Admin sign in</h2>
        <p class="card-sub">This workspace is restricted to the administrator. Enter your credentials to continue.</p>

        <div id="errBox" class="err" role="alert"></div>

        <form id="loginForm" autocomplete="on">
            <div class="field">
                <label for="username">Admin ID</label>
                <input id="username" name="username" type="text" class="input" placeholder="Enter admin ID" autocomplete="username" required autofocus>
            </div>
            <div class="field">
                <label for="password">Password</label>
                <div class="input-wrap">
                    <input id="password" name="password" type="password" class="input" style="padding-right:42px" placeholder="Enter password" autocomplete="current-password" required>
                    <button type="button" id="togglePw" class="toggle-pw" aria-label="Toggle password visibility">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    </button>
                </div>
            </div>
            <label class="remember-row">
                <input type="checkbox" id="rememberMe">
                <span>Keep me signed in on this device</span>
            </label>
            <button id="submitBtn" type="submit" class="submit-btn">Sign in as Admin</button>
        </form>

        <div class="security-note">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:1px"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
            <span>Authorized administrator access only. All sign-ins are protected.</span>
        </div>
    </section>
</main>

<footer class="site-footer">
    <div class="site-footer-inner">
        <span>© 2026 Abdullah Khan. All rights reserved.</span>
        <span>Developed by <strong style="color:#f5c344">SANAULLAH KHAN</strong></span>
    </div>
</footer>

<script>
(function () {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));
    }
    const form = document.getElementById('loginForm');
    const errBox = document.getElementById('errBox');
    const btn = document.getElementById('submitBtn');
    const pw = document.getElementById('password');
    const toggle = document.getElementById('togglePw');
    const remember = document.getElementById('rememberMe');

    toggle.addEventListener('click', function () {
        const show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
    });

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        errBox.style.display = 'none';
        btn.disabled = true;
        btn.textContent = 'Verifying...';
        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: document.getElementById('username').value.trim(),
                    password: pw.value,
                    rememberMe: remember.checked
                })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                errBox.textContent = data.error || 'Authentication failed.';
                errBox.style.display = 'block';
                btn.disabled = false;
                btn.textContent = 'Sign in as Admin';
                return;
            }
            const params = new URLSearchParams(window.location.search);
            const next = params.get('next');
            const target = (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login')) ? next : '/';
            window.location.replace(target);
        } catch (err) {
            errBox.textContent = 'Network error. Please try again.';
            errBox.style.display = 'block';
            btn.disabled = false;
            btn.textContent = 'Sign in as Admin';
        }
    });
})();
</script>
</body>
</html>`;
}

module.exports = async function handleRequest(req, res) {
    purgeExpired();
    setSecurityHeaders(res);

    if (!AUTH) {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Server auth not configured. Add AUTH_SECRET_JSON in Vercel Environment Variables and redeploy.');
        return;
    }

    const { urlPath, rawCleanUrl } = resolveRequestPath(req);

    // Public PWA shell resources only. No application data or authenticated API is exposed.
    const pwaResources = {
        '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
        '/sw.js': ['sw.js', 'application/javascript; charset=utf-8'],
        '/app-icon-192.png': ['app-icon-192.png', 'image/png'],
        '/app-icon-512.png': ['app-icon-512.png', 'image/png']
    };
    if (req.method === 'GET' && pwaResources[urlPath]) {
        const [relative, contentType] = pwaResources[urlPath];
        try {
            const asset = await fs.promises.readFile(path.join(ROOT, relative));
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Service-Worker-Allowed', '/');
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(asset);
        } catch (e) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
        }
        return;
    }

    // 1. Login endpoint
    if (urlPath === '/api/login' && req.method === 'POST') {
        const ip = getClientIp(req);
        const now = Date.now();
        const rec = loginFailures.get(ip);

        if (rec && rec.lockedUntil > now) {
            const waitSec = Math.ceil((rec.lockedUntil - now) / 1000);
            res.setHeader('Retry-After', String(waitSec));
            res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: `Too many failed attempts. Try again in ${Math.ceil(waitSec / 60)} minute(s).` }));
            return;
        }

        try {
            const body = await readJsonBody(req);
            const valid = verifyAdminCredentials(body.username, body.password);

            if (!valid) {
                const nextCount = (!rec || now - rec.firstAttempt > FAIL_WINDOW_MS) ? 1 : rec.count + 1;
                const firstAttempt = (!rec || now - rec.firstAttempt > FAIL_WINDOW_MS) ? now : rec.firstAttempt;
                const lockedUntil = nextCount >= MAX_FAILS ? now + LOCKOUT_MS : 0;
                loginFailures.set(ip, { count: nextCount, firstAttempt, lockedUntil });

                setTimeout(() => {
                    res.writeHead(lockedUntil ? 429 : 401, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({
                        error: lockedUntil
                            ? 'Too many failed attempts. Locked for 15 minutes.'
                            : 'Invalid admin credentials.'
                    }));
                }, 250);
                return;
            }

            loginFailures.delete(ip);
            const ttlMs = body.rememberMe ? REMEMBER_TTL_MS : SESSION_TTL_MS;
            const token = createSignedToken(req, ttlMs);
            res.setHeader(
                'Set-Cookie',
                buildCookieHeader(req, token, body.rememberMe ? REMEMBER_TTL_MS / 1000 : undefined)
            );
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ ok: true }));
        } catch (err) {
            const code = err.statusCode || 400;
            res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message || 'Bad request' }));
        }
        return;
    }

    // 2. Logout endpoint
    if (urlPath === '/api/logout' && req.method === 'POST') {
        const active = getActiveSession(req);
        if (active && active.jti) {
            revokedJtis.set(active.jti, active.exp);
        }
        res.setHeader('Set-Cookie', buildCookieHeader(req, '', 0));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true }));
        return;
    }

    // 3. Session status endpoint
    if (urlPath === '/api/session' && req.method === 'GET') {
        const active = getActiveSession(req);
        res.writeHead(active ? 200 : 401, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ authenticated: Boolean(active) }));
        return;
    }

    // 4. Login page
    if (urlPath === '/login') {
        if (getActiveSession(req)) {
            res.writeHead(302, { Location: '/' });
            res.end();
            return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(renderLoginHtml());
        return;
    }

    // 5. Block sensitive server/system/hidden files
    const normalizedRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
    const normalizedPosix = normalizedRel.replace(/\\/g, '/').toLowerCase();
    const baseName = path.basename(normalizedRel).toLowerCase();
    if (
        normalizedRel.split(/[/\\]/).some(seg => seg.startsWith('.')) ||
        BLOCKED_FILES.has(baseName) ||
        BLOCKED_PREFIXES.some(p => normalizedPosix.startsWith(p))
    ) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    // 6. Require valid signed admin session
    const active = getActiveSession(req);
    if (!active) {
        const acceptsHtml = (req.headers.accept || '').includes('text/html') || urlPath === '/' || urlPath.endsWith('.html');
        if (acceptsHtml) {
            const nextParam = encodeURIComponent(safeNextPath(rawCleanUrl));
            res.writeHead(302, { Location: `/login?next=${nextParam}` });
            res.end();
        } else {
            res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Unauthorized');
        }
        return;
    }

    // 7. Serve static app files only after authentication succeeds
    let filePath = path.join(ROOT, normalizedRel === '' ? 'index.html' : normalizedRel);
    if (!filePath.startsWith(ROOT)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    try {
        const stats = await fs.promises.stat(filePath).catch(() => null);
        if (stats && stats.isDirectory()) {
            filePath = path.join(filePath, 'index.html');
        }
        const data = await fs.promises.readFile(filePath);
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
        });
        res.end(data);
    } catch (readErr) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
    }
};
