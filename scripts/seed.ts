import process from 'node:process'
import argon2 from 'argon2'
import { db } from '../src/db'
import { users } from '../src/db/schema'
import { hashPassword } from '../src/utils/crypto'

async function seed() {
  try {
    console.log('🌱 开始数据库种子初始化...')

    // 管理员用户（幂等插入）
    const adminPlain = 'admin123'
    const adminFeHash = await hashPassword(adminPlain)
    const adminHash = await argon2.hash(adminFeHash)

    const [adminUser] = await db.insert(users)
      .values({
        username: 'admin',
        password: adminHash,
        name: '系统管理员',
        phone: '13800000000',
        role: 'admin',
        status: 'active',
      })
      .onConflictDoNothing({ target: users.username })
      .returning()

    if (adminUser) {
      console.log('✅ 管理员用户创建成功:', {
        id: adminUser.id,
        username: adminUser.username,
        name: adminUser.name,
        role: adminUser.role,
      })
    }
    else {
      console.log('✅ 管理员用户已存在，跳过创建')
    }

    // 测试用户（幂等插入）
    const testPlain = '123456'
    const testFeHash = await hashPassword(testPlain)
    const testHash = await argon2.hash(testFeHash)

    const [testUser] = await db.insert(users)
      .values({
        username: 'test',
        password: testHash,
        name: '测试用户',
        phone: '13800138000',
        role: 'user',
        status: 'active',
      })
      .onConflictDoNothing({ target: users.username })
      .returning()

    if (testUser) {
      console.log('✅ 测试用户创建成功:', {
        id: testUser.id,
        username: testUser.username,
        name: testUser.name,
        role: testUser.role,
      })
    }
    else {
      console.log('✅ 测试用户已存在，跳过创建')
    }

    console.log('🎉 数据库种子初始化完成！')
    console.log('\n📋 默认用户信息:')
    console.log('管理员 - 用户名: admin, 密码: admin123')
    console.log('测试用户 - 用户名: test, 密码: 123456')
  }
  catch (error) {
    console.error('❌ 数据库种子初始化失败:', error)
    process.exit(1)
  }
}

seed()
