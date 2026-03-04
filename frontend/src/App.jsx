import { useState, useEffect, useCallback } from 'react';

const API = '/api';

function App() {
    const [activeTab, setActiveTab] = useState('users');
    const [toast, setToast] = useState(null);

    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    }, []);

    return (
        <div className="app">
            <header className="header">
                <h1>🐳 Docker Microservices</h1>
                <p>Dashboard para gerenciar os microserviços containerizados</p>
            </header>

            <div className="architecture">
                <h3>Arquitetura</h3>
                <div className="arch-flow">
                    <div className="arch-node"><span className="dot blue"></span>Frontend</div>
                    <span className="arch-arrow">→</span>
                    <div className="arch-node"><span className="dot purple"></span>API Gateway</div>
                    <span className="arch-arrow">→</span>
                    <div className="arch-node"><span className="dot green"></span>User Service</div>
                    <div className="arch-node"><span className="dot orange"></span>Product Service</div>
                    <div className="arch-node"><span className="dot cyan"></span>Order Service</div>
                </div>
            </div>

            <div className="tabs">
                {['users', 'products', 'orders'].map(tab => (
                    <button
                        key={tab}
                        className={`tab ${activeTab === tab ? 'active' : ''}`}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab === 'users' ? '👤 Usuários' : tab === 'products' ? '📦 Produtos' : '🛒 Pedidos'}
                    </button>
                ))}
            </div>

            {activeTab === 'users' && <UsersPanel showToast={showToast} />}
            {activeTab === 'products' && <ProductsPanel showToast={showToast} />}
            {activeTab === 'orders' && <OrdersPanel showToast={showToast} />}

            {toast && (
                <div className={`toast toast-${toast.type}`}>{toast.message}</div>
            )}
        </div>
    );
}


function UsersPanel({ showToast }) {
    const [users, setUsers] = useState([]);
    const [source, setSource] = useState('');
    const [form, setForm] = useState({ name: '', email: '' });
    const [loading, setLoading] = useState(false);

    const fetchUsers = useCallback(async () => {
        try {
            const res = await fetch(`${API}/users`);
            const json = await res.json();
            setUsers(json.data || []);
            setSource(json.source || '');
        } catch {
            showToast('Erro ao carregar usuários', 'error');
        }
    }, [showToast]);

    useEffect(() => { fetchUsers(); }, [fetchUsers]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name || !form.email) return;
        setLoading(true);
        try {
            const res = await fetch(`${API}/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error);
            }
            setForm({ name: '', email: '' });
            showToast('Usuário criado com sucesso!');
            fetchUsers();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="panel">
            <div className="card">
                <h3>Novo Usuário</h3>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Nome</label>
                        <input
                            placeholder="Ex: João Silva"
                            value={form.name}
                            onChange={e => setForm({ ...form, name: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label>Email</label>
                        <input
                            type="email"
                            placeholder="Ex: joao@email.com"
                            value={form.email}
                            onChange={e => setForm({ ...form, email: e.target.value })}
                        />
                    </div>
                    <button className="btn btn-primary" disabled={loading}>
                        {loading ? 'Criando...' : '+ Criar Usuário'}
                    </button>
                </form>
            </div>
            <div className="card">
                <h3>Usuários Cadastrados</h3>
                {source && (
                    <span className={`source-badge ${source === 'cache' ? 'source-cache' : 'source-database'}`}>
                        {source === 'cache' ? '⚡ Cache (Redis)' : '🗄️ Database (PostgreSQL)'}
                    </span>
                )}
                {users.length === 0 ? (
                    <div className="empty">Nenhum usuário cadastrado</div>
                ) : (
                    <div className="list">
                        {users.map(u => (
                            <div key={u.id} className="list-item">
                                <div className="list-item-info">
                                    <h4>{u.name}</h4>
                                    <p>{u.email}</p>
                                </div>
                                <span className="badge badge-blue">#{u.id}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}


function ProductsPanel({ showToast }) {
    const [products, setProducts] = useState([]);
    const [source, setSource] = useState('');
    const [form, setForm] = useState({ name: '', description: '', price: '', stock: '' });
    const [loading, setLoading] = useState(false);

    const fetchProducts = useCallback(async () => {
        try {
            const res = await fetch(`${API}/products`);
            const json = await res.json();
            setProducts(json.data || []);
            setSource(json.source || '');
        } catch {
            showToast('Erro ao carregar produtos', 'error');
        }
    }, [showToast]);

    useEffect(() => { fetchProducts(); }, [fetchProducts]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.name || !form.price) return;
        setLoading(true);
        try {
            const res = await fetch(`${API}/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: form.name,
                    description: form.description,
                    price: parseFloat(form.price),
                    stock: parseInt(form.stock) || 0,
                }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error);
            }
            setForm({ name: '', description: '', price: '', stock: '' });
            showToast('Produto criado com sucesso!');
            fetchProducts();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="panel">
            <div className="card">
                <h3>Novo Produto</h3>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Nome</label>
                        <input
                            placeholder="Ex: Pizza Margherita"
                            value={form.name}
                            onChange={e => setForm({ ...form, name: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label>Descrição</label>
                        <input
                            placeholder="Ex: Pizza artesanal"
                            value={form.description}
                            onChange={e => setForm({ ...form, description: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label>Preço (R$)</label>
                        <input
                            type="number"
                            step="0.01"
                            placeholder="49.90"
                            value={form.price}
                            onChange={e => setForm({ ...form, price: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label>Estoque</label>
                        <input
                            type="number"
                            placeholder="100"
                            value={form.stock}
                            onChange={e => setForm({ ...form, stock: e.target.value })}
                        />
                    </div>
                    <button className="btn btn-primary" disabled={loading}>
                        {loading ? 'Criando...' : '+ Criar Produto'}
                    </button>
                </form>
            </div>
            <div className="card">
                <h3>Catálogo de Produtos</h3>
                {source && (
                    <span className={`source-badge ${source === 'cache' ? 'source-cache' : 'source-database'}`}>
                        {source === 'cache' ? '⚡ Cache (Redis)' : '🗄️ Database (PostgreSQL)'}
                    </span>
                )}
                {products.length === 0 ? (
                    <div className="empty">Nenhum produto cadastrado</div>
                ) : (
                    <div className="list">
                        {products.map(p => (
                            <div key={p.id} className="list-item">
                                <div className="list-item-info">
                                    <h4>{p.name}</h4>
                                    <p>{p.description || 'Sem descrição'} · Estoque: {p.stock}</p>
                                </div>
                                <span className="badge badge-green">R$ {parseFloat(p.price).toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}


function OrdersPanel({ showToast }) {
    const [orders, setOrders] = useState([]);
    const [form, setForm] = useState({ user_id: '', product_id: '', quantity: '1' });
    const [loading, setLoading] = useState(false);

    const fetchOrders = useCallback(async () => {
        try {
            const res = await fetch(`${API}/orders`);
            const json = await res.json();
            setOrders(json.data || []);
        } catch {
            showToast('Erro ao carregar pedidos', 'error');
        }
    }, [showToast]);

    useEffect(() => { fetchOrders(); }, [fetchOrders]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.user_id || !form.product_id) return;
        setLoading(true);
        try {
            const res = await fetch(`${API}/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: parseInt(form.user_id),
                    product_id: parseInt(form.product_id),
                    quantity: parseInt(form.quantity) || 1,
                }),
            });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.detail || err.error);
            }
            setForm({ user_id: '', product_id: '', quantity: '1' });
            showToast('Pedido criado com sucesso!');
            fetchOrders();
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    const statusLabel = (s) => {
        if (s === 'pending') return 'Pendente';
        if (s === 'completed') return 'Concluído';
        return s;
    };

    return (
        <div className="panel">
            <div className="card">
                <h3>Novo Pedido</h3>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>ID do Usuário</label>
                        <input
                            type="number"
                            placeholder="Ex: 1"
                            value={form.user_id}
                            onChange={e => setForm({ ...form, user_id: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label>ID do Produto</label>
                        <input
                            type="number"
                            placeholder="Ex: 1"
                            value={form.product_id}
                            onChange={e => setForm({ ...form, product_id: e.target.value })}
                        />
                    </div>
                    <div className="form-group">
                        <label>Quantidade</label>
                        <input
                            type="number"
                            min="1"
                            placeholder="1"
                            value={form.quantity}
                            onChange={e => setForm({ ...form, quantity: e.target.value })}
                        />
                    </div>
                    <button className="btn btn-primary" disabled={loading}>
                        {loading ? 'Criando...' : '+ Criar Pedido'}
                    </button>
                </form>
            </div>
            <div className="card">
                <h3>Pedidos Realizados</h3>
                {orders.length === 0 ? (
                    <div className="empty">Nenhum pedido realizado</div>
                ) : (
                    <div className="list">
                        {orders.map(o => (
                            <div key={o.id} className="list-item">
                                <div className="list-item-info">
                                    <h4>Pedido #{o.id}</h4>
                                    <p>Usuário #{o.user_id} · Produto #{o.product_id} · Qtd: {o.quantity}</p>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <span className="badge badge-orange">{statusLabel(o.status)}</span>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--accent-green)', marginTop: '0.2rem', fontWeight: 600 }}>
                                        R$ {parseFloat(o.total).toFixed(2)}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

export default App;
