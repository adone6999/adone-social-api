import { Link } from 'react-router'
import type { Policy } from './types'
import { Callout, Card, CardGrid, Cfg, Email } from './primitives'

export const trademarkPolicy: Policy = {
  slug: 'trademark-policy',
  title: 'Trademark Policy',
  updated: '24 June 2026',
  description: 'AdOne\'s trademark policy: AdOne\'s trademarks, permitted and prohibited uses, brand usage guidelines, reporting infringement and requesting permission.',
  intro: (
    <>
        <p>This Trademark Policy explains how the AdOne brand may and may not be used. It applies to the "AdOne" name, the AdOne logo and our other brand assets, across the AdOne app, this website and anywhere else our marks appear.</p>
        <Callout>
          <p><strong>The short version.</strong> The "AdOne" name and logo are our trademarks. You may refer to AdOne truthfully, but you may not use our marks in a way that implies we endorse or are affiliated with you, or that alters or absorbs them into your own brand.</p>
        </Callout>
    </>
  ),
  sections: [
    {
      id: 'our-marks',
      title: '1. AdOne\'s trademarks',
      body: (
        <>
          <p>The "AdOne" name and the AdOne logo are trademarks of <Cfg k="legalEntity" />. They identify the AdOne marketplace and our products. All rights in our trademarks, brand assets and goodwill are reserved, and nothing on our platform grants you any licence to use them except as described in this policy.</p>
        </>
      ),
    },
    {
      id: 'permitted',
      title: '2. Permitted uses',
      body: (
        <>
          <p>You may use the "AdOne" name without our written permission only in limited, honest ways:</p>
          <ul>
            <li><strong>Truthful, referential (nominative) use</strong> — to accurately refer to AdOne, our products or our services.</li>
            <li><strong>Factual references</strong> — for example, stating that your ad space is listed on AdOne, or that you are an AdOne user, where that is true.</li>
          </ul>
          <p>Any such use must be accurate, must not be misleading, and must not suggest sponsorship, endorsement or affiliation that does not exist.</p>
        </>
      ),
    },
    {
      id: 'prohibited',
      title: '3. Prohibited uses',
      body: (
        <>
          <p>Without our prior written permission, you must not:</p>
          <ul>
            <li><strong>Imply endorsement or affiliation</strong> — use our marks in any way that suggests AdOne sponsors, endorses or is affiliated or partnered with you.</li>
            <li><strong>Use our marks in your names</strong> — incorporate "AdOne" or our logo into your product name, company name, app name or domain name.</li>
            <li><strong>Alter the logo</strong> — change the logo's colours, proportions, spacing or design, or recreate it.</li>
            <li><strong>Combine our marks with yours</strong> — lock up, merge or display our marks together with your own marks so as to create a composite or imply a joint brand.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'guidelines',
      title: '4. Brand usage guidelines',
      body: (
        <>
          <p>Where your use of our marks is permitted, please follow these guidelines:</p>
          <CardGrid cols={3}>
            <Card>
              <h3>Don't modify</h3>
              <p>Use the mark as provided. Do not stretch, recolour, rotate, redraw or otherwise alter the logo or wordmark.</p>
            </Card>
            <Card>
              <h3>Keep clear space</h3>
              <p>Maintain adequate clear space around the mark so it is legible and not crowded by other graphics or text.</p>
            </Card>
            <Card>
              <h3>Use brand colours</h3>
              <p>Use the green AdOne brand colours exactly as provided, on a background that preserves contrast and legibility.</p>
            </Card>
          </CardGrid>
        </>
      ),
    },
    {
      id: 'reporting',
      title: '5. Reporting trademark infringement',
      body: (
        <>
          <p>If you believe someone is misusing the AdOne marks, or is infringing your own trademark in a listing or elsewhere on the platform, report it to <Email k="iprEmail" />. For trademark and other IP infringement appearing on AdOne, please follow the notice-and-takedown procedure in our <Link to="/ipr-complaints">IPR Complaints</Link> page so we can act on your complaint promptly.</p>
        </>
      ),
    },
    {
      id: 'permission',
      title: '6. Requesting permission',
      body: (
        <>
          <p>If you would like to use the AdOne name or logo in a way that is not permitted above — for example, in marketing materials, partnerships or co-branding — please request written permission from our legal team at <Email k="legalEmail" />. Tell us who you are, how and where you want to use the marks, and for how long.</p>
        </>
      ),
    },
    {
      id: 'contact',
      title: '7. Contact',
      body: (
        <>
          <p>For trademark permissions and questions, contact <Email k="legalEmail" />. To report infringement on the platform, email <Email k="iprEmail" /> (see <Link to="/ipr-complaints">IPR Complaints</Link>). Postal: <Cfg k="legalEntity" />, <Cfg k="addressLine" />.</p>
        </>
      ),
    },
  ],
}
