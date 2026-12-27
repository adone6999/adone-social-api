import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Cfg, Email } from './primitives'

export const refundPolicy: Policy = {
  slug: 'refund-policy',
  title: 'Refund Policy',
  updated: '24 June 2026',
  description: 'AdOne processes no online payments and charges no in-app fees, so there are no in-app charges to refund. How refunds work for offline deals and any separately agreed service fees.',
  intro: (
    <>
        <p>This Refund Policy explains how refunds work across the AdOne marketplace — the AdOne app and this website, all operated by <Cfg k="legalEntity" /> ("AdOne", "we", "us").</p>
        <Callout>
          <p><strong>The short version.</strong> AdOne does <strong>not process online payments</strong> and charges <strong>no in-app fees</strong> in this version. Because nothing is charged through the Platform, there is nothing for us to refund through the Platform. Advertising spend is settled offline directly between owner and advertiser, so any refund of it is a matter between those two parties.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'overview',
      title: '1. Overview',
      body: (
        <>
          <p>AdOne is a business-to-business intermediary that connects outdoor advertising-space owners with advertisers and helps facilitate a deal between them. We are not a party to the advertising contract that the owner and advertiser reach — see our <Link to="/terms-of-service#intermediary">Terms of Service &rsaquo; AdOne's role as intermediary</Link>. This shapes how refunds work, as set out below.</p>
        </>
      ),
    },
    {
      id: 'no-payments',
      title: '2. No online payments, no in-app charges',
      body: (
        <>
          <p>In this version of the Platform there is <strong>no checkout, no in-app purchase and no payment processing of any kind</strong>. We do not collect card details, hold funds, or charge subscription or transaction fees within the apps. Listing an ad space and raising an inquiry are free in-app actions.</p>
          <p>Because the Platform never charges you, <strong>there are no in-app charges to refund</strong>. We do not operate app-store-style refund windows for purchases, because no such purchases exist on AdOne.</p>
        </>
      ),
    },
    {
      id: 'offline-deals',
      title: '3. Offline deals between owner & advertiser',
      body: (
        <>
          <p>When an inquiry leads to a deal, the advertising contract is solely between the owner and the advertiser, and any payment of advertising spend happens <strong>offline, directly between them</strong>. AdOne does not receive, hold or disburse that money.</p>
          <Callout tone="warn">
            <p>Any refund of advertising spend is a matter <strong>between the owner and the advertiser</strong>, governed by whatever agreement they reach between themselves. AdOne cannot issue, guarantee or arbitrate such refunds, because we are not a party to that contract and never handled the funds.</p>
          </Callout>
          <p>We encourage both sides to agree clear terms — including cancellation and refund terms — in writing before settling payment.</p>
        </>
      ),
    },
    {
      id: 'mediation-fees',
      title: '4. AdOne service fees',
      body: (
        <>
          <p>AdOne may, from time to time, charge a service fee for helping facilitate a deal. Where it does, that fee is agreed separately and billed <strong>offline</strong> under a written service agreement — it is never charged through the apps.</p>
          <p>If such a fee has been agreed and billed to you, any refund of that AdOne fee is handled <strong>case-by-case under the terms of that written service agreement</strong>. If the service agreement is silent on refunds, contact us at <Email k="legalEmail" /> and we will review your request in good faith.</p>
        </>
      ),
    },
    {
      id: 'chargebacks',
      title: '5. Chargebacks',
      body: (
        <>
          <p>Because no payment is ever taken through the Platform, <strong>chargebacks are not applicable</strong> to AdOne. Any payment dispute relating to advertising spend must be resolved between the transacting parties through their own payment channel and agreement.</p>
        </>
      ),
    },
    {
      id: 'taxes',
      title: '6. Taxes & GST',
      body: (
        <>
          <p>Any taxes applicable to a deal — including Goods and Services Tax (GST) on advertising spend — are the responsibility of the transacting parties (the owner and the advertiser), who handle invoicing and tax compliance between themselves. Where AdOne separately bills a service fee offline, applicable taxes on that fee are dealt with under the relevant service agreement and invoice.</p>
        </>
      ),
    },
    {
      id: 'billing-question',
      title: '7. How to raise a billing question',
      body: (
        <>
          <p>If you have a question about a charge:</p>
          <ul>
            <li><strong>About advertising spend on a deal</strong> — please take it up with the other party to your deal, since AdOne did not charge or hold that money. We are happy to help clarify how the deal was facilitated.</li>
            <li><strong>About a separately agreed AdOne service fee</strong> — contact our team at <Email k="legalEmail" /> with your service-agreement reference, and we will review it under that agreement.</li>
            <li><strong>For anything else or general help</strong> — contact <Email k="supportEmail" />.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'changes',
      title: '8. Changes',
      body: (
        <>
          <p>If AdOne introduces paid features or online payments in the future, we will update this policy with clear refund terms for those features, notify you where appropriate, and change the "Last updated" date above.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '9. Contact',
      body: (
        <>
          <p>For billing or refund questions about a separately agreed AdOne fee, contact <Email k="legalEmail" />. For general support, contact <Email k="supportEmail" />. Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
