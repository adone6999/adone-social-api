import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const abusePolicy: Policy = {
  slug: 'abuse-policy',
  title: 'Abuse Policy',
  updated: '24 June 2026',
  description: 'AdOne\'s acceptable-use and abuse-reporting policy: prohibited content and conduct, listing integrity, how to report abuse, our enforcement and grievance redressal.',
  intro: (
    <>
        <p>This Abuse Policy is the acceptable-use policy for the AdOne marketplace operated by <Cfg k="legalEntity" /> ("AdOne", "we", "us"). It applies to everyone who uses our products — the AdOne app and this website. By using AdOne you agree to follow this policy.</p>
        <Callout>
          <p><strong>The short version.</strong> List only ad spaces you genuinely own or have the right to list, with real photos and honest details. Don't try to contact the other party off-platform to evade AdOne, don't scrape or probe the platform, and don't post unlawful content. We act on abuse — from warnings to termination and, where required, referral to the authorities.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'purpose',
      title: '1. Purpose',
      body: (
        <>
          <p>AdOne is a marketplace for outdoor advertising. We connect advertising-space owners with advertisers and help facilitate a deal between them. This policy keeps the marketplace safe, lawful and trustworthy by setting out what you may and may not do. As an intermediary under the Information Technology Act, 2000 and the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 ("IT Rules, 2021"), we carry out due diligence and act on unlawful content within statutory timelines.</p>
        </>
      ),
    },
    {
      id: 'prohibited-content',
      title: '2. Prohibited content',
      body: (
        <>
          <p>You must not upload, list or transmit any content that is, or that depicts or promotes:</p>
          <ul>
            <li><strong>Illegal, fraudulent or misleading listings</strong> — ad spaces that do not exist, are unavailable, are deceptively described, or are priced or specified to mislead advertisers.</li>
            <li><strong>Misrepresenting ownership or the right to list</strong> — listing an ad space you do not own or have no lawful right to list or sub-let.</li>
            <li><strong>Obscene, hateful, defamatory or infringing imagery</strong> — pornographic, harassing, hateful, defamatory, or otherwise unlawful images, or imagery that infringes another party's intellectual-property rights.</li>
            <li><strong>Personal data of third parties</strong> — phone numbers, addresses, faces or other personal information of people who have not consented, including in listing photos.</li>
            <li>Anything else that is unlawful in India or violates a third party's rights.</li>
          </ul>
          <p>For intellectual-property complaints, see our <Link to="/ipr-complaints">IPR Complaints</Link> and <Link to="/trademark-policy">Trademark Policy</Link> pages.</p>
        </>
      ),
    },
    {
      id: 'prohibited-conduct',
      title: '3. Prohibited conduct',
      body: (
        <>
          <p>Regardless of the content involved, you must not:</p>
          <ul>
            <li><strong>Spam</strong> the platform or other users with unsolicited or bulk messages, inquiries or listings — see our <Link to="/anti-spam-policy">Anti-spam Policy</Link>.</li>
            <li><strong>Scrape or extract data</strong> by automated means — crawlers, bots, scripts or harvesting of listings, photos, phone numbers or any other data.</li>
            <li><strong>Reverse-engineer or probe security</strong> — attempt to decompile, reverse-engineer, penetrate, scan or otherwise probe our apps, APIs or infrastructure. Coordinated, responsible disclosure is welcome — see our <Link to="/security">Security</Link> page.</li>
            <li><strong>Bypass location privacy</strong> — attempt to discover an ad space's exact location before it is made available to you, or contact the other party off-platform to evade AdOne. Advertisers see only an approximate location until the exact location is made available for a qualified inquiry; trying to circumvent this is a violation.</li>
            <li><strong>Harass</strong> any user or member of our team, or engage in threatening, abusive or intimidating behaviour.</li>
            <li><strong>Impersonate</strong> any person, business or AdOne itself, or misrepresent your affiliation with anyone.</li>
            <li><strong>Circumvent suspensions</strong> — create new accounts or use other means to evade a suspension, ban or other enforcement action.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'listing-integrity',
      title: '4. Listing integrity',
      body: (
        <>
          <p>Owners are responsible for the accuracy and lawfulness of every listing. You must:</p>
          <ul>
            <li>List only <strong>real inventory you own or control</strong>, with the genuine right to advertise and let it.</li>
            <li>Upload <strong>accurate photos</strong> — between 2 and 10 real, current images of the actual ad space, not stock, stolen or misleading pictures.</li>
            <li>Keep specifications, dimensions, availability and pricing truthful and up to date.</li>
            <li>Quote your listing's <strong>ad code</strong> when you contact us about it, so we can find it quickly.</li>
          </ul>
          <p>Listings that fail these standards may be rejected at review or removed after publication.</p>
        </>
      ),
    },
    {
      id: 'reporting',
      title: '5. Reporting abuse',
      body: (
        <>
          <p>If you see content or conduct that breaks this policy, report it to <Email k="abuseEmail" />. To help us act quickly, please include:</p>
          <ul>
            <li>The <strong>ad code</strong> and/or listing URL, or a description of where the abuse appears.</li>
            <li>A clear <strong>description</strong> of the problem and why you believe it violates this policy.</li>
            <li>Your <strong>contact details</strong> so we can follow up if we need more information.</li>
            <li>Any supporting evidence, such as screenshots, where available.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'enforcement',
      title: '6. Our enforcement',
      body: (
        <>
          <p>When we find a violation, we take action proportionate to its severity and the user's history. Depending on the circumstances, we may:</p>
          <table>
            <thead>
              <tr>
                <th>Action</th>
                <th>When we may use it</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Warning</td>
                <td>Minor or first-time issues that can be corrected</td>
              </tr>
              <tr>
                <td>Content removal</td>
                <td>Listings, photos or messages that violate this policy</td>
              </tr>
              <tr>
                <td>Suspension</td>
                <td>Repeated or serious violations, pending review</td>
              </tr>
              <tr>
                <td>Termination</td>
                <td>Severe, repeated or unlawful conduct, or evasion of enforcement</td>
              </tr>
              <tr>
                <td>Referral to authorities</td>
                <td>Conduct that appears to break the law</td>
              </tr>
            </tbody>
          </table>
          <p>We may take any of these steps without prior notice where required to protect users, the public or the integrity of the marketplace.</p>
        </>
      ),
    },
    {
      id: 'law-enforcement',
      title: '7. Law-enforcement cooperation',
      body: (
        <>
          <p>We cooperate with law-enforcement and regulatory authorities as required by Indian law. We may preserve, access and disclose information where we believe in good faith that it is necessary to comply with a lawful request, to enforce our terms, to detect or prevent fraud or abuse, or to protect the rights, property or safety of AdOne, our users or the public.</p>
        </>
      ),
    },
    {
      id: 'grievance',
      title: '8. Grievance redressal',
      body: (
        <>
          <p>In line with the IT Rules, 2021, we maintain a grievance-redressal mechanism. You can reach our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. We aim to <strong>acknowledge a complaint within 24 hours</strong> and <strong>resolve it within 15 days</strong> of receipt; certain categories of content are actioned on an expedited basis as required by law.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '9. Contact',
      body: (
        <>
          <p>To report abuse, email <Email k="abuseEmail" />. For grievances, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. For security issues, see our <Link to="/security">Security</Link> page or write to <Email k="securityEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
