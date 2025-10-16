# 日志系统优化文档

## 概述

本项目的日志系统已经过优化，解决了路由多次挂载导致的日志重复打印问题。

## 问题背景

原日志中间件存在以下问题：
1. 每个路由子应用都可能导致日志中间件重复执行
2. 没有请求去重机制，同一请求可能被记录多次
3. 日志配置分散，没有统一管理

## 优化方案

### 1. 日志去重机制

通过 `optimizedLogger` 中间件实现：
- 使用 `Set` 记录已处理的请求 ID
- 自动清理过期的请求 ID（5分钟超时）
- 避免同一请求的重复日志记录

### 2. 统一日志配置

创建独立的 logger 配置模块：
- `src/lib/logger.ts`: 基础 logger 配置
- 支持开发环境的 pretty print
- 支持生产和测试环境的不同输出格式

### 3. 路由架构优化

改进路由组织方式：
- 公共路由（无需认证）
- 认证路由（需要登录）
- 中间件按需加载，避免重复

## 使用方法

### 基础使用

```typescript
import { optimizedLogger } from './middlewares/pino-logger-optimized'

// 使用默认配置
app.use(optimizedLogger())

// 自定义配置
app.use(optimizedLogger({
  skipPaths: ['/health', '/metrics'],
  skipMethods: ['OPTIONS', 'HEAD'],
  level: 'debug'
}))
```

### 业务日志

```typescript
import {
  logBusinessOperation,
  logError,
  logPerformance,
  logSecurity
} from './utils/logger'

// 记录业务操作
logBusinessOperation(c, '用户登录', {
  userId: user.id,
  success: true
})

// 记录错误
logError(c, error, {
  operation: '创建订单'
})

// 记录性能
logPerformance(c, '数据库查询', 150, {
  query: 'SELECT * FROM users'
})

// 记录安全事件
logSecurity(c, '登录失败', {
  reason: '密码错误',
  attempts: 3
}, 'warn')
```

## 日志格式

### 开发环境

使用 pino-pretty 格式化输出：
```
[2024-01-16 10:30:45] INFO: 📥 Incoming request [GET] /api/users
    requestId: "123e4567-e89b-12d3-a456-426614174000"
    user: { id: "user123", username: "张三" }
```

### 生产环境

JSON 格式输出：
```json
{
  "level": "info",
  "time": "2024-01-16T10:30:45.123Z",
  "pid": 12345,
  "hostname": "server-01",
  "service": "hono-backend",
  "requestId": "123e4567-e89b-12d3-a456-426614174000",
  "type": "request",
  "method": "GET",
  "path": "/api/users",
  "msg": "📥 Incoming request"
}
```

## 性能优化

1. **Logger 实例复用**：全局创建单一 logger 实例
2. **并行处理**：用户信息提取与其他操作并行执行
3. **延迟清理**：使用 setTimeout 延迟清理请求 ID
4. **条件日志**：根据环境和方法决定是否记录日志

## 环境变量

```bash
# 日志级别 (debug, info, warn, error)
LOG_LEVEL=info

# 环境标识
NODE_ENV=development

# 服务名称
SERVICE_NAME=hono-backend

# CORS 允许的源
CORS_ORIGIN=http://localhost:3000,https://example.com
```

## 最佳实践

1. **使用适当的日志级别**：
   - `debug`: 调试信息
   - `info`: 一般信息
   - `warn`: 警告信息
   - `error`: 错误信息

2. **包含上下文信息**：
   - 请求 ID
   - 用户信息
   - 操作类型
   - 关键参数

3. **避免敏感信息**：
   - 不记录密码
   - 不记录完整的 token
   - 脱敏处理敏感数据

4. **结构化日志**：
   - 使用对象而非字符串拼接
   - 保持字段命名一致
   - 添加类型信息

## 故障排查

### 日志重复

如果仍然出现日志重复，检查：
1. 是否在路由中重复添加了日志中间件
2. 请求 ID 是否正确生成和传递
3. 是否存在路由嵌套问题

### 日志不显示

检查：
1. `LOG_LEVEL` 环境变量设置
2. 请求路径是否在 `skipPaths` 列表中
3. 请求方法是否在 `skipMethods` 列表中

### 性能问题

如果日志影响性能：
1. 减少日志级别，避免过多 debug 日志
2. 优化请求体记录，大文件使用占位符
3. 考虑使用异步日志库如 pino.extreme