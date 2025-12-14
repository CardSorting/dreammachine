<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1fUVhE0sYVgJFHY94qlRHu06OHSsJxBsN

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create a `.env.local` file and set your API keys:
   ```
   NEXT_PUBLIC_GEMINI_API_KEY=your_api_key_here
   NEXT_PUBLIC_REPLICATE_API_TOKEN=your_replicate_token_here
   DEEPGRAM_API_KEY=your_deepgram_api_key_here
   ```
   
   **API Keys:**
   - **NEXT_PUBLIC_GEMINI_API_KEY**: Required for story structure generation. Get your key from [Google AI Studio](https://aistudio.google.com/)
   - **NEXT_PUBLIC_REPLICATE_API_TOKEN**: Required for image generation. Get your token from [Replicate](https://replicate.com) (used with `prunaai/z-image-turbo` model)
   - **DEEPGRAM_API_KEY**: Optional. Get a Deepgram API key at [deepgram.com](https://deepgram.com) for speech-to-text transcription with word-level timestamps. Used for karaoke-style word highlighting in video exports.
3. Run the development server:
   `npm run dev`
4. Open [http://localhost:3000](http://localhost:3000) in your browser

## Build for Production

1. Build the application:
   `npm run build`
2. Start the production server:
   `npm start`

## Deploy to Fly.io

For deployment to Fly.io (persistent, always-on machines):

```bash
# Install flyctl
brew install flyctl  # macOS
# or: curl -L https://fly.io/install.sh | sh

# Login to Fly.io
flyctl auth login

# Deploy (first time setup + deploy)
./deploy.sh deploy
```

**⚠️ Important**: The `deploy.sh` script automatically handles build arguments for `NEXT_PUBLIC_*` variables. If you deploy directly with `flyctl deploy`, you must pass these as `--build-arg`. See [FLY_DEPLOYMENT_BUILD_ARGS_FIX.md](./FLY_DEPLOYMENT_BUILD_ARGS_FIX.md) for details.

See [FLY_DEPLOYMENT.md](./FLY_DEPLOYMENT.md) for detailed deployment instructions.

## Technology Stack

- **Next.js 16** - React framework with App Router
- **React 19** - UI library
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **WebCodecs API** - Client-side video encoding
- **Google Gemini API** - AI story generation
- **Replicate API** - Image generation using `prunaai/z-image-turbo` model
