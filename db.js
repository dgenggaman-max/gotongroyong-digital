if (process.env.DATABASE_URL) {
  module.exports = require('./db_pg');
} else {
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

const dbDir = process.env.VERCEL ? '/tmp' : __dirname;
const dbPath = path.join(dbDir, 'gotong_royong.db');
const db = new DatabaseSync(dbPath);

// Konfigurasi Performa Tinggi & Konkurensi Ratusan Pengguna Bersamaan (WAL Mode & Busy Timeout)
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA synchronous = NORMAL;');

// Inisialisasi Tabel
db.exec(`
  CREATE TABLE IF NOT EXISTS mitra (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref_code TEXT UNIQUE NOT NULL,
    nama TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    rekening_bank TEXT NOT NULL,
    bank_nama TEXT,
    bank_nomor TEXT,
    bank_pemilik TEXT,
    upline_ref TEXT,
    total_klik INTEGER DEFAULT 0,
    total_komisi INTEGER DEFAULT 0,
    saldo_tersedia INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT UNIQUE NOT NULL,
    pembeli_nama TEXT NOT NULL,
    pembeli_email TEXT NOT NULL,
    pembeli_wa TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    harga INTEGER NOT NULL,
    ref_code TEXT,
    komisi_mitra INTEGER DEFAULT 0,
    upline_ref TEXT,
    komisi_upline INTEGER DEFAULT 0,
    status TEXT DEFAULT 'PENDING',
    payment_url TEXT,
    download_token TEXT UNIQUE NOT NULL,
    paid_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS withdrawals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mitra_id INTEGER NOT NULL,
    nominal INTEGER NOT NULL,
    status TEXT DEFAULT 'PENDING',
    catatan TEXT,
    admin_note TEXT,
    processed_at TEXT,
    created_at TEXT NOT NULL
  );
`);

// Migrasi Kolom Tambahan jika belum ada
try { db.exec('ALTER TABLE orders ADD COLUMN payment_url TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE mitra ADD COLUMN upline_ref TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE orders ADD COLUMN upline_ref TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE orders ADD COLUMN komisi_upline INTEGER DEFAULT 0;'); } catch (e) {}
try { db.exec('ALTER TABLE mitra ADD COLUMN bank_nama TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE mitra ADD COLUMN bank_nomor TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE mitra ADD COLUMN bank_pemilik TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE withdrawals ADD COLUMN admin_note TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE withdrawals ADD COLUMN processed_at TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE mitra ADD COLUMN email TEXT;'); } catch (e) {}
try { db.exec('ALTER TABLE mitra ADD COLUMN password_hash TEXT;'); } catch (e) {}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

// Helpers Database
const Mitra = {
  create: (namaOrObj, whatsapp, rekening_bank, customRef = null, uplineRef = null, bankData = {}) => {
    let nama = namaOrObj;
    let custom_ref = customRef;
    let upline_ref = uplineRef;
    let bank_data = bankData;

    if (typeof namaOrObj === 'object' && namaOrObj !== null) {
      nama = namaOrObj.nama;
      whatsapp = namaOrObj.whatsapp;
      rekening_bank = namaOrObj.rekening_bank || `${namaOrObj.bank_nama || ''} - ${namaOrObj.bank_nomor || ''} a.n ${namaOrObj.bank_pemilik || ''}`;
      custom_ref = namaOrObj.custom_ref || namaOrObj.customRef;
      upline_ref = namaOrObj.upline_ref || namaOrObj.uplineRef;
      bank_data = {
        bank_nama: namaOrObj.bank_nama,
        bank_nomor: namaOrObj.bank_nomor,
        bank_pemilik: namaOrObj.bank_pemilik
      };
    }

    const safeNama = String(nama || 'Mitra');
    let ref_code = custom_ref
      ? String(custom_ref).toLowerCase().replace(/[^a-z0-9]/g, '')
      : (safeNama.toLowerCase().split(' ')[0] + Math.floor(100 + Math.random() * 900));

    // Pastikan ref_code unik
    let check = db.prepare('SELECT id FROM mitra WHERE ref_code = ?').get(ref_code);
    while (check) {
      ref_code = safeNama.toLowerCase().split(' ')[0] + Math.floor(1000 + Math.random() * 9000);
      check = db.prepare('SELECT id FROM mitra WHERE ref_code = ?').get(ref_code);
    }

    // Validasi upline jika ada
    let validUpline = null;
    if (upline_ref) {
      const cleanUpline = String(upline_ref).toLowerCase().trim();
      if (cleanUpline !== ref_code) {
        const uplineMitra = db.prepare('SELECT ref_code FROM mitra WHERE ref_code = ?').get(cleanUpline);
        if (uplineMitra) {
          validUpline = uplineMitra.ref_code;
        }
      }
    }

    const bank_nama = bank_data?.bank_nama || null;
    const bank_nomor = bank_data?.bank_nomor || null;
    const bank_pemilik = bank_data?.bank_pemilik || null;
    const email = (typeof namaOrObj === 'object' && namaOrObj.email)
      ? String(namaOrObj.email).trim().toLowerCase()
      : null;
    const password_hash = (typeof namaOrObj === 'object' && namaOrObj.password)
      ? hashPassword(namaOrObj.password)
      : null;

    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO mitra (ref_code, nama, whatsapp, rekening_bank, bank_nama, bank_nomor, bank_pemilik, upline_ref, email, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(ref_code, nama, whatsapp, rekening_bank, bank_nama, bank_nomor, bank_pemilik, validUpline, email, password_hash, now);
    return {
      id: info.lastInsertRowid,
      ref_code,
      nama,
      whatsapp,
      email,
      rekening_bank,
      bank_nama,
      bank_nomor,
      bank_pemilik,
      upline_ref: validUpline,
      created_at: now
    };
  },

  getByEmail: (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    return db.prepare('SELECT * FROM mitra WHERE LOWER(email) = ? ORDER BY id DESC LIMIT 1').get(cleanEmail);
  },

  verifyPassword: (password, storedHash) => verifyPassword(password, storedHash),

  getAll: () => {
    return db.prepare(`
      SELECT id, ref_code, nama, whatsapp, email, bank_nama, bank_nomor, bank_pemilik, upline_ref, total_komisi, saldo_tersedia, created_at
      FROM mitra
      ORDER BY id DESC
      LIMIT 200
    `).all();
  },

  resetPassword: (id, newPassword) => {
    const hash = hashPassword(newPassword);
    const info = db.prepare('UPDATE mitra SET password_hash = ? WHERE id = ?').run(hash, Number(id));
    return info.changes > 0;
  },

  deleteById: (id) => {
    db.prepare('DELETE FROM withdrawals WHERE mitra_id = ?').run(Number(id));
    const info = db.prepare('DELETE FROM mitra WHERE id = ?').run(Number(id));
    return info.changes > 0;
  },

  getByRef: (ref_code) => {
    return db.prepare('SELECT * FROM mitra WHERE ref_code = ?').get(ref_code);
  },

  getDownlines: (ref_code) => {
    return db.prepare('SELECT id, ref_code, nama, whatsapp, created_at FROM mitra WHERE upline_ref = ? ORDER BY id DESC').all(ref_code);
  },

  incrementClick: (ref_code) => {
    db.prepare('UPDATE mitra SET total_klik = total_klik + 1 WHERE ref_code = ?').run(ref_code);
  },

  addCommission: (ref_code, nominal) => {
    db.prepare(`
      UPDATE mitra 
      SET total_komisi = total_komisi + ?, 
          saldo_tersedia = saldo_tersedia + ? 
      WHERE ref_code = ?
    `).run(nominal, nominal, ref_code);
  },

  withdraw: (ref_code, nominal, catatan = '') => {
    const amount = Number(nominal);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error('Nominal penarikan dana tidak valid.');
    }
    const mitra = Mitra.getByRef(ref_code);
    if (!mitra) throw new Error('Mitra tidak ditemukan.');

    // Pastikan pencairan (WD) hanya melalui akun DANA yang valid
    const bankNameUpper = String(mitra.bank_nama || '').trim().toUpperCase();
    const rekUpper = String(mitra.rekening_bank || '').trim().toUpperCase();
    const isDana = bankNameUpper === 'DANA' || rekUpper.startsWith('DANA');
    if (!isDana) {
      throw new Error('Pencairan komisi (WD) hanya dapat dilakukan melalui akun DANA.');
    }

    if (mitra.saldo_tersedia < amount) throw new Error('Saldo tersedia tidak mencukupi untuk penarikan.');

    const now = new Date().toISOString();
    // Proteksi Keamanan Siber: Atomic conditional update untuk mencegah Race Condition / Double Spending
    const updateResult = db.prepare('UPDATE mitra SET saldo_tersedia = saldo_tersedia - ? WHERE id = ? AND saldo_tersedia >= ?').run(amount, mitra.id, amount);
    if (updateResult.changes === 0) {
      throw new Error('Saldo tidak mencukupi atau transaksi penarikan sedang diproses.');
    }

    const info = db.prepare(`
      INSERT INTO withdrawals (mitra_id, nominal, status, catatan, created_at)
      VALUES (?, ?, 'PENDING', ?, ?)
    `).run(mitra.id, amount, catatan || '', now);

    return {
      id: info.lastInsertRowid,
      mitra_id: mitra.id,
      nominal: amount,
      status: 'PENDING',
      catatan,
      created_at: now
    };
  },

  getAll: () => {
    return db.prepare('SELECT * FROM mitra ORDER BY id DESC').all();
  }
};

const Orders = {
  create: (data) => {
    const order_id = 'ORD-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const download_token = 'DL-' + Math.random().toString(36).substring(2, 12) + '-' + Date.now();
    const now = new Date().toISOString();

    const stmt = db.prepare(`
      INSERT INTO orders (
        order_id, pembeli_nama, pembeli_email, pembeli_wa,
        product_id, product_name, harga, ref_code, komisi_mitra,
        upline_ref, komisi_upline,
        status, download_token, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)
    `);

    stmt.run(
      order_id,
      data.pembeli_nama,
      data.pembeli_email,
      data.pembeli_wa,
      data.product_id || 'ebook_membangun_bernilai',
      data.product_name || 'Membangun yang Bernilai',
      data.harga,
      data.ref_code || null,
      data.komisi_mitra || 0,
      data.upline_ref || null,
      data.komisi_upline || 0,
      download_token,
      now
    );

    return Orders.getById(order_id);
  },

  getById: (order_id) => {
    return db.prepare('SELECT * FROM orders WHERE order_id = ?').get(order_id);
  },

  getByToken: (download_token) => {
    return db.prepare('SELECT * FROM orders WHERE download_token = ?').get(download_token);
  },

  getByRef: (ref_code) => {
    return db.prepare('SELECT * FROM orders WHERE ref_code = ? ORDER BY id DESC').all(ref_code);
  },

  getUplineOrders: (upline_ref) => {
    return db.prepare('SELECT * FROM orders WHERE upline_ref = ? ORDER BY id DESC').all(upline_ref);
  },

  setPaymentUrl: (order_id, payment_url) => {
    db.prepare('UPDATE orders SET payment_url = ? WHERE order_id = ?').run(payment_url, order_id);
    return Orders.getById(order_id);
  },

  markPaid: (order_id) => {
    const order = Orders.getById(order_id);
    if (!order || order.status === 'PAID') return order;

    const now = new Date().toISOString();
    // Idempotensi & Proteksi Duplikasi Komisi: Hanya update jika status belum PAID
    const updateResult = db.prepare(`
      UPDATE orders 
      SET status = 'PAID', paid_at = ? 
      WHERE order_id = ? AND status != 'PAID'
    `).run(now, order_id);

    if (updateResult.changes === 0) {
      // Sudah diproses oleh thread/request konkuren lain
      return Orders.getById(order_id);
    }

    // 1. Salurkan komisi ke mitra penjual langsung (Tier 1: 50% = Rp 25.000)
    if (order.ref_code && order.komisi_mitra > 0) {
      Mitra.addCommission(order.ref_code, order.komisi_mitra);
    }

    // 2. Salurkan komisi ke upline yang mereferalkan akun mitra ini (Tier 2: 10% = Rp 5.000)
    if (order.upline_ref && order.komisi_upline > 0) {
      Mitra.addCommission(order.upline_ref, order.komisi_upline);
    }

    return Orders.getById(order_id);
  }
};

const Withdrawals = {
  getByMitraId: (mitra_id) => {
    return db.prepare(`
      SELECT id, mitra_id, nominal, status, catatan, admin_note, processed_at, created_at
      FROM withdrawals
      WHERE mitra_id = ?
      ORDER BY id DESC
    `).all(mitra_id);
  },

  getAll: (statusFilter = null) => {
    let query = `
      SELECT
        w.id, w.mitra_id, w.nominal, w.status, w.catatan, w.admin_note, w.processed_at, w.created_at,
        m.ref_code, m.nama as mitra_nama, m.whatsapp as mitra_whatsapp,
        m.rekening_bank, m.bank_nama, m.bank_nomor, m.bank_pemilik
      FROM withdrawals w
      JOIN mitra m ON m.id = w.mitra_id
    `;
    const params = [];
    if (statusFilter && ['PENDING', 'PAID', 'REJECTED'].includes(String(statusFilter).toUpperCase())) {
      query += ' WHERE w.status = ?';
      params.push(String(statusFilter).toUpperCase());
    }
    query += ' ORDER BY w.id DESC';
    return db.prepare(query).all(...params);
  },

  updateStatus: (id, newStatus, adminNote = '') => {
    const cleanStatus = String(newStatus || '').trim().toUpperCase();
    if (!['PAID', 'REJECTED'].includes(cleanStatus)) {
      throw new Error('Status penarikan tidak valid. Gunakan PAID atau REJECTED.');
    }

    const wd = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(id);
    if (!wd) throw new Error('Data pengajuan WD tidak ditemukan.');
    if (wd.status !== 'PENDING') {
      throw new Error(`Pengajuan WD #${id} sudah berstatus ${wd.status}.`);
    }

    const now = new Date().toISOString();
    const updateRes = db.prepare(`
      UPDATE withdrawals
      SET status = ?, admin_note = ?, processed_at = ?
      WHERE id = ? AND status = 'PENDING'
    `).run(cleanStatus, adminNote || '', now, id);

    if (updateRes.changes === 0) {
      throw new Error('Pengajuan WD sudah diproses oleh permintaan lain.');
    }

    // Jika ditolak admin, kembalikan saldo tersedia ke mitra secara otomatis
    if (cleanStatus === 'REJECTED') {
      db.prepare('UPDATE mitra SET saldo_tersedia = saldo_tersedia + ? WHERE id = ?').run(wd.nominal, wd.mitra_id);
    }

    return db.prepare(`
      SELECT
        w.id, w.mitra_id, w.nominal, w.status, w.catatan, w.admin_note, w.processed_at, w.created_at,
        m.ref_code, m.nama as mitra_nama, m.whatsapp as mitra_whatsapp,
        m.rekening_bank, m.bank_nama, m.bank_nomor, m.bank_pemilik
      FROM withdrawals w
      JOIN mitra m ON m.id = w.mitra_id
      WHERE w.id = ?
    `).get(id);
  }
};

const getPublicSummary = () => {
  const totalMitra = db.prepare('SELECT COUNT(*) as count FROM mitra').get();
  const totalOrders = db.prepare("SELECT COUNT(*) as count, SUM(harga) as omzet, SUM(komisi_mitra + komisi_upline) as komisi FROM orders WHERE status = 'PAID'").get();
  return {
    total_mitra: totalMitra ? totalMitra.count : 0,
    total_buku_terjual: totalOrders ? totalOrders.count : 0,
    total_komisi_tersalurkan: (totalOrders && totalOrders.komisi) ? totalOrders.komisi : 0
  };
};

module.exports = { db, Mitra, Orders, Withdrawals, getPublicSummary };
}
