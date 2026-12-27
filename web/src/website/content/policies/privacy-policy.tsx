import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const privacyPolicy: Policy = {
  slug: 'privacy-policy',
  title: 'Privacy Policy',
  updated: '26 December 2026',
  description:
    'How AdOne collects, uses, shares, retains and protects personal data in the AdOne apps and website, including Instagram and YouTube connections.',
  intro: (
    <>
        <p>This Privacy Policy explains how <Cfg k="legalEntity" /> ("AdOne", "we", "us") collects, uses, shares and protects personal information when you use the AdOne apps and this website.</p>
        <Callout>
          <p><strong>The short version.</strong> Your phone number is your identity. We limit who can see precise location and contact details, and share them only when needed to help a deal happen. We don't sell your personal data. You can delete your account at any time — see <a href="#your-rights">Your rights</a>.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'who',
      title: '1. Who we are',
      body: (
        <>
          <p>AdOne is a platform for outdoor advertising that helps advertisers and advertising-space owners connect. For the purposes of applicable data-protection law, AdOne is the data controller for personal data processed through our products. Our contact details are in <a href="#contact">section 13</a>.</p>
        </>
      ),
    },
    {
      id: 'collect',
      title: '2. Information we collect',
      body: (
        <>
          <p>We collect only what we need to run the marketplace:</p>
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Examples</th>
                <th>Why</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Identity &amp; contact</td>
                <td>Mobile phone number, name, optional email, business or company name, account type</td>
                <td>Account creation, login, and helping facilitate a deal</td>
              </tr>
              <tr>
                <td>Authentication</td>
                <td>One-time codes (OTP), session tokens, device identifier</td>
                <td>Secure passwordless sign-in and abuse prevention</td>
              </tr>
              <tr>
                <td>Spaces you list</td>
                <td>Details, pricing, photos and location of the advertising space you list</td>
                <td>Showing your space to advertisers</td>
              </tr>
              <tr>
                <td>Inquiries</td>
                <td>The spaces you inquire about and any campaign details you provide</td>
                <td>Responding to your inquiry</td>
              </tr>
              <tr>
                <td>Device &amp; usage</td>
                <td>Notification tokens, app version, IP address, basic logs</td>
                <td>Notifications, security, troubleshooting</td>
              </tr>
            </tbody>
          </table>
          <p>We do <strong>not</strong> collect payment-card data — AdOne does not process online payments (see our <Link to="/refund-policy">Refund Policy</Link>).</p>
        </>
      ),
    },
    {
      id: 'use',
      title: '3. How we use it',
      body: (
        <>
          <ul>
            <li>To create and secure your account and sign you in by one-time code.</li>
            <li>To show listed advertising spaces to advertisers.</li>
            <li>To respond to your inquiries and help facilitate a deal.</li>
            <li>To send service notifications (such as updates to your activity).</li>
            <li>To keep the platform safe — fraud prevention and abuse handling.</li>
            <li>To comply with legal, tax and regulatory obligations.</li>
          </ul>
          <p>We rely on the lawful bases of performing our contract with you, our legitimate interests in operating a safe marketplace, your consent (where required, e.g. certain notifications), and compliance with legal obligations.</p>
        </>
      ),
    },
    {
      id: 'location',
      title: '4. Location & contact privacy',
      body: (
        <>
          <p>We're careful with sensitive details:</p>
          <ul>
            <li>Advertisers browsing the app see only an <strong>approximate</strong> location for a space, not its exact address.</li>
            <li>Precise location and contact details are shared only when needed to help a specific deal go ahead.</li>
            <li>We don't share your phone, email or name with the other side of a deal except as needed to facilitate it.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'social',
      title: '5. Social accounts (Instagram and YouTube)',
      body: (
        <>
          <p>
            You may choose to connect an Instagram (Meta) account or a YouTube (Google) account to AdOne. Connecting is optional.
            When you connect, you authorise the relevant provider to share limited information with AdOne using OAuth.
          </p>
          <ul>
            <li>
              <strong>Instagram (Meta):</strong> your Instagram profile information (username, name, profile picture, account type,
              follower count) and, where you grant the relevant permissions, your media, insights and engagement metrics.
            </li>
            <li>
              <strong>YouTube (Google):</strong> your Google profile basics (name, email, profile picture), YouTube channel
              information (channel name, ID, subscriber count, video list and statistics), and YouTube Analytics data you authorise
              (such as views, watch time, audience geography, age, gender, device and traffic-source reports).
            </li>
            <li>
              <strong>Tokens:</strong> OAuth access and refresh tokens needed to keep the connection working.
            </li>
          </ul>
          <p>
            We use this information only to provide the social-integration features you request — showing your connected profile,
            channel and analytics dashboard, and helping you review or share content with AdOne. We do not sell this information,
            use it for advertising, or allow humans to read it except where necessary to provide the feature, comply with law or
            with your explicit consent.
          </p>
          <p>
            We may store social data on our servers and share it with service providers acting on our instructions. We delete
            tokens and social data when you disconnect the account or delete your AdOne account, and you can request deletion as
            described on our <Link to="/data-deletion">Data Deletion</Link> page. See also our <Link to="/cookie-policy">Cookie Policy</Link>.
          </p>
          <p>
            <strong>Google API Services User Data Policy.</strong> AdOne&rsquo;s use and transfer to any other app of information
            received from Google APIs will adhere to the{' '}
            <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener">
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements. Our use of YouTube data is also subject to the{' '}
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">
              YouTube Terms of Service
            </a>
            ; see Google&rsquo;s{' '}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">
              Privacy Policy
            </a>
            . For Meta, see the{' '}
            <a href="https://privacycenter.instagram.com/policy" target="_blank" rel="noopener">
              Instagram Privacy Policy
            </a>
            . You can revoke access at any time in your Google Account or Meta settings, or by disconnecting in AdOne.
          </p>
        </>
      ),
    },
    {
      id: 'sharing',
      title: '6. How we share',
      body: (
        <>
          <p>We share personal data only as needed to run the service:</p>
          <ul>
            <li><strong>With our team:</strong> authorised staff access only the information they need to operate the service and help you.</li>
            <li><strong>Between sides of a deal:</strong> only the minimum needed, and only when it's needed to help the deal go ahead.</li>
            <li><strong>With service providers:</strong> trusted providers (such as hosting, storage and notifications) acting on our instructions.</li>
            <li><strong>For legal reasons:</strong> where required by law, regulation, or to protect our rights and users' safety.</li>
          </ul>
          <p>We do not sell your personal data, and we do not share it for third-party advertising.</p>
        </>
      ),
    },
    {
      id: 'storage',
      title: '7. Storage & security',
      body: (
        <>
          <p>Your information is encrypted in transit and stored with reputable infrastructure providers. We protect it with measures including passwordless sign-in, time-limited sessions, encryption and access controls. See our <Link to="/security">Security</Link> page for more.</p>
        </>
      ),
    },
    {
      id: 'retention',
      title: '8. Retention',
      body: (
        <>
          <p>We keep personal data only as long as needed for the purposes above or as required by law. When you delete your account, we erase your personal details and free your phone number for re-use. De-identified records of completed deals and inquiries may be retained for legitimate legal, tax, accounting and audit purposes — these no longer identify you. See <Link to="/gdpr-compliance">GDPR Compliance</Link> for how erasure works in detail.</p>
        </>
      ),
    },
    {
      id: 'your-rights',
      title: '9. Your rights',
      body: (
        <>
          <p>Subject to applicable law, you may request to access, correct, export or delete your personal data, object to or restrict certain processing, and withdraw consent. To exercise these rights, contact us at <Email k="privacyEmail" />.</p>
          <Callout>
            <p><strong>Delete your account yourself.</strong> You can permanently delete your account from inside the AdOne app (Profile &rsaquo; Delete account), or via our secure <Link to="/account/delete">web deletion flow</Link>. Deletion erases your personal details, takes down any spaces you've listed, closes any open inquiries and disconnects any linked social accounts. Some de-identified records may be retained as described above. See <Link to="/gdpr-compliance">GDPR Compliance</Link> and our <Link to="/data-deletion">Data Deletion</Link> page.</p>
          </Callout>
        </>
      ),
    },
    {
      id: 'cookies',
      title: '10. Cookies',
      body: (
        <>
          <p>This website uses a small number of essential cookies and similar local-storage technologies. The mobile apps use secure on-device storage for your session and preferences. See our <Link to="/cookie-policy">Cookie Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'children',
      title: '11. Children',
      body: (
        <>
          <p>AdOne is a business-to-business service intended for users aged 18 and over. We do not knowingly collect personal data from children. If you believe a minor has provided us data, contact us and we will delete it.</p>
        </>
      ),
    },
    {
      id: 'changes',
      title: '12. Changes',
      body: (
        <>
          <p>We may update this policy from time to time. Material changes will be notified in-app or by email where appropriate, and the "Last updated" date above will change.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '13. Contact',
      body: (
        <>
          <p>For any privacy question or to exercise your rights, contact our privacy team at <Email k="privacyEmail" />. For grievances under Indian law, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
