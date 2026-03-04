const express = require("express");
const { Pool } = require("pg");
const Redis = require("ioredis");
const amqplib = require("amqplib");

const app = express();
app.use(express.json());

// ── Database ──
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

// ── Redis ──
const redis = new Redis(process.env.REDIS_URL);

// ── RabbitMQ ──
let channel = null;
async function connectRabbit() {
  try {
    const conn = await amqplib.connect(process.env.RABBITMQ_URL);
    channel = await conn.createChannel();
    await channel.assertExchange("events", "topic", { durable: true });
    console.log("[User Service] Connected to RabbitMQ");
  } catch (err) {
    console.error("[User Service] RabbitMQ connection failed, retrying in 5s...");
    setTimeout(connectRabbit, 5000);
  }
}
connectRabbit();

// ── Init DB ──
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
  console.log("[User Service] Database initialized");
}
initDB();

// ── Routes ──

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", service: "user-service" });
});

// List users
app.get("/api/users", async (req, res) => {
  try {
    const cached = await redis.get("users:all");
    if (cached) {
      return res.json({ source: "cache", data: JSON.parse(cached) });
    }
    const { rows } = await pool.query("SELECT * FROM users ORDER BY id DESC");
    await redis.set("users:all", JSON.stringify(rows), "EX", 30);
    res.json({ source: "database", data: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user by ID
app.get("/api/users/:id", async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT * FROM users WHERE id = $1", [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: "User not found" });
    res.json({ data: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create user
app.post("/api/users", async (req, res) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) return res.status(400).json({ error: "name and email are required" });

    const { rows } = await pool.query(
      "INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *",
      [name, email]
    );

    await redis.del("users:all");

    if (channel) {
      channel.publish("events", "user.created", Buffer.from(JSON.stringify(rows[0])));
    }

    res.status(201).json({ data: rows[0] });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "Email already exists" });
    res.status(500).json({ error: err.message });
  }
});

// ── Start ──
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`[User Service] Running on port ${PORT}`));
