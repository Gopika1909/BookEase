import { loadEnv } from 'vite'
import { gmailError, gmailSetup, gmailTransport } from './gmail.ts'

const transport = gmailTransport(loadEnv('development', process.cwd(), 'GMAIL_'))
if (!transport) {
  console.error(gmailSetup)
  process.exitCode = 1
} else {
  try {
    await transport.verify()
    console.log('Gmail SMTP sign-in succeeded. No email was sent.')
  } catch (error) {
    console.error(gmailError(error))
    process.exitCode = 1
  } finally {
    transport.close()
  }
}

