const { PrismaClient } = require('@prisma/client');

// Create Prisma Client instance with connection pooling
const prisma = new PrismaClient({
  log: ['error', 'warn'],
  errorFormat: 'pretty',
});

async function connectDatabase() {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not set in environment variables');
    }

    console.log('Attempting to connect to NeonDB (PostgreSQL)...');
    
    // Test the connection
    await prisma.$connect();
    console.log('✓ Connected to NeonDB (PostgreSQL) via Prisma');
    
    // Test query to verify connection
    await prisma.$queryRaw`SELECT 1`;
    console.log('✓ Database connection verified');
    
    // Check if users table exists and show its structure
    try {
      const tableExists = await prisma.$queryRaw`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'users'
        );
      `;
      console.log('✓ Users table check completed');
      
      // Verify table structure
      const tableInfo = await prisma.$queryRaw`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'users'
        ORDER BY ordinal_position;
      `;
      console.log('✓ Table structure:', tableInfo);
    } catch (tableError) {
      console.warn('⚠ Could not verify table structure:', tableError.message);
      console.warn('⚠ Make sure to run: npm run prisma:push');
    }
    
    return prisma;
  } catch (error) {
    console.error('✗ Failed to connect to database:', error.message);
    console.error('✗ Make sure DATABASE_URL is correct in your .env file');
    throw error;
  }
}

async function disconnectDatabase() {
  try {
    await prisma.$disconnect();
    console.log('✓ Database disconnected');
  } catch (error) {
    console.error('Error disconnecting from database:', error.message);
  }
}

module.exports = {
  prisma,
  connectDatabase,
  disconnectDatabase
};


