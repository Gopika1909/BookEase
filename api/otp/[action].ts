import { blobState } from '../../server/blob.js'
import { createOtpApi } from '../../server/otp/api.js'
import { vercelRoute } from '../../server/http.js'

const env = {
  BOOKEASE_ORIGIN: process.env.BOOKEASE_ORIGIN ?? '',
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID ?? '',
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN ?? '',
  TWILIO_VERIFY_SERVICE_SID: process.env.TWILIO_VERIFY_SERVICE_SID ?? '',
}
export default vercelRoute('otp', createOtpApi(env, fetch, blobState))

