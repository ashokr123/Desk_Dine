const crypto = require("node:crypto");
const { promisify } = require("node:util");
require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");
const nodemailer = require("nodemailer");
const path = require("node:path");

const app = express();
const PORT = process.env.PORT || 3000;
const scrypt = promisify(crypto.scrypt);
const databaseSettings = ["MYSQL_HOST", "MYSQL_USER", "MYSQL_PASSWORD", "MYSQL_DATABASE"];
const configuredDatabaseSettings = databaseSettings.filter((setting) => process.env[setting]);

if (configuredDatabaseSettings.length > 0 && configuredDatabaseSettings.length !== databaseSettings.length) {
  throw new Error(`Set all MySQL settings: ${databaseSettings.join(", ")}.`);
}

const pool = configuredDatabaseSettings.length === databaseSettings.length
  ? mysql.createPool({
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD,
      database: process.env.MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
      charset: "utf8mb4",
    })
  : null;
const mailTransport = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;
const receiptSendTimes = new Map();

function validateReceiptDetails(receipt) {
  if (
    !receipt ||
    typeof receipt.bill !== "string" || !/^DD\d{8}$/.test(receipt.bill) ||
    !["UPI", "Card", "Cash"].includes(receipt.mode) ||
    typeof receipt.date !== "string" || receipt.date.length > 100 ||
    !Number.isFinite(receipt.total) || receipt.total < 0 ||
    !Array.isArray(receipt.items) || receipt.items.length < 1 || receipt.items.length > 50
  ) {
    return "The receipt details are invalid.";
  }

  const validItems = receipt.items.every((item) =>
    item && typeof item.name === "string" && item.name.length > 0 && item.name.length <= 160 &&
    typeof item.counter === "string" && item.counter.length > 0 && item.counter.length <= 120 &&
    Number.isInteger(item.qty) && item.qty > 0 && item.qty <= 99 &&
    Number.isFinite(item.price) && item.price >= 0 && item.price <= 100_000,
  );
  const calculatedTotal = validItems ? receipt.items.reduce((sum, item) => sum + item.qty * item.price, 0) : NaN;
  return validItems && Math.abs(calculatedTotal - receipt.total) <= 0.01
    ? null
    : "The receipt items or total are invalid.";
}

app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/logos", express.static(path.join(__dirname, "logos")));

app.get("/api/health", (_req, res) => res.json({
  status: "ok",
  app: "Desk Dine",
  databaseConfigured: Boolean(pool),
}));

app.post("/api/orders", async (req, res, next) => {
  if (!pool) {
    return res.status(503).json({ error: "Order storage is unavailable. Configure the MySQL connection and restart the server." });
  }

  const { email, receipt } = req.body || {};
  const userId = req.body?.userId ?? null;
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: "Enter a valid receipt email address." });
  }
  if (userId !== null && (!Number.isSafeInteger(userId) || userId < 1)) {
    return res.status(400).json({ error: "The user account is invalid." });
  }
  const receiptError = validateReceiptDetails(receipt);
  if (receiptError) return res.status(400).json({ error: receiptError });

  try {
    if (userId !== null) {
      const [users] = await pool.execute(
        "SELECT id FROM users WHERE id = ? AND email = ? LIMIT 1",
        [userId, cleanEmail],
      );
      if (!users.length) return res.status(400).json({ error: "The receipt email does not match the user account." });
    }

    const [result] = await pool.execute(
      "INSERT INTO user_orders (user_id, receipt_email, bill_number, payment_mode, total, items) VALUES (?, ?, ?, ?, ?, ?)",
      [userId, cleanEmail, receipt.bill, receipt.mode, receipt.total, JSON.stringify(receipt.items)],
    );
    return res.status(201).json({ message: "Order saved.", orderId: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "This bill number has already been saved." });
    }
    return next(error);
  }
});

app.post("/api/receipts/email", async (req, res, next) => {
  if (!mailTransport) {
    return res.status(503).json({ error: "Receipt email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM." });
  }

  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const recentSends = (receiptSendTimes.get(ip) || []).filter((sentAt) => now - sentAt < 60_000);
  if (recentSends.length >= 5) {
    return res.status(429).json({ error: "Too many receipt emails. Try again in a minute." });
  }

  const { email, receipt } = req.body || {};
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: "Enter a valid receipt email address." });
  }
  const receiptError = validateReceiptDetails(receipt);
  if (receiptError) return res.status(400).json({ error: receiptError });

  const items = receipt.items;
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[character]);
  const itemRows = items.map((item) =>
    `<tr><td>${escapeHtml(item.name)} × ${item.qty}<br><small>${escapeHtml(item.counter)}</small></td><td>₹${item.qty * item.price}</td></tr>`,
  ).join("");
  const textItems = items.map((item) => `${item.name} × ${item.qty} (${item.counter}): ₹${item.qty * item.price}`).join("\n");

  try {
    await mailTransport.sendMail({
      from: process.env.SMTP_FROM,
      to: cleanEmail,
      subject: `Desk Dine receipt ${receipt.bill}`,
      text: `Desk Dine receipt\nBill: ${receipt.bill}\nDate: ${receipt.date}\n\n${textItems}\n\nTotal: ₹${receipt.total}\nPayment: ${receipt.mode}`,
      html: `<h1>Desk Dine receipt</h1><p>Bill ${escapeHtml(receipt.bill)} · ${escapeHtml(receipt.date)}</p><table><tbody>${itemRows}</tbody></table><p><strong>Total: ₹${receipt.total}</strong></p><p>Payment: ${escapeHtml(receipt.mode)}</p>`,
    });
    recentSends.push(now);
    receiptSendTimes.set(ip, recentSends);
    return res.json({ message: "Receipt email sent." });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/register", async (req, res, next) => {
  if (!pool) {
    return res.status(503).json({ error: "Account storage is unavailable. Configure the MySQL connection and restart the server." });
  }

  const { firstName, lastName, phone, email, password } = req.body || {};
  const cleanFirstName = typeof firstName === "string" ? firstName.trim() : "";
  const cleanLastName = typeof lastName === "string" ? lastName.trim() : "";
  const cleanPhone = typeof phone === "string" ? phone.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!cleanFirstName || cleanFirstName.length > 80 || !cleanLastName || cleanLastName.length > 80) {
    return res.status(400).json({ error: "Enter a first and last name of no more than 80 characters." });
  }
  if (!/^\d{10}$/.test(cleanPhone)) {
    return res.status(400).json({ error: "Enter a valid 10-digit phone number." });
  }
  if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128 ||
    !/[A-Za-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return res.status(400).json({
      error: "Password must be 8-128 characters and include a letter, a number, and a special character.",
    });
  }

  try {
    const salt = crypto.randomBytes(16);
    const passwordHash = await scrypt(password, salt, 64);
    const [result] = await pool.execute(
      "INSERT INTO users (first_name, last_name, phone, email, password_hash, password_salt) VALUES (?, ?, ?, ?, ?, ?)",
      [cleanFirstName, cleanLastName, cleanPhone, cleanEmail, passwordHash.toString("hex"), salt.toString("hex")],
    );
    return res.status(201).json({
      message: "Account created. You can now log in.",
      user: { id: result.insertId, firstName: cleanFirstName, lastName: cleanLastName, email: cleanEmail },
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "An account with that email or phone number already exists." });
    }
    return next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  if (!pool) {
    return res.status(503).json({ error: "Account storage is unavailable. Configure the MySQL connection and restart the server." });
  }

  const { identifier, password } = req.body || {};
  const cleanIdentifier = typeof identifier === "string" ? identifier.trim() : "";
  if (!cleanIdentifier || cleanIdentifier.length > 254 || typeof password !== "string" || password.length > 128) {
    return res.status(400).json({ error: "Enter your email or phone number and password." });
  }

  try {
    const lookupColumn = cleanIdentifier.includes("@") ? "email" : "phone";
    const normalizedIdentifier = lookupColumn === "email" ? cleanIdentifier.toLowerCase() : cleanIdentifier;
    const [users] = await pool.execute(
      `SELECT id, first_name, last_name, email, password_hash, password_salt FROM users WHERE ${lookupColumn} = ? LIMIT 1`,
      [normalizedIdentifier],
    );
    if (!users.length) return res.status(401).json({ error: "Incorrect email/phone number or password." });

    const user = users[0];
    const passwordHash = await scrypt(password, Buffer.from(user.password_salt, "hex"), 64);
    const expectedHash = Buffer.from(user.password_hash, "hex");
    if (passwordHash.length !== expectedHash.length || !crypto.timingSafeEqual(passwordHash, expectedHash)) {
      return res.status(401).json({ error: "Incorrect email/phone number or password." });
    }

    return res.json({
      message: "Login successful.",
      user: { id: user.id, firstName: user.first_name, lastName: user.last_name, email: user.email },
    });
  } catch (error) {
    return next(error);
  }
});

// Demo-only OTP endpoint. Replace with an SMS/email provider before production.
app.post("/api/demo-otp", (req, res) => {
  const { destination } = req.body || {};
  if (!destination) return res.status(400).json({ error: "Enter an email or phone number." });
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  res.json({ message: "Demo OTP generated.", demoOtp: otp, expiresInSeconds: 300 });
});

app.use((_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.use((error, _req, res, _next) => {
  console.error("Request failed:", error);
  res.status(500).json({ error: "The request could not be completed. Check the server and database logs." });
});

async function start() {
  if (pool) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        first_name VARCHAR(80) NOT NULL,
        last_name VARCHAR(80) NOT NULL,
        phone CHAR(10) NOT NULL UNIQUE,
        email VARCHAR(254) NOT NULL UNIQUE,
        password_hash CHAR(128) NOT NULL,
        password_salt CHAR(32) NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_orders (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NULL,
        receipt_email VARCHAR(254) NOT NULL,
        bill_number CHAR(10) NOT NULL UNIQUE,
        payment_mode ENUM('UPI', 'Card', 'Cash') NOT NULL,
        total DECIMAL(10,2) UNSIGNED NOT NULL,
        items JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_user_orders_user_created (user_id, created_at),
        CONSTRAINT fk_user_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  app.listen(PORT, () => console.log(`Desk Dine running at http://localhost:${PORT}`));
}

start().catch((error) => {
  if (error.code === "ER_ACCESS_DENIED_ERROR") {
    console.error(
      `Unable to connect to MySQL: access denied for ${process.env.MYSQL_USER || "configured user"}@${process.env.MYSQL_HOST || "configured host"}. Verify MYSQL_USER, MYSQL_PASSWORD, MYSQL_HOST, and that this MySQL account is allowed to connect from that host.`,
    );
  } else {
    console.error("Unable to start Desk Dine:", error);
  }
  process.exitCode = 1;
});
