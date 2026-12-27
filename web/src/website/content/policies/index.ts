import type { Policy } from './types'
import { abusePolicy } from './abuse-policy'
import { antiSpamPolicy } from './anti-spam-policy'
import { compliance } from './compliance'
import { cookiePolicy } from './cookie-policy'
import { dataDeletion } from './data-deletion'
import { gdprCompliance } from './gdpr-compliance'
import { iprComplaints } from './ipr-complaints'
import { privacyPolicy } from './privacy-policy'
import { refundPolicy } from './refund-policy'
import { security } from './security'
import { termsOfService } from './terms-of-service'
import { trademarkPolicy } from './trademark-policy'

export type { Policy } from './types'

// Grouped as they appear on the Legal page and in the footer.
export const policyGroups: { title: string; policies: Policy[] }[] = [
  { title: 'Terms & privacy', policies: [termsOfService, privacyPolicy, cookiePolicy, dataDeletion, refundPolicy] },
  { title: 'Trust & safety', policies: [abusePolicy, antiSpamPolicy, iprComplaints, trademarkPolicy] },
  { title: 'Security & compliance', policies: [security, compliance, gdprCompliance] },
]

export const policies: Policy[] = policyGroups.flatMap((g) => g.policies)
