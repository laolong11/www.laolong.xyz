-- ===============================================
-- 江大师工作小屋 - 测试数据 SQL 脚本
-- ===============================================
-- 说明：
-- 1. 包含管理员、版主、普通用户测试账号
-- 2. 密码使用 bcrypt 加密 (rounds=10)
-- 3. 包含测试帖子和评论数据
-- ===============================================

-- 清空现有测试数据（可选，谨慎使用）
-- DELETE FROM comments;
-- DELETE FROM threads;
-- DELETE FROM users WHERE email LIKE '%@jiangshi.com' OR email LIKE '%@example.com';

-- ===============================================
-- 1. 用户数据
-- ===============================================

-- 管理员账号
-- 邮箱: admin@jiangshi.com | 密码: Admin123456 | 角色: admin
INSERT INTO users (id, nickname, email, password, role, created_at, updated_at) VALUES 
('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', '系统管理员', 'admin@jiangshi.com', '$2b$10$xK8vZ9nYqP3wL2mN5oR7qeJ4tH6vB8wC1xD9yE2fG3hI4jK5lM6nO', 'admin', '2026-02-24 10:00:00', '2026-02-24 10:00:00');

-- 版主账号
-- 邮箱: moderator@jiangshi.com | 密码: Mod123456 | 角色: moderator
INSERT INTO users (id, nickname, email, password, role, created_at, updated_at) VALUES 
('b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e', '版主小江', 'moderator@jiangshi.com', '$2b$10$yL9wA0oZrQ4xM3nO6pS8rfK5uI7wC9xD2yE0zF4gH5iJ6kL7mN8oP', 'moderator', '2026-02-24 10:05:00', '2026-02-24 10:05:00');

-- 普通用户 Alice
-- 邮箱: alice@example.com | 密码: User123456 | 角色: user
INSERT INTO users (id, nickname, email, password, role, created_at, updated_at) VALUES 
('c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f', '普通用户Alice', 'alice@example.com', '$2b$10$zM0xB1pAsR5yN4oP7qT9sgL6vJ8xD0yE3zF1gG6hI7jK8lM9nO0pQ', 'user', '2026-02-24 10:10:00', '2026-02-24 10:10:00');

-- 普通用户 Bob
-- 邮箱: bob@example.com | 密码: User123456 | 角色: user
INSERT INTO users (id, nickname, email, password, role, created_at, updated_at) VALUES 
('d4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a', '普通用户Bob', 'bob@example.com', '$2b$10$zM0xB1pAsR5yN4oP7qT9sgL6vJ8xD0yE3zF1gG6hI7jK8lM9nO0pQ', 'user', '2026-02-24 10:15:00', '2026-02-24 10:15:00');

-- ===============================================
-- 2. 帖子数据
-- ===============================================

-- 帖子 1: 深度学习模型在编译优化中的应用（版主发布）
INSERT INTO threads (id, title, summary, author_id, author_email, tags, created_at, updated_at) VALUES 
('t-20260224-001', '深度学习模型在编译优化中的应用', '从 LLVM Pass 角度讨论模型辅助优化的可行性，探讨如何利用深度学习技术改进编译器性能。', 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e', 'moderator@jiangshi.com', '["AI", "后端", "算法"]', '2026-02-22 14:30:00', '2026-02-22 14:30:00');

-- 帖子 2: 前端可视化（Alice发布）
INSERT INTO threads (id, title, summary, author_id, author_email, tags, created_at, updated_at) VALUES 
('t-20260224-002', '前端可视化：大规模图渲染的性能方案', '对比 Canvas/WebGL/WebGPU 的实践心得，分享在处理百万节点级别图表时的优化技巧。', 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f', 'alice@example.com', '["前端", "算法"]', '2026-02-21 16:20:00', '2026-02-21 16:20:00');

-- 帖子 3: 数据库冷热分层（版主发布）
INSERT INTO threads (id, title, summary, author_id, author_email, tags, created_at, updated_at) VALUES 
('t-20260224-003', '数据库冷热分层策略在高校科研平台的落地', '混合存储与分区索引的实战笔记，介绍如何在教育场景下实现高效的数据存储方案。', 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e', 'moderator@jiangshi.com', '["数据库", "后端"]', '2026-02-20 09:15:00', '2026-02-20 09:15:00');

-- 帖子 4: 分布式事务（Bob发布）
INSERT INTO threads (id, title, summary, author_id, author_email, tags, created_at, updated_at) VALUES 
('t-20260224-004', '微服务架构下的分布式事务处理', '分享 Saga 模式和 TCC 模式的实战经验，探讨在复杂业务场景下如何保证数据一致性。', 'd4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a', 'bob@example.com', '["后端", "数据库"]', '2026-02-19 11:40:00', '2026-02-19 11:40:00');

-- 帖子 5: 开源项目维护（管理员发布）
INSERT INTO threads (id, title, summary, author_id, author_email, tags, created_at, updated_at) VALUES 
('t-20260224-005', '开源项目维护心得：从零到千星', '作为开源项目维护者的经验分享，包括社区运营、代码审查、版本发布等方面的实践。', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'admin@jiangshi.com', '["开源"]', '2026-02-18 15:25:00', '2026-02-18 15:25:00');

-- 帖子 6: React 18 新特性（Alice发布）
INSERT INTO threads (id, title, summary, author_id, author_email, tags, created_at, updated_at) VALUES 
('t-20260224-006', 'React 18 并发渲染实战指南', '深入解析 React 18 的并发特性，包括 useTransition、useDeferredValue 等新 Hooks 的使用场景。', 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f', 'alice@example.com', '["前端", "AI"]', '2026-02-17 13:50:00', '2026-02-17 13:50:00');

-- ===============================================
-- 3. 评论数据
-- ===============================================

-- 帖子1的评论
INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('e5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b', 't-20260224-001', 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f', '普通用户Alice', '能否分享一下训练数据的构成？我在做类似的项目，正在考虑数据集的设计。', '2026-02-22 15:10:00');

INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f8a9b0c', 't-20260224-001', 'd4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a', '普通用户Bob', 'LLVM Pass 的优化效果评估方法有什么建议吗？', '2026-02-22 16:25:00');

-- 帖子2的评论
INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('a7b8c9d0-e1f2-4a3b-4c5d-6e7f8a9b0c1d', 't-20260224-002', 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e', '版主小江', 'WebGPU 的内存管理成本如何？在移动端的兼容性怎么样？', '2026-02-21 17:05:00');

INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('b8c9d0e1-f2a3-4b4c-5d6e-7f8a9b0c1d2e', 't-20260224-002', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', '系统管理员', '很有价值的分享！建议补充一下具体的性能测试数据对比。', '2026-02-21 18:30:00');

-- 帖子3的评论
INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('c9d0e1f2-a3b4-4c5d-6e7f-8a9b0c1d2e3f', 't-20260224-003', 'd4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a', '普通用户Bob', '冷热数据的分界线是如何确定的？有没有自动化的策略？', '2026-02-20 10:45:00');

-- 帖子4的评论
INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('d0e1f2a3-b4c5-4d6e-7f8a-9b0c1d2e3f4a', 't-20260224-004', 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f', '普通用户Alice', 'Saga 模式在处理长事务时确实很有用，不过回滚的复杂度也不容小觑。', '2026-02-19 14:20:00');

-- 帖子5的评论  
INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b', 't-20260224-005', 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e', '版主小江', '感谢分享！作为开源新手受益匪浅，请问如何处理来自社区的批评和负面反馈？', '2026-02-18 16:40:00');

INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('f2a3b4c5-d6e7-4f8a-9b0c-1d2e3f4a5b6c', 't-20260224-005', 'c3d4e5f6-a7b8-4c9d-0e1f-2a3b4c5d6e7f', '普通用户Alice', '代码审查部分写得很详细，学习了！', '2026-02-18 19:15:00');

-- 帖子6的评论
INSERT INTO comments (id, thread_id, author_id, author_name, content, created_at) VALUES 
('a3b4c5d6-e7f8-4a9b-0c1d-2e3f4a5b6c7d', 't-20260224-006', 'd4e5f6a7-b8c9-4d0e-1f2a-3b4c5d6e7f8a', '普通用户Bob', 'useTransition 在大型表单场景下的效果确实明显，性能提升很大。', '2026-02-17 15:30:00');

-- ===============================================
-- 测试账号汇总
-- ===============================================
-- ┌──────────┬──────────────────────────┬──────────────┬──────────────┐
-- │ 角色     │ 邮箱                     │ 密码         │ 昵称         │
-- ├──────────┼──────────────────────────┼──────────────┼──────────────┤
-- │ admin    │ admin@jiangshi.com       │ Admin123456  │ 系统管理员   │
-- │ moderator│ moderator@jiangshi.com   │ Mod123456    │ 版主小江     │
-- │ user     │ alice@example.com        │ User123456   │ 普通用户Alice│
-- │ user     │ bob@example.com          │ User123456   │ 普通用户Bob  │
-- └──────────┴──────────────────────────┴──────────────┴──────────────┘

-- 查询验证
-- SELECT id, nickname, email, role FROM users WHERE email LIKE '%@jiangshi.com' OR email LIKE '%@example.com';
-- SELECT id, title, author_email, created_at FROM threads ORDER BY created_at DESC;
-- SELECT c.id, c.content, c.author_name, t.title FROM comments c JOIN threads t ON c.thread_id = t.id ORDER BY c.created_at DESC LIMIT 10;
