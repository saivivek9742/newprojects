// Smart Food Recovery API: Express + SQLite + JWT
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const SECRET = process.env.JWT_SECRET;
if (!SECRET) throw new Error("Set JWT_SECRET in backend/.env");

// Admin is deliberately not available through public registration
const ROLES = ["Donor", "Volunteer", "NGO", "Animal Organization", "Organic Recovery Organization"];

const db = new DatabaseSync(process.env.DB_FILE || "food.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL, role TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS donations (
    id INTEGER PRIMARY KEY, donor_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL, quantity TEXT NOT NULL, address TEXT NOT NULL, photo TEXT,
    status TEXT NOT NULL DEFAULT 'POSTED', claimed_by INTEGER REFERENCES users(id));
`);

fs.mkdirSync("uploads", { recursive: true });
const types = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads",
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + types[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, Object.hasOwn(types, file.mimetype)),
});

const app = express();
app.use(express.json());
app.use((req, res, next) => { req.body ??= {}; next(); });
app.use("/uploads", express.static("uploads"));

// Checks the token and, optionally, the user's role
const auth = (...roles) => (req, res, next) => {
  try {
    req.user = jwt.verify((req.headers.authorization || "").replace("Bearer ", ""), SECRET);
  } catch {
    return res.status(401).json({ error: "Please log in" });
  }
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: "Not allowed for your role" });
  next();
};

const session = (u) => ({
  token: jwt.sign({ id: u.id, role: u.role }, SECRET, { expiresIn: "2h" }),
  user: { name: u.name, role: u.role },
});

app.post("/api/register", (req, res) => {
  const { name, email, password, role } = req.body;
  if (![name, email, password].every((v) => typeof v === "string" && v) || password.length < 8 || !ROLES.includes(role))
    return res.status(400).json({ error: "Fill all fields (password: 8+ characters)" });
  try {
    const r = db.prepare("INSERT INTO users (name,email,password,role) VALUES (?,?,?,?)")
      .run(name, email, bcrypt.hashSync(password, 10), role);
    res.status(201).json(session({ id: Number(r.lastInsertRowid), name, role }));
  } catch (e) {
    if (!e.message.includes("UNIQUE")) throw e;
    res.status(409).json({ error: "Email already registered" });
  }
});

app.post("/api/login", (req, res) => {
  const u = db.prepare("SELECT * FROM users WHERE email = ?").get(String(req.body.email));
  if (!u || !bcrypt.compareSync(String(req.body.password), u.password))
    return res.status(401).json({ error: "Wrong email or password" });
  res.json(session(u));
});

app.post("/api/donations", auth("Donor"), upload.single("photo"), (req, res) => {
  const { title, quantity, address } = req.body;
  if (!title || !quantity || !address) return res.status(400).json({ error: "Fill all fields" });
  db.prepare("INSERT INTO donations (donor_id,title,quantity,address,photo) VALUES (?,?,?,?,?)")
    .run(req.user.id, title, quantity, address, req.file ? "/uploads/" + req.file.filename : null);
  res.status(201).json({ ok: true });
});

// Donors see their own posts; other roles see open posts and ones they claimed
app.get("/api/donations", auth(), (req, res) => {
  const where = req.user.role === "Donor" ? "donor_id = ?" : "status = 'POSTED' OR claimed_by = ?";
  res.json(db.prepare(`SELECT * FROM donations WHERE ${where} ORDER BY id DESC`).all(req.user.id));
});

app.post("/api/donations/:id/claim", auth(...ROLES.slice(1)), (req, res) => {
  const r = db.prepare("UPDATE donations SET status='CLAIMED', claimed_by=? WHERE id=? AND status='POSTED'")
    .run(req.user.id, req.params.id);
  r.changes ? res.json({ ok: true }) : res.status(409).json({ error: "Not available" });
});

// Send errors (for example a photo over 2 MB) as JSON so the page can show them
app.use((err, req, res, next) => {
  const tooBig = err.code === "LIMIT_FILE_SIZE";
  res.status(tooBig ? 413 : err.status || 500).json({ error: tooBig ? "Photo must be under 2 MB" : "Request failed" });
});

app.listen(process.env.PORT || 5000, () => console.log("API running"));
