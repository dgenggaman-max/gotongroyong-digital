const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Simpan konfigurasi kredensial di luar repositori publik (di profil lokal user)
const EXTERNAL_CONFIG_DIR = path.join(os.homedir(), '.doku');
const EXTERNAL_CONFIG_FILE = path.join(EXTERNAL_CONFIG_DIR, 'gotong_royong_doku.json');

// Pastikan direktori profil user ada
if (!fs.existsSync(EXTERNAL_CONFIG_DIR)) {
  try {
    fs.mkdirSync(EXTERNAL_CONFIG_DIR, { recursive: true });
  } catch (e) {}
}

const DEFAULT_CLIENT_ID = process.env.DOKU_CLIENT_ID || 'BRN-0282-1796695977882';
const DEFAULT_SECRET_KEY = process.env.DOKU_SECRET_KEY || '';

const Doku = {
  isCancelled: false,

  getConfig: () => {
    let clientId = process.env.DOKU_CLIENT_ID || '';
    let secretKey = process.env.DOKU_SECRET_KEY || '';
    let isProduction = true; // Default production sesuai dashboard.doku.com/bo/dashboard

    if (fs.existsSync(EXTERNAL_CONFIG_FILE)) {
      try {
        const raw = fs.readFileSync(EXTERNAL_CONFIG_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        // Migrasi otomatis jika masih ada Client ID lama
        if (parsed.clientId && (parsed.clientId.includes('BRN-0271-1793450501160') || parsed.clientId.includes('BRN-0205-1796014470006'))) {
          parsed.clientId = DEFAULT_CLIENT_ID;
          try {
            fs.writeFileSync(EXTERNAL_CONFIG_FILE, JSON.stringify(parsed, null, 2), 'utf8');
          } catch (e) {}
        }
        if (parsed.clientId) clientId = parsed.clientId;
        if (parsed.secretKey) secretKey = parsed.secretKey;
        if (parsed.isProduction !== undefined) isProduction = parsed.isProduction;
      } catch (e) {}
    }

    // Default Fallback Kredensial Resmi DOKU Produksi Terbaru
    if (!clientId) clientId = DEFAULT_CLIENT_ID;
    if (!secretKey) secretKey = DEFAULT_SECRET_KEY;

    return {
      clientId,
      secretKey,
      isProduction,
      isConfigured: Boolean(clientId && secretKey),
      isCancelled: false,
      origin: isProduction ? 'https://api.doku.com' : 'https://api-sandbox.doku.com'
    };
  },

  saveConfig: ({ clientId, secretKey, isProduction = true }) => {
    const configData = {
      clientId: (clientId || DEFAULT_CLIENT_ID).trim(),
      secretKey: (secretKey || DEFAULT_SECRET_KEY).trim(),
      isProduction: Boolean(isProduction),
      updatedAt: new Date().toISOString()
    };
    try {
      fs.writeFileSync(EXTERNAL_CONFIG_FILE, JSON.stringify(configData, null, 2), 'utf8');
    } catch (e) {
      console.warn('Gagal menyimpan file external config DOKU:', e.message);
    }
    return Doku.getConfig();
  },

  generateSignature: ({ clientId, requestId, timestamp, target, body, secret, isResponse = false }) => {
    const digest = crypto.createHash('sha256').update(body || '').digest('base64');
    const parts = [
      `Client-Id:${clientId}`,
      `Request-Id:${requestId}`,
      `${isResponse ? 'Response' : 'Request'}-Timestamp:${timestamp}`,
      `Request-Target:${target}`,
      `Digest:${digest}`
    ];
    return `HMACSHA256=${crypto.createHmac('sha256', secret).update(parts.join('\n')).digest('base64')}`;
  },

  createCheckoutPayment: async (order, paymentMethods = null, customBaseUrl = null) => {
    const config = Doku.getConfig();
    if (!config.isConfigured) {
      throw new Error('Kredensial DOKU belum dikonfigurasi. Masukkan Client ID dan Secret Key dari https://dashboard.doku.com/bo/dashboard');
    }

    const target = '/checkout/v1/payment';
    const requestId = crypto.randomUUID();
    const timestamp = new Date().toISOString().slice(0, 19) + 'Z';
    const baseUrl = customBaseUrl || process.env.APP_BASE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000';

    const cleanProductName = String(order.product_name || 'Paket Gotong Royong Digital')
      .replace(/&/g, 'dan')
      .replace(/[^a-zA-Z0-9.\-/+,=_:'@%() ]/g, '')
      .trim()
      .substring(0, 64);

    const cleanName = String(order.pembeli_nama || 'Pelanggan Gotong Royong')
      .replace(/[^a-zA-Z0-9. ]/g, '')
      .trim() || 'Pelanggan Gotong Royong';

    const cleanEmail = (order.pembeli_email && order.pembeli_email.includes('@'))
      ? order.pembeli_email.trim()
      : 'pelanggan@gotongroyong.digital';

    const rawPhone = String(order.pembeli_wa || '').replace(/\D/g, '');
    const cleanPhone = (rawPhone.length >= 9 && rawPhone.length <= 16) ? rawPhone : '081234567890';

    const orderPayload = {
      order: {
        invoice_number: order.order_id,
        amount: order.harga,
        currency: 'IDR',
        callback_url: `${baseUrl}/success/${order.order_id}`,
        callback_url_cancel: `${baseUrl}/checkout/${order.order_id}`,
        auto_redirect: true,
        line_items: [
          {
            name: cleanProductName,
            price: order.harga,
            quantity: 1
          }
        ]
      },
      payment: {
        payment_due_date: 60 // 60 menit masa berlaku
      },
      customer: {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone
      }
    };

    if (paymentMethods && Array.isArray(paymentMethods) && paymentMethods.length > 0) {
      orderPayload.payment.payment_method_types = paymentMethods;
    }

    const body = JSON.stringify(orderPayload);
    const signature = Doku.generateSignature({
      clientId: config.clientId,
      requestId,
      timestamp,
      target,
      body,
      secret: config.secretKey
    });

    const headers = {
      'Content-Type': 'application/json',
      'Client-Id': config.clientId,
      'Request-Id': requestId,
      'Request-Timestamp': timestamp,
      'Signature': signature
    };

    const response = await fetch(config.origin + target, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(15000)
    });

    const data = await response.json();

    if (!response.ok || !data.response || !data.response.payment || !data.response.payment.url) {
      const errMsg = (data.error && data.error.message) ? data.error.message : JSON.stringify(data);
      throw new Error(`Gagal membuat pembayaran DOKU: ${errMsg}`);
    }

    return {
      paymentUrl: data.response.payment.url,
      invoiceNumber: order.order_id,
      requestId,
      isQrisDedicated: Boolean(paymentMethods && paymentMethods.includes('QRIS'))
    };
  },

  // Cache status aktivasi channel QRIS DOKU
  _qrisStatusCache: {
    checkedAt: 0,
    isActive: false,
    reason: ''
  },

  // Cek apakah payment channel QRIS sudah aktif di akun DOKU
  checkQrisActive: async () => {
    const config = Doku.getConfig();
    if (!config.isConfigured) {
      return { isActive: false, reason: 'Kredensial DOKU belum dikonfigurasi.' };
    }

    const now = Date.now();
    // Cache hasil pemeriksaan selama 5 menit agar tidak membebani rate limit
    if (now - Doku._qrisStatusCache.checkedAt < 5 * 60 * 1000) {
      return {
        isActive: Doku._qrisStatusCache.isActive,
        reason: Doku._qrisStatusCache.reason
      };
    }

    const probeOrder = {
      order_id: 'QRIS-PROBE-' + now,
      harga: 49999,
      pembeli_nama: 'System Probe',
      pembeli_email: 'probe@gotongroyong.digital',
      pembeli_wa: '08120000000'
    };

    try {
      await Doku.createCheckoutPayment(probeOrder, ['QRIS']);
      Doku._qrisStatusCache = {
        checkedAt: now,
        isActive: true,
        reason: 'Channel QRIS aktif dan siap digunakan.'
      };
      return { isActive: true, reason: 'Channel QRIS aktif' };
    } catch (err) {
      const isInactive = err.message && err.message.toUpperCase().includes('INACTIVE');
      Doku._qrisStatusCache = {
        checkedAt: now,
        isActive: false,
        reason: isInactive 
          ? 'Channel QRIS sedang dalam proses aktivasi/persetujuan oleh Bank Indonesia di dashboard DOKU.'
          : err.message
      };
      return {
        isActive: false,
        reason: Doku._qrisStatusCache.reason
      };
    }
  },

  // Khusus membuat transaksi QRIS Dinamis DOKU dengan Auto-Fallback aman
  createQrisPayment: async (order, customBaseUrl = null) => {
    try {
      return await Doku.createCheckoutPayment(order, ['QRIS'], customBaseUrl);
    } catch (err) {
      console.warn('QRIS Channel spesifik belum aktif di DOKU, beralih ke Hosted Checkout otomatis:', err.message);
      // Fallback ke Hosted Checkout umum (VA, Minimarket, E-Wallet, dan QRIS jika aktif)
      return await Doku.createCheckoutPayment(order, null, customBaseUrl);
    }
  },

  // Cek Status Transaksi Resmi ke DOKU (Non-SNAP GET API)
  checkOrderStatus: async (invoiceNumber) => {
    const config = Doku.getConfig();
    if (!config.isConfigured) return null;

    const target = `/orders/v1/status/${invoiceNumber}`;
    const requestId = crypto.randomUUID();
    const timestamp = new Date().toISOString().slice(0, 19) + 'Z';

    const parts = [
      `Client-Id:${config.clientId}`,
      `Request-Id:${requestId}`,
      `Request-Timestamp:${timestamp}`,
      `Request-Target:${target}`
    ];
    const signature = `HMACSHA256=${crypto.createHmac('sha256', config.secretKey).update(parts.join('\n')).digest('base64')}`;

    const headers = {
      'Client-Id': config.clientId,
      'Request-Id': requestId,
      'Request-Timestamp': timestamp,
      'Signature': signature
    };

    try {
      const response = await fetch(config.origin + target, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) return null;
      const data = await response.json();
      return data;
    } catch (e) {
      console.warn('DOKU checkOrderStatus error:', e.message);
      return null;
    }
  },

  // Verifikasi Webhook Notifikasi DOKU dengan Proteksi Keamanan Siber (HMAC + Replay Attack Check)
  verifyNotification: (headers, rawBody) => {
    const config = Doku.getConfig();
    const clientId = headers['client-id'] || headers['Client-Id'];
    const requestId = headers['request-id'] || headers['Request-Id'];
    const timestamp = headers['request-timestamp'] || headers['Request-Timestamp'];
    const signatureHeader = headers['signature'] || headers['Signature'];

    if (!clientId || !requestId || !timestamp || !signatureHeader) {
      return { valid: false, reason: 'Header notifikasi tidak lengkap' };
    }

    if (clientId !== config.clientId) {
      return { valid: false, reason: 'Client-Id tidak cocok dengan konfigurasi gateway' };
    }

    // Proteksi Replay Attack: waktu request tidak boleh lebih dari 5 menit (300 detik) selisihnya
    try {
      const reqTime = new Date(timestamp).getTime();
      const nowTime = Date.now();
      if (isNaN(reqTime) || Math.abs(nowTime - reqTime) > 300000) {
        return { valid: false, reason: 'Request-Timestamp kedaluwarsa atau selisih waktu terlalu jauh (anti-replay attack).' };
      }
    } catch (e) {
      return { valid: false, reason: 'Format timestamp tidak valid' };
    }

    const expectedSignature = Doku.generateSignature({
      clientId: config.clientId,
      requestId,
      timestamp,
      target: '/api/doku/notification',
      body: rawBody,
      secret: config.secretKey
    });

    const actualBuf = Buffer.from(signatureHeader);
    const expectedBuf = Buffer.from(expectedSignature);

    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return { valid: false, reason: 'Signature HMAC-SHA256 tidak valid' };
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch (e) {
      return { valid: false, reason: 'Payload JSON tidak valid' };
    }

    return {
      valid: true,
      event,
      invoice: event.order?.invoice_number,
      amount: Number(event.order?.amount),
      status: event.transaction?.status
    };
  }
};

module.exports = { Doku };
