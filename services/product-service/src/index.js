const express = require("express");
const { Pool } = require("pg");
const Redis = require("ioredis");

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

// ── Redis (cache layer) ──
const redis = new Redis(process.env.REDIS_URL);

// ── Init DB ──
async function initDB() {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name VARCHAR(200) NOT NULL,
      description TEXT DEFAULT '',
      price DECIMAL(10,2) NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `);
    console.log("[Product Service] Database initialized");
}
initDB();

// ── Routes ──

// Health check
app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "product-service" });
});

// List products (with Redis cache)
app.get("/api/products", async (req, res) => {
    try {
        const cached = await redis.get("products:all");
        if (cached) {
            return res.json({ source: "cache", data: JSON.parse(cached) });
        }
        const { rows } = await pool.query("SELECT * FROM products ORDER BY id DESC");
        await redis.set("products:all", JSON.stringify(rows), "EX", 60);
        res.json({ source: "database", data: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get product by ID
app.get("/api/products/:id", async (req, res) => {
    try {
        const cacheKey = `product:${req.params.id}`;
        const cached = await redis.get(cacheKey);
        if (cached) {
            return res.json({ source: "cache", data: JSON.parse(cached) });
        }
        const { rows } = await pool.query("SELECT * FROM products WHERE id = $1", [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ error: "Product not found" });
        await redis.set(cacheKey, JSON.stringify(rows[0]), "EX", 60);
        res.json({ source: "database", data: rows[0] });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create product
app.post("/api/products", async (req, res) => {
    try {
        const { name, description, price, stock } = req.body;
        if (!name || price === undefined) {
            return res.status(400).json({ error: "name and price are required" });
        }

        const { rows } = await pool.query(
            "INSERT INTO products (name, description, price, stock) VALUES ($1, $2, $3, $4) RETURNING *",
            [name, description || "", price, stock || 0]
        );

        await redis.del("products:all");

        res.status(201).json({ data: rows[0] });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── Start ──
const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`[Product Service] Running on port ${PORT}`));
