import type { Context, Next } from 'hono'
import type { LevelWithSilent } from 'pino'
import { verify } from 'hono/jwt'
import pino from 'pino'
import env from '../env'
import { awaitTo } from '../utils/awaitTo'

const loggerInstance = pino({
  level: env.LOG_LEVEL || 'info',
  timestamp: () => `,"time":"${new Date().toISOString()}"`,
  formatters: {
    level: label => ({ level: label }),
  },
  messageKey: 'message',
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'yyyy-mm-dd HH:MM:ss Z',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
})

const processedRequests = new Map<string, number>()

setInterval(() => {
  const now = Date.now()
  for (const [requestId, timestamp] of processedRequests.entries()) {
    if (now - timestamp > 300000) {
      processedRequests.delete(requestId)
    }
  }
}, 300000)

interface JwtPayload {
  exp?: number
  id?: string
  username?: string
  role?: unknown
  [key: string]: unknown
}

interface ExtractedUser {
  userId: string | null
  userName: string
  role: unknown
}

async function extractUserFromToken(c: Context): Promise<ExtractedUser> {
  try {
    const authHeader = c.req.header('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return { userId: null, userName: '未登录用户', role: null }
    }

    const token = authHeader.slice(7)
    const [err, payload] = await awaitTo<JwtPayload>(verify(token, env.JWT_SECRET))

    if (err || !payload) {
      return { userId: null, userName: '无效token用户', role: null }
    }

    if (payload.exp && payload.exp < Date.now() / 1000) {
      return { userId: null, userName: '过期token用户', role: null }
    }

    if (payload.id) {
      return {
        userId: payload.id,
        userName: payload.username || '未知用户',
        role: payload.role ?? null,
      }
    }

    return { userId: null, userName: '无效用户', role: null }
  }
  catch {
    return { userId: null, userName: '解析token失败用户', role: null }
  }
}

function getClientIP(c: Context): string {
  return (
    c.req.header('x-forwarded-for')?.split(',')[0].trim()
    || c.req.header('x-real-ip')
    || c.req.header('cf-connecting-ip')
    || 'unknown'
  )
}

interface LoggerOptions {
  skipPaths?: string[]
  skipMethods?: string[]
  level?: LevelWithSilent
}

export function optimizedLogger({
  skipPaths = ['/health', '/favicon.ico'],
  skipMethods = ['OPTIONS'],
  level = (env.LOG_LEVEL || 'info') as LevelWithSilent,
}: LoggerOptions = {}) {
  return async (c: Context, next: Next) => {
    const requestId = c.get('requestId')

    if (requestId && processedRequests.has(requestId)) {
      await next()
      return
    }

    if (requestId) {
      processedRequests.set(requestId, Date.now())
    }

    if (
      skipPaths.some(path => c.req.path.includes(path))
      || skipMethods.includes(c.req.method)
    ) {
      await next()
      return
    }

    const startTime = Date.now()
    const logger = loggerInstance.child(
      { requestId },
      { level },
    )

    const userInfo = await extractUserFromToken(c)
    const user = userInfo.userId
      ? {
          id: userInfo.userId,
          username: userInfo.userName,
          role: userInfo.role,
        }
      : undefined

    const requestData: Record<string, unknown> = {
      type: 'request',
      requestId,
      method: c.req.method,
      path: c.req.path,
      ip: getClientIP(c),
      userAgent: c.req.header('user-agent'),
      ...(user ? { user } : {}),
    }

    const query = c.req.query()
    if (Object.keys(query).length > 0) {
      requestData.query = query
    }

    logger.info(requestData, '📥 Incoming request')

    await next()

    const status = c.res.status
    const responseTime = `${Date.now() - startTime}ms`

    const responseData: Record<string, unknown> = {
      type: 'response',
      requestId,
      method: c.req.method,
      path: c.req.path,
      status,
      responseTime,
      ...(user ? { user } : {}),
    }

    if (status >= 500) {
      logger.error(responseData, `❌ Server error (${status})`)
    }
    else if (status >= 400) {
      logger.warn(responseData, `⚠️ Client error (${status})`)
    }
    else if (status >= 300) {
      logger.info(responseData, `↩️ Redirect (${status})`)
    }
    else {
      logger.info(responseData, `✅ Success (${status})`)
    }

    setTimeout(() => {
      if (requestId) {
        processedRequests.delete(requestId)
      }
    }, 1000)
  }
}

export default optimizedLogger
