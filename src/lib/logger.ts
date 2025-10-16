import os from 'node:os'
import process from 'node:process'
import pino from 'pino'
import env from '../env'

// 创建基础 logger 配置
const baseConfig = {
  level: env.LOG_LEVEL || 'info',
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label: string) => ({ level: label }),
  },
  messageKey: 'message',
  base: {
    pid: process.pid,
    hostname: os.hostname(),
    service: env.SERVICE_NAME || 'hono-backend',
  },
}

// 根据 environment 选择不同的 transport
const transport = env.NODE_ENV === 'development'
  ? {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname,service',
        messageFormat: '{msg} [{method}] {path}',
        customPrettifiers: {
          time: (timestamp: string) => {
            return new Date(timestamp).toLocaleString('zh-CN', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          },
        },
      },
    }
  : env.NODE_ENV === 'test'
    ? {
        target: 'pino/file',
        options: { destination: 1 },
      }
    : undefined

// 创建并导出 logger 实例
export const logger = pino({
  ...baseConfig,
  transport,
})

// 创建子 logger 的函数
export function createChildLogger(context: Record<string, any>) {
  return logger.child(context)
}

// 默认导出
export default logger
