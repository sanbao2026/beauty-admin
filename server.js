const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'beauty-admin-secret-2026';

// ============ JSON文件存储 ============
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'beauty.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadDB() {
    if (!fs.existsSync(DB_FILE)) {
        return {
            users: [],
            products: [],
            orders: [],
            stockLog: []
        };
    }
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function saveDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// 初始化默认管理员
function initDB() {
    const db = loadDB();
    if (!db.users.find(u => u.role === 'admin')) {
        const hashed = bcrypt.hashSync('admin123', 10);
        db.users.push({
            id: 1,
            username: 'admin',
            password: hashed,
            role: 'admin',
            displayName: '系统管理员',
            createdAt: new Date().toISOString()
        });
        saveDB(db);
        console.log('✅ 默认管理员已创建: admin / admin123');
    }
}

// ============ 中间件 ============
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function authenticate(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ error: '请先登录' });
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (e) {
        return res.status(401).json({ error: '登录已过期' });
    }
}

function authorize(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) return res.status(403).json({ error: '权限不足' });
        next();
    };
}

// ============ 认证 ============
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const db = loadDB();
    const user = db.users.find(u => u.username === username);
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: '用户名或密码错误' });
    }
    const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role, displayName: user.displayName },
        JWT_SECRET, { expiresIn: '30d' }
    );
    res.json({ token, user: { id: user.id, username: user.username, role: user.role, displayName: user.displayName } });
});

app.get('/api/me', authenticate, (req, res) => {
    const db = loadDB();
    const user = db.users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ error: '用户不存在' });
    res.json({ id: user.id, username: user.username, role: user.role, displayName: user.displayName });
});

app.post('/api/users', authenticate, authorize('admin'), (req, res) => {
    const { username, password, role, displayName } = req.body;
    const db = loadDB();
    if (db.users.find(u => u.username === username)) return res.status(400).json({ error: '用户名已存在' });
    if (!password) return res.status(400).json({ error: '密码不能为空' });
    
    const hashed = bcrypt.hashSync(password, 10);
    const newUser = {
        id: Date.now(),
        username,
        password: hashed,
        role: role || 'cs',
        displayName: displayName || username,
        createdAt: new Date().toISOString()
    };
    db.users.push(newUser);
    saveDB(db);
    res.json({ id: newUser.id, username, role: newUser.role, displayName: newUser.displayName });
});

app.get('/api/users', authenticate, authorize('admin'), (req, res) => {
    const db = loadDB();
    const users = db.users.map(u => ({ id: u.id, username: u.username, role: u.role, displayName: u.displayName, createdAt: u.createdAt }));
    res.json(users);
});

app.delete('/api/users/:id', authenticate, authorize('admin'), (req, res) => {
    const db = loadDB();
    const idx = db.users.findIndex(u => u.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: '用户不存在' });
    if (db.users[idx].id === req.user.id) return res.status(400).json({ error: '不能删除自己' });
    db.users.splice(idx, 1);
    saveDB(db);
    res.json({ success: true });
});

// ============ 商品 ============
app.get('/api/products', authenticate, (req, res) => {
    const db = loadDB();
    res.json(db.products);
});

app.post('/api/products', authenticate, authorize('admin'), (req, res) => {
    const { name, brand, category, specs, specData, images, description } = req.body;
    if (!name || !brand || !specs || specs.length === 0) return res.status(400).json({ error: '请填写完整信息' });
    
    const db = loadDB();
    const newProduct = {
        id: Date.now(),
        name, brand, category: category || '护肤品',
        specs, specData, images: images || [],
        description: description || '',
        sales: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    db.products.push(newProduct);
    saveDB(db);
    res.json(newProduct);
});

app.put('/api/products/:id', authenticate, authorize('admin'), (req, res) => {
    const { id } = req.params;
    const db = loadDB();
    const idx = db.products.findIndex(p => p.id === parseInt(id));
    if (idx === -1) return res.status(404).json({ error: '商品不存在' });
    
    const { name, brand, category, specs, specData, images, description } = req.body;
    db.products[idx] = {
        ...db.products[idx],
        name, brand, category: category || '护肤品',
        specs, specData, images: images || [],
        description: description || '',
        updatedAt: new Date().toISOString()
    };
    saveDB(db);
    res.json(db.products[idx]);
});

app.delete('/api/products/:id', authenticate, authorize('admin'), (req, res) => {
    const db = loadDB();
    const idx = db.products.findIndex(p => p.id === parseInt(req.params.id));
    if (idx === -1) return res.status(404).json({ error: '商品不存在' });
    db.products.splice(idx, 1);
    saveDB(db);
    res.json({ success: true });
});

// ============ 订单 ============
app.get('/api/orders', authenticate, (req, res) => {
    const db = loadDB();
    let orders = db.orders;
    const { status, keyword } = req.query;
    
    if (status && status !== 'all') orders = orders.filter(o => o.status === status);
    if (keyword) {
        const kw = keyword.toLowerCase();
        orders = orders.filter(o => 
            o.orderNo.toLowerCase().includes(kw) || 
            (o.buyerName && o.buyerName.toLowerCase().includes(kw)) ||
            (o.buyerPhone && o.buyerPhone.includes(kw))
        );
    }
    orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(orders);
});

app.post('/api/orders', authenticate, authorize('admin', 'cs'), (req, res) => {
    const { buyerName, buyerPhone, buyerAddress, items, totalPrice, remark } = req.body;
    if (!items || !items.length) return res.status(400).json({ error: '订单商品不能为空' });
    
    const db = loadDB();
    const newOrder = {
        id: Date.now(),
        orderNo: 'ORD' + Date.now(),
        buyerName: buyerName || '',
        buyerPhone: buyerPhone || '',
        buyerAddress: buyerAddress || '',
        items,
        totalPrice: totalPrice || items.reduce((s, i) => s + i.price * i.quantity, 0),
        status: 'pending',
        remark: remark || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    db.orders.push(newOrder);
    saveDB(db);
    res.json(newOrder);
});

app.put('/api/orders/:id', authenticate, (req, res) => {
    const { id } = req.params;
    const { status, remark } = req.body;
    const db = loadDB();
    const idx = db.orders.findIndex(o => o.id === parseInt(id));
    if (idx === -1) return res.status(404).json({ error: '订单不存在' });
    
    // 权限控制
    if (req.user.role === 'warehouse' && status && status !== 'shipped') {
        return res.status(403).json({ error: '仓库权限仅能更新为"已发货"' });
    }
    if (req.user.role === 'cs' && status && !['paid', 'cancelled'].includes(status)) {
        return res.status(403).json({ error: '客服权限有限' });
    }
    
    if (status) db.orders[idx].status = status;
    if (remark !== undefined) db.orders[idx].remark = remark;
    db.orders[idx].updatedAt = new Date().toISOString();
    saveDB(db);
    res.json(db.orders[idx]);
});

app.get('/api/orders/stats', authenticate, (req, res) => {
    const db = loadDB();
    const orders = db.orders;
    res.json({
        total: orders.length,
        pending: orders.filter(o => o.status === 'pending').length,
        paid: orders.filter(o => o.status === 'paid').length,
        shipped: orders.filter(o => o.status === 'shipped').length,
        completed: orders.filter(o => o.status === 'completed').length,
        cancelled: orders.filter(o => o.status === 'cancelled').length,
        totalAmount: orders.filter(o => o.status !== 'cancelled').reduce((s, o) => s + o.totalPrice, 0)
    });
});

// ============ 小程序数据同步 ============

// 导出小程序格式的 products.json
app.get('/api/export/miniproduct', authenticate, (req, res) => {
    const db = loadDB();
    const exportData = {
        products: db.products.map(p => ({
            id: p.id,
            name: p.name,
            brand: p.brand,
            specs: p.specs,
            specData: p.specData,
            images: p.images,
            description: p.description,
            sales: p.sales
        })),
        orders: [],
        refunds: []
    };
    res.json(exportData);
});

// 下载 products.json 文件
app.get('/api/export/miniproduct/download', authenticate, (req, res) => {
    const db = loadDB();
    const exportData = {
        products: db.products.map(p => ({
            id: p.id,
            name: p.name,
            brand: p.brand,
            specs: p.specs,
            specData: p.specData,
            images: p.images,
            description: p.description,
            sales: p.sales
        })),
        orders: [],
        refunds: []
    };
    res.setHeader('Content-Disposition', 'attachment; filename=products.json');
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(exportData, null, 2));
});

// ============ 启动 ============
initDB();
app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🌸 国际美妆管理后台已启动！`);
    console.log(`📍 访问地址: http://localhost:${PORT}`);
    console.log(`👤 默认账号: admin / admin123\n`);
});
