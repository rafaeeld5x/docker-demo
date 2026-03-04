import os
import json
import asyncio
from contextlib import asynccontextmanager

import asyncpg
import aio_pika
import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel


# ── Config ──
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "orders-db"),
    "port": int(os.getenv("DB_PORT", 5432)),
    "user": os.getenv("DB_USER", "postgres"),
    "password": os.getenv("DB_PASSWORD", "postgres"),
    "database": os.getenv("DB_NAME", "orders_db"),
}
RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://guest:guest@rabbitmq:5672")
USER_SERVICE_URL = os.getenv("USER_SERVICE_URL", "http://user-service:3001")
PRODUCT_SERVICE_URL = os.getenv("PRODUCT_SERVICE_URL", "http://product-service:3002")

# ── State ──
db_pool: asyncpg.Pool = None
rabbit_channel: aio_pika.Channel = None


async def connect_rabbitmq():
    global rabbit_channel
    for attempt in range(10):
        try:
            connection = await aio_pika.connect_robust(RABBITMQ_URL)
            rabbit_channel = await connection.channel()
            exchange = await rabbit_channel.declare_exchange("events", aio_pika.ExchangeType.TOPIC, durable=True)
            print("[Order Service] Connected to RabbitMQ")
            return exchange
        except Exception:
            print(f"[Order Service] RabbitMQ retry {attempt + 1}/10...")
            await asyncio.sleep(3)
    print("[Order Service] Could not connect to RabbitMQ")
    return None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global db_pool
    # Startup
    db_pool = await asyncpg.create_pool(**DB_CONFIG)
    async with db_pool.acquire() as conn:
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                quantity INTEGER NOT NULL DEFAULT 1,
                total DECIMAL(10,2) NOT NULL DEFAULT 0,
                status VARCHAR(50) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT NOW()
            )
        """)
    print("[Order Service] Database initialized")
    exchange = await connect_rabbitmq()
    app.state.exchange = exchange
    yield
    # Shutdown
    await db_pool.close()


app = FastAPI(title="Order Service", lifespan=lifespan)


class OrderCreate(BaseModel):
    user_id: int
    product_id: int
    quantity: int = 1


# ── Routes ──

@app.get("/health")
async def health():
    return {"status": "ok", "service": "order-service"}


@app.get("/api/orders")
async def list_orders():
    async with db_pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM orders ORDER BY id DESC")
        return {"data": [dict(r) for r in rows]}


@app.get("/api/orders/{order_id}")
async def get_order(order_id: int):
    async with db_pool.acquire() as conn:
        row = await conn.fetchrow("SELECT * FROM orders WHERE id = $1", order_id)
        if not row:
            raise HTTPException(status_code=404, detail="Order not found")
        return {"data": dict(row)}


@app.post("/api/orders", status_code=201)
async def create_order(order: OrderCreate):
    # Validate user exists
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(f"{USER_SERVICE_URL}/api/users/{order.user_id}")
            if resp.status_code != 200:
                raise HTTPException(status_code=400, detail=f"User {order.user_id} not found")
        except httpx.ConnectError:
            raise HTTPException(status_code=503, detail="User service unavailable")

        # Validate product exists and get price
        try:
            resp = await client.get(f"{PRODUCT_SERVICE_URL}/api/products/{order.product_id}")
            if resp.status_code != 200:
                raise HTTPException(status_code=400, detail=f"Product {order.product_id} not found")
            product = resp.json()["data"]
        except httpx.ConnectError:
            raise HTTPException(status_code=503, detail="Product service unavailable")

    total = float(product["price"]) * order.quantity

    async with db_pool.acquire() as conn:
        row = await conn.fetchrow(
            "INSERT INTO orders (user_id, product_id, quantity, total) VALUES ($1, $2, $3, $4) RETURNING *",
            order.user_id, order.product_id, order.quantity, total,
        )

    order_data = dict(row)

    # Publish event to RabbitMQ
    exchange = app.state.exchange
    if exchange:
        try:
            await exchange.publish(
                aio_pika.Message(body=json.dumps(order_data, default=str).encode()),
                routing_key="order.created",
            )
        except Exception as e:
            print(f"[Order Service] Failed to publish event: {e}")

    return {"data": order_data}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", 3003)))
