import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const gdprCompliance: Policy = {
  slug: 'gdpr-compliance',
  title: 'GDPR Compliance',
  updated: '24 June 2026',
  description: 'AdOne\'s GDPR posture, your data-subject rights, and the detailed right to erasure — how to delete your account and what deletion does.',
  intro: (
    <>
        <p>This page explains how AdOne approaches the EU/UK General Data Protection Regulation (GDPR), the data-subject rights available to you, and — in detail — your <strong>right to erasure</strong> and how to delete your account. AdOne is a platform for advertising space in India, operated by <Cfg k="legalEntity" />. For the full picture of how we handle personal data, read our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
        <Callout>
          <p><strong>Delete your account yourself.</strong> You can permanently delete your account at any time from inside the AdOne app (<em>Profile &rsaquo; Delete account</em>), or via our secure web flow. Deletion erases your personal details and frees your phone number for re-use. See <a href="#erasure">Right to erasure</a> below for exactly what happens.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'scope',
      title: '1. Scope',
      body: (
        <>
          <p>This page applies to individuals located in the <strong>European Economic Area (EEA) and the United Kingdom</strong> whose personal data we process, where and to the extent the GDPR (and UK GDPR) applies. AdOne is operated from India and primarily serves the Indian advertising-space market; if you are in India, your personal data is governed principally by the <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong> and our <Link to="/privacy-policy">Privacy Policy</Link>. The rights described here are offered to all users in spirit, regardless of location, subject to applicable law.</p>
        </>
      ),
    },
    {
      id: 'role',
      title: '2. Our role',
      body: (
        <>
          <p>For personal data processed through the AdOne products, <Cfg k="legalEntity" /> acts as the <strong>data controller</strong> — we determine the purposes and means of the processing. Where we use service providers (for example, hosting and notification delivery), they act as our <strong>processors</strong>, handling data on our instructions.</p>
        </>
      ),
    },
    {
      id: 'bases',
      title: '3. Lawful bases',
      body: (
        <>
          <p>We process personal data on one or more of the following lawful bases under Article 6 GDPR:</p>
          <ul>
            <li><strong>Performance of a contract</strong> — to create and operate your account and to help facilitate a deal between the parties.</li>
            <li><strong>Legitimate interests</strong> — to keep the platform safe and reliable (fraud prevention, abuse handling and security), balanced against your rights and freedoms.</li>
            <li><strong>Consent</strong> — where required, for example certain push notifications; you can withdraw consent at any time.</li>
            <li><strong>Legal obligation</strong> — to comply with applicable legal, tax, accounting and regulatory requirements.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'rights',
      title: '4. Your data-subject rights',
      body: (
        <>
          <p>Subject to applicable law, you have the following rights:</p>
          <ul>
            <li><strong>Access</strong> — obtain confirmation of whether we process your data and a copy of it.</li>
            <li><strong>Rectification</strong> — have inaccurate or incomplete data corrected.</li>
            <li><strong>Erasure</strong> — have your personal data deleted ("right to be forgotten"); see <a href="#erasure">section 6</a>.</li>
            <li><strong>Restriction</strong> — ask us to limit how we process your data in certain circumstances.</li>
            <li><strong>Portability</strong> — receive the data you provided in a structured, commonly used, machine-readable format, or have it transmitted to another controller where technically feasible.</li>
            <li><strong>Objection</strong> — object to processing based on our legitimate interests, on grounds relating to your situation.</li>
            <li><strong>Withdraw consent</strong> — where processing is based on consent, withdraw it at any time without affecting the lawfulness of prior processing.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'exercise',
      title: '5. How to exercise your rights',
      body: (
        <>
          <p>To exercise any of these rights, email <Email k="privacyEmail" /> from, or referencing, the phone number or email associated with your account. To protect your data, we will take reasonable steps to <strong>verify your identity</strong> before acting on a request. We will respond within the timelines required by applicable law — under the GDPR, generally within <strong>one month</strong>, which may be extended where a request is complex (we will tell you if so). We do not charge a fee for reasonable requests.</p>
        </>
      ),
    },
    {
      id: 'erasure',
      title: '6. Right to erasure (delete your account)',
      body: (
        <>
          <p>You can delete your AdOne account at any time. Here is exactly what deletion does:</p>
          <ul>
            <li><strong>Erases your personal details</strong> — including your name, email and business/company name.</li>
            <li><strong>Frees your phone number</strong> — your number is released so it can be re-used to register a new account in future.</li>
            <li><strong>Takes down spaces you've listed</strong> — any advertising space you've listed is removed so others can no longer see it.</li>
            <li><strong>Closes your open inquiries</strong> — any inquiries you have open are closed.</li>
            <li><strong>Retains de-identified deal/inquiry records</strong> — we keep de-identified records of completed deals and inquiries for legitimate <strong>legal, tax and audit</strong> purposes. These records <strong>no longer identify you</strong>.</li>
          </ul>
          <h3>How to delete</h3>
          <ul>
            <li><strong>In-app:</strong> open the AdOne app and go to <em>Profile &rsaquo; Delete account</em>.</li>
            <li><strong>Secure web flow:</strong> use our dedicated account-deletion page on this website.</li>
            <li><strong>By email:</strong> contact <Email k="privacyEmail" /> and we will process your request after verifying your identity.</li>
          </ul>
          <Callout tone="warn">
            <p><strong>If you use AdOne both to advertise and to list space</strong>, deleting one removes that part and keeps the other. Your account is fully erased only when the last remaining part is removed — at which point your personal details are erased and your phone number is freed.</p>
          </Callout>
          <p>Some data may be retained where we have an overriding legal obligation or a legitimate need (for example, the de-identified records noted above), as permitted by Article 17(3) GDPR. After erasure of identifying data, the residual records can no longer be linked back to you.</p>
        </>
      ),
    },
    {
      id: 'transfers',
      title: '7. International transfers',
      body: (
        <>
          <p>Because AdOne is operated from India, personal data of EEA/UK users may be transferred to and processed in India and other countries where our service providers operate. Where we make such transfers, we rely on appropriate safeguards recognised under the GDPR — such as Standard Contractual Clauses or an applicable adequacy decision — to ensure your data continues to be protected.</p>
        </>
      ),
    },
    {
      id: 'retention',
      title: '8. Retention',
      body: (
        <>
          <p>We keep personal data only as long as needed for the purposes for which it was collected or as required by law. When you delete your account, we erase your personal details and free your phone number; de-identified deal and inquiry records may be retained for legal, tax, accounting and audit purposes as described in <a href="#erasure">section 6</a>. See also <Link to="/privacy-policy#retention">Retention in the Privacy Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'complaints',
      title: '9. Complaints to a supervisory authority',
      body: (
        <>
          <p>If you are in the EEA or UK and believe we have not handled your personal data lawfully, you have the right to lodge a complaint with your local <strong>data-protection supervisory authority</strong> (for example, your national Data Protection Authority, or the UK Information Commissioner's Office). We would, however, appreciate the chance to address your concerns first — please contact us using the details below.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '10. Contact / Data Protection contact',
      body: (
        <>
          <p>For any data-protection matter, to exercise your rights, or to make a request under this page, contact our privacy team at <Email k="privacyEmail" />. For grievances under Indian law, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />. You can also review your rights under Indian law in our <Link to="/privacy-policy#your-rights">Privacy Policy</Link>.</p>
        </>
      ),
    },
  ],
}
