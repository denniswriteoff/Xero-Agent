# Claude Chatbot

A modern, responsive chatbot powered by Claude LLM using Vercel's AI SDK. Built with Next.js, TypeScript, and Tailwind CSS.

## Features

- 🤖 **Claude LLM Integration** - Powered by Anthropic's Claude 3.5 Sonnet
- 💬 **Real-time Streaming** - Smooth, real-time message streaming
- 🎨 **Modern UI** - Clean, responsive design with dark/light mode support
- ⚡ **Fast Performance** - Built with Next.js 14 and optimized for speed
- 📱 **Mobile Friendly** - Responsive design that works on all devices
- 🔧 **TypeScript** - Full type safety throughout the application

## Prerequisites

Before you begin, ensure you have:

- Node.js 18+ installed
- An Anthropic API key (get one at [console.anthropic.com](https://console.anthropic.com/))

## Quick Start

1. **Clone and navigate to the project:**
   ```bash
   cd qbo
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   
   Edit `.env.local` and add your Anthropic API key:
   ```
   ANTHROPIC_API_KEY=your_actual_api_key_here
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000) to start chatting!

## Project Structure

```
qbo/
├── app/
│   ├── api/chat/
│   │   └── route.ts          # Chat API endpoint
│   ├── globals.css           # Global styles
│   ├── layout.tsx            # Root layout
│   └── page.tsx              # Main chat interface
├── .env.example              # Environment variables template
├── next.config.js            # Next.js configuration
├── tailwind.config.js        # Tailwind CSS configuration
├── tsconfig.json             # TypeScript configuration
└── package.json              # Dependencies and scripts

## QuickBooks Online OAuth Setup

This project includes optional integration with QuickBooks Online using `intuit-oauth`.

### 1) Create a QuickBooks app

- Visit the Intuit Developer portal and create an app.
- Add the following Redirect URI in the app settings (Keys & OAuth):
  - `http://localhost:3000/api/qbo/callback`

### 2) Configure environment variables

Create a `.env.local` with:

```
INTUIT_CLIENT_ID=your_client_id
INTUIT_CLIENT_SECRET=your_client_secret
INTUIT_ENVIRONMENT=sandbox
INTUIT_REDIRECT_URI=http://localhost:3000/api/qbo/callback
```

### 3) Start authorization

- Run `npm run dev`
- Navigate to `http://localhost:3000/api/qbo/connect` to authorize.
- After consent, tokens are stored in an httpOnly cookie `qbo_token` (demo only).

### 4) Test an API call

- Call `http://localhost:3000/api/qbo/company` to fetch CompanyInfo.
- To refresh tokens: `POST http://localhost:3000/api/qbo/refresh`
- To revoke and clear cookie: `POST http://localhost:3000/api/qbo/revoke`

Notes:
- For production, store tokens in a database or secure vault. Cookies are used here only for simplicity.
- See Intuit OAuth SDK docs for details.
```

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ANTHROPIC_API_KEY` | Your Anthropic API key for Claude access | Yes |

### Claude Model

The chatbot uses `claude-3-5-sonnet-20241022` by default. You can change this in `app/api/chat/route.ts`:

```typescript
const result = await streamText({
  model: anthropic('claude-3-5-sonnet-20241022'), // Change model here
  messages,
  // ...
});
```

Available models:
- `claude-3-5-sonnet-20241022` (recommended)
- `claude-3-haiku-20240307`
- `claude-3-opus-20240229`

## Customization

### Styling

The app uses Tailwind CSS for styling. You can customize the appearance by:

1. **Colors**: Modify the gradient and color scheme in `app/page.tsx`
2. **Layout**: Adjust the responsive design and spacing
3. **Dark Mode**: The app automatically supports system dark/light mode preferences

### System Prompt

Customize the AI's behavior by modifying the system prompt in `app/api/chat/route.ts`:

```typescript
system: `You are a helpful AI assistant powered by Claude. You are knowledgeable, friendly, and provide accurate information. Feel free to ask follow-up questions to better understand what the user needs.`,
```

## Deployment

### Vercel (Recommended)

1. Push your code to a Git repository
2. Import your project on [Vercel](https://vercel.com)
3. Add your `ANTHROPIC_API_KEY` environment variable in the Vercel dashboard
4. Deploy!

### Other Platforms

This is a standard Next.js application and can be deployed to any platform that supports Node.js:

- Netlify
- Railway
- Render
- AWS
- Google Cloud Platform

## Development

### Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Adding Features

The codebase is designed to be easily extensible:

1. **Message History**: Messages are automatically managed by the AI SDK
2. **File Uploads**: Add file upload capabilities to the chat interface
3. **Authentication**: Integrate with your preferred auth provider
4. **Database**: Store conversation history with your preferred database

## Troubleshooting

### Common Issues

1. **API Key Error**: Make sure your `ANTHROPIC_API_KEY` is correctly set in `.env.local`
2. **Build Errors**: Ensure all dependencies are installed with `npm install`
3. **Streaming Issues**: Check that your deployment platform supports streaming responses

### Getting Help

- Check the [AI SDK documentation](https://sdk.vercel.ai/docs)
- Review [Anthropic's API documentation](https://docs.anthropic.com/)
- Open an issue in this repository

## License

This project is open source and available under the [MIT License](LICENSE).

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
