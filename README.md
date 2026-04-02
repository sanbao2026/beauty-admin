# 🌸 国际美妆管理后台 - 云端部署版

## 一键部署到 Railway（5分钟）

### 步骤：

**1. 先把代码上传到你 GitHub**
- 打开 https://github.com/new
- Repository name 填 `beauty-admin`
- 选择 Public
- 点击 "Create repository"

**2. 本地初始化 Git 并推送**
打开命令提示符（CMD），运行：
```bash
cd C:\Users\SU\.openclaw\workspace\projects\beauty-admin
git init
git add .
git commit -m "init"
git branch -M main
git remote add origin https://github.com/sanbao2026/beauty-admin.git
git push -u origin main
```

**3. 部署到 Railway**
- 打开 https://railway.app
- 用 GitHub 登录
- 点击 "New Project" → "Deploy from GitHub repo"
- 选择 `beauty-admin` 仓库
- Railway 会自动检测 Node.js，点击部署

**4. 配置环境变量**（Railway 会在构建时自动设置 PORT）

**5. 部署完成后**
- Railway 会给你一个域名，比如：`https://beauty-admin.up.railway.app`
- 把这个网址发给你们公司同事，大家都能用

---

## 账号密码

- 管理员：admin / admin123
- 首次登录后请修改密码！

## 角色权限

| 角色 | 能做什么 |
|------|--------|
| admin | 全部功能 |
| cs | 客服：创建订单、改状态 |
| warehouse | 仓库：只看订单、改发货状态 |

## 注意事项

部署到云端后，数据存在 Railway 的临时文件系统里。
**建议后续配置持久化存储**，否则重启后数据会重置。
