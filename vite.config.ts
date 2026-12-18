import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createOtpApi } from './server/otp/api.ts'
import { createEmailApi } from './server/email/api.ts'
import { localAccounts } from './server/email/sqlite.ts'

export default defineConfig(({ mode }) => {
  const otp = createOtpApi(loadEnv(mode, process.cwd(), 'TWILIO_'))
  const emailEnv = loadEnv(mode, process.cwd(), ['GMAIL_', 'BOOKEASE_'])
  return {
    server: {
      watch: { ignored: ['**/.bookease/**'] },
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.bookease/**', '**/*.sqlite*'] },
    },
    plugins: [
      react(),
      {
        name: 'bookease-auth',
        configureServer(server) {
          server.middlewares.use('/api/email', createEmailApi(emailEnv, localAccounts()))
          server.middlewares.use('/api/otp', otp)
        },
        configurePreviewServer(server) {
          server.middlewares.use('/api/email', createEmailApi(emailEnv, localAccounts()))
          server.middlewares.use('/api/otp', otp)
        },
      },
    ],
  }
})

