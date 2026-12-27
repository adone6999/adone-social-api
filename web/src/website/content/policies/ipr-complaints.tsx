import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const iprComplaints: Policy = {
  slug: 'ipr-complaints',
  title: 'IPR Complaints',
  updated: '24 June 2026',
  description: 'AdOne\'s notice-and-takedown policy for intellectual-property complaints: what you can report, the information required to file, our process and timelines, counter-notices and repeat-infringer policy.',
  intro: (
    <>
        <p>This page sets out the notice-and-takedown procedure that <Cfg k="legalEntity" /> ("AdOne", "we", "us") follows for intellectual-property (IP) complaints relating to content on the AdOne marketplace — the AdOne app and this website.</p>
        <Callout>
          <p><strong>Send IPR complaints to <Email k="iprEmail" />.</strong> Include all of the information listed in <a href="#how-to-file">"How to file a complaint"</a> so we can act on your notice without delay.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'overview',
      title: '1. Overview & respect for IP',
      body: (
        <>
          <p>AdOne respects the intellectual-property rights of others and expects every user to do the same. As an intermediary under the Information Technology Act, 2000 and the IT Rules, 2021, we operate a notice-and-takedown process: when we receive a valid complaint that content on our platform infringes an IP right, we review it and act in accordance with applicable law. Posting infringing content violates our <Link to="/abuse-policy">Abuse Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'what-to-report',
      title: '2. What you can report',
      body: (
        <>
          <p>You can use this process to report material appearing in a listing or elsewhere on AdOne that infringes:</p>
          <ul>
            <li><strong>Copyright</strong> — for example, photographs, designs or text used without the rights-holder's permission.</li>
            <li><strong>Trademark</strong> — unauthorised use of a name, logo or mark. See also our <Link to="/trademark-policy">Trademark Policy</Link>.</li>
            <li><strong>Other intellectual-property rights</strong> — including design rights and other proprietary rights infringed by content on AdOne.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'how-to-file',
      title: '3. How to file a complaint',
      body: (
        <>
          <p>To file a valid IPR complaint, send us a written notice that includes <strong>all</strong> of the following:</p>
          <ol>
            <li>Your <strong>full name and contact details</strong> (postal address, email and phone number).</li>
            <li><strong>Identification of the IP right</strong> and proof that you own it or are authorised to represent the rights-holder.</li>
            <li><strong>Identification of the specific infringing material</strong> — the ad code, listing URL and a screenshot or other description sufficient for us to locate it.</li>
            <li>A <strong>good-faith statement</strong> that the use of the material is not authorised by you, the rights-holder, the law or any agent.</li>
            <li>A statement that the <strong>information in your notice is accurate</strong>.</li>
            <li>Your <strong>physical or electronic signature</strong>.</li>
          </ol>
          <Callout tone="warn">
            <p><strong>Please note.</strong> Incomplete notices may delay our response. Knowingly making a material misrepresentation in an IPR complaint may expose you to liability.</p>
          </Callout>
        </>
      ),
    },
    {
      id: 'where',
      title: '4. Where to send it',
      body: (
        <>
          <p>Send your complete complaint, with all of the information above, to <Email k="iprEmail" />.</p>
        </>
      ),
    },
    {
      id: 'process',
      title: '5. Our process & timelines',
      body: (
        <>
          <p>When we receive a complaint, we acknowledge it and act in line with the timelines under the IT Rules, 2021. In practice we aim to <strong>acknowledge your complaint within 24 hours</strong> and to <strong>resolve it within 15 days</strong> of receipt. We may disable access to or remove the material identified, request further information, or notify the user who posted it so they may respond. We may also remove content sooner where the law requires expedited action.</p>
        </>
      ),
    },
    {
      id: 'counter-notice',
      title: '6. Counter-notice',
      body: (
        <>
          <p>If your content was removed and you believe this was a mistake or that you hold the necessary rights, you may submit a counter-notice to <Email k="iprEmail" />. Your counter-notice should include your name and contact details, identification of the removed material and its ad code or listing URL, and a good-faith statement — with evidence where possible — explaining why you are entitled to use the material. We will review counter-notices and may restore content where appropriate.</p>
        </>
      ),
    },
    {
      id: 'repeat',
      title: '7. Repeat-infringer policy',
      body: (
        <>
          <p>We may suspend or <strong>terminate the accounts of repeat infringers</strong>. Users who repeatedly post content that is the subject of valid IPR complaints may lose access to AdOne, in line with our <Link to="/abuse-policy">Abuse Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'grievance',
      title: '8. Grievance officer',
      body: (
        <>
          <p>If you are dissatisfied with how we have handled an IPR complaint or counter-notice, you may escalate to our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />, who oversees grievance redressal under the IT Rules, 2021.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '9. Contact',
      body: (
        <>
          <p>For IPR complaints and counter-notices, email <Email k="iprEmail" />. For grievances, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. For other legal matters, write to <Email k="legalEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
