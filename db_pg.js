const { Pool } = require('pg');
const crypto = require('node:crypto');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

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

const Mitra = {
  create: async (namaOrObj, whatsapp, rekening_bank, custom_ref, uplineRef = null, bankData = null) => {
    let nama = namaOrObj;
    let upline_ref = uplineRef;
    let bank_data = bankData;
    let email = null;
    let password_hash = null;

    if (typeof namaOrObj === 'object' && namaOrObj !== null) {
      nama = namaOrObj.nama;
      whatsapp = namaOrObj.whatsapp;
      rekening_bank = namaOrObj.rekening_bank;
      custom_ref = namaOrObj.custom_ref;
      upline_ref = namaOrObj.upline_ref || namaOrObj.uplineRef;
      email = namaOrObj.email ? String(namaOrObj.email).trim().toLowerCase() : null;
      password_hash = namaOrObj.password ? hashPassword(namaOrObj.password) : null;
      bank_data = {
        bank_nama: namaOrObj.bank_nama,
        bank_nomor: namaOrObj.bank_nomor,
        bank_pemilik: namaOrObj.bank_pemilik
      };
    }

    let ref_code = (custom_ref || nama.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'mitra') + Math.floor(1000 + Math.random() * 9000);
    if (custom_ref) {
      const cleanCustom = custom_ref.toLowerCase().replace(/[^a-z0-9]/g, '');
      const existing = await pool.query('SELECT id FROM mitra WHERE ref_code = $1', [cleanCustom]);
      if (existing.rows.length === 0 && cleanCustom.length >= 3) {
        ref_code = cleanCustom;
      }
    }

    let validUpline = null;
    if (upline_ref) {
      const cleanUpline = String(upline_ref).toLowerCase().trim();
      const up = await pool.query('SELECT ref_code FROM mitra WHERE ref_code = $1', [cleanUpline]);
      if (up.rows.length > 0 && up.rows[0].ref_code !== ref_code) {
        validUpline = up.rows[0].ref_code;
      }
    }

    const bank_nama = bank_data?.bank_nama || null;
    const bank_nomor = bank_data?.bank_nomor || null;
    const bank_pemilik = bank_data?.bank_pemilik || null;
    const now = new Date().toISOString();

    const res = await pool.query(
      `INSERT INTO mitra (ref_code, nama, whatsapp, email, password_hash, rekening_bank, bank_nama, bank_nomor, bank_pemilik, upline_ref, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [ref_code, nama, whatsapp, email, password_hash, rekening_bank, bank_nama, bank_nomor, bank_pemilik, validUpline, now]
    );

    return {
      id: res.rows[0].id,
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

  getByEmail: async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return null;
    const res = await pool.query('SELECT * FROM mitra WHERE LOWER(email) = $1 ORDER BY id DESC LIMIT 1', [cleanEmail]);
    return res.rows[0] || null;
  },

  verifyPassword: (password, storedHash) => verifyPassword(password, storedHash),

  getAll: async () => {
    const res = await pool.query(`
      SELECT id, ref_code, nama, whatsapp, email, bank_nama, bank_nomor, bank_pemilik, upline_ref, total_komisi, saldo_tersedia, created_at
      FROM mitra
      ORDER BY id DESC
      LIMIT 200
    `);
    return res.rows;
  },

  resetPassword: async (id, newPassword) => {
    const hash = hashPassword(newPassword);
    const res = await pool.query('UPDATE mitra SET password_hash = $1 WHERE id = $2', [hash, Number(id)]);
    return res.rowCount > 0;
  },

  deleteById: async (id) => {
    await pool.query('DELETE FROM withdrawals WHERE mitra_id = $1', [Number(id)]);
    const res = await pool.query('DELETE FROM mitra WHERE id = $1', [Number(id)]);
    return res.rowCount > 0;
  },

  getByRef: async (ref_code) => {
    const res = await pool.query('SELECT * FROM mitra WHERE ref_code = $1', [ref_code]);
    return res.rows[0] || null;
  },

  getByWhatsapp: async (wa) => {
    const res = await pool.query('SELECT * FROM mitra WHERE whatsapp = $1 ORDER BY id DESC LIMIT 1', [wa]);
    return res.rows[0] || null;
  },

  getDownlines: async (ref_code) => {
    const res = await pool.query('SELECT id, ref_code, nama, whatsapp, created_at FROM mitra WHERE upline_ref = $1 ORDER BY id DESC', [ref_code]);
    return res.rows;
  },

  incrementClick: async (ref_code) => {
    await pool.query('UPDATE mitra SET total_klik = total_klik + 1 WHERE ref_code = $1', [ref_code]);
  },

  addCommission: async (ref_code, amount) => {
    await pool.query(
      'UPDATE mitra SET total_komisi = total_komisi + $1, saldo_tersedia = saldo_tersedia + $1 WHERE ref_code = $2',
      [amount, ref_code]
    );
  },

  withdraw: async (ref_code, nominal) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const mRes = await client.query('SELECT * FROM mitra WHERE ref_code = $1 FOR UPDATE', [ref_code]);
      const mitra = mRes.rows[0];
      if (!mitra) throw new Error('Mitra tidak ditemukan.');

      const isDana = (mitra.bank_nama && mitra.bank_nama.toUpperCase() === 'DANA') ||
        (mitra.rekening_bank && mitra.rekening_bank.toUpperCase().startsWith('DANA'));
      if (!isDana) {
        throw new Error('Pencairan komisi (WD) hanya dapat dilakukan melalui akun DANA.');
      }

      if (nominal <= 0 || isNaN(nominal)) throw new Error('Nominal penarikan tidak valid.');
      if (mitra.saldo_tersedia < nominal) throw new Error('Saldo tidak mencukupi.');

      const upd = await client.query(
        'UPDATE mitra SET saldo_tersedia = saldo_tersedia - $1 WHERE id = $2 AND saldo_tersedia >= $1',
        [nominal, mitra.id]
      );
      if (upd.rowCount === 0) throw new Error('Saldo tidak mencukupi.');

      const now = new Date().toISOString();
      const wdRes = await client.query(
        `INSERT INTO withdrawals (mitra_id, nominal, rekening_tujuan, status, created_at)
         VALUES ($1, $2, $3, 'PENDING', $4)
         RETURNING id`,
        [mitra.id, nominal, mitra.rekening_bank, now]
      );
      await client.query('COMMIT');
      return { id: wdRes.rows[0].id, nominal, rekening_tujuan: mitra.rekening_bank, status: 'PENDING', created_at: now };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
};

const Orders = {
  create: async (data) => {
    const now = new Date().toISOString();
    const order_id = data.order_id || ('ORD-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase());
    const download_token = data.download_token || crypto.randomBytes(16).toString('hex');
    const res = await pool.query(
      `INSERT INTO orders (
        order_id, pembeli_nama, pembeli_email, pembeli_wa,
        product_id, product_name, harga, ref_code, komisi_mitra,
        upline_ref, komisi_upline, status, download_token, payment_url, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'PENDING', $12, $13, $14)
      RETURNING *`,
      [
        order_id, data.pembeli_nama, data.pembeli_email, data.pembeli_wa || '',
        data.product_id, data.product_name, data.harga, data.ref_code || null, data.komisi_mitra || 0,
        data.upline_ref || null, data.komisi_upline || 0, download_token, data.payment_url || null, now
      ]
    );
    return res.rows[0];
  },

  updatePaymentUrl: async (order_id, payment_url) => {
    await pool.query('UPDATE orders SET payment_url = $1 WHERE order_id = $2', [payment_url, order_id]);
  },

  setPaymentUrl: async (order_id, payment_url) => {
    await pool.query('UPDATE orders SET payment_url = $1 WHERE order_id = $2', [payment_url, order_id]);
  },

  getByOrderId: async (order_id) => {
    const res = await pool.query('SELECT * FROM orders WHERE order_id = $1', [order_id]);
    return res.rows[0] || null;
  },

  getById: async (order_id) => {
    const res = await pool.query('SELECT * FROM orders WHERE order_id = $1', [order_id]);
    return res.rows[0] || null;
  },

  getByEmailOrWaPending: async (email, wa) => {
    if (email) {
      const res = await pool.query(
        "SELECT * FROM orders WHERE LOWER(pembeli_email) = LOWER($1) AND status = 'PENDING' ORDER BY id DESC LIMIT 1",
        [email]
      );
      if (res.rows[0]) return res.rows[0];
    }
    if (wa) {
      const cleanWa = String(wa).replace(/\D/g, '').slice(-8);
      if (cleanWa.length >= 6) {
        const res = await pool.query(
          "SELECT * FROM orders WHERE pembeli_wa LIKE $1 AND status = 'PENDING' ORDER BY id DESC LIMIT 1",
          [`%${cleanWa}%`]
        );
        if (res.rows[0]) return res.rows[0];
      }
    }
    return null;
  },

  getByRef: async (ref_code) => {
    const res = await pool.query('SELECT * FROM orders WHERE ref_code = $1 ORDER BY id DESC', [ref_code]);
    return res.rows;
  },

  getUplineOrders: async (upline_ref) => {
    const res = await pool.query('SELECT * FROM orders WHERE upline_ref = $1 ORDER BY id DESC', [upline_ref]);
    return res.rows;
  },

  getByToken: async (token) => {
    const res = await pool.query("SELECT * FROM orders WHERE download_token = $1 AND status = 'PAID'", [token]);
    return res.rows[0] || null;
  },

  markAsPaid: async (order_id) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const oRes = await client.query('SELECT * FROM orders WHERE order_id = $1 FOR UPDATE', [order_id]);
      const order = oRes.rows[0];
      if (!order) {
        await client.query('ROLLBACK');
        return null;
      }
      if (order.status === 'PAID') {
        await client.query('COMMIT');
        return order;
      }

      const now = new Date().toISOString();
      const upd = await client.query(
        "UPDATE orders SET status = 'PAID', paid_at = $1 WHERE order_id = $2 AND status != 'PAID'",
        [now, order_id]
      );
      if (upd.rowCount > 0) {
        if (order.ref_code && order.komisi_mitra > 0) {
          await client.query(
            'UPDATE mitra SET total_komisi = total_komisi + $1, saldo_tersedia = saldo_tersedia + $1 WHERE ref_code = $2',
            [order.komisi_mitra, order.ref_code]
          );
        }
        if (order.upline_ref && order.komisi_upline > 0) {
          await client.query(
            'UPDATE mitra SET total_komisi = total_komisi + $1, saldo_tersedia = saldo_tersedia + $1 WHERE ref_code = $2',
            [order.komisi_upline, order.upline_ref]
          );
        }
      }
      await client.query('COMMIT');
      const finalRes = await pool.query('SELECT * FROM orders WHERE order_id = $1', [order_id]);
      return finalRes.rows[0];
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
};

const Withdrawals = {
  getByMitraId: async (mitra_id) => {
    const res = await pool.query('SELECT * FROM withdrawals WHERE mitra_id = $1 ORDER BY id DESC', [mitra_id]);
    return res.rows;
  },

  getAll: async (statusFilter = null) => {
    let query = `
      SELECT w.*, m.nama AS mitra_nama, m.ref_code, m.whatsapp AS mitra_wa,
             m.bank_nama, m.bank_nomor, m.bank_pemilik
      FROM withdrawals w
      LEFT JOIN mitra m ON w.mitra_id = m.id
    `;
    const params = [];
    if (statusFilter && ['PENDING', 'PAID', 'REJECTED'].includes(statusFilter)) {
      query += ' WHERE w.status = $1';
      params.push(statusFilter);
    }
    query += ' ORDER BY w.id DESC';
    const res = await pool.query(query, params);
    return res.rows;
  },

  updateStatus: async (id, newStatus, adminNote = '') => {
    if (!['PAID', 'REJECTED'].includes(newStatus)) {
      throw new Error('Status WD tidak valid.');
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const wRes = await client.query('SELECT * FROM withdrawals WHERE id = $1 FOR UPDATE', [id]);
      const wd = wRes.rows[0];
      if (!wd) throw new Error('Data penarikan tidak ditemukan.');
      if (wd.status !== 'PENDING') throw new Error('Penarikan ini sudah diproses sebelumnya.');

      const now = new Date().toISOString();
      await client.query(
        "UPDATE withdrawals SET status = $1, admin_note = $2, processed_at = $3 WHERE id = $4 AND status = 'PENDING'",
        [newStatus, adminNote || null, now, id]
      );

      if (newStatus === 'REJECTED') {
        await client.query('UPDATE mitra SET saldo_tersedia = saldo_tersedia + $1 WHERE id = $2', [wd.nominal, wd.mitra_id]);
      }

      await client.query('COMMIT');
      const finalRes = await pool.query('SELECT * FROM withdrawals WHERE id = $1', [id]);
      return finalRes.rows[0];
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }
};

const getPublicSummary = async () => {
  const mRes = await pool.query('SELECT COUNT(*)::int AS count FROM mitra');
  const oRes = await pool.query("SELECT COUNT(*)::int AS count, COALESCE(SUM(harga), 0)::int AS omzet, COALESCE(SUM(komisi_mitra + komisi_upline), 0)::int AS komisi FROM orders WHERE status = 'PAID'");
  return {
    total_mitra: mRes.rows[0].count,
    total_buku_terjual: oRes.rows[0].count,
    total_komisi_tersalurkan: oRes.rows[0].komisi
  };
};

module.exports = { pool, Mitra, Orders, Withdrawals, getPublicSummary, isPostgres: true };
