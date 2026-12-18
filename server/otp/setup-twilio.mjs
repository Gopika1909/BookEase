import { createInterface } from 'node:readline/promises'
import { loadEnv } from 'vite'
import { SetupError, twilioClient } from './twilio.ts'

try {
  const client = twilioClient(loadEnv('development', process.cwd(), 'TWILIO_'))
  const existing = await client.findService()
  if (existing) {
    console.log('Connected to a six-digit Twilio Verify service. No SMS was sent.')
  } else {
    if (!process.stdin.isTTY)
      throw new SetupError('No BookEase service found. Run npm run twilio:setup in your terminal.')
    const prompt = createInterface({ input: process.stdin, output: process.stdout })
    try {
      const answer = await prompt.question(
        'Create a six-digit BookEase Verify service in your Twilio account? [y/N] ',
      )
      if (!/^y(es)?$/i.test(answer.trim()))
        throw new SetupError(
          'No service created. Set TWILIO_VERIFY_SERVICE_SID to use an existing service.',
        )
      await client.createService()
      console.log('BookEase Verify service created. No SMS was sent.')
    } finally {
      prompt.close()
    }
  }
  console.log('Check India under Verify Geo Permissions. For trial accounts use a verified recipient.')
} catch (error) {
  console.error(
    error instanceof SetupError
      ? error.message
      : 'Could not connect to Twilio. Check your network and try again.',
  )
  process.exitCode = 1
}

