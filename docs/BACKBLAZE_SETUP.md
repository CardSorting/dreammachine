# Backblaze B2 Storage Setup for Fly.io

This guide explains how to set up Backblaze B2 storage for your Fly.io deployment.

## Required Environment Variables

The following Backblaze B2 environment variables must be set as secrets in Fly.io:

1. **B2_ENDPOINT** - Your Backblaze B2 S3-compatible endpoint
2. **B2_REGION** - Your Backblaze B2 region (e.g., `us-east-005`)
3. **B2_BUCKET** - Your Backblaze B2 bucket name
4. **B2_PUBLIC_URL** - Public URL for accessing files (e.g., `https://f005.backblazeb2.com/file/your-bucket-name`)
5. **B2_KEY_ID** - Your Backblaze B2 application key ID
6. **B2_APP_KEY** - Your Backblaze B2 application key (secret)

## Getting Your Backblaze B2 Credentials

1. **Log in to Backblaze B2**: Go to https://www.backblaze.com/b2/sign-in.html
2. **Create a Bucket** (if you haven't already):
   - Go to "Buckets" in the left sidebar
   - Click "Create a Bucket"
   - Choose a bucket name and region
   - Set bucket type to "Public" if you want public file access
3. **Get Your Endpoint and Region**:
   - After creating the bucket, note the endpoint URL (e.g., `https://s3.us-east-005.backblazeb2.com`)
   - The region is in the endpoint (e.g., `us-east-005`)
4. **Create Application Keys**:
   - Go to "App Keys" in the left sidebar
   - Click "Add a New Application Key"
   - Give it a name (e.g., "fly-io-production")
   - Select your bucket
   - Set capabilities: `listFiles`, `readFiles`, `writeFiles`, `deleteFiles`
   - Click "Create New Key"
   - **Save the Key ID and Application Key** (you won't see the key again!)

5. **Get Your Public URL**:
   - Format: `https://f[region-number].backblazeb2.com/file/[bucket-name]`
   - Example: `https://f005.backblazeb2.com/file/storybook-weaver`

## Setting Secrets on Fly.io

### Option 1: Using flyctl CLI (Recommended)

Set all secrets at once:

```bash
flyctl secrets set \
  B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com \
  B2_REGION=us-east-005 \
  B2_BUCKET=your-bucket-name \
  B2_PUBLIC_URL=https://f005.backblazeb2.com/file/your-bucket-name \
  B2_KEY_ID=your_key_id_here \
  B2_APP_KEY=your_app_key_here \
  --app your-app-name
```

### Option 2: Set Individually

```bash
flyctl secrets set B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com --app your-app-name
flyctl secrets set B2_REGION=us-east-005 --app your-app-name
flyctl secrets set B2_BUCKET=your-bucket-name --app your-app-name
flyctl secrets set B2_PUBLIC_URL=https://f005.backblazeb2.com/file/your-bucket-name --app your-app-name
flyctl secrets set B2_KEY_ID=your_key_id_here --app your-app-name
flyctl secrets set B2_APP_KEY=your_app_key_here --app your-app-name
```

### Option 3: Using the Deployment Script

If you have a `.env.local` file with these variables, the deployment script will automatically set them:

1. Add the variables to your `.env.local`:
```bash
B2_ENDPOINT=https://s3.us-east-005.backblazeb2.com
B2_REGION=us-east-005
B2_BUCKET=your-bucket-name
B2_PUBLIC_URL=https://f005.backblazeb2.com/file/your-bucket-name
B2_KEY_ID=your_key_id_here
B2_APP_KEY=your_app_key_here
```

2. Run the deployment script:
```bash
./deploy.sh
```

The script will automatically read from `.env.local` and set the secrets.

## Verifying Secrets Are Set

Check that all secrets are set:

```bash
flyctl secrets list --app your-app-name
```

You should see all 6 B2 variables listed.

## Testing the Configuration

After setting the secrets, restart your app:

```bash
flyctl apps restart your-app-name
```

Then check the logs to ensure there are no Backblaze configuration errors:

```bash
flyctl logs --app your-app-name
```

## Troubleshooting

### Error: "B2_ENDPOINT environment variable is required"

- Make sure you've set all 6 B2 environment variables
- Verify secrets are set: `flyctl secrets list --app your-app-name`
- Restart the app after setting secrets: `flyctl apps restart your-app-name`

### Error: "Access Denied" or "Invalid Credentials"

- Verify your `B2_KEY_ID` and `B2_APP_KEY` are correct
- Check that the application key has the correct permissions
- Ensure the key is associated with the correct bucket

### Files Not Accessible Publicly

- Verify your bucket is set to "Public" in Backblaze
- Check that `B2_PUBLIC_URL` matches your bucket's public URL format
- Ensure the URL format is: `https://f[region-number].backblazeb2.com/file/[bucket-name]`

## Security Notes

- ⚠️ Never commit your `B2_APP_KEY` to version control
- ✅ Use Fly.io secrets API for all sensitive credentials
- ✅ Rotate your application keys periodically
- ✅ Use different keys for different environments (staging/production)
