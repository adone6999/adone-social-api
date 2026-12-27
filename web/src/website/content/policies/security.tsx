import { Link } from 'react-router'
import type { Policy } from './types'
import { Email } from './primitives'

export const security: Policy = {
  slug: 'security',
  title: 'Security',
  updated: '24 June 2026',
  description: 'How AdOne keeps your account and information safe.',
  intro: (
    <>
        <p>We take the security of your account and your information seriously. This page gives a high-level overview of how we protect it.</p>
    </>
  ),
  sections: [
    {
      id: 'signin',
      title: '1. Secure sign-in',
      body: (
        <>
          <p>You sign in with your mobile number and a one-time code (OTP) — there's no password for you to remember or for anyone to steal. Sign-in sessions are time-limited.</p>
        </>
      ),
    },
    {
      id: 'protect',
      title: '2. Protecting your data',
      body: (
        <>
          <p>Information you share with AdOne is encrypted in transit and stored with reputable infrastructure providers. We collect only what we need to provide the service.</p>
        </>
      ),
    },
    {
      id: 'access',
      title: '3. Access controls',
      body: (
        <>
          <p>Access to personal information is limited to authorised personnel who need it to operate the service, and is governed by internal access controls.</p>
        </>
      ),
    },
    {
      id: 'payments',
      title: '4. No payment-card data',
      body: (
        <>
          <p>AdOne does not process online payments, so we do not collect or store payment-card details. See our <Link to="/refund-policy">Refund Policy</Link> for more.</p>
        </>
      ),
    },
    {
      id: 'report',
      title: '5. Reporting a security concern',
      body: (
        <>
          <p>If you believe you've found a security vulnerability, please tell us at <Email k="securityEmail" /> and give us a reasonable chance to address it before disclosing it publicly. Please don't access or modify other people's data, or disrupt the service, while investigating. We appreciate responsible disclosure.</p>
        </>
      ),
    },
    {
      id: 'you',
      title: '6. Your part',
      body: (
        <>
          <p>Because sign-in uses your mobile number, keep your phone and SIM secure and never share your one-time codes with anyone. AdOne will never ask you for your code.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '7. Contact',
      body: (
        <>
          <p>Questions about security? Email <Email k="securityEmail" />. For privacy matters, see our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
        </>
      ),
    },
  ],
}
