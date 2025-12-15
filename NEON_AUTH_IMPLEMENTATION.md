# Neon Auth Implementation Guide

Based on the [Neon Auth documentation](https://neon.com/docs/auth/authentication-flow), Neon provides a managed authentication service built on Better Auth that integrates directly with your Neon database.

## Architecture

```
Your App (SDK)
    ↓ HTTP requests
Neon Auth Service (REST API)
    ↓ connects to database
Your Neon Database (neon_auth schema)
```

## Key Features

1. **Managed Service**: No servers to manage - Neon handles everything
2. **Database Integration**: All auth data lives in `neon_auth` schema in your database
3. **JWT Tokens**: Automatic JWT generation for database queries
4. **Session Cookies**: HTTP-only cookies managed automatically
5. **OAuth Support**: Google, GitHub, etc. out of the box
6. **Row-Level Security**: User ID available via `auth.uid()` for RLS policies

## Setup Steps

### 1. Provision Neon Auth

Use the Neon MCP tool to provision Neon Auth for your branch:

```typescript
// This creates the neon_auth schema and sets up the auth service
await mcp_Neon_provision_neon_auth({
  projectId: "your-project-id",
  branchId: "your-branch-id", // optional, uses default branch if not provided
  databaseName: "neondb" // optional, uses default database if not provided
});
```

This will:
- Create the `neon_auth` schema in your database
- Set up secure Auth APIs for your branch
- Deploy an auth service in the same region as your Neon compute
- Return the Auth URL and credentials

### 2. Install Better Auth SDK

```bash
npm install better-auth
```

### 3. Configure Environment Variables

Add to your `.env`:

```env
# Neon Auth URL (returned from provision_neon_auth)
NEON_AUTH_URL=https://your-auth-url.neon.tech

# Database connection (already have this)
DATABASE_URL=postgresql://...

# Base URL for your app
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 4. Create Auth Client

Create `lib/neon/auth/client.ts`:

```typescript
import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_NEON_AUTH_URL || process.env.NEON_AUTH_URL,
});
```

### 5. Create Auth Server Instance

Create `lib/neon/auth/server.ts`:

```typescript
import { betterAuth } from "better-auth";
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL!);

export const auth = betterAuth({
  database: sql,
  baseURL: process.env.NEON_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET, // Generate a secure secret
});
```

### 6. Update Session Management

Replace `lib/neon/auth/session.ts` to use Neon Auth:

```typescript
import { auth } from './server';
import { cookies } from 'next/headers';

export async function getCurrentUser() {
  const session = await auth.api.getSession({
    headers: await getHeaders(),
  });
  return session?.user || null;
}

export async function requireUserId(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }
  return user.id;
}

async function getHeaders() {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  return {
    cookie: cookieHeader,
  };
}
```

## Authentication Flow

### Sign Up

```typescript
const { data, error } = await authClient.auth.signUp.email({
  email: 'user@example.com',
  password: 'password',
  name: 'User Name',
});
```

### Sign In

```typescript
const { data, error } = await authClient.auth.signIn.email({
  email: 'user@example.com',
  password: 'password',
});
```

### Sign Out

```typescript
await authClient.auth.signOut();
```

### OAuth

```typescript
await authClient.auth.signIn.social({
  provider: 'google',
  callbackURL: 'http://localhost:3000/auth/callback',
});
```

## JWT Token Usage

When you query your database, the JWT is automatically included:

```typescript
// JWT is automatically included in Authorization header
const { data } = await client.from('posts').select('*');
```

The user ID is available in RLS policies via `auth.uid()`:

```sql
CREATE POLICY "Users can view own posts"
ON posts FOR SELECT TO authenticated
USING (user_id = auth.uid());
```

## Database Schema

Neon Auth creates these tables in the `neon_auth` schema:

- `neon_auth.user` - User accounts
- `neon_auth.session` - Active sessions
- `neon_auth.account` - OAuth accounts and credentials
- `neon_auth.verification` - Email verification tokens

You can query these directly:

```sql
SELECT id, email, "emailVerified", "createdAt"
FROM neon_auth.user
ORDER BY "createdAt" DESC;
```

## Migration from Custom Auth

1. **Provision Neon Auth** using MCP tool
2. **Install Better Auth SDK**
3. **Update auth actions** to use Neon Auth SDK
4. **Update auth hooks** to use Neon Auth client
5. **Update middleware** to validate Neon Auth sessions
6. **Update RLS policies** to use `auth.uid()` instead of custom user ID extraction

## Benefits Over Custom Auth

- ✅ No password hashing to implement
- ✅ No JWT generation/validation to manage
- ✅ No session refresh logic needed
- ✅ OAuth providers pre-configured
- ✅ Secure by default
- ✅ Managed service (no infrastructure)
- ✅ Branch-compatible (auth data branches with database)
- ✅ Direct database access for debugging/analytics
