# 数据库部署

1. 创建一个 PostgreSQL 14+ 数据库（推荐 Neon 或其他托管 PostgreSQL），并强制 TLS。
2. 以迁移账号执行 `database/schema.sql` 一次。
3. 将生产应用使用的最小权限连接串配置为 `DATABASE_URL`；该变量只放在服务端环境，绝不可使用 `PUBLIC_` 前缀或提交到仓库。
4. 创建首位管理员：`node scripts/create-admin.mjs admin@example.com "至少 12 位的强密码"`。
5. 在 Vercel 项目设置中添加同名 `DATABASE_URL` 后重新部署。

数据库的默认访问权限不授予 `PUBLIC`。生产中应让迁移账号与应用账号分离：迁移账号负责 DDL，应用账号仅获准对本 schema 的表执行应用所需的 CRUD 操作。Vercel/Neon 的连接必须启用 `sslmode=require`。

管理员身份不会由前端按钮、localStorage 或可篡改参数决定：登录会话为 `HttpOnly`、`Secure`（生产环境）、`SameSite=Strict` 的随机令牌；数据库只保存其 SHA-256 摘要。删除接口在服务端再次读取角色，并记录审计日志。
