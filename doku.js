/**
 * DOKU Payment Gateway Adapter - STATUS: DIBATALKAN / NONAKTIF
 * 
 * CATATAN KEPATUHAN & ARSITEKTUR:
 * Penggunaan DOKU Payment Gateway di proyek Ekonomi Gotong Royong (penjualan afiliasi produk digital)
 * TELAH RESMI DIBATALKAN atas instruksi pemilik per 12 November 2026.
 * 
 * ALASAN:
 * Akun merchant DOKU terdaftar atas nama entitas bisnis kuliner:
 * "AYAM GEPREK RAJA RASA" (MCC 5814 - Restoran Cepat Saji / F&B).
 * Penggunaan gateway merchant F&B untuk transaksi produk digital/afiliasi berisiko melanggar
 * ketentuan perbankan/DOKU (ketidaksesuaian kategori bisnis / MCC).
 * 
 * Kredensial dan gateway DOKU difokuskan 100% SECARA EKSKLUSIF untuk:
 * Layanan F&B Ayam Geprek Raja Rasa pada Aplikasi Kasbanget c.2 (v.2).
 */

const Doku = {
  isCancelled: true,

  getConfig: () => {
    return {
      clientId: '',
      secretKey: '',
      isProduction: false,
      isConfigured: false,
      isCancelled: true,
      reason: 'Penggunaan DOKU di projek Ekonomi Gotong Royong (afiliasi produk digital) telah dibatalkan. Kredensial DOKU difokuskan khusus F&B Ayam Geprek Raja Rasa di Aplikasi Kasbanget c.2.'
    };
  },

  saveConfig: () => {
    throw new Error('Konfigurasi DOKU dinonaktifkan di projek Ekonomi Gotong Royong. DOKU difokuskan khusus untuk F&B Ayam Geprek Raja Rasa di Kasbanget c.2.');
  },

  generateSignature: () => {
    throw new Error('DOKU telah dibatalkan untuk proyek ini.');
  },

  createCheckoutPayment: async () => {
    throw new Error('Pembayaran DOKU telah dibatalkan di Ekonomi Gotong Royong. Silakan gunakan metode pembayaran langsung / transfer.');
  },

  checkQrisActive: async () => {
    return {
      isActive: false,
      isCancelled: true,
      reason: 'Gateway DOKU dinonaktifkan di projek ini (khusus F&B Ayam Geprek Raja Rasa di Kasbanget c.2).'
    };
  },

  createQrisPayment: async () => {
    throw new Error('Pembayaran DOKU telah dibatalkan di Ekonomi Gotong Royong.');
  },

  checkOrderStatus: async () => {
    return null;
  },

  verifyNotification: () => {
    return {
      valid: false,
      reason: 'DOKU Webhook dinonaktifkan di proyek Ekonomi Gotong Royong.'
    };
  }
};

module.exports = { Doku };
