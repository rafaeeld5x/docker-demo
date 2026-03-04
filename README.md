# 🐳 Docker Microservices Demo

Projeto educacional que demonstra **containers** e **microserviços** com Docker.

## Arquitetura

```
Frontend (React) → API Gateway (nginx) → ┬─ User Service    (Node.js + PostgreSQL + Redis)
                                          ├─ Product Service (Node.js + PostgreSQL + Redis)
                                          └─ Order Service   (Python/FastAPI + PostgreSQL + RabbitMQ)
```

**10 containers** orquestrados com `docker-compose`:
- 1 Frontend (React/Vite + nginx)
- 1 API Gateway (nginx reverse proxy)
- 3 Microserviços (2 Node.js + 1 Python)
- 3 Bancos PostgreSQL (um por serviço — isolamento de dados)
- 1 Redis (cache)
- 1 RabbitMQ (mensageria entre serviços)

## Conceitos Demonstrados

| Conceito | Onde ver |
|---|---|
| **Container isolado** | Cada serviço tem seu próprio Dockerfile |
| **Docker Compose** | `docker-compose.yml` orquestra tudo |
| **API Gateway** | nginx roteia `/api/users`, `/api/products`, `/api/orders` |
| **Database per service** | Cada serviço tem seu banco PostgreSQL |
| **Cache** | Product Service usa Redis para cache |
| **Mensageria** | Order Service publica eventos no RabbitMQ |
| **Health checks** | Todos os serviços expõem `/health` |
| **Service discovery** | Containers se encontram por nome via Docker network |
| **Multi-language** | Node.js + Python convivem na mesma arquitetura |

## Como Usar

### Pré-requisitos
- [Docker](https://docker.com) instalado
- [Docker Compose](https://docs.docker.com/compose/) (incluído no Docker Desktop)

### Subir o projeto
```bash
# Buildar e iniciar todos os containers
docker-compose up --build -d

# Ou usar o Makefile
make up
```

### Acessar
| Serviço | URL |
|---|---|
| Frontend (Dashboard) | http://localhost:3000 |
| API Gateway | http://localhost:8080 |
| RabbitMQ Management | http://localhost:15672 (guest/guest) |

### Testar as APIs
```bash
# Criar um usuário
curl -X POST http://localhost:8080/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Maria","email":"maria@email.com"}'

# Criar um produto
curl -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Notebook","price":3500,"stock":10}'

# Criar um pedido (valida usuário e produto via chamadas entre serviços)
curl -X POST http://localhost:8080/api/orders \
  -H "Content-Type: application/json" \
  -d '{"user_id":1,"product_id":1,"quantity":2}'
```

### Comandos úteis
```bash
make ps        # Status dos containers
make logs      # Ver logs em tempo real
make log s=order-service  # Logs de um serviço específico
make restart   # Reiniciar tudo
make down      # Parar tudo
make clean     # Remover tudo (containers + volumes + imagens)
```

## Estrutura do Projeto

```
docker-demo/
├── docker-compose.yml        # Orquestração dos containers
├── Makefile                  # Atalhos de comando
├── gateway/
│   ├── Dockerfile
│   └── nginx.conf            # Reverse proxy config
├── frontend/
│   ├── Dockerfile            # Multi-stage build
│   ├── nginx.conf            # SPA + API proxy
│   └── src/
│       ├── App.jsx           # Dashboard React
│       └── index.css         # Dark theme UI
└── services/
    ├── user-service/         # Node.js + Express
    ├── product-service/      # Node.js + Express + Redis
    └── order-service/        # Python + FastAPI + RabbitMQ
```
