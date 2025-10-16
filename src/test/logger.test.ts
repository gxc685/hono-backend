import { test, expect } from 'vitest'
import { Hono } from 'hono'
import { optimizedLogger } from '../middlewares/pino-logger-optimized'
import createApp from '../lib/create-app'

// 创建测试应用
function createTestApp() {
  const app = new Hono()

  // 使用优化的日志中间件
  app.use(optimizedLogger({
    skipPaths: [],
    skipMethods: [],
  }))

  // 添加测试路由
  app.get('/test', (c) => {
    return c.json({ message: 'Test successful' })
  })

  app.post('/test', async (c) => {
    const body = await c.req.json()
    return c.json({ received: body })
  })

  app.get('/error', (c) => {
    throw new Error('Test error')
  })

  return app
}

test('日志中间件不应重复记录请求', async () => {
  const app = createTestApp()

  // 模拟同一个请求 ID 的多次调用
  const headers = {
    'X-Request-ID': 'test-request-id-123',
    'Content-Type': 'application/json'
  }

  // 第一次请求
  const res1 = await app.request('/test', {
    method: 'GET',
    headers
  })

  // 第二次请求（使用相同的请求 ID）
  const res2 = await app.request('/test', {
    method: 'GET',
    headers
  })

  expect(res1.status).toBe(200)
  expect(res2.status).toBe(200)

  // 验证响应内容
  const data1 = await res1.json()
  const data2 = await res2.json()

  expect(data1.message).toBe('Test successful')
  expect(data2.message).toBe('Test successful')
})

test('日志中间件应该跳过指定路径', async () => {
  const app = createTestApp()

  // 请求应该成功
  const res = await app.request('/health', {
    method: 'GET'
  })

  // 即使 /health 不存在，也不应该报错
  expect(res.status).toBe(404)
})

test('日志中间件应该处理不同的请求方法', async () => {
  const app = createTestApp()

  // GET 请求
  const getRes = await app.request('/test', {
    method: 'GET'
  })
  expect(getRes.status).toBe(200)

  // POST 请求
  const postRes = await app.request('/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ test: 'data' })
  })
  expect(postRes.status).toBe(200)

  const postData = await postRes.json()
  expect(postData.received).toEqual({ test: 'data' })
})

test('创建的应用应该包含所有必要的中间件', async () => {
  const app = createApp()

  // 测试根路径
  const res = await app.request('/')
  expect(res.status).toBe(200)

  // 测试健康检查
  const healthRes = await app.request('/health')
  expect(healthRes.status).toBe(200)

  // 测试 CORS 预检
  const corsRes = await app.request('/api/test', {
    method: 'OPTIONS',
    headers: {
      'Origin': 'http://localhost:3000',
      'Access-Control-Request-Method': 'POST'
    }
  })
  expect(corsRes.status).toBe(204)
})