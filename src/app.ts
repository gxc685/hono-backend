import type { AppBindings } from './lib/types'

import process from 'node:process'
import { Hono } from 'hono'
import createApp, { createAuthRouter } from './lib/create-app'

import { authMiddleware } from './middlewares/auth'

import health from './routes/health.route'
import index from './routes/index.route'
import auth from './routes/users/auth.index'
import users from './routes/users/user.index'

const app = createApp()

const publicRoutes = new Hono<AppBindings>()
publicRoutes.route('/', index)
publicRoutes.route('/auth', auth)
publicRoutes.route('/health', health)

const authenticatedRoutes = createAuthRouter({
  withRateLimit: true,
  rateLimitMax: 50,
})
authenticatedRoutes.use('*', authMiddleware)
authenticatedRoutes.route('/users', users)

app.route('/', publicRoutes)
app.route('/', authenticatedRoutes)

// 目前暂定dev 环境需要实现debugger输出
if (process.env.NODE_ENV === 'development') {
  app.get('/debug/routes', (c) => {
    const routes = [
      { path: '/', method: 'GET', description: 'API 根路径' },
      { path: '/auth/*', method: '*', description: '认证相关接口（登录、注册等）' },
      { path: '/health', method: 'GET', description: '健康检查' },
      { path: '/users/*', method: '*', description: '用户相关接口（需要认证）' },
    ]

    const middleware = [
      'requestId',
      'optimizedLogger',
      'etag',
      'cors',
      'responseWrapper',
      'errorHandler',
    ]

    return c.json({
      message: 'API 路由列表',
      routes,
      middleware,
    })
  })
}

export default app
