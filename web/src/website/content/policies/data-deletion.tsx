import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Email } from './primitives'

export const dataDeletion: Policy = {
  slug: 'data-deletion',
  title: 'Data Deletion',
  updated: '26 December 2026',
  description:
    'How to delete your AdOne account, disconnect Instagram or YouTube, and request deletion of social-account data we received from Meta or Google.',
  intro: (
    <>
      <p>
        This page explains how to delete your AdOne account and how to request deletion of the information AdOne receives when
        you connect an Instagram (Meta) or YouTube (Google) account. It applies alongside our <Link to="/privacy-policy">Privacy Policy</Link>.
      </p>
      <Callout>
        <p>
          <strong>Short version.</strong> Delete your AdOne account at any time from the app or our{' '}
          <Link to="/account/delete">account deletion page</Link>. You can disconnect Instagram or YouTube from AdOne or from your
          Meta/Google account settings. To request deletion of social data we already received, email{' '}
          <Email k="privacyEmail" /> with the subject <strong>Data deletion request</strong>.
        </p>
      </Callout>
    </>
  ),
  sections: [
    {
      id: 'account',
      title: '1. Delete your AdOne account',
      body: (
        <>
          <p>Deleting your AdOne account removes your profile and the social connections saved with it.</p>
          <ul>
            <li>
              <strong>In the app:</strong> open the AdOne app and go to <em>Profile &rsaquo; Delete account</em>.
            </li>
            <li>
              <strong>On this website:</strong> use our secure <Link to="/account/delete">account deletion page</Link>.
            </li>
            <li>
              <strong>By email:</strong> write to <Email k="privacyEmail" /> and we will verify your identity and process the request.
            </li>
          </ul>
          <p>
            For details about what account deletion erases and what de-identified records may be retained, see our{' '}
            <Link to="/gdpr-compliance#erasure">GDPR Compliance &rsaquo; Right to erasure</Link> page.
          </p>
        </>
      ),
    },
    {
      id: 'instagram',
      title: '2. Disconnect Instagram (Meta)',
      body: (
        <>
          <ul>
            <li>
              <strong>From AdOne:</strong> open your creator/social connections in the AdOne app or on the AdOne creator site and choose{' '}
              <strong>Disconnect</strong> next to Instagram.
            </li>
            <li>
              <strong>From Meta:</strong> open your Facebook settings &rsaquo; <em>Apps and Websites</em>, find AdOne and remove it.
            </li>
          </ul>
          <p>
            Disconnecting stops future access and deletes the access tokens and profile/Instagram data we stored for that connection.
            To request deletion of information we already received from Meta, email <Email k="privacyEmail" /> with the subject{' '}
            <strong>Data deletion request</strong> and the Instagram username you connected.
          </p>
        </>
      ),
    },
    {
      id: 'youtube',
      title: '3. Disconnect YouTube (Google)',
      body: (
        <>
          <ul>
            <li>
              <strong>From AdOne:</strong> open your creator/social connections in the AdOne app or on the AdOne creator site and choose{' '}
              <strong>Disconnect</strong> next to YouTube.
            </li>
            <li>
              <strong>From Google:</strong> open your Google Account &rsaquo; <em>Security</em> &rsaquo;{' '}
              <em>Third-party apps &amp; services</em>, find AdOne and choose <strong>Remove access</strong>.
            </li>
          </ul>
          <p>
            Disconnecting stops future access and clears the Google OAuth tokens we stored for that connection. To request deletion
            of YouTube channel and analytics data we already received, email <Email k="privacyEmail" /> with the subject{' '}
            <strong>Data deletion request</strong> and the YouTube channel name or ID you connected.
          </p>
        </>
      ),
    },
    {
      id: 'what-we-delete',
      title: '4. What we delete and how long it takes',
      body: (
        <>
          <p>After we verify and process your request, we delete:</p>
          <ul>
            <li>OAuth access and refresh tokens for the connected source;</li>
            <li>Profile, channel and page information received through the connection;</li>
            <li>Stored social content metrics, analytics and cached snapshots tied to that connection;</li>
            <li>The connection record itself.</li>
          </ul>
          <p>
            We aim to complete verified deletion requests within <strong>30 days</strong> and will confirm by email when done. We may
            retain aggregated or de-identified information that no longer identifies you, and information we are required to keep by
            law for tax, accounting, fraud-prevention or audit purposes.
          </p>
        </>
      ),
    },
    {
      id: 'request',
      title: '5. How to submit a deletion request',
      body: (
        <>
          <p>
            Email <Email k="privacyEmail" /> with:
          </p>
          <ul>
            <li>The subject line <strong>Data deletion request</strong>;</li>
            <li>The AdOne account phone number or email you use;</li>
            <li>The connected Instagram username and/or YouTube channel you want removed.</li>
          </ul>
          <p>To protect your data, we may ask you to verify control of the account before acting on the request.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '6. Contact',
      body: (
        <>
          <p>
            For any question about this page or our handling of social-account data, contact <Email k="privacyEmail" /> or write to{' '}
            <Email k="supportEmail" />. See also our <Link to="/privacy-policy">Privacy Policy</Link> and{' '}
            <Link to="/terms-of-service">Terms of Service</Link>.
          </p>
        </>
      ),
    },
  ],
}
