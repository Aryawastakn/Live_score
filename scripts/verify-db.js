/**
 * Script to verify database connection and schema
 * Run with: node scripts/verify-db.js
 */

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function verifyDatabase() {
  try {
    console.log('🔍 Verifying database connection...\n');

    // Check DATABASE_URL
    if (!process.env.DATABASE_URL) {
      console.error('❌ DATABASE_URL is not set in .env file');
      process.exit(1);
    }

    const dbUrl = process.env.DATABASE_URL;
    // Mask password in URL for display
    const maskedUrl = dbUrl.replace(/:([^:@]+)@/, ':***@');
    console.log('✓ DATABASE_URL is set:', maskedUrl);
    console.log('');

    // Connect to database
    await prisma.$connect();
    console.log('✓ Connected to database\n');

    // Check if users table exists
    console.log('🔍 Checking if users table exists...');
    const tableExists = await prisma.$queryRaw`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'users'
      ) as exists;
    `;
    
    if (!tableExists[0].exists) {
      console.error('❌ Users table does not exist!');
      console.error('❌ Run: npm run prisma:push');
      process.exit(1);
    }
    console.log('✓ Users table exists\n');

    // Check table structure
    console.log('🔍 Checking table structure...');
    const columns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'users'
      ORDER BY ordinal_position;
    `;
    
    console.log('✓ Table columns:');
    columns.forEach(col => {
      console.log(`  - ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
    });
    console.log('');

    // Check for existing users
    console.log('🔍 Checking for existing users...');
    const userCount = await prisma.user.count();
    console.log(`✓ Found ${userCount} user(s) in database\n`);

    if (userCount > 0) {
      const users = await prisma.user.findMany({
        select: {
          id: true,
          username: true,
          email: true,
          createdAt: true
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 5
      });

      console.log('✓ Recent users:');
      users.forEach(user => {
        console.log(`  - ID: ${user.id}, Username: ${user.username}, Email: ${user.email}, Created: ${user.createdAt}`);
      });
    }

    // Test write operation
    console.log('\n🔍 Testing write operation...');
    const testUser = await prisma.user.create({
      data: {
        username: `test_${Date.now()}`,
        email: `test_${Date.now()}@example.com`,
        password: 'test_password_hash'
      }
    });
    console.log(`✓ Test user created with ID: ${testUser.id}`);

    // Verify it was saved
    const savedUser = await prisma.user.findUnique({
      where: { id: testUser.id }
    });

    if (savedUser) {
      console.log('✓ Test user verified in database');
      console.log(`  - Username: ${savedUser.username}`);
      console.log(`  - Email: ${savedUser.email}`);
    } else {
      console.error('❌ Test user was not found after creation!');
      process.exit(1);
    }

    // Clean up test user
    await prisma.user.delete({
      where: { id: testUser.id }
    });
    console.log('✓ Test user deleted\n');

    console.log('✅ All database checks passed!');
    console.log('✅ Your database is properly configured and connected to NeonDB\n');

  } catch (error) {
    console.error('❌ Database verification failed:');
    console.error('❌ Error:', error.message);
    console.error('❌ Code:', error.code);
    if (error.meta) {
      console.error('❌ Meta:', error.meta);
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

verifyDatabase();

