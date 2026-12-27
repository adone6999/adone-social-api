import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Card, CardGrid, Cfg, Email } from './primitives'

export const compliance: Policy = {
  slug: 'compliance',
  title: 'Compliance',
  updated: '24 June 2026',
  description: 'AdOne\'s compliance posture — intermediary due diligence under the IT Act and IT Rules 2021, the DPDP Act 2023, the Consumer Protection Act 2019, grievance redressal, content moderation and law-enforcement handling.',
  intro: (
    <>
        <p>This page sets out the compliance posture of <Cfg k="legalEntity" /> ("AdOne", "we", "us") and links the policies that govern the AdOne app and this website.</p>
        <Callout>
          <p><strong>In short.</strong> AdOne operates as an <strong>intermediary</strong> under Indian law. We connect advertisers with advertising-space owners and help facilitate a deal between them; we are not a party to the advertising contract and we process no online payments. We follow intermediary due-diligence obligations, protect personal data, run a grievance-redressal mechanism, and moderate content and takedown requests.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'overview',
      title: '1. Overview',
      body: (
        <>
          <p>AdOne is a platform for advertising space in India. We list space owners' advertising space, qualify advertisers' inquiries, and help facilitate a deal between the parties. Because we operate in India and handle personal data and user-generated content, we maintain the compliance practices described here. This page is informational and should be read together with the policies it links to.</p>
        </>
      ),
    },
    {
      id: 'framework',
      title: '2. Regulatory framework',
      body: (
        <>
          <p>Our compliance is shaped principally by the following Indian laws and rules:</p>
          <table>
            <thead>
              <tr>
                <th>Framework</th>
                <th>What it covers for AdOne</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Information Technology Act, 2000 &amp; IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</td>
                <td>Our status and safe-harbour as an intermediary, our due-diligence duties, publication of terms and policies, and a Grievance Officer with defined response timelines.</td>
              </tr>
              <tr>
                <td>Digital Personal Data Protection Act, 2023 (DPDP Act)</td>
                <td>Lawful processing of personal data, notice and consent where required, data-principal rights, and our obligations as a data fiduciary.</td>
              </tr>
              <tr>
                <td>Consumer Protection Act, 2019</td>
                <td>Fair dealing and transparency in how the marketplace operates, and clear disclosure of AdOne's intermediary role.</td>
              </tr>
              <tr>
                <td>GST / tax law</td>
                <td>Applies to the deals settled between the transacting parties; those parties handle their own invoicing and tax.</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: 'intermediary',
      title: '3. Intermediary status & due diligence',
      body: (
        <>
          <p>AdOne is an intermediary: we host and transmit listings and inquiries provided by users, and we help facilitate a deal between the parties. We are not a party to the advertising contract between an advertiser and a space owner, and the Platform processes no online payments — see our <Link to="/terms-of-service#intermediary">Terms of Service &rsaquo; AdOne's role as intermediary</Link>.</p>
          <p>As part of intermediary due diligence we:</p>
          <ul>
            <li>Publish and keep current our <Link to="/terms-of-service">Terms of Service</Link>, <Link to="/privacy-policy">Privacy Policy</Link> and acceptable-use rules, and require users to agree to them.</li>
            <li>Inform users of content that is not permitted, and act on valid complaints and takedown requests.</li>
            <li>Appoint a Grievance Officer and publish their contact details (see <a href="#grievance">section 4</a>).</li>
            <li>Retain records and respond to lawful requests from authorised government agencies (see <a href="#law-enforcement">section 7</a>).</li>
          </ul>
        </>
      ),
    },
    {
      id: 'grievance',
      title: '4. Grievance redressal mechanism & officer',
      body: (
        <>
          <p>In accordance with the IT Rules, 2021, we operate a grievance-redressal mechanism and have appointed a Grievance Officer to receive and resolve complaints.</p>
          <ul>
            <li><strong>Grievance Officer:</strong> <Cfg k="grievanceOfficer" /></li>
            <li><strong>Email:</strong> <Email k="grievanceEmail" /></li>
            <li><strong>Postal:</strong> <Cfg k="legalEntity" />, <Cfg k="addressLine" /></li>
          </ul>
          <p>We acknowledge complaints within 24 hours of receipt and aim to resolve them within 15 days, acting faster where the Rules require for specific categories of content. For the full process see our <Link to="/contact">Grievance Redressal</Link> page.</p>
        </>
      ),
    },
    {
      id: 'data-protection',
      title: '5. Data protection & privacy',
      body: (
        <>
          <p>We process personal data lawfully and collect only what we need to run the service. Phone numbers are the identity for app users (OTP sign-in, no passwords). For full detail, and your rights including account deletion, see our <Link to="/privacy-policy">Privacy Policy</Link> and <Link to="/gdpr-compliance">GDPR Compliance</Link> pages.</p>
        </>
      ),
    },
    {
      id: 'moderation',
      title: '6. Content moderation & takedown',
      body: (
        <>
          <p>We act on reports of policy-violating, unlawful or infringing content. We may remove content, suspend accounts and notify the relevant party. Use the right channel for your report:</p>
          <ul>
            <li><strong>Abuse, unsafe or policy-violating content</strong> &mdash; see our <Link to="/abuse-policy">Abuse Policy</Link> (report to <Email k="abuseEmail" />).</li>
            <li><strong>Copyright or other IP infringement</strong> &mdash; see our <Link to="/ipr-complaints">IPR Complaints</Link> process (<Email k="iprEmail" />).</li>
          </ul>
        </>
      ),
    },
    {
      id: 'law-enforcement',
      title: '7. Law-enforcement & legal requests',
      body: (
        <>
          <p>We respond to lawful requests from courts and authorised government and law-enforcement agencies. We require that requests are valid, specific and made under proper legal authority, and we disclose only the data the request reasonably calls for. Where permitted by law, we may notify the affected user. Requests should be sent to <Email k="legalEmail" />.</p>
        </>
      ),
    },
    {
      id: 'security',
      title: '8. Security',
      body: (
        <>
          <p>We protect the Platform with measures including OTP sign-in (no passwords), short-lived sessions, encryption in transit and access controls on our systems. For details and how to report a vulnerability, see our <Link to="/security">Security</Link> page or contact <Email k="securityEmail" />.</p>
        </>
      ),
    },
    {
      id: 'records',
      title: '9. Records, audit & retention',
      body: (
        <>
          <p>We keep records only as long as needed for the purposes for which they were collected or as required by law. When a user deletes their account, we erase personal details and free the phone number, while retaining <strong>de-identified</strong> records of completed deals and inquiries for legitimate legal, tax, accounting and audit purposes. See <Link to="/privacy-policy#retention">Privacy Policy &rsaquo; Retention</Link> for more.</p>
        </>
      ),
    },
    {
      id: 'related',
      title: '10. Related policies',
      body: (
        <>
          <CardGrid cols={2}>
            <Card>
              <h3>Privacy &amp; data</h3>
              <ul>
                <li><Link to="/privacy-policy">Privacy Policy</Link></li>
                <li><Link to="/gdpr-compliance">GDPR Compliance</Link></li>
                <li><Link to="/cookie-policy">Cookie Policy</Link></li>
                <li><Link to="/security">Security</Link></li>
              </ul>
            </Card>
            <Card>
              <h3>Conduct &amp; content</h3>
              <ul>
                <li><Link to="/terms-of-service">Terms of Service</Link></li>
                <li><Link to="/abuse-policy">Acceptable Use Policy</Link></li>
                <li><Link to="/abuse-policy">Abuse Policy</Link></li>
                <li><Link to="/anti-spam-policy">Anti-Spam Policy</Link></li>
              </ul>
            </Card>
            <Card>
              <h3>Intellectual property</h3>
              <ul>
                <li><Link to="/ipr-complaints">IPR Complaints</Link></li>
                <li><Link to="/trademark-policy">Trademark Policy</Link></li>
              </ul>
            </Card>
            <Card>
              <h3>Commercial &amp; grievance</h3>
              <ul>
                <li><Link to="/refund-policy">Refund Policy</Link></li>
                <li><Link to="/contact">Grievance Redressal</Link></li>
              </ul>
            </Card>
          </CardGrid>
        </>
      ),
    },
    {
      id: 'contact',
      title: '11. Contact',
      body: (
        <>
          <p>For compliance or legal queries, contact <Email k="legalEmail" />. For grievances under Indian law, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
