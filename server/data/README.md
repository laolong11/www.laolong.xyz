# 测试数据使用说明

本目录包含了江大师工作小屋项目的测试数据生成工具和SQL脚本。

## 📁 文件说明

### 1. `test_data.sql`
包含完整的测试数据SQL脚本，可直接导入数据库使用。

**包含内容：**
- 4个测试用户账号（管理员、版主、普通用户）
- 6个测试帖子
- 9条测试评论

**密码加密：**
所有密码已使用 `bcrypt` 加密（rounds=10）

### 2. `scripts/generateTestData.js`
动态生成测试数据的Node.js脚本，每次运行都会生成新的UUID和加密密码。

## 🚀 使用方法

### 方法一：直接导入SQL文件（推荐）

```bash
# 进入server目录
cd server

# 使用MySQL命令行导入
mysql -u root -p www_laolong_xyz < data/test_data.sql

# 或使用其他数据库管理工具（如Navicat、MySQL Workbench）导入
```

### 方法二：使用脚本动态生成

```bash
# 1. 安装依赖
cd server
npm install

# 2. 运行生成脚本
npm run generate-test-data

# 3. 复制输出的SQL语句到数据库中执行
```

## 👥 测试账号信息

| 角色      | 邮箱                    | 密码         | 昵称          |
|-----------|-------------------------|--------------|---------------|
| admin     | admin@jiangshi.com      | Admin123456  | 系统管理员    |
| moderator | moderator@jiangshi.com  | Mod123456    | 版主小江      |
| user      | alice@example.com       | User123456   | 普通用户Alice |
| user      | bob@example.com         | User123456   | 普通用户Bob   |

## 🔐 密码加密说明

测试数据中的密码使用 `bcrypt` 进行了加密处理：

- **加密算法：** bcrypt
- **Salt rounds：** 10
- **原始密码：** 见上表"密码"列

**注意：** 如果你的登录系统还没有集成bcrypt验证，需要在 `server/routes/user/login.js` 中添加密码验证逻辑：

```javascript
import bcrypt from "bcrypt";

// 验证密码
const isValidPassword = await bcrypt.compare(password, user.password);
if (!isValidPassword) {
    return res.status(401).json({ message: "密码错误" });
}
```

## 📊 数据统计

- **用户数量：** 4人（1管理员 + 1版主 + 2普通用户）
- **帖子数量：** 6篇
- **评论数量：** 9条
- **标签覆盖：** AI、前端、后端、数据库、算法、开源

## 🔄 更新登录逻辑（重要）

当前的 `register.js` 和可能的登录逻辑直接存储/比较明文密码。为了使用加密密码，需要：

### 1. 更新注册逻辑
在 `server/routes/auth/register.js` 中使用bcrypt加密密码：

```javascript
import bcrypt from "bcrypt";

// 加密密码
const hashedPassword = await bcrypt.hash(password, 10);

// 存储到数据库
await pool.query(
    "INSERT INTO users (..., password, ...) VALUES (..., ?, ...)",
    [..., hashedPassword, ...]
);
```

### 2. 更新登录验证
在 `server/routes/user/login.js` 中验证密码：

```javascript
import bcrypt from "bcrypt";

// 从数据库获取用户
const [users] = await pool.query("SELECT * FROM users WHERE email = ?", [email]);
const user = users[0];

// 验证密码
if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: "邮箱或密码错误" });
}
```

## 🧪 验证数据

导入完成后，可以使用以下SQL验证：

```sql
-- 查看所有测试用户
SELECT id, nickname, email, role FROM users 
WHERE email LIKE '%@jiangshi.com' OR email LIKE '%@example.com';

-- 查看所有测试帖子
SELECT id, title, author_email, created_at 
FROM threads 
ORDER BY created_at DESC;

-- 查看最新评论
SELECT c.id, c.content, c.author_name, t.title 
FROM comments c 
JOIN threads t ON c.thread_id = t.id 
ORDER BY c.created_at DESC 
LIMIT 10;
```

## ⚠️ 注意事项

1. **生产环境：** 这些是测试数据，不要在生产环境使用
2. **清理数据：** SQL文件顶部有清理语句，使用时请谨慎
3. **密码安全：** 测试密码已在文档中公开，仅供开发测试使用
4. **UUID唯一性：** 脚本生成的UUID每次不同，SQL文件中的UUID是固定的

## 📝 许可

此测试数据仅供江大师工作小屋项目开发测试使用。
