import { blobState } from '../../server/blob.js'
import { createEmailApi } from '../../server/email/api.js'
import { sharedAccounts } from '../../server/email/accounts.js'
import { vercelRoute } from '../../server/http.js'

const { GMAIL_USER = '', GMAIL_APP_PASSWORD = '', BOOKEASE_ORIGIN = '' } = process.env
const env = { GMAIL_USER, GMAIL_APP_PASSWORD, BOOKEASE_ORIGIN }
export default vercelRoute('email', createEmailApi(env, sharedAccounts(blobState), blobState))

