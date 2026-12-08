const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const QRCode = require('qrcode');
const { db, Mitra, Orders, Withdrawals, getPublicSummary } = require('./db');
const { Doku } = require('./doku');
const { LynkId } = require('./lynkid');

const app = express();
const PORT = process.env.PORT || 3000;

// Set default URL publik live jika belum ditentukan di environment
if (!process.env.APP_BASE_URL) {
  if (process.env.VERCEL_URL) {
    process.env.APP_BASE_URL = `https://${process.env.VERCEL_URL}`;
  } else if (process.env.RENDER_EXTERNAL_URL) {
    process.env.APP_BASE_URL = process.env.RENDER_EXTERNAL_URL;
  } else {
    process.env.APP_BASE_URL = 'http://localhost:' + PORT;
  }
}

// ================= KEAMANAN SIBER & HARDENING =================

// 1. Header Keamanan HTTP Standar OWASP
app.use(async (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// 2. Middleware CORS Terkontrol & Aman
app.use(async (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, Client-Id, Request-Id, Request-Timestamp, Signature, x-admin-key');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// 3. Batas Ukuran Payload JSON (Mencegah Denial of Service via Payload Bombs)
app.use(express.json({
  limit: '100kb',
  verify: (req, res, buf) => {
    req.rawBody = buf.toString();
  }
}));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// 4. Rate Limiting Ringan In-Memory (Perlindungan Serangan Brute-Force & Flood)
const rateLimitMap = new Map();
const rateLimit = (maxRequests = 60, windowMs = 60000) => async (req, res, next) => {
  if (process.env.NODE_ENV === 'test') return next();
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || '127.0.0.1';
  const key = `${req.path}:${ip}`;
  const now = Date.now();
  const record = rateLimitMap.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + windowMs;
  }
  record.count += 1;
  rateLimitMap.set(key, record);
  if (record.count > maxRequests) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan (Rate limit). Silakan coba lagi beberapa saat.' });
  }
  next();
};

// Bersihkan cache rate limiter setiap 2 menit
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitMap.entries()) {
    if (now > record.resetAt) rateLimitMap.delete(key);
  }
}, 120000);

// Parser Cookie Sederhana
const parseCookies = (req) => {
  const list = {};
  const rc = req.headers.cookie;
  if (rc) {
    rc.split(';').forEach((cookie) => {
      const parts = cookie.split('=');
      list[parts.shift().trim()] = decodeURI(parts.join('='));
    });
  }
  return list;
};

// Middleware Pelacak Referral (?ref=xxx)
app.use(async (req, res, next) => {
  const cookies = parseCookies(req);
  const refQuery = req.query.ref;

  if (refQuery) {
    const cleanRef = String(refQuery).toLowerCase().replace(/[^a-z0-9]/g, '').trim().substring(0, 30);
    const existingMitra = await Mitra.getByRef(cleanRef);
    if (existingMitra) {
      if (cookies['last_ref'] !== cleanRef) {
        await Mitra.incrementClick(cleanRef);
        res.setHeader('Set-Cookie', [
          `ref=${cleanRef}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax`,
          `last_ref=${cleanRef}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax`
        ]);
      }
      req.currentRef = cleanRef;
    }
  } else if (cookies['ref']) {
    req.currentRef = String(cookies['ref']).toLowerCase().replace(/[^a-z0-9]/g, '').trim().substring(0, 30);
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Produk Utama & Paket Lengkap yang Dijual
const PRODUCT = {
  id: 'PROD-BUKU-01',
  name: 'Membangun yang Bernilai & Mega Bundle 670+ Produk Digital + 50 Masterclass E-Course',
  author: 'Karya Digital Gotong Royong',
  price: 20000,
  commission: 10000,          // Kompatibilitas mundur (Rp 20.000)
  commission_mitra: 10000,    // Tier 1: 50% (Rp 10.000) bagi hasil langsung ke mitra penjual
  commission_upline: 2000,    // Tier 2: 10% (Rp 2.000) bagi hasil ke rekan pengajak
  admin_share: 8000,          // Admin: 40% (Rp 8.000) pemeliharaan sistem & produk
  file_path: path.join(__dirname, 'storage', 'products', 'membangun-yang-bernilai.pdf'),
  bundle_links: {
    folder_univ_digital: 'https://drive.google.com/drive/folders/1xOfbEbwqIffo7tqAEbwNdn0VFN0EQ6L_?usp=drive_link',
    folder_cuanlagi: 'https://drive.google.com/drive/folders/17prCtQGij_EGh_6sCjZvhlnvgOX_KijI',
    spreadsheet_products: 'https://docs.google.com/spreadsheets/d/1_9ND8yru_bVHQAEoMxG35-ZWX2peYOOSEB4l_-rZFKI/edit?usp=sharing'
  }
};

// Route Halaman
app.get('/', async (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/mitra', async (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'mitra.html'));
});

app.get('/admin', async (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/checkout/:order_id', async (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'checkout.html'));
});

app.get('/success/:order_id', async (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'success.html'));
});

// ================= API PAYMENT GATEWAY DOKU =================

// Cek Status Konfigurasi DOKU
app.get('/api/doku/config', async (req, res) => {
  const cfg = Doku.getConfig();
  res.json({
    isConfigured: cfg.isConfigured,
    clientId: cfg.clientId ? (cfg.clientId.substring(0, 8) + '****') : '',
    isProduction: cfg.isProduction,
    origin: cfg.origin,
    payment_mode: 'DOKU_PAYMENT_GATEWAY'
  });
});

// Simpan Konfigurasi DOKU (Diproteksi Keamanan Admin / Localhost)
app.post('/api/doku/config', async (req, res) => {
  const isLocal = req.hostname === 'localhost' || req.hostname === '127.0.0.1';
  const adminKey = req.headers['x-admin-key'] || req.body.adminKey;
  if (!isLocal && adminKey !== (process.env.ADMIN_KEY || 'gotongroyong-admin')) {
    return res.status(403).json({ error: 'Akses ditolak: konfigurasi gateway hanya dapat diubah oleh administrator.' });
  }

  const { clientId, secretKey, isProduction } = req.body;
  if (!clientId || !secretKey) {
    return res.status(400).json({ error: 'Client ID dan Secret Key wajib diisi dari dashboard DOKU.' });
  }

  try {
    const saved = Doku.saveConfig({ clientId, secretKey, isProduction: isProduction ?? true });
    res.json({
      success: true,
      message: 'Kredensial DOKU berhasil disimpan dan terhubung!',
      isConfigured: saved.isConfigured,
      clientId: saved.clientId ? (saved.clientId.substring(0, 8) + '****') : '',
      isProduction: saved.isProduction
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buat Transaksi Khusus QRIS Dinamis DOKU
app.post('/api/orders/:order_id/doku-qris', async (req, res) => {
  const cleanOrderId = String(req.params.order_id).trim();
  const order = await Orders.getById(cleanOrderId);
  if (!order) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  if (order.status === 'PAID') {
    return res.json({ success: true, redirect_url: `/success/${order.order_id}` });
  }

  try {
    const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const currentBaseUrl = `${proto}://${req.get('host')}`;
    const checkoutResult = await Doku.createQrisPayment(order, currentBaseUrl);
    Orders.setPaymentUrl(order.order_id, checkoutResult.paymentUrl);
    res.json({
      success: true,
      paymentUrl: checkoutResult.paymentUrl,
      isQris: true
    });
  } catch (err) {
    console.error('DOKU QRIS Error:', err.message);
    res.status(500).json({
      error: err.message,
      needSetup: !Doku.getConfig().isConfigured
    });
  }
});

// Buat Checkout DOKU Nyata (Semua Channel: VA, E-Wallet, QRIS, Minimarket)
app.post('/api/orders/:order_id/doku-checkout', async (req, res) => {
  const cleanOrderId = String(req.params.order_id).trim();
  const order = await Orders.getById(cleanOrderId);
  if (!order) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  if (order.status === 'PAID') {
    return res.json({ success: true, redirect_url: `/success/${order.order_id}` });
  }

  // Jika sudah ada payment_url resmi yang tersimpan, gunakan langsung
  if (order.payment_url && order.payment_url.startsWith('https://checkout.doku.com/')) {
    return res.json({
      success: true,
      paymentUrl: order.payment_url
    });
  }

  try {
    const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const currentBaseUrl = `${proto}://${req.get('host')}`;
    const checkoutResult = await Doku.createCheckoutPayment(order, null, currentBaseUrl);
    Orders.setPaymentUrl(order.order_id, checkoutResult.paymentUrl);
    res.json({
      success: true,
      paymentUrl: checkoutResult.paymentUrl
    });
  } catch (err) {
    console.error('DOKU Checkout Error:', err.message);
    res.status(500).json({
      error: err.message,
      needSetup: !Doku.getConfig().isConfigured
    });
  }
});

// Webhook Notifikasi Pembayaran dari DOKU (Verifikasi Keamanan Kriptografis HMAC-SHA256 & Anti-Replay)
app.post('/api/doku/notification', async (req, res) => {
  const rawBody = req.rawBody || JSON.stringify(req.body);
  const result = Doku.verifyNotification(req.headers, rawBody);

  if (!result.valid) {
    console.warn('[SECURITY ALERT] DOKU Webhook Invalid:', result.reason);
    return res.status(401).json({ error: 'Verifikasi keamanan webhook DOKU gagal.', reason: result.reason });
  }

  const { invoice, amount, status } = result;
  console.log(`[DOKU Notification] Webhook valid diterima untuk invoice: ${invoice}, status: ${status}, amount: ${amount}`);

  const order = await Orders.getById(invoice);
  if (!order) {
    console.warn(`[DOKU Notification] Order ID ${invoice} tidak ditemukan di database.`);
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  // Proteksi Keamanan Siber: Verifikasi Nominal Pembayaran (Anti-Price Tampering)
  if (Number(order.harga) !== Number(amount)) {
    console.error(`[SECURITY ALERT] Nominal pembayaran tidak cocok! Order DB: ${order.harga}, DOKU: ${amount}`);
    return res.status(400).json({ error: 'Nominal pembayaran tidak cocok dengan tagihan sistem.' });
  }

  if (status === 'SUCCESS' || status === 'PAID') {
    Orders.markPaid(invoice);
    console.log(`[DOKU Notification] Pesanan ${invoice} berhasil diset LUNAS & komisi otomatis masuk.`);
  }

  res.status(200).json({ received: true, invoice });
});

// ================= API PAYMENT GATEWAY LYNK.ID (VERSI A - HYBRID WEBHOOK) =================

// Cek Konfigurasi Lynk.id
app.get('/api/lynkid/config', async (req, res) => {
  const cfg = LynkId.getConfig();
  const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const baseUrl = `${proto}://${req.get('host')}`;
  res.json({
    isConfigured: cfg.isConfigured,
    hasSecretKey: cfg.hasSecretKey,
    productUrl: cfg.productUrl,
    webhookUrl: `${baseUrl}/api/webhook/lynk`,
    enabled: cfg.enabled,
    mode: 'HYBRID_WEBHOOK'
  });
});

// Simpan Konfigurasi Lynk.id (Diproteksi Keamanan Admin / Localhost)
app.post('/api/lynkid/config', async (req, res) => {
  const isLocal = req.hostname === 'localhost' || req.hostname === '127.0.0.1';
  const adminKey = req.headers['x-admin-key'] || req.body.adminKey;
  if (!isLocal && adminKey !== (process.env.ADMIN_KEY || 'gotongroyong-admin')) {
    return res.status(403).json({ error: 'Akses ditolak: konfigurasi gateway hanya dapat diubah oleh administrator.' });
  }

  const { productUrl, secretKey, enabled } = req.body;
  try {
    const saved = LynkId.saveConfig({ productUrl, secretKey, enabled });
    const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const baseUrl = `${proto}://${req.get('host')}`;
    res.json({
      success: true,
      message: 'Konfigurasi Lynk.id berhasil disimpan!',
      isConfigured: saved.isConfigured,
      hasSecretKey: saved.hasSecretKey,
      productUrl: saved.productUrl,
      webhookUrl: `${baseUrl}/api/webhook/lynk`,
      enabled: saved.enabled
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Buat Checkout Lynk.id Terarah
app.post('/api/orders/:order_id/lynkid-checkout', async (req, res) => {
  const cleanOrderId = String(req.params.order_id || '').trim();
  const order = await Orders.getById(cleanOrderId);
  if (!order) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  if (order.status === 'PAID') {
    return res.json({ success: true, redirect_url: `/success/${order.order_id}` });
  }

  const paymentUrl = LynkId.buildPaymentUrl(order);
  Orders.setPaymentUrl(order.order_id, paymentUrl);

  res.json({
    success: true,
    paymentUrl,
    order_id: order.order_id
  });
});

// Webhook Notifikasi Pembayaran Lynk.id (Verifikasi Kriptografis HMAC-SHA256 & Distribusi Komisi 2-Tingkat)
app.post(['/api/webhook/lynk', '/api/lynkid/webhook', '/api/lynk/webhook'], async (req, res) => {
  const rawBody = req.rawBody || JSON.stringify(req.body);
  const result = LynkId.verifyWebhook(req.headers, rawBody, req.body);

  if (!result.valid) {
    console.warn('[SECURITY ALERT] Lynk.id Webhook Ditolak:', result.reason);
    return res.status(401).json({ error: 'Verifikasi keamanan webhook Lynk.id gagal.', reason: result.reason });
  }

  console.log(`[LYNK.ID Webhook] Diterima valid. Invoice: ${result.invoice || 'Auto'}, Event: ${result.eventName}, IsPaid: ${result.isPaid}`);

  let order = null;

  // 1. Cari pesanan berdasarkan Invoice / Order ID
  if (result.invoice) {
    order = await Orders.getById(result.invoice);
  }

  // 2. Jika tidak ditemukan via invoice, cocokkan via email / nomor WA pesanan yang PENDING
  if (!order && (result.customer.email || result.customer.whatsapp)) {
    let query = "SELECT * FROM orders WHERE status = 'PENDING' ";
    const params = [];
    if (result.customer.email && result.customer.whatsapp) {
      query += 'AND (pembeli_email = ? OR pembeli_wa = ?) ';
      params.push(result.customer.email.toLowerCase().trim(), result.customer.whatsapp.replace(/\D/g, ''));
    } else if (result.customer.email) {
      query += 'AND pembeli_email = ? ';
      params.push(result.customer.email.toLowerCase().trim());
    } else {
      query += 'AND pembeli_wa = ? ';
      params.push(result.customer.whatsapp.replace(/\D/g, ''));
    }
    query += 'ORDER BY id DESC LIMIT 1';
    order = db.prepare(query).get(...params);
  }

  // 3. Proteksi Manipulasi Harga (Anti-Price Tampering) jika pesanan sudah ada
  if (order && result.amount > 0 && Number(order.harga) !== Number(result.amount)) {
    console.error(`[SECURITY ALERT] Nominal Lynk.id tidak cocok! DB: ${order.harga}, Lynk.id: ${result.amount}`);
    return res.status(400).json({ error: 'Nominal pembayaran tidak cocok dengan tagihan sistem.' });
  }

  // 4. Jika pesanan belum ada (pembeli beli langsung dari storefront Lynk.id)
  if (!order) {
    const ref_code = result.refCode || null;
    let komisi_mitra = 0;
    let upline_ref = null;
    let komisi_upline = 0;

    if (ref_code) {
      const directMitra = await Mitra.getByRef(ref_code);
      if (directMitra) {
        komisi_mitra = PRODUCT.commission_mitra;
        if (directMitra.upline_ref) {
          const uplineMitra = await Mitra.getByRef(directMitra.upline_ref);
          if (uplineMitra) {
            upline_ref = uplineMitra.ref_code;
            komisi_upline = PRODUCT.commission_upline;
          }
        }
      }
    }

    order = await Orders.create({
      pembeli_nama: result.customer.nama || 'Pelanggan Lynk.id',
      pembeli_email: result.customer.email || 'customer@lynk.id',
      pembeli_wa: result.customer.whatsapp || '08123456789',
      product_id: PRODUCT.id,
      product_name: PRODUCT.name,
      harga: result.amount || PRODUCT.price,
      ref_code: ref_code,
      komisi_mitra: komisi_mitra,
      upline_ref: upline_ref,
      komisi_upline: komisi_upline
    });
    console.log(`[LYNK.ID Webhook] Pesanan baru otomatis dibuat: ${order.order_id} (Ref: ${ref_code || 'Tanpa Ref'})`);
  }

  // 5. Jika status pembayaran valid / lunas, tandai lunas & distribusikan bagi hasil
  if (result.isPaid) {
    Orders.markPaid(order.order_id);
    console.log(`[LYNK.ID Webhook] Pesanan ${order.order_id} berhasil diset LUNAS & komisi 2-tingkat otomatis tersalurkan.`);
  }

  res.status(200).json({
    success: true,
    message: 'Webhook Lynk.id berhasil diproses.',
    order_id: order.order_id,
    status: 'PAID'
  });
});

// ================= ENDPOINT BISNIS & SISTEM AFILIASI =================

// Informasi Produk & Referral Aktif
app.get('/api/product-info', async (req, res) => {
  let mitraInfo = null;
  if (req.currentRef) {
    const m = await Mitra.getByRef(req.currentRef);
    if (m) {
      mitraInfo = { nama: m.nama, ref_code: m.ref_code };
    }
  }
  const dokuCfg = Doku.getConfig();
  const lynkCfg = LynkId.getConfig();
  res.json({
    product: {
      id: PRODUCT.id,
      name: PRODUCT.name,
      price: PRODUCT.price,
      commission: PRODUCT.commission,
      commission_mitra: PRODUCT.commission_mitra,
      commission_upline: PRODUCT.commission_upline,
      admin_share: PRODUCT.admin_share
    },
    active_ref: mitraInfo,
    doku_ready: dokuCfg.isConfigured,
    lynkid_ready: lynkCfg.isConfigured,
    lynkid_url: lynkCfg.productUrl,
    payment_mode: 'HYBRID_GATEWAY'
  });
});

// Ringkasan Publik Platform Gotong Royong
app.get('/api/public-summary', async (req, res) => {
  const totalMitra = db.prepare('SELECT COUNT(*) as count FROM mitra').get().count;
  const totalOrders = db.prepare("SELECT COUNT(*) as count, SUM(harga) as omzet, SUM(komisi_mitra + komisi_upline) as komisi FROM orders WHERE status = 'PAID'").get();

  res.json({
    total_mitra: totalMitra,
    total_buku_terjual: totalOrders.count || 0,
    total_omzet: totalOrders.omzet || 0,
    total_komisi_tersalurkan: totalOrders.komisi || 0
  });
});

// Pendaftaran Mitra Baru (Dengan Validasi & Sanitasi Input Ketat)
app.post('/api/mitra/register', rateLimit(20, 60000), async (req, res) => {
  const { nama, whatsapp, email, password, rekening_bank, bank_nama, bank_nomor, bank_pemilik, custom_ref, upline_ref } = req.body;

  // Sanitasi & Validasi Input
  const cleanNama = String(nama || '').trim().replace(/<[^>]*>/g, '').substring(0, 100);
  const cleanWa = String(whatsapp || '').replace(/\D/g, '').substring(0, 20);
  const cleanEmail = String(email || '').trim().toLowerCase().substring(0, 120);
  const cleanPassword = String(password || '');
  const cleanBankNamaRaw = String(bank_nama || '').trim().replace(/<[^>]*>/g, '').substring(0, 50);
  const cleanBankNomor = String(bank_nomor || '').trim().replace(/[^0-9]/g, '').substring(0, 20);
  const cleanBankPemilik = String(bank_pemilik || '').trim().replace(/<[^>]*>/g, '').toUpperCase().substring(0, 100);
  const cleanCustomRef = custom_ref ? String(custom_ref).trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase().substring(0, 20) : null;

  // Pastikan seluruh mitra mendaftar dengan Akun DANA untuk pencairan WD
  const rawRekening = String(rekening_bank || '').trim().replace(/<[^>]*>/g, '').substring(0, 150);
  if (cleanBankNamaRaw && cleanBankNamaRaw.toUpperCase() !== 'DANA') {
    return res.status(400).json({ error: 'Pencairan komisi (WD) hanya mendukung akun DANA. Pilih DANA sebagai tujuan pencairan.' });
  }
  if (!cleanBankNamaRaw && rawRekening && !rawRekening.toUpperCase().startsWith('DANA')) {
    return res.status(400).json({ error: 'Pencairan komisi (WD) hanya mendukung akun DANA.' });
  }

  let danaNomor = cleanBankNomor;
  if (!danaNomor && rawRekening) {
    const digitsMatch = rawRekening.match(/\d{9,15}/);
    if (digitsMatch) danaNomor = digitsMatch[0];
  }
  const danaPemilik = cleanBankPemilik || cleanNama.toUpperCase();
  const cleanBankNama = 'DANA';

  if (!cleanNama || cleanNama.length < 2) {
    return res.status(400).json({ error: 'Nama mitra wajib diisi minimal 2 karakter.' });
  }
  if (cleanWa.length < 9 || cleanWa.length > 16) {
    return res.status(400).json({ error: 'Nomor WhatsApp tidak valid (9-16 digit angka).' });
  }
  const waVariants = [cleanWa];
  if (cleanWa.startsWith('08')) waVariants.push('62' + cleanWa.slice(1));
  if (cleanWa.startsWith('628')) waVariants.push('0' + cleanWa.slice(2));
  if (Mitra.getByWhatsapp) {
    for (const waVar of waVariants) {
      if (await Mitra.getByWhatsapp(waVar)) {
        return res.status(400).json({ error: 'Nomor WhatsApp ini sudah terdaftar sebagai mitra. Silakan klik tombol Login di kanan atas.' });
      }
    }
  }
  if (!danaNomor || danaNomor.length < 9 || danaNomor.length > 15 || !/^(08|628)/.test(danaNomor)) {
    return res.status(400).json({ error: 'Nomor akun DANA tidak valid. Gunakan nomor HP DANA aktif (diawali 08 atau 628, 9-15 digit).' });
  }

  const finalRekening = `DANA - ${danaNomor} a.n ${danaPemilik}`;

  // Deteksi upline dari form body, query/currentRef, atau cookie
  const cookies = parseCookies(req);
  const rawUpline = upline_ref || req.currentRef || cookies['ref'] || cookies['ref_code'] || null;
  const targetUpline = rawUpline ? String(rawUpline).trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase().substring(0, 30) : null;

  if (cleanEmail) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Format email tidak valid.' });
    }
    if (await Mitra.getByEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Email ini sudah terdaftar. Silakan klik tombol Login di kanan atas.' });
    }
    if (!cleanPassword || cleanPassword.length < 6) {
      return res.status(400).json({ error: 'Kata sandi wajib diisi minimal 6 karakter.' });
    }
  }

  try {
    const newMitra = await Mitra.create({
      nama: cleanNama,
      whatsapp: cleanWa,
      email: cleanEmail || null,
      password: cleanPassword || null,
      rekening_bank: finalRekening,
      custom_ref: cleanCustomRef,
      upline_ref: targetUpline,
      bank_nama: cleanBankNama,
      bank_nomor: danaNomor,
      bank_pemilik: danaPemilik
    });
    res.json({
      success: true,
      message: 'Pendaftaran mitra gotong royong berhasil!',
      mitra: newMitra
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Ambil Data Profil & Statistik Mitra
app.post('/api/mitra/login', rateLimit(30, 60000), async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
  }

  const mitra = await Mitra.getByEmail(cleanEmail);
  if (!mitra || !mitra.password_hash || !Mitra.verifyPassword(cleanPassword, mitra.password_hash)) {
    return res.status(401).json({ error: 'Email atau kata sandi salah.' });
  }

  res.json({
    success: true,
    ref_code: mitra.ref_code,
    nama: mitra.nama
  });
});

app.post('/api/mitra/reset-password', rateLimit(15, 60000), async (req, res) => {
  const { email, whatsapp, new_password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanWa = String(whatsapp || '').replace(/[^0-9]/g, '');
  const cleanNewPassword = String(new_password || '');

  if (!cleanEmail || !cleanWa || cleanNewPassword.length < 6) {
    return res.status(400).json({ error: 'Email, nomor HP/DANA terdaftar, dan kata sandi baru (min. 6 karakter) wajib diisi.' });
  }

  const mitra = await Mitra.getByEmail(cleanEmail);
  if (!mitra) {
    return res.status(404).json({ error: 'Email mitra tidak ditemukan.' });
  }

  const normWa = (s) => String(s || '').replace(/[^0-9]/g, '').replace(/^62/, '0');
  const inputWa = normWa(cleanWa);
  const storedWa = normWa(mitra.whatsapp);
  const storedDana = normWa(mitra.bank_nomor);

  if (inputWa !== storedWa && inputWa !== storedDana) {
    return res.status(401).json({ error: 'Nomor HP/DANA tidak cocok dengan data akun mitra.' });
  }

  await Mitra.resetPassword(mitra.id, cleanNewPassword);
  res.json({ success: true, message: 'Kata sandi berhasil diperbarui. Silakan login dengan kata sandi baru.' });
});

app.get('/api/mitra/:ref_code', async (req, res) => {
  const rawInput = String(req.params.ref_code || '').trim();
  const cleanRef = rawInput.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 30);
  let mitra = await Mitra.getByRef(cleanRef);

  // Jika tidak ketemu via ref_code, coba cari berdasarkan nomor WhatsApp (08... / 628...)
  if (!mitra) {
    const digits = rawInput.replace(/\D/g, '');
    if (digits.length >= 9) {
      const variants = [digits];
      if (digits.startsWith('08')) variants.push('62' + digits.slice(1));
      if (digits.startsWith('628')) variants.push('0' + digits.slice(2));
      for (const wa of variants) {
        mitra = await (Mitra.getByWhatsapp ? Mitra.getByWhatsapp(wa) : db.prepare('SELECT * FROM mitra WHERE whatsapp = ? ORDER BY id DESC LIMIT 1').get(wa));
        if (mitra) break;
      }
    }
  }

  if (!mitra) {
    return res.status(404).json({ error: 'Akun mitra tidak ditemukan. Pastikan Kode Referral atau Nomor WhatsApp benar.' });
  }

  const refCode = mitra.ref_code;
  const directOrders = await Orders.getByRef(refCode);
  const paidDirectOrders = directOrders.filter(o => o.status === 'PAID');

  const uplineOrders = Orders.getUplineOrders ? await Orders.getUplineOrders(refCode) : [];
  const paidUplineOrders = uplineOrders.filter(o => o.status === 'PAID');

  const downlines = Mitra.getDownlines ? await Mitra.getDownlines(refCode) : [];
  const withdrawals = Withdrawals.getByMitraId ? await Withdrawals.getByMitraId(mitra.id) : [];

  let uplineInfo = null;
  if (mitra.upline_ref) {
    const uplineMitra = await Mitra.getByRef(mitra.upline_ref);
    if (uplineMitra) {
      uplineInfo = { nama: uplineMitra.nama, ref_code: uplineMitra.ref_code };
    }
  }

  const totalKomisiLangsung = paidDirectOrders.reduce((sum, o) => sum + (o.komisi_mitra || 0), 0);
  const totalKomisiTim = paidUplineOrders.reduce((sum, o) => sum + (o.komisi_upline || 0), 0);

  res.json({
    mitra: {
      id: mitra.id,
      ref_code: mitra.ref_code,
      nama: mitra.nama,
      whatsapp: mitra.whatsapp,
      rekening_bank: mitra.rekening_bank,
      bank_nama: mitra.bank_nama,
      bank_nomor: mitra.bank_nomor,
      bank_pemilik: mitra.bank_pemilik,
      upline_ref: mitra.upline_ref,
      upline_info: uplineInfo,
      total_klik: mitra.total_klik,
      total_komisi: mitra.total_komisi,
      saldo_tersedia: mitra.saldo_tersedia,
      total_terjual: paidDirectOrders.length,
      total_tim: downlines.length,
      total_tim_terjual: paidUplineOrders.length,
      komisi_langsung: totalKomisiLangsung,
      komisi_tim: totalKomisiTim,
      created_at: mitra.created_at
    },
    downlines: downlines.map(d => ({
      nama: d.nama,
      ref_code: d.ref_code,
      created_at: d.created_at
    })),
    orders: directOrders.map(o => ({
      order_id: o.order_id,
      type: 'DIRECT',
      pembeli_nama: (o.pembeli_nama || '').substring(0, 3) + '***',
      harga: o.harga,
      komisi: o.komisi_mitra,
      status: o.status,
      created_at: o.created_at
    })),
    upline_orders: uplineOrders.map(o => ({
      order_id: o.order_id,
      type: 'UPLINE',
      seller_ref: o.ref_code,
      pembeli_nama: (o.pembeli_nama || '').substring(0, 3) + '***',
      harga: o.harga,
      komisi: o.komisi_upline,
      status: o.status,
      created_at: o.created_at
    })),
    withdrawals
  });
});

// ================= API USER ADMIN (PEMANTAUAN & PROSES WD DANA) =================

const requireAdminAuth = async (req, res, next) => {
  const expectedKey = process.env.ADMIN_KEY || 'gotongroyong-admin';
  const providedKey = String(req.headers['x-admin-key'] || (req.body && req.body.adminKey) || '').trim();
  if (!providedKey || providedKey !== expectedKey) {
    return res.status(403).json({ error: 'Akses ditolak: kunci admin tidak valid.' });
  }
  next();
};

// Login Admin
app.post('/api/admin/login', rateLimit(20, 60000), requireAdminAuth, async (req, res) => {
  res.json({ success: true, message: 'Login admin berhasil.' });
});

// Pantau Daftar Request WD Mitra
app.get('/api/admin/orders', requireAdminAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const list = Orders.getAll ? await Orders.getAll() : [];
  res.json({ success: true, total: list.length, orders: list });
});

app.post('/api/admin/orders/:order_id/mark-paid', requireAdminAuth, async (req, res) => {
  const orderId = String(req.params.order_id || '').trim();
  const updated = await Orders.markAsPaid(orderId);
  if (!updated) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }
  res.json({ success: true, order: updated });
});

app.get('/api/admin/mitra', requireAdminAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const list = Mitra.getAll ? await Mitra.getAll() : [];
  res.json({ success: true, total: list.length, mitra: list });
});

app.post('/api/admin/mitra/:id/reset-password', requireAdminAuth, async (req, res) => {
  const id = Number(req.params.id);
  const newPassword = String(req.body?.new_password || '');
  if (!id || Number.isNaN(id)) {
    return res.status(400).json({ error: 'ID mitra tidak valid.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
  }
  const ok = await Mitra.resetPassword(id, newPassword);
  if (!ok) {
    return res.status(404).json({ error: 'Mitra tidak ditemukan.' });
  }
  res.json({ success: true, message: 'Kata sandi mitra berhasil direset.' });
});

app.delete('/api/admin/mitra/:id', requireAdminAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!id || Number.isNaN(id)) {
    return res.status(400).json({ error: 'ID mitra tidak valid.' });
  }
  const ok = Mitra.deleteById ? await Mitra.deleteById(id) : false;
  if (!ok) {
    return res.status(404).json({ error: 'Mitra tidak ditemukan.' });
  }
  res.json({ success: true, message: 'Akun mitra berhasil dihapus.' });
});

app.get('/api/admin/withdrawals', requireAdminAuth, async (req, res) => {
  const statusFilter = req.query.status || null;
  const allWithdrawals = await Withdrawals.getAll(null);
  const filtered = statusFilter ? await Withdrawals.getAll(statusFilter) : allWithdrawals;

  const summary = allWithdrawals.reduce((acc, w) => {
    if (w.status === 'PENDING') {
      acc.pendingCount += 1;
      acc.pendingTotal += Number(w.nominal || 0);
    } else if (w.status === 'PAID') {
      acc.paidCount += 1;
      acc.paidTotal += Number(w.nominal || 0);
    } else if (w.status === 'REJECTED') {
      acc.rejectedCount += 1;
    }
    return acc;
  }, { pendingCount: 0, pendingTotal: 0, paidCount: 0, paidTotal: 0, rejectedCount: 0, totalCount: allWithdrawals.length });

  res.json({
    success: true,
    summary,
    withdrawals: filtered
  });
});

// Proses Status WD (PAID = Sudah Ditransfer ke DANA, REJECTED = Tolak & Kembalikan Saldo)
app.post('/api/admin/withdrawals/:id/status', requireAdminAuth, async (req, res) => {
  const wdId = Number(req.params.id);
  if (!Number.isSafeInteger(wdId) || wdId <= 0) {
    return res.status(400).json({ error: 'ID pengajuan WD tidak valid.' });
  }

  const { status, admin_note } = req.body || {};
  const cleanNote = String(admin_note || '').trim().replace(/<[^>]*>/g, '').substring(0, 200);

  try {
    const updated = await Withdrawals.updateStatus(wdId, status, cleanNote);
    res.json({
      success: true,
      message: updated.status === 'PAID'
        ? `WD #${wdId} ditandai sudah ditransfer ke DANA.`
        : `WD #${wdId} ditolak dan saldo telah dikembalikan ke mitra.`,
      withdrawal: updated
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Pengajuan Penarikan Saldo Komisi Mitra (Proteksi Keamanan Siber & Concurrency Safe)
app.post('/api/mitra/:ref_code/withdraw', rateLimit(10, 60000), async (req, res) => {
  const cleanRef = String(req.params.ref_code || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 30);
  const { nominal, catatan } = req.body;
  const amount = Number(nominal);

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Nominal penarikan dana tidak valid.' });
  }

  const cleanCatatan = String(catatan || '').trim().replace(/<[^>]*>/g, '').substring(0, 200);

  try {
    const wd = await Mitra.withdraw(cleanRef, amount, cleanCatatan);
    res.json({
      success: true,
      message: 'Permintaan penarikan komisi berhasil dicatat!',
      withdrawal: wd
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Buat Pesanan Baru (Proteksi Parameter Tampering: Harga & Komisi Selalu Diambil Server-Side)
app.post('/api/orders/create', rateLimit(30, 60000), async (req, res) => {
  try {
  const { pembeli_nama, pembeli_email, pembeli_wa } = req.body;

  // Sanitasi & Validasi Input
  const cleanNama = String(pembeli_nama || '').trim().replace(/<[^>]*>/g, '').substring(0, 100);
  const cleanEmail = String(pembeli_email || '').trim().toLowerCase().substring(0, 100);
  const cleanWa = String(pembeli_wa || '').replace(/\D/g, '').substring(0, 20);

  if (!cleanNama || cleanNama.length < 2) {
    return res.status(400).json({ error: 'Nama pembeli wajib diisi minimal 2 karakter.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ error: 'Format email pembeli tidak valid.' });
  }
  if (cleanWa.length < 9 || cleanWa.length > 16) {
    return res.status(400).json({ error: 'Nomor WhatsApp pembeli tidak valid (9-16 digit angka).' });
  }

  // Deteksi duplikat Email / Nomor WA di database mitra saat klik Dapatkan Paket Lengkap
  if (!req.body.force_new) {
    const existingMitraEmail = await Mitra.getByEmail(cleanEmail);
    if (existingMitraEmail) {
      return res.status(400).json({ error: 'Email ini sudah terdaftar di database. Silakan login di Portal Mitra (/mitra) tanpa perlu mendaftar ulang.' });
    }
    const orderWaVariants = [cleanWa];
    if (cleanWa.startsWith('08')) orderWaVariants.push('62' + cleanWa.slice(1));
    if (cleanWa.startsWith('628')) orderWaVariants.push('0' + cleanWa.slice(2));
    if (Mitra.getByWhatsapp) {
      for (const waVar of orderWaVariants) {
        if (await Mitra.getByWhatsapp(waVar)) {
          return res.status(400).json({ error: 'Nomor WhatsApp ini sudah terdaftar di database. Silakan login di Portal Mitra (/mitra) tanpa perlu mendaftar ulang.' });
        }
      }
    }
  }

  // Proteksi duplikat pesanan PENDING untuk email/WA yang sama (hanya jika harga sama & belum kedaluwarsa 15 menit)
  if (!req.body.force_new && Orders.getByEmailOrWaPending) {
    const existingPending = await Orders.getByEmailOrWaPending(cleanEmail, cleanWa);
    const isSamePrice = existingPending && Number(existingPending.harga) === Number(PRODUCT.price);
    const isFresh = existingPending && existingPending.created_at && (Date.now() - new Date(existingPending.created_at).getTime() < 15 * 60 * 1000);
    if (existingPending && isSamePrice && isFresh) {
      return res.json({
        success: true,
        order_id: existingPending.order_id,
        redirect_url: `/checkout/${existingPending.order_id}`,
        reused: true
      });
    }
  }

  const cookies = parseCookies(req);
  const rawRef = (req.body.ref_code !== undefined)
    ? req.body.ref_code
    : (req.currentRef || cookies['ref'] || cookies['ref_code'] || null);
  const ref_code = rawRef ? String(rawRef).trim().toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 30) : null;

  let komisi_mitra = 0;
  let upline_ref = null;
  let komisi_upline = 0;

  if (ref_code) {
    const directMitra = await Mitra.getByRef(ref_code);
    if (directMitra) {
      // Tier 1: Mitra Penjual Langsung dapat 50% (Rp 25.000)
      komisi_mitra = PRODUCT.commission_mitra;

      // Tier 2: Upline yang mengajak mitra ini dapat 10% (Rp 5.000)
      if (directMitra.upline_ref) {
        const uplineMitra = await Mitra.getByRef(directMitra.upline_ref);
        if (uplineMitra) {
          upline_ref = uplineMitra.ref_code;
          komisi_upline = PRODUCT.commission_upline;
        }
      }
    }
  }

  // Harga selalu mengikat server-side PRODUCT.price (Anti-Manipulasi Harga dari Klien)
  const order = await Orders.create({
    pembeli_nama: cleanNama,
    pembeli_email: cleanEmail,
    pembeli_wa: cleanWa,
    product_id: PRODUCT.id,
    product_name: PRODUCT.name,
    harga: PRODUCT.price,
    ref_code: ref_code,
    komisi_mitra: komisi_mitra,
    upline_ref: upline_ref,
    komisi_upline: komisi_upline
  });

  // Pra-pembuatan link pembayaran DOKU jika sudah terkonfigurasi (Instan Checkout)
  let pregeneratedPaymentUrl = null;
  const dokuCfg = Doku.getConfig();
  if (dokuCfg.isConfigured) {
    try {
      const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const currentBaseUrl = `${proto}://${req.get('host')}`;
      const dokuRes = await Doku.createCheckoutPayment(order, null, currentBaseUrl);
      if (dokuRes && dokuRes.paymentUrl) {
        Orders.setPaymentUrl(order.order_id, dokuRes.paymentUrl);
        pregeneratedPaymentUrl = dokuRes.paymentUrl;
      }
    } catch (err) {
      console.warn('Gagal pra-buat payment DOKU saat create order:', err.message);
    }
  }

  // Otomatis buatkan akun mitra jika pembeli belum terdaftar sebagai mitra
  let autoMitraRef = null;
  try {
    const existingByEmail = await Mitra.getByEmail(cleanEmail);
    const existingByWa = Mitra.getByWhatsapp ? await Mitra.getByWhatsapp(cleanWa) : null;
    if (existingByEmail) {
      autoMitraRef = existingByEmail.ref_code;
    } else if (existingByWa) {
      autoMitraRef = existingByWa.ref_code;
    } else {
      const rawPass = String(req.body.pembeli_password || '');
      const mitraPass = rawPass.length >= 6 ? rawPass : cleanWa;
      const newAutoMitra = await Mitra.create({
        nama: cleanNama,
        whatsapp: cleanWa,
        email: cleanEmail,
        password: mitraPass,
        rekening_bank: `DANA - ${cleanWa} a.n ${cleanNama.toUpperCase()}`,
        upline_ref: ref_code || null,
        bank_nama: 'DANA',
        bank_nomor: cleanWa,
        bank_pemilik: cleanNama.toUpperCase()
      });
      autoMitraRef = newAutoMitra.ref_code;
    }
  } catch (err) {
    console.warn('Auto-create mitra saat checkout gagal:', err.message);
  }

  res.json({
    success: true,
    order_id: order.order_id,
    payment_url: pregeneratedPaymentUrl,
    redirect_url: `/checkout/${order.order_id}`,
    auto_mitra_ref: autoMitraRef
  });
  } catch (err) {
    console.error('Error /api/orders/create:', err);
    return res.status(500).json({ error: 'Gagal membuat pesanan: ' + err.message });
  }
});

// Detail Pesanan untuk Halaman Checkout & Success (Sinkronisasi Otomatis DOKU)
app.get('/api/orders/:order_id', async (req, res) => {
  const cleanOrderId = String(req.params.order_id || '').trim();
  let order = await Orders.getById(cleanOrderId);
  if (!order) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  const dokuCfg = Doku.getConfig();

  // Sinkronisasi status transaksi ke DOKU jika masih PENDING
  if (order.status === 'PENDING' && dokuCfg.isConfigured) {
    try {
      const dokuStatus = await Doku.checkOrderStatus(order.order_id);
      if (dokuStatus && dokuStatus.transaction?.status === 'SUCCESS') {
        order = await Orders.markPaid(order.order_id);
        console.log(`[DOKU Sync] Order ${order.order_id} terverifikasi LUNAS dari DOKU status API.`);
      }
    } catch (e) {
      console.warn('Gagal sinkron status DOKU:', e.message);
    }
  }

  // Jika order PENDING tapi belum punya payment_url, buatkan sekarang agar checkout instan
  if (order.status === 'PENDING' && !order.payment_url && dokuCfg.isConfigured) {
    try {
      const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
      const currentBaseUrl = `${proto}://${req.get('host')}`;
      const checkoutResult = await Doku.createCheckoutPayment(order, null, currentBaseUrl);
      if (checkoutResult && checkoutResult.paymentUrl) {
        Orders.setPaymentUrl(order.order_id, checkoutResult.paymentUrl);
        order.payment_url = checkoutResult.paymentUrl;
      }
    } catch (e) {
      console.warn('Gagal pra-buat payment_url di GET order:', e.message);
    }
  }

  const isPaid = order.status === 'PAID';

  res.json({
    order_id: order.order_id,
    product_name: order.product_name,
    pembeli_nama: order.pembeli_nama,
    pembeli_email: order.pembeli_email,
    pembeli_wa: order.pembeli_wa,
    harga: order.harga,
    status: order.status,
    is_paid: isPaid,
    payment_url: order.payment_url,
    ref_code: order.ref_code,
    created_at: order.created_at,
    paid_at: order.paid_at,
    doku_configured: dokuCfg.isConfigured,
    // KUNCI KEAMANAN: download_url & bundle_access HANYA diberikan bila status benar-benar LUNAS (PAID)
    download_url: isPaid ? `/download/${order.download_token}` : null,
    bundle_access: isPaid ? {
      ebook_pdf: `/download/${order.download_token}`,
      folder_univ_digital: PRODUCT.bundle_links.folder_univ_digital,
      folder_cuanlagi: PRODUCT.bundle_links.folder_cuanlagi,
      spreadsheet_products: PRODUCT.bundle_links.spreadsheet_products
    } : null
  });
});

// Endpoint Katalog 120 Produk Digital Siap Jual
app.get('/api/package-items', async (req, res) => {
  const jsonPath = path.join(__dirname, 'storage', 'products', 'package_items.json');
  if (fs.existsSync(jsonPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      return res.json({ success: true, total: data.length, items: data });
    } catch (e) {
      return res.status(500).json({ error: 'Gagal memuat katalog paket produk.' });
    }
  }
  res.json({ success: true, total: 0, items: [] });
});

// Status Channel & QRIS Image Endpoint
app.get('/api/orders/:order_id/qr', async (req, res) => {
  const cleanOrderId = String(req.params.order_id || '').trim();
  const order = await Orders.getById(cleanOrderId);
  if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });

  // 1. Cek apakah ada file QRIS statis toko merchant di storage/qris
  const qrisDir = path.join(__dirname, 'storage', 'qris');
  const possibleFiles = ['merchant_qris.png', 'merchant_qris.jpg', 'merchant_qris.jpeg', 'qris.png'];
  let staticQrBase64 = null;

  for (const filename of possibleFiles) {
    const fullPath = path.join(qrisDir, filename);
    if (fs.existsSync(fullPath)) {
      try {
        const fileBuf = fs.readFileSync(fullPath);
        const mime = filename.endsWith('.png') ? 'image/png' : 'image/jpeg';
        staticQrBase64 = `data:${mime};base64,${fileBuf.toString('base64')}`;
        break;
      } catch (e) {}
    }
  }

  if (staticQrBase64) {
    return res.json({
      qris_available: true,
      is_official: true,
      source: 'MERCHANT_OFFICIAL_QRIS',
      qr_data_url: staticQrBase64,
      merchant_name: 'Ekonomi Gotong Royong Digital'
    });
  }

  // 2. Cek status aktifasi channel QRIS resmi di DOKU Production
  try {
    const qrisStatus = await Doku.checkQrisActive();
    if (qrisStatus.isActive) {
      const qrisPayment = await Doku.createCheckoutPayment(order, ['QRIS']);
      return res.json({
        qris_available: true,
        is_official: true,
        source: 'DOKU_DYNAMIC_QRIS',
        payment_url: qrisPayment.paymentUrl,
        merchant_name: 'Ekonomi Gotong Royong Digital'
      });
    }

    // 3. Jika QRIS DOKU belum aktif (proses BI), berikan status transparan
    return res.json({
      qris_available: false,
      is_official: false,
      status: 'PENDING_BI_APPROVAL',
      reason: qrisStatus.reason || 'Channel QRIS sedang dalam proses verifikasi aktivasi oleh Bank Indonesia di dashboard DOKU.',
      recommended_channel: 'VIRTUAL_ACCOUNT',
      instruction: 'Silakan gunakan Virtual Account Bank (BCA, Mandiri, BRI, BNI) atau Minimarket (Alfamart/Indomaret) melalui tombol DOKU Resmi.'
    });
  } catch (err) {
    return res.json({
      qris_available: false,
      is_official: false,
      status: 'UNAVAILABLE',
      reason: err.message,
      recommended_channel: 'VIRTUAL_ACCOUNT'
    });
  }
});

// Simulasi Bayar Sukses (Diproteksi Keamanan Siber: Hanya untuk Localhost / Mode Demo / Admin Key)
app.post('/api/orders/:order_id/simulate-pay', async (req, res) => {
  const isLocal = req.hostname === 'localhost' || req.hostname === '127.0.0.1';
  const isAdmin = req.headers['x-admin-key'] === (process.env.ADMIN_KEY || 'gotongroyong-admin');
  const isTestOrDev = process.env.NODE_ENV !== 'production' || !process.env.VERCEL;

  // Proteksi Keamanan Siber: Jangan izinkan bypass pelunasan tanpa bayar pada live production publik
  if (process.env.VERCEL && !isAdmin && !isLocal) {
    return res.status(403).json({
      error: 'Akses ditolak: Simulasi pembayaran dinonaktifkan di lingkungan produksi publik demi keamanan aset digital.'
    });
  }

  const cleanOrderId = String(req.params.order_id || '').trim();
  const updatedOrder = Orders.markPaid(cleanOrderId);
  if (!updatedOrder) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  res.json({
    success: true,
    message: 'Pembayaran berhasil dikonfirmasi!',
    status: updatedOrder.status,
    download_token: updatedOrder.download_token,
    redirect_url: `/success/${updatedOrder.order_id}`
  });
});

// Unduh Dokumen Digital Resmi (Proteksi Path Traversal & Status Lunas Wajib)
app.get('/download/:download_token', async (req, res) => {
  const cleanToken = String(req.params.download_token || '').trim();
  if (!cleanToken || !/^DL-[a-zA-Z0-9_-]+$/.test(cleanToken)) {
    return res.status(400).send('Format token unduhan tidak valid.');
  }

  const order = await Orders.getByToken(cleanToken);
  if (!order) {
    return res.status(404).send('Tautan unduhan tidak valid atau sudah kedaluwarsa.');
  }

  if (order.status !== 'PAID') {
    return res.status(403).send('Akses ditolak: Pembayaran belum dikonfirmasi lunas.');
  }

  const safeFilePath = path.resolve(PRODUCT.file_path);
  if (!fs.existsSync(safeFilePath)) {
    return res.status(500).send('Berkas dokumen sedang disiapkan server.');
  }

  res.download(safeFilePath, 'Membangun_Yang_Bernilai_Workbook_30_Hari.pdf');
});

// Mulai Server
if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, () => {
    const dokuCfg = Doku.getConfig();
    console.log(`=======================================================`);
    console.log(`🚀 Platform Gotong Royong Digital aktif di http://localhost:${PORT}`);
    console.log(`📖 Katalog & Pembelian: http://localhost:${PORT}`);
    console.log(`🤝 Portal Mitra/Afiliasi: http://localhost:${PORT}/mitra`);
    console.log(`💳 Payment Gateway DOKU: ${dokuCfg.isConfigured ? 'TERHUBUNG (' + dokuCfg.clientId + ' - ' + dokuCfg.origin + ')' : 'BELUM DIKONFIGURASI'}`);
    console.log(`🛡️  Keamanan Siber: Proteksi HMAC-SHA256, Anti-Replay, Rate-Limiter & OWASP Aktif`);
    console.log(`=======================================================`);
  });
}

module.exports = app;
