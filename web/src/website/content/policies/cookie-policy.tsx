import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Email } from './primitives'

export const cookiePolicy: Policy = {
  slug: 'cookie-policy',
  title: 'Cookie Policy',
  updated: '24 June 2026',
  description: 'AdOne uses only a small number of essential cookies and local-storage technologies. We do not use advertising or cross-site tracking cookies.',
  intro: (
    <>
        <p>This Cookie Policy explains how this AdOne website uses cookies and similar technologies, and how the AdOne mobile apps store data on your device. AdOne is a marketplace for outdoor advertising. For the full picture of how we handle personal data, see our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
        <Callout>
          <p><strong>The short version.</strong> This website uses only a <strong>small number of essential</strong> cookies / local-storage items — and nothing more. We do <strong>not</strong> use advertising or cross-site tracking cookies, and we do not sell your data. The mobile apps don't use browser cookies at all; they use secure on-device storage for your session.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'what',
      title: '1. What are cookies & similar technologies',
      body: (
        <>
          <p>Cookies are small text files a website can place on your device to remember information between pages or visits. Similar technologies include browser <strong>local storage</strong> and <strong>session storage</strong>, which let a site store small amounts of data in your browser. We refer to all of these together as "cookies and similar technologies" in this policy.</p>
        </>
      ),
    },
    {
      id: 'how',
      title: '2. How AdOne uses them',
      body: (
        <>
          <p>This website uses only a <strong>small number of essential cookies and local-storage items</strong> — those strictly necessary for the site to function and to respect your choices. Specifically:</p>
          <ul>
            <li>A <strong>consent record</strong> stored in your browser's <code>localStorage</code> under the key <code>adone_cookie_consent</code>, so we remember your cookie choice and don't ask again on every visit.</li>
            <li><strong>Short-lived storage</strong> used only on the secure <strong>account-deletion web flow</strong> — to hold your session while you complete that flow. It is not used for tracking, and it is cleared when the flow ends.</li>
          </ul>
          <p>We do not use cookies for analytics, profiling or advertising.</p>
        </>
      ),
    },
    {
      id: 'no-tracking',
      title: '3. We do not use advertising or tracking cookies',
      body: (
        <>
          <p>AdOne does <strong>not</strong> use third-party advertising cookies and does <strong>not</strong> use cross-site tracking cookies. We do not build advertising profiles of you, and we do not share your browsing for third-party advertising. The only cookies and storage we use are the essential ones described above.</p>
        </>
      ),
    },
    {
      id: 'apps',
      title: '4. The mobile apps',
      body: (
        <>
          <p>The AdOne mobile apps do not use browser cookies. Instead, they use <strong>secure on-device storage</strong> to keep your session tokens and preferences on your own device. This data stays on your device under the app's protected storage and is used to keep you signed in and to remember your settings — not to track you across other apps or sites.</p>
        </>
      ),
    },
    {
      id: 'table',
      title: '5. Cookies & storage we set',
      body: (
        <>
          <p>The table below lists the cookies and storage items this website may set:</p>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Purpose</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>adone_cookie_consent</code></td>
                <td>Essential — browser <code>localStorage</code></td>
                <td>Remembers your cookie consent choice so we don't ask again on every visit.</td>
                <td>Persists until you clear it or change your choice.</td>
              </tr>
              <tr>
                <td>Delete-flow session token</td>
                <td>Essential — short-lived browser storage</td>
                <td>Holds your session only while you complete the secure account-deletion web flow.</td>
                <td>Session only; cleared when the flow ends or you close the tab.</td>
              </tr>
            </tbody>
          </table>
        </>
      ),
    },
    {
      id: 'managing',
      title: '6. Managing cookies',
      body: (
        <>
          <p>You can view, manage and delete cookies and local-storage data through your <strong>browser settings</strong> — most browsers let you clear stored data and block or limit cookies for a site. Please note that because the items we use are <strong>essential</strong>, declining or clearing them may limit features: for example, we may have to ask for your cookie choice again, or the secure account-deletion web flow may not work correctly. You can still delete your account in-app (see <Link to="/gdpr-compliance#erasure">GDPR Compliance</Link>).</p>
        </>
      ),
    },
    {
      id: 'changes',
      title: '7. Changes',
      body: (
        <>
          <p>We may update this Cookie Policy from time to time. Any changes will be reflected here, and the "Last updated" date above will change.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '8. Contact',
      body: (
        <>
          <p>For any question about this Cookie Policy, contact our privacy team at <Email k="privacyEmail" />. To understand how we handle personal data more broadly, see our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
        </>
      ),
    },
  ],
}
