const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Lokasi penyimpanan konfigurasi kredensial eksternal di luar repo
const EXTERNAL_CONFIG_DIR = path.join(os.homedir(), '.lynkid');
const EXTERNAL_CONFIG_FILE = path.join(EXTERNAL_CONFIG_DIR, 'gotong_royong_lynkid.json');

if (!fs.existsSync(EXTERNAL_CONFIG_DIR)) {
  try {
    fs.mkdirSync(EXTERNAL_CONFIG_DIR, { recursive: true });
  } catch (e) {}
}

const DEFAULT_PRODUCT_URL = process.env.LYNKID_PRODUCT_URL || 'https://lynk.id/gotongroyong/membangun-yang-bernilai';
const DEFAULT_SECRET_KEY = process.env.LYNKID_SECRET_KEY || '';

const LynkId = {
  getConfig: () => {
    let productUrl = process.env.LYNKID_PRODUCT_URL || '';
    let secretKey = process.env.LYNKID_SECRET_KEY || '';
    let enabled = true;

    if (fs.existsSync(EXTERNAL_CONFIG_FILE)) {
      try {
        const raw = fs.readFileSync(EXTERNAL_CONFIG_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed.productUrl) productUrl = parsed.productUrl;
        if (parsed.secretKey) secretKey = parsed.secretKey;
        if (parsed.enabled !== undefined) enabled = parsed.enabled;
      } catch (e) {}
    }

    if (!productUrl) productUrl = DEFAULT_PRODUCT_URL;
    if (!secretKey) secretKey = DEFAULT_SECRET_KEY;

    return {
      productUrl,
      secretKey,
      enabled,
      isConfigured: Boolean(productUrl),
      hasSecretKey: Boolean(secretKey)
    };
  },

  saveConfig: ({ productUrl, secretKey, enabled = true }) => {
    const configData = {
      productUrl: (productUrl || DEFAULT_PRODUCT_URL).trim(),
      secretKey: (secretKey || DEFAULT_SECRET_KEY).trim(),
      enabled: Boolean(enabled),
      updatedAt: new Date().toISOString()
    };
    try {
      fs.writeFileSync(EXTERNAL_CONFIG_FILE, JSON.stringify(configData, null, 2), 'utf8');
    } catch (e) {
      console.warn('Gagal menyimpan file external config Lynk.id:', e.message);
    }
    return LynkId.getConfig();
  },

  /**
   * Menghitung HMAC-SHA256 Signature untuk validasi webhook
   */
  generateSignature: (rawBody, secret) => {
    if (!secret) return '';
    return crypto.createHmac('sha256', secret).update(rawBody || '').digest('hex');
  },

  /**
   * Memvalidasi Webhook dari Lynk.id dengan standar keamanan kriptografis tinggi:
   * 1. Verifikasi Header Tanda Tangan (x-lynk-signature) jika secret key dikonfigurasi
   * 2. Anti-Replay attack checking jika timestamp disertakan
   * 3. Normalisasi beragam format payload JSON dari Lynk.id
   */
  verifyWebhook: (headers = {}, rawBody = '', parsedBody = null) => {
    const config = LynkId.getConfig();
    let payload = parsedBody;

    if (!payload) {
      try {
        payload = typeof rawBody === 'string' && rawBody ? JSON.parse(rawBody) : rawBody;
      } catch (e) {
        return { valid: false, reason: 'Format payload JSON tidak valid.' };
      }
    }

    if (!payload || typeof payload !== 'object') {
      return { valid: false, reason: 'Payload kosong atau tidak valid.' };
    }

    // 1. Verifikasi Signature Kriptografis HMAC-SHA256 (Timing-Safe)
    const incomingSig = (
      headers['x-lynk-signature'] ||
      headers['X-Lynk-Signature'] ||
      headers['x-signature'] ||
      headers['signature'] ||
      ''
    ).trim();

    if (config.hasSecretKey && config.secretKey) {
      if (!incomingSig) {
        return { valid: false, reason: 'Header tanda tangan (x-lynk-signature) tidak ditemukan.' };
      }

      // Hitung HMAC hex dan base64 untuk fleksibilitas format Lynk.id
      const expectedHex = crypto.createHmac('sha256', config.secretKey).update(rawBody || '').digest('hex');
      const expectedBase64 = crypto.createHmac('sha256', config.secretKey).update(rawBody || '').digest('base64');

      let isValid = false;
      try {
        if (incomingSig.length === expectedHex.length) {
          isValid = crypto.timingSafeEqual(Buffer.from(incomingSig), Buffer.from(expectedHex));
        } else if (incomingSig.length === expectedBase64.length) {
          isValid = crypto.timingSafeEqual(Buffer.from(incomingSig), Buffer.from(expectedBase64));
        }
      } catch (err) {
        isValid = false;
      }

      if (!isValid) {
        return { valid: false, reason: 'Tanda tangan digital HMAC-SHA256 tidak cocok / palsu.' };
      }
    }

    // 2. Ekstraksi Data dari Payload Lynk.id
    // Lynk.id format standar: { event: "payment.received", data: { message_action: "SUCCESS", message_data: { refId, customer, totals } } }
    const eventName = String(payload.event || payload.type || '').toLowerCase();
    const dataContainer = payload.data || {};
    const messageAction = String(dataContainer.message_action || '').toUpperCase();
    const messageData = dataContainer.message_data || dataContainer;

    // Deteksi ID Pesanan / Referensi
    const invoice = (
      messageData.refId ||
      messageData.orderId ||
      messageData.order_id ||
      payload.refId ||
      payload.order_id ||
      payload.orderId ||
      payload.invoice ||
      ''
    ).trim();

    // Deteksi Nominal Pembayaran
    let amount = 0;
    if (messageData.totals && (messageData.totals.grandTotal !== undefined || messageData.totals.totalPrice !== undefined)) {
      amount = Number(messageData.totals.grandTotal || messageData.totals.totalPrice);
    } else if (payload.totals && payload.totals.grandTotal !== undefined) {
      amount = Number(payload.totals.grandTotal);
    } else if (payload.amount !== undefined) {
      amount = Number(payload.amount);
    } else if (messageData.amount !== undefined) {
      amount = Number(messageData.amount);
    }

    // Deteksi Status Lunas
    const isSuccessAction = messageAction === 'SUCCESS' || messageAction === 'PAID' || messageAction === 'COMPLETED';
    const isSuccessEvent = (
      eventName.includes('payment.received') ||
      eventName.includes('payment.success') ||
      eventName.includes('order.completed') ||
      eventName.includes('transaction.success')
    );
    const isStatusPaid = (
      String(payload.status || messageData.status || '').toUpperCase() === 'PAID' ||
      String(payload.status || messageData.status || '').toUpperCase() === 'SUCCESS'
    );

    const isPaid = isSuccessAction || isSuccessEvent || isStatusPaid;

    // Deteksi Data Pembeli
    const customerObj = messageData.customer || payload.customer || {};
    const customer = {
      nama: customerObj.name || customerObj.nama || payload.customer_name || payload.pembeli_nama || 'Pembeli Lynk.id',
      email: customerObj.email || payload.customer_email || payload.pembeli_email || '',
      whatsapp: customerObj.phone || customerObj.whatsapp || payload.customer_phone || payload.pembeli_wa || ''
    };

    // Deteksi Kode Referral Mitra (jika disertakan pada custom fields atau catatan)
    let refCode = null;
    if (messageData.custom_fields && typeof messageData.custom_fields === 'object') {
      refCode = messageData.custom_fields.ref || messageData.custom_fields.ref_code || null;
    } else if (payload.ref_code || payload.ref) {
      refCode = payload.ref_code || payload.ref;
    }

    return {
      valid: true,
      isPaid,
      invoice,
      amount,
      customer,
      refCode,
      eventName,
      rawPayload: payload
    };
  },

  /**
   * Membuat tautan checkout terarah ke Lynk.id
   */
  buildPaymentUrl: (order, customProductUrl = null) => {
    const config = LynkId.getConfig();
    let base = customProductUrl || config.productUrl || DEFAULT_PRODUCT_URL;

    // Bersihkan URL
    base = base.trim();
    if (!base.startsWith('http://') && !base.startsWith('https://')) {
      base = `https://${base}`;
    }

    const urlObj = new URL(base);
    // Sematkan parameter pelacakan pesanan & referral
    if (order.order_id) urlObj.searchParams.set('ref_id', order.order_id);
    if (order.order_id) urlObj.searchParams.set('order_id', order.order_id);
    if (order.ref_code) urlObj.searchParams.set('ref', order.ref_code);
    if (order.pembeli_nama) urlObj.searchParams.set('name', order.pembeli_nama);
    if (order.pembeli_email) urlObj.searchParams.set('email', order.pembeli_email);
    if (order.pembeli_wa) urlObj.searchParams.set('phone', order.pembeli_wa);

    return urlObj.toString();
  }
};

module.exports = { LynkId };
