# Repository Guidelines

## 项目结构与模块划分

- `src/index.ts` 是 Hono 服务的入口，保持入口精简，将业务拆分到对应模块。
- 路由位于 `src/routes`，通用工具放在 `src/lib` 与 `src/utils`，中间件集中在 `src/middlewares`。
- 数据库逻辑都在 `src/db`，其中模型与迁移定义在 `src/db/schemas`；新增表结构务必在此维护。
- 运行时配置通过 `src/env.ts` 校验并导出，新增环境变量时先补齐 Zod 验证再使用。
- 自动化与部署脚本位于 `scripts/`，新增脚本时遵循现有目录和命名方式。

## 构建、测试与开发命令

- `bun install` 安装依赖，更新 `package.json` 后记得重装。
- `bun run dev` 以热重载模式启动本地开发环境。
- `bun run start` 使用生产配置启动，适合做冒烟验证。
- `bun run test` 在 `NODE_ENV=test` 下启动 API，便于契约或集成测试连接。
- 数据库生命周期：`bun run db:generate` 生成迁移、`bun run db:migrate` 应用迁移、`bun run db:seed` 写入种子数据、`bun run db:studio` 浏览数据结构。
- 使用 `docker-compose up postgres -d` 启动本地 PostgreSQL，保持与应用期望的端口一致。

## 编码风格与命名约定

- 项目启用 `@antfu/eslint-config`，默认两空格缩进、单引号、可用处添加尾随逗号。
- 文件名使用 kebab-case，如 `user-session.ts`，集合路由建议使用复数命名。
- 优先拆分为小型可组合函数，共享逻辑放入 `src/lib`，多模块共用时提供索引导出。
- 提交前运行 `bun run lint`，如需自动修复可执行 `bun run lint:fix`。

## 测试指南

- 测试文件可与源码同层命名为 `*.spec.ts`，或在需要时集中放入 `src/tests`。
- 集成测试前使用 `bun run db:seed` 写入稳定数据，如测试修改结构可用 `bun run db:clean` 重置。
- 针对核心路由（鉴权、计费、计划任务等）确保有覆盖，对暂未覆盖的部分在 PR 中说明原因。

## 提交与拉取请求规范

- 提交信息遵循 Conventional Commits，例如 `feat: add billing audit route`；使用 `bun run commit`（Commitizen）可以获得交互式指引，Husky 会在提交前执行 lint。
- 每个提交聚焦一个主题，避免把数据库迁移和无关重构一起提交。
- PR 描述需包含改动目的、验证步骤（如 `bun run dev`、`bun run db:migrate` 等）和关联 issue；展示新接口时附上 `curl` 或客户端截图。
- 数据库相关改动最好邀请熟悉 Drizzle 的同事复核，确保迁移安全。

## 安全与配置提示

- `.env` 绝不可提交，公共模板保持在 `env.example` 或 `env/` 下。
- 新的敏感变量要在 `src/env.ts` 中增加校验，并通过该模块访问 `process.env`。
- 对 `docker-compose.yml` 中的凭据定期轮换，部署前检查 `scripts/` 是否遗留硬编码令牌。
