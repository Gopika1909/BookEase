import { blobState } from '../../server/blob.ts'
import { createEmailApi } from '../../server/email/api.ts'
import { sharedAccounts } from '../../server/email/accounts.ts'
import { vercelRoute } from '../../server/http.ts'

const { GMAIL_USER = '', GMAIL_APP_PASSWORD = '', BOOKEASE_ORIGIN = '' } = process.env
const env = { GMAIL_USER, GMAIL_APP_PASSWORD, BOOKEASE_ORIGIN }
export default vercelRoute('email', createEmailApi(env, sharedAccounts(blobState), blobState))
