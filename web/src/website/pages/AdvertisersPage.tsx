import { Link } from 'react-router'
import { CalendarDays, FileCheck2, Layers, ListChecks, MapPinned, MessagesSquare } from 'lucide-react'
import { apps } from '../config/site'
import { advertiserFaqs, advertiserSteps, formats, type Item } from '../content/marketing'
import { ArtworkCheck, CenterScreen, Phone } from '../components/mockups'
import { CtaBand, FaqList, Steps } from '../components/sections'
import { ButtonLink, Eyebrow, IconTile, PlayStoreButton, SectionHeader, WebAppButton } from '../components/ui'

const features: Item[] = [
  { icon: MapPinned, title: 'Search by area', text: 'Look up any neighbourhood or city and see the sites around it on a list or a map.' },
  { icon: Layers, title: 'Every format together', text: 'Hoardings, screens, bus, metro and cinema in one place, filtered the way you plan.' },
  { icon: CalendarDays, title: 'Availability up front', text: 'Each site shows photos and the dates it is free, so you shortlist only what you can use.' },
  { icon: MessagesSquare, title: 'Free, no-commitment enquiries', text: 'Enquire on as many sites as you like. Nothing is booked until you confirm the price and dates.' },
  { icon: ListChecks, title: 'Track every enquiry', text: 'Follow each enquiry in the app, from first request through to the artwork stage.' },
  { icon: FileCheck2, title: 'Artwork checks', text: 'Your file is checked against the site before printing, with clear notes if anything needs attention.' },
]

export function AdvertisersPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div aria-hidden className="absolute inset-0 bg-grid-light [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div className="animate-rise">
            <Eyebrow>For advertisers · {apps.center.name}</Eyebrow>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-[3.4rem] sm:leading-[1.06]">
              Find the right outdoor sites, without the legwork.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-mute">
              Browse reviewed sites across formats, enquire in a tap, and let our team confirm availability, price and
              artwork with the owner. One point of contact from enquiry to a live campaign.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <PlayStoreButton href={apps.center.url} app={apps.center.name} />
              <WebAppButton href={apps.center.web} app={apps.center.name} />
              <ButtonLink to="/contact" variant="secondary" className="h-14 rounded-xl">
                Talk to our team
              </ButtonLink>
            </div>
            <p className="mt-5 text-sm text-mute">
              Want to browse and shortlist on your own?{' '}
              <Link to="/social" className="font-semibold text-forest-700 hover:underline">
                Explore AdOne Social
              </Link>{' '}
              — email sign-in, billboards and verified creators.
            </p>
          </div>
          <div className="flex justify-center animate-rise [animation-delay:120ms] lg:justify-end">
            <Phone>
              <CenterScreen />
            </Phone>
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-page">
          <SectionHeader eyebrow="What you get" title="Everything you need to plan outdoor, in one app" />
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
          <SectionHeader eyebrow="The process" title="Five steps from enquiry to live" lead="You decide what runs and where. We handle the conversations in between." />
          <div className="mt-12">
            <Steps steps={advertiserSteps} />
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-page grid items-center gap-14 lg:grid-cols-2">
          <div>
            <SectionHeader
              eyebrow="Quality assurance"
              title="Artwork checked before it reaches the printer"
              lead="Every file you upload is measured against the site it is going on: file type, print resolution at the board’s real size, and whether its shape fits. Problems surface while you can still fix them, not after a blurry print goes up with your brand on it."
            />
            <ul className="mt-8 space-y-3 text-[0.95rem] text-body">
              <li>• Blocking issues are flagged before submission.</li>
              <li>• Advisory notes are recorded, so our team knows what you were told.</li>
              <li>• Corrections requested by our team can be fixed and resubmitted in the app.</li>
            </ul>
          </div>
          <div className="flex justify-center lg:justify-end">
            <ArtworkCheck />
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface py-16">
        <div className="container-page">
          <p className="text-sm font-semibold text-ink">Formats you can plan on AdOne</p>
          <ul className="mt-5 flex flex-wrap gap-2.5">
            {formats.map((f) => (
              <li key={f.title} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink ring-1 ring-line">
                <f.icon className="h-4 w-4 text-forest-600" strokeWidth={1.8} /> {f.title}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <SectionHeader eyebrow="FAQ" title="Questions from advertisers" />
          <FaqList faqs={advertiserFaqs} />
        </div>
      </section>

      <CtaBand title="Start planning your next campaign." lead="Download AdOne Center and send your first enquiry, or tell our team what you are looking for." />
    </>
  )
}
