import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const termsOfService: Policy = {
  slug: 'terms-of-service',
  title: 'Terms of Service',
  updated: '26 December 2026',
  description: 'The terms that govern your use of the AdOne app and this website, including optional social-account connections.',
  intro: (
    <>
        <p>These Terms of Service ("Terms") are a binding agreement between you and <Cfg k="legalEntity" /> ("AdOne", "we", "us") and govern your use of the AdOne app and this website (together, the "Platform"). Please read them carefully.</p>
        <Callout>
          <p><strong>The short version.</strong> AdOne helps advertisers and advertising-space owners connect and is not a party to any agreement between them. There are <strong>no online payments</strong> on the Platform — every financial transaction happens offline.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'acceptance',
      title: '1. Acceptance of these terms',
      body: (
        <>
          <p>By creating an account, signing in, or otherwise accessing or using the Platform, you agree to be bound by these Terms, our <Link to="/privacy-policy">Privacy Policy</Link> and the other policies referenced here (including our <Link to="/abuse-policy">Acceptable Use Policy</Link>, <Link to="/abuse-policy">Abuse Policy</Link> and <Link to="/anti-spam-policy">Anti-Spam Policy</Link>). If you are using the Platform on behalf of a business, you represent that you are authorised to bind that business, and "you" includes that business. If you do not agree, do not use the Platform.</p>
        </>
      ),
    },
    {
      id: 'definitions',
      title: '2. Definitions',
      body: (
        <>
          <table>
            <thead>
              <tr>
                <th>Term</th>
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Space owner</strong></td>
                <td>A business or individual who owns, or has the right to list, advertising space and lists it through the AdOne app.</td>
              </tr>
              <tr>
                <td><strong>Advertiser</strong></td>
                <td>A business that browses listings and raises inquiries to advertise, through the AdOne app.</td>
              </tr>
              <tr>
                <td><strong>Advertising space</strong></td>
                <td>An advertising location or asset listed on the Platform, with specifications, INR pricing and photos.</td>
              </tr>
              <tr>
                <td><strong>Inquiry</strong></td>
                <td>An advertiser's request, raised through the AdOne app, expressing interest in an advertising space.</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: 'eligibility',
      title: '3. Eligibility',
      body: (
        <>
          <p>The Platform is a business-to-business (B2B) service. By using it you represent that you are at least 18 years old, are using the Platform for genuine business purposes, and have the legal capacity and authority to enter into these Terms. AdOne is not intended for consumers or for any personal, non-business use.</p>
        </>
      ),
    },
    {
      id: 'account',
      title: '4. Your account & OTP authentication',
      body: (
        <>
          <p>App accounts are created and secured using your <strong>mobile phone number and a one-time password (OTP)</strong> — there are no passwords. Your phone number is your identity on the Platform. You are responsible for:</p>
          <ul>
            <li>Keeping control of the phone number and device linked to your account.</li>
            <li>Every action taken under your account, since OTP sign-in authenticates the holder of the number.</li>
            <li>Telling us promptly if you lose control of your number or suspect unauthorised access.</li>
          </ul>
          <p>You must not share, sell or transfer your account, attempt to register a number you do not control, or attempt to circumvent our sign-in protections.</p>
        </>
      ),
    },
    {
      id: 'acceptable-use',
      title: '5. Acceptable use',
      body: (
        <>
          <p>You agree to use the Platform lawfully and in good faith. You must not, and must not help others to:</p>
          <ul>
            <li>Post false, misleading, deceptive, infringing, obscene, defamatory or unlawful content.</li>
            <li>List advertising space you do not own or have no right to list, or misrepresent its specifications, availability or price.</li>
            <li>Harvest data, scrape, reverse-engineer, or attempt to extract space owners' precise locations or contact details before we share them.</li>
            <li>Spam, harass, or send unsolicited bulk communications, or attempt to take deals or contact off-platform to bypass AdOne.</li>
            <li>Interfere with, overload, probe or compromise the security or integrity of the Platform.</li>
          </ul>
          <p>These rules are detailed further in our <Link to="/abuse-policy">Acceptable Use Policy</Link>, <Link to="/abuse-policy">Abuse Policy</Link> and <Link to="/anti-spam-policy">Anti-Spam Policy</Link>. Breach may lead to content removal, suspension or termination under <a href="#suspension">section 12</a>.</p>
        </>
      ),
    },
    {
      id: 'owner-obligations',
      title: '6. Space owner obligations',
      body: (
        <>
          <p>As a space owner listing advertising space, you represent and agree that:</p>
          <ul>
            <li><strong>Right to list.</strong> You own, or are duly authorised to market and let, each space you list.</li>
            <li><strong>Accurate listings.</strong> All details — type, dimensions, location, availability and INR pricing — are true, current and not misleading.</li>
            <li><strong>Photo rules.</strong> Each listing carries real photographs of the actual space. Photos only — no other file types. You must hold the rights to every image you upload.</li>
            <li><strong>Prohibited content.</strong> No stock, stolen, watermarked or misrepresentative images; no listings for space that does not exist, is not available, or that you are not entitled to offer.</li>
          </ul>
          <p>We may review, edit or decline any listing before it is published.</p>
        </>
      ),
    },
    {
      id: 'advertiser-obligations',
      title: '7. Advertiser obligations',
      body: (
        <>
          <p>As an advertiser, you represent and agree that:</p>
          <ul>
            <li>You raise inquiries in good faith with a genuine intention to advertise, and the campaign information you provide is accurate.</li>
            <li>You will treat any precise location, address or contact details disclosed to you as confidential to that inquiry, and will not redistribute them or use them for any other purpose.</li>
            <li>You will not attempt to identify or contact space owners outside the Platform to bypass AdOne.</li>
            <li>Your advertising content and conduct comply with applicable law and the standards in our <Link to="/abuse-policy">Acceptable Use Policy</Link>.</li>
          </ul>
          <p>To protect both sides, we limit who can see precise location and contact details and share them only when needed to help a deal. There is no direct contact between space owners and advertisers in the app.</p>
        </>
      ),
    },
    {
      id: 'intermediary',
      title: '8. AdOne\'s role as intermediary',
      body: (
        <>
          <p>AdOne is an <strong>intermediary</strong> that helps advertisers and advertising-space owners connect and is not a party to any agreement between them. This means:</p>
          <ul>
            <li><strong>We are not a party</strong> to the advertising contract that a space owner and an advertiser may reach. That contract is solely between them; AdOne does not own, control, guarantee or warrant any space, campaign or outcome.</li>
            <li><strong>Deals close offline.</strong> Negotiation, terms, scheduling and settlement happen between the parties, with AdOne helping to facilitate the deal — never through any in-app checkout.</li>
            <li><strong>No online payments.</strong> The Platform does not process payments, hold funds, or charge in-app fees in this version. See <a href="#pricing">section 9</a> and our <Link to="/refund-policy">Refund Policy</Link>.</li>
            <li>We provide the Platform as a service. We do not act as an agent, employee or representative of either party except as expressly stated.</li>
          </ul>
          <Callout tone="warn">
            <p>Because AdOne is not a party to your deal, any dispute about the advertising itself — delivery, quality, timing or payment of advertising spend — is between the space owner and the advertiser under their own agreement.</p>
          </Callout>
        </>
      ),
    },
    {
      id: 'pricing',
      title: '9. Pricing & payments',
      body: (
        <>
          <p>Listing prices are set by space owners and shown in Indian Rupees (INR). <strong>All financial transactions happen offline</strong> directly between the transacting parties. The Platform has no checkout and processes no card or online payment of any kind. Any service fee that AdOne may charge is agreed and billed separately, offline. Applicable taxes (including GST) on advertising spend are the responsibility of the transacting parties. For how this affects refunds, see our <Link to="/refund-policy">Refund Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'ip-licence',
      title: '10. Content & intellectual-property licence',
      body: (
        <>
          <p>You retain ownership of the content you submit. By uploading listing photos and details, space owners grant AdOne a worldwide, non-exclusive, royalty-free licence to host, store, reproduce, resize, adapt (for example, to create thumbnails) and display that content within the Platform and in connection with promoting the listing and the Platform, for as long as the listing is active and as needed for our records. You confirm you hold all rights necessary to grant this licence.</p>
          <p>The AdOne name, logo, software and design are our intellectual property. Nothing in these Terms transfers any of our rights to you. If you believe content on the Platform infringes your rights, use our <Link to="/ipr-complaints">IPR Complaints</Link> process; for trademark concerns see our <Link to="/trademark-policy">Trademark Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'ratings',
      title: '11. Ratings & feedback',
      body: (
        <>
          <p>Where the Platform allows ratings or feedback, you agree to provide them honestly and based on genuine experience. You must not post fake, incentivised, retaliatory or misleading ratings. We may moderate, withhold or remove ratings and feedback that breach these Terms or our content policies, and we may use aggregate, de-identified feedback to improve the service.</p>
        </>
      ),
    },
    {
      id: 'suspension',
      title: '12. Suspension & termination',
      body: (
        <>
          <p>We may suspend, restrict or terminate your access — and remove listings, inquiries or content — at our reasonable discretion, including where we believe you have breached these Terms or our policies, created risk to other users or to AdOne, or where required by law. Where practical and lawful, we will give notice and a chance to address the issue. You may stop using the Platform at any time and may delete your account as described in <a href="#deletion">section 13</a>.</p>
        </>
      ),
    },
    {
      id: 'deletion',
      title: '13. Account deletion',
      body: (
        <>
          <p>You can permanently delete your account from inside the AdOne app (<strong>Profile &rsaquo; Delete account</strong>) or via our secure web flow. Deletion erases your personal details, takes down spaces you've listed, closes open inquiries, frees your phone number, and may retain some de-identified records for legal, tax, accounting and audit purposes. If you use AdOne both to advertise and to list space, deleting one removes that part and keeps the other. For the full details, see <Link to="/gdpr-compliance">GDPR Compliance</Link> and <Link to="/privacy-policy#your-rights">Privacy Policy &rsaquo; Your rights</Link>.</p>
        </>
      ),
    },
    {
      id: 'social',
      title: '14. Third-party social accounts (Instagram and YouTube)',
      body: (
        <>
          <p>
            AdOne may optionally let you connect an Instagram (Meta) account or a YouTube (Google) account. By connecting an account,
            you represent that you are authorised to do so and you authorise AdOne to access, store and display the information you
            grant through that provider&rsquo;s OAuth consent screen, as described in our <Link to="/privacy-policy">Privacy Policy</Link>.
          </p>
          <ul>
            <li>
              You remain responsible for your compliance with the third party&rsquo;s terms — including Meta&rsquo;s and
              Instagram&rsquo;s terms and Google&rsquo;s and YouTube&rsquo;s Terms of Service.
            </li>
            <li>
              We do not post, publish, delete or modify your content on a connected platform unless that action is part of a feature
              you explicitly choose to use.
            </li>
            <li>
              You can disconnect a social account at any time in AdOne or in the third party&rsquo;s settings, and you can request
              deletion of associated data as described on our <Link to="/data-deletion">Data Deletion</Link> page.
            </li>
            <li>
              Third-party services are not controlled by AdOne; we are not responsible for their availability, terms or privacy
              practices.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'disclaimers',
      title: '15. Disclaimers',
      body: (
        <>
          <p>The Platform is provided on an <strong>"as is" and "as available"</strong> basis, without warranties of any kind, whether express or implied, to the maximum extent permitted by law. We do not warrant that listings are accurate, that advertising space is available or suitable, that deals will complete, or that the Platform will be uninterrupted or error-free. We are not responsible for the conduct, content, solvency or performance of any space owner or advertiser, or for any agreement reached between them.</p>
        </>
      ),
    },
    {
      id: 'liability',
      title: '16. Limitation of liability',
      body: (
        <>
          <p>To the maximum extent permitted by applicable law, AdOne and its officers, employees and partners will not be liable for any indirect, incidental, special, consequential or punitive damages, or for loss of profits, revenue, data, goodwill or business, arising out of or relating to your use of the Platform or any deal between users. Nothing in these Terms excludes any liability that cannot be excluded under applicable law.</p>
        </>
      ),
    },
    {
      id: 'indemnity',
      title: '17. Indemnification',
      body: (
        <>
          <p>You agree to indemnify and hold harmless AdOne and its officers, employees and partners from and against any claims, losses, liabilities, damages, costs and expenses (including reasonable legal fees) arising out of your content, your use or misuse of the Platform, your breach of these Terms or any law, your infringement of any third party's rights, or any dispute between you and another user.</p>
        </>
      ),
    },
    {
      id: 'governing-law',
      title: '18. Governing law & jurisdiction',
      body: (
        <>
          <p>These Terms are governed by the laws of India. Subject to the grievance process in <a href="#grievance">section 19</a>, the courts at <Cfg k="jurisdiction" /> have exclusive jurisdiction over any dispute arising from or relating to these Terms or the Platform.</p>
        </>
      ),
    },
    {
      id: 'grievance',
      title: '19. Grievance redressal',
      body: (
        <>
          <p>In accordance with the Information Technology Act, 2000 and the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, we have appointed a Grievance Officer to receive and resolve complaints about content or your use of the Platform.</p>
          <ul>
            <li><strong>Grievance Officer:</strong> <Cfg k="grievanceOfficer" /></li>
            <li><strong>Email:</strong> <Email k="grievanceEmail" /></li>
            <li><strong>Postal:</strong> <Cfg k="legalEntity" />, <Cfg k="addressLine" /></li>
          </ul>
          <p>We will acknowledge a complaint within 24 hours of receipt and aim to resolve it within 15 days, or sooner where the Rules require (for example, certain takedown requests). See our <Link to="/contact">Grievance Redressal</Link> page for details.</p>
        </>
      ),
    },
    {
      id: 'changes',
      title: '20. Changes to these terms',
      body: (
        <>
          <p>We may update these Terms from time to time. Material changes will be notified in-app or by email where appropriate, and the "Last updated" date above will change. Continuing to use the Platform after an update means you accept the revised Terms.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '21. Contact',
      body: (
        <>
          <p>For questions about these Terms, contact our legal team at <Email k="legalEmail" />. For general help, contact <Email k="supportEmail" />. For grievances under Indian law, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
