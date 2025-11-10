# Database Setup Guide

## Issue: Data Not Appearing in NeonDB

If email and password are not showing up in your NeonDB table, follow these steps:

## Step 1: Verify Your DATABASE_URL

Make sure your `.env` file has the correct NeonDB connection string:

```env
DATABASE_URL=postgresql://username:password@your-neon-host.neon.tech/database-name?sslmode=require
```

**Important:**
- Replace `username`, `password`, `your-neon-host`, and `database-name` with your actual NeonDB credentials
- The connection string must include `?sslmode=require` at the end
- Get your connection string from the NeonDB dashboard

## Step 2: Install Dependencies

```bash
npm install
```

## Step 3: Generate Prisma Client

```bash
npm run prisma:generate
```

This creates the Prisma Client that your application uses to interact with the database.

## Step 4: Push Schema to Database

```bash
npm run prisma:push
```

This creates the `users` table in your NeonDB database with the correct structure.

## Step 5: Verify Database Connection

```bash
npm run verify:db
```

This script will:
- Check if DATABASE_URL is set
- Verify database connection
- Check if the users table exists
- Test write and read operations
- Show existing users in the database

## Step 6: Start the Server

```bash
npm start
```

The server will now:
- Connect to your NeonDB database on startup
- Log connection status
- Show table structure verification
- Fail to start if database connection fails (this ensures data is saved to the remote database)

## Troubleshooting

### Data Still Not Appearing?

1. **Check the server logs**: When you sign up a user, you should see logs like:
   ```
   [Signup] Attempting to create user: username (email@example.com)
   [Signup] Password hashed successfully
   [Signup] Creating user in database...
   [Signup] User created successfully with ID: 1
   [Signup] Verified user in database: ID=1, Email=email@example.com, Username=username
   ```

2. **Verify DATABASE_URL**: Make sure you're connecting to the correct NeonDB database, not a local database.

3. **Check NeonDB Dashboard**: Log into your NeonDB dashboard and verify:
   - The database exists
   - The `users` table exists
   - Data is being written to the table

4. **Test with Debug Route**: After starting the server, visit:
   ```
   http://localhost:3000/debug/users
   ```
   This will show all users in the database (passwords are excluded for security).

5. **Run Verification Script**: 
   ```bash
   npm run verify:db
   ```
   This will test the entire database setup and show you exactly what's happening.

### Common Issues

- **"DATABASE_URL is not set"**: Add DATABASE_URL to your `.env` file
- **"Table does not exist"**: Run `npm run prisma:push`
- **"Prisma Client not generated"**: Run `npm run prisma:generate`
- **"Connection timeout"**: Check your DATABASE_URL and network connection
- **"SSL required"**: Make sure your DATABASE_URL includes `?sslmode=require`

## Security Note

The debug route (`/debug/users`) should be removed or protected in production. It's only for development and troubleshooting.

