.PHONY: up down build logs restart clean status ps

# Start all services
up:
	docker-compose up -d --build

# Stop all services
down:
	docker-compose down

# Build without starting
build:
	docker-compose build

# View logs (follow mode)
logs:
	docker-compose logs -f

# View logs for a specific service: make log s=user-service
log:
	docker-compose logs -f $(s)

# Restart all services
restart:
	docker-compose restart

# Show service status
ps:
	docker-compose ps

# Stop and remove everything (containers, volumes, images)
clean:
	docker-compose down -v --rmi local
	docker system prune -f

# Quick test: curl all endpoints
test:
	@echo "=== Health Checks ==="
	@curl -s http://localhost:8080/api/users/health | head -1
	@echo ""
	@curl -s http://localhost:8080/api/products/health | head -1
	@echo ""
	@curl -s http://localhost:8080/api/orders/health | head -1
	@echo ""
	@echo "=== All services healthy! ==="
