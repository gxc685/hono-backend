import type { Context } from 'hono'
import { logger, createChildLogger } from '../lib/logger'

// 从 Context 中获取 logger
export function getLoggerFromContext(c: Context) {
  const requestId = c.get('requestId')
  const userId = c.get('userId')
  const userName = c.get('username')
  const role = c.get('role')

  return createChildLogger({
    requestId,
    ...(userId && {
      user: {
        id: userId,
        username: userName,
        role
      }
    }),
  })
}

// 记录业务操作日志
export function logBusinessOperation(
  c: Context,
  operation: string,
  details: Record<string, any> = {},
  level: 'info' | 'warn' | 'error' = 'info'
) {
  const childLogger = getLoggerFromContext(c)

  childLogger[level]({
    type: 'business_operation',
    operation,
    ...details,
    method: c.req.method,
    path: c.req.path,
  }, `📝 ${operation}`)
}

// 记录错误日志
export function logError(c: Context, error: Error | string, context?: Record<string, any>) {
  const childLogger = getLoggerFromContext(c)

  childLogger.error({
    type: 'error',
    error: error instanceof Error ? {
      name: error.name,
      message: error.message,
      stack: error.stack,
    } : error,
    ...context,
    method: c.req.method,
    path: c.req.path,
  }, '❌ 操作失败')
}

// 记录性能日志
export function logPerformance(
  c: Context,
  operation: string,
  duration: number,
  details: Record<string, any> = {}
) {
  const childLogger = getLoggerFromContext(c)

  childLogger.info({
    type: 'performance',
    operation,
    duration: `${duration}ms`,
    ...details,
    method: c.req.method,
    path: c.req.path,
  }, `⏱️ ${operation} 完成 - ${duration}ms`)
}

// 记录安全相关日志
export function logSecurity(
  c: Context,
  event: string,
  details: Record<string, any> = {},
  level: 'warn' | 'error' = 'warn'
) {
  const childLogger = getLoggerFromContext(c)

  childLogger[level]({
    type: 'security',
    event,
    ip: c.req.header('x-forwarded-for')?.split(',')[0].trim() ||
        c.req.header('x-real-ip') ||
        c.req.header('cf-connecting-ip') ||
        'unknown',
    userAgent: c.req.header('user-agent'),
    ...details,
    method: c.req.method,
    path: c.req.path,
  }, `🔒 ${event}`)
}

// 导出基础 logger
export { logger }