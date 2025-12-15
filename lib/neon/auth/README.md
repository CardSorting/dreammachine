# Neon Auth Integration

This directory contains the Neon Auth integration using Better Auth.

## Current Status

⚠️ **Neon Auth needs to be provisioned** before this can be used.

## Setup

1. **Provision Neon Auth** using the Neon MCP tool:
   ```typescript
   await mcp_Neon_provision_neon_auth({
     projectId: "your-project-id"
   });
   ```

2. **Install dependencies**:
   ```bash
   npm install better-auth
   ```

3. **Configure environment variables**:
   - `NEON_AUTH_URL` - Auth service URL (from provisioning)
   - `BETTER_AUTH_SECRET` - Secret key for encryption
   - `DATABASE_URL` - Already configured

4. **Update auth implementation** to use Better Auth SDK

## Files

- `session.ts` - Current basic session management (to be replaced)
- `client.ts` - Better Auth client (to be created)
- `server.ts` - Better Auth server instance (to be created)

## Next Steps

See `NEON_AUTH_IMPLEMENTATION.md` for detailed implementation guide.
