import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const antiSpamPolicy: Policy = {
  slug: 'anti-spam-policy',
  title: 'Anti-spam Policy',
  updated: '24 June 2026',
  description: 'AdOne\'s anti-spam policy: transactional-only messaging, what counts as spam on AdOne, prohibited activities, your notification consent, consequences and how to report spam.',
  intro: (
    <>
        <p>This Anti-spam Policy explains how <Cfg k="legalEntity" /> ("AdOne", "we", "us") keeps the AdOne marketplace free of spam, and what we expect from everyone who uses the AdOne app and this website.</p>
        <Callout>
          <p><strong>The short version.</strong> The only messages we send to app users are transactional — one-time passwords (OTPs) and service notifications. We don't send unsolicited marketing without consent, and you must not use AdOne to spam anyone or to harvest contacts.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'commitment',
      title: '1. Our commitment',
      body: (
        <>
          <p>AdOne is a marketplace for outdoor advertising, and we help facilitate a deal between advertising-space owners and advertisers. We are committed to keeping communication on the platform relevant, wanted and minimal. We do not sell or rent contact details, and we do not use the platform — or allow others to use it — to send unsolicited bulk communications.</p>
        </>
      ),
    },
    {
      id: 'transactional',
      title: '2. Transactional-only messaging',
      body: (
        <>
          <p>Messages we send to app users are <strong>transactional only</strong>. App users authenticate with their phone number and a one-time password (OTP), and:</p>
          <ul>
            <li><strong>OTPs</strong> are sent solely to verify your phone number and sign you in securely.</li>
            <li><strong>In-app and push notifications</strong> are limited to service messages — listing-review outcomes, inquiry updates, account and security alerts, and similar.</li>
            <li>We do <strong>not</strong> send unsolicited marketing or promotional messages without your consent.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'what-is-spam',
      title: '3. What counts as spam on AdOne',
      body: (
        <>
          <p>On AdOne, "spam" includes any of the following:</p>
          <ul>
            <li><strong>Bulk or unsolicited inquiries</strong> — sending repetitive, mass or irrelevant inquiries to owners or to our team.</li>
            <li><strong>Fake listings to harvest contacts</strong> — posting listings that are not genuine inventory in order to collect inquiries or contact details.</li>
            <li><strong>Harvesting phone numbers or emails</strong> — collecting, scraping or compiling other users' phone numbers, emails or other contact data.</li>
            <li><strong>Using AdOne data to spam elsewhere</strong> — taking any data obtained through AdOne and using it to send unsolicited communications on or off the platform.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'prohibited',
      title: '4. Prohibited activities',
      body: (
        <>
          <p>You must not:</p>
          <ul>
            <li>Send unsolicited bulk or repetitive messages, inquiries or listings.</li>
            <li>Create fake or duplicate listings or accounts to generate or capture contacts.</li>
            <li>Harvest, scrape or automatically extract contact details or other data from AdOne.</li>
            <li>Use AdOne, or data obtained through it, to send spam, phishing or fraudulent communications.</li>
            <li>Attempt to contact the other party off-platform to evade AdOne for unsolicited outreach.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'consent',
      title: '5. Notifications & your consent',
      body: (
        <>
          <p>You control optional notifications. You can opt in or out of non-essential notifications in the app's settings at any time. <strong>Transactional messages are required for the service</strong> — OTPs and core service notifications keep your account secure and your deals moving, so they cannot be switched off while you hold an active account. For more on how we handle your data, see our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
        </>
      ),
    },
    {
      id: 'consequences',
      title: '6. Consequences of violations',
      body: (
        <>
          <p>If you spam the platform or other users, we may, depending on severity and history:</p>
          <ul>
            <li><strong>Remove content</strong> — including offending listings, messages or inquiries.</li>
            <li><strong>Suspend</strong> your account, pending review.</li>
            <li><strong>Terminate</strong> your account for repeated or serious violations.</li>
          </ul>
          <p>Serious or unlawful spam may also be referred to the authorities. See our <Link to="/abuse-policy">Abuse Policy</Link> for the full enforcement framework.</p>
        </>
      ),
    },
    {
      id: 'reporting',
      title: '7. Reporting spam',
      body: (
        <>
          <p>If you receive spam through AdOne, or see a fake listing or account, report it to <Email k="abuseEmail" />. Please include the ad code or listing URL where relevant, a description of the spam, and your contact details so we can follow up.</p>
        </>
      ),
    },
    {
      id: 'related',
      title: '8. Related policies',
      body: (
        <>
          <p>This policy works alongside our <Link to="/abuse-policy">Abuse Policy</Link>, which covers prohibited content and conduct more broadly, and our <Link to="/privacy-policy">Privacy Policy</Link>, which explains how we handle your personal data and notifications.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '9. Contact',
      body: (
        <>
          <p>To report spam, email <Email k="abuseEmail" />. For general support, contact <Email k="supportEmail" />. For grievances under Indian law, contact our <Cfg k="grievanceOfficer" /> at <Email k="grievanceEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
