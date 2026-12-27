import { BadgeCheck, EyeOff, IndianRupee, PhoneCall, Route, Smartphone } from 'lucide-react'
import { apps } from '../config/site'
import { ownerFaqs, ownerSteps, type Item } from '../content/marketing'
import { FielderScreen, Phone } from '../components/mockups'
import { CtaBand, FaqList, Steps } from '../components/sections'
import { ButtonLink, Eyebrow, IconTile, PlayStoreButton, SectionHeader, WebAppButton } from '../components/ui'

const features: Item[] = [
  { icon: IndianRupee, title: 'Free to list', text: 'There is no listing fee, and no commission is taken in the app.' },
  { icon: Smartphone, title: 'A guided listing', text: 'A short step-by-step form asks only what applies to your site. Add photos straight from your phone.' },
  { icon: Route, title: 'Any kind of site', text: 'Place a hoarding on the map, trace a bus route, or describe a screen. The form adapts to the format.' },
  { icon: BadgeCheck, title: 'Reviewed, with feedback', text: 'Every listing is checked before it goes live. If something needs fixing, you get a clear note and can resubmit.' },
  { icon: EyeOff, title: 'Your location stays private', text: 'Advertisers see only the area your site is in. The exact location is shared only for a specific enquiry.' },
  { icon: PhoneCall, title: 'We handle the enquiries', text: 'When an advertiser is interested, our team calls you. You never need to share your number with them.' },
]

export function SiteOwnersPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div aria-hidden className="absolute inset-0 bg-grid-light [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div className="animate-rise">
            <Eyebrow>For site owners · {apps.fielder.name}</Eyebrow>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-[3.4rem] sm:leading-[1.06]">
              List your ad space. We bring the advertisers.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-mute">
              Put hoardings, screens, vehicles and transit sites in front of advertisers for free. Our team reviews every
              listing, presents it to brands and handles each enquiry with you directly.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <PlayStoreButton href={apps.fielder.url} app={apps.fielder.name} />
              <WebAppButton href={apps.fielder.web} app={apps.fielder.name} />
              <ButtonLink to="/contact" variant="secondary" className="h-14 rounded-xl">
                Talk to our team
              </ButtonLink>
            </div>
          </div>
          <div className="flex justify-center animate-rise [animation-delay:120ms] lg:justify-end">
            <Phone>
              <FielderScreen />
            </Phone>
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-page">
          <SectionHeader eyebrow="Why list with AdOne" title="Built for the people who own the sites" />
          <ul className="mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title}>
                <IconTile icon={f.icon} />
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-mute">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="process" className="bg-surface py-20 lg:py-28">
        <div className="container-page">
          <SectionHeader eyebrow="The process" title="From listing to your first enquiry" lead="You stay in control of every deal. Nothing goes ahead without your agreement." />
          <div className="mt-12">
            <Steps steps={ownerSteps} />
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeader eyebrow="FAQ" title="Questions from site owners" />
          <FaqList faqs={ownerFaqs} />
        </div>
      </section>

      <CtaBand title="Put your ad space in front of advertisers." lead="Download AdOne Fielder and list your first site in minutes. It is free." />
    </>
  )
}
