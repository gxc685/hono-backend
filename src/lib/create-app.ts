import type { AppBindings } from './types'
import { Cron } from 'croner'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { etag } from 'hono/etag'
import { requestId } from 'hono/request-id'
import { notFound, serveEmojiFavicon } from 'stoker/middlewares'
import env from '../env'
import { limiter } from '../middlewares/limiter'
import { optimizedLogger } from '../middlewares/pino-logger-optimized'
import { responseWrapper } from '../middlewares/response'
import { errorHandler } from '../utils/errorHandler'

// 创建路由的工厂函数，避免中间件重复
export function createRouter(options: {
  withRateLimit?: boolean
  rateLimitMax?: number
} = {}) {
  const { withRateLimit = true, rateLimitMax = env.RATE_LIMIT_MAX } = options

  const router = new Hono<AppBindings>({ strict: false })

  // 根据需要添加中间件
  if (withRateLimit) {
    router.use(limiter(rateLimitMax))
  }

  return router
}

// 创建带认证的路由
export function createAuthRouter(options?: Omit<Parameters<typeof createRouter>[0], 'withAuth'>) {
  return createRouter({ ...options })
}

// 创建定时任务
export function createCron() {
  // 每五分钟执行一次的清理任务
  return new Cron('0 */5 * * * *', () => {
    // 这里可以添加定时任务逻辑，比如清理缓存、过期数据等
  })
}

// 主应用创建函数
export default function createApp() {
  const app = new Hono<AppBindings>({ strict: false }).basePath(env.API_PREFIX)

  // 全局中间件（按顺序执行）
  app
    // 请求 ID（必须在最前面）
    .use(requestId({
      generator: () => crypto.randomUUID(),
      headerName: 'X-Request-ID',
    }))

    // Favicon（静态资源，不需要日志）
    .use(serveEmojiFavicon('🔥'))

    // 优化的日志中间件（跳过健康检查等路径）
    .use(optimizedLogger({
      skipPaths: ['/health', '/favicon.ico', '/robots.txt'],
      skipMethods: ['OPTIONS', 'HEAD'],
    }))

    // ETag 缓存
    .use(etag({
      weak: true,
    }))

    // CORS 配置
    .use(cors({
      origin: (origin, c) => {
        // 允许的源列表
        const allowedOrigins = env.CORS_ORIGIN?.split(',') || ['*']

        // 开发环境允许所有源
        if (env.NODE_ENV === 'development') {
          return origin || '*'
        }

        // 检查是否在允许列表中
        if (!origin || allowedOrigins.includes(origin)) {
          return origin
        }

        // 预检请求返回第一个允许的源
        if (c.req.method === 'OPTIONS') {
          return allowedOrigins[0]
        }

        return null
      },
      credentials: true,
      exposeHeaders: ['X-Request-ID'],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    }))

    // 统一响应包装
    .use(responseWrapper)

  // 错误处理
  app.notFound(notFound)
  app.onError(errorHandler)

  // 初始化定时任务
  createCron()

  return app
}
