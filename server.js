const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');

const db = mysql.createPool({
  host: 'localhost', user: 'root', password: '',
  database: 'electronics_shop'
});

const app = express();
app.use(express.json());
app.use(express.static('public'));
app.use(session({ secret: 'x', resave: false, saveUninitialized: false }));

const auth = (req, res, next) =>
  req.session.uid ? next() : res.status(401).json({ error: 'вход' });
const admin = (req, res, next) =>
  req.session.role === 'admin' ? next() : res.status(403).json({ error: 'нет' });

app.get('/api/products', async (req, res) => {
  const [r] = await db.query(`
    SELECT p.*, c.name category, b.name brand,
      (SELECT url FROM product_images WHERE product_id=p.id LIMIT 1) image
    FROM products p
    JOIN categories c ON c.id=p.category_id
    JOIN brands b ON b.id=p.brand_id`);
  res.json(r);
});

app.get('/api/categories', async (_, res) =>
  res.json((await db.query('SELECT * FROM categories'))[0]));

app.post('/api/register', async (req, res) => {
  const { email, password } = req.body;
  try {
    await db.query('INSERT INTO users (email,password_hash) VALUES (?,?)',
      [email, await bcrypt.hash(password, 10)]);
    res.json({ ok: true });
  } catch { res.status(400).json({ error: 'занят' }); }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const [r] = await db.query('SELECT * FROM users WHERE email=?', [email]);
  const u = r[0];
  if (!u || !await bcrypt.compare(password, u.password_hash))
    return res.status(400).json({ error: 'неверно' });
  req.session.uid = u.id;
  req.session.role = u.role;
  res.json({ ok: true, role: u.role });
});

app.post('/api/logout', (req, res) =>
  req.session.destroy(() => res.json({ ok: true })));

app.get('/api/me', (req, res) =>
  res.json({ uid: req.session.uid || null, role: req.session.role || null }));

app.get('/api/cart', auth, async (req, res) => {
  const [r] = await db.query(`
    SELECT ci.*, p.name, p.price FROM cart_items ci
    JOIN products p ON p.id=ci.product_id
    WHERE ci.user_id=?`, [req.session.uid]);
  res.json(r);
});

app.post('/api/cart', auth, async (req, res) => {
  const { product_id, quantity } = req.body;
  await db.query(`
    INSERT INTO cart_items (user_id,product_id,quantity)
    VALUES (?,?,?)
    ON DUPLICATE KEY UPDATE quantity=quantity+VALUES(quantity)`,
    [req.session.uid, product_id, quantity]);
  res.json({ ok: true });
});

app.delete('/api/cart/:id', auth, async (req, res) => {
  await db.query('DELETE FROM cart_items WHERE user_id=? AND product_id=?',
    [req.session.uid, req.params.id]);
  res.json({ ok: true });
});

app.post('/api/checkout', auth, async (req, res) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [items] = await conn.query(`
      SELECT ci.product_id, ci.quantity, p.price, p.stock
      FROM cart_items ci JOIN products p ON p.id=ci.product_id
      WHERE ci.user_id=? FOR UPDATE`, [req.session.uid]);
    let total = 0;
    for (const it of items) {
      if (it.stock < it.quantity) throw new Error('мало товара');
      total += it.price * it.quantity;
    }
    const [o] = await conn.query(
      'INSERT INTO orders (user_id,total) VALUES (?,?)',
      [req.session.uid, total]);
    for (const it of items) {
      await conn.query(
        'INSERT INTO order_items (order_id,product_id,quantity,price) VALUES (?,?,?,?)',
        [o.insertId, it.product_id, it.quantity, it.price]);
      await conn.query('UPDATE products SET stock=stock-? WHERE id=?',
        [it.quantity, it.product_id]);
    }
    await conn.query('DELETE FROM cart_items WHERE user_id=?', [req.session.uid]);
    await conn.commit();
    res.json({ ok: true, orderId: o.insertId });
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally { conn.release(); }
});

app.get('/api/admin/orders', admin, async (_, res) =>
  res.json((await db.query(`
    SELECT o.*, u.email FROM orders o
    JOIN users u ON u.id=o.user_id ORDER BY o.id DESC`))[0]));

app.patch('/api/admin/orders/:id', admin, async (req, res) => {
  await db.query('UPDATE orders SET status=? WHERE id=?',
    [req.body.status, req.params.id]);
  res.json({ ok: true });
});

app.listen(3000, () => console.log('http://localhost:3000'));