import { Link } from 'react-router'
import { ArrowRight, Building2, Check, Megaphone, Sparkles } from 'lucide-react'
import { apps } from '../config/site'
import { advertiserSteps, formats, generalFaqs, advertiserFaqs, ownerFaqs, pillars, valueStrip } from '../content/marketing'
import { CenterScreen, FielderScreen, Phone } from '../components/mockups'
import { CtaBand, FaqList, Steps } from '../components/sections'
import { ButtonLink, Eyebrow, IconTile, PlayStoreButton, SectionHeader, WebAppButton } from '../components/ui'
import { useAuth } from '../../context/AuthContext'
import centerIcon from '../assets/center-icon.png'
import fielderIcon from '../assets/fielders-icon.png'

export function HomePage() {
  return (
    <>
      <Hero />
      <ValueStrip />
      <Formats />
      <Products />
      <SocialBand />
      <HowItWorks />
      <Trust />
      <Questions />
      <CtaBand />
    </>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 bg-grid-light [mask-image:radial-gradient(ellipse_70%_60%_at_70%_40%,black,transparent)]" />
      <div className="container-page relative grid items-center gap-14 pt-14 pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-20 lg:pb-24">
        <div className="animate-rise">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-body shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-forest-500" /> The outdoor advertising marketplace for India
          </span>
          <h1 className="mt-6 text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.035em] sm:text-6xl lg:text-[4.1rem]">
            Outdoor advertising, <span className="text-forest-700">managed end to end.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mute sm:text-xl sm:leading-relaxed">
            AdOne connects brands with reviewed hoardings, digital screens, transit and cinema sites. Our team
            coordinates every booking with the site owner, from first enquiry to the day your campaign goes live.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink to="/advertisers">
              Advertise with AdOne <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink to="/site-owners" variant="secondary">
              List your ad space
            </ButtonLink>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-mute">
            <Check className="h-4 w-4 text-forest-600" /> No platform fee for advertisers or site owners
          </p>
          {/* The way back in for people who already use AdOne. */}
          <p className="mt-3 text-sm text-mute">
            Already with AdOne? Open{' '}
            <a href={apps.center.web} className="font-semibold text-forest-700 underline-offset-4 hover:underline">
              {apps.center.name}
            </a>{' '}
            or{' '}
            <a href={apps.fielder.web} className="font-semibold text-forest-700 underline-offset-4 hover:underline">
              {apps.fielder.name}
            </a>{' '}
            in your browser.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[34rem] animate-rise [animation-delay:120ms]">
          <div aria-hidden className="absolute inset-x-0 top-16 bottom-8 overflow-hidden rounded-[2.5rem] bg-forest-900">
            <div className="absolute inset-0 bg-grid-dark" />
            <div className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-lime/20 blur-3xl" />
          </div>
          <div className="relative flex justify-center">
            <Phone className="relative z-10 shrink-0">
              <CenterScreen />
            </Phone>
            <Phone className="relative mt-20 -ml-10 hidden shrink-0 sm:block">
              <FielderScreen />
            </Phone>
          </div>
        </div>
      </div>
    </section>
  )
}

function ValueStrip() {
  return (
    <section aria-label="Highlights" className="border-y border-line bg-surface">
      <ul className="container-page grid divide-line py-2 sm:grid-cols-3 sm:divide-x">
        {valueStrip.map((v) => (
          <li key={v.label} className="flex items-center justify-center gap-3 py-4 text-sm font-medium text-ink sm:py-5">
            <v.icon className="h-[1.1rem] w-[1.1rem] text-forest-600" strokeWidth={1.8} /> {v.label}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Formats() {
  return (
    <section id="formats" className="py-20 lg:py-28">
      <div className="container-page">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeader
            eyebrow="Ad formats"
            title="Every major outdoor format, in one place"
            lead="Compare formats side by side and plan across them, instead of calling a different vendor for each."
          />
          <Link to="/advertisers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-700 hover:text-forest-900">
            How advertising works <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-line ring-1 ring-line sm:grid-cols-2 lg:grid-cols-3">
          {formats.map((f) => (
            <li key={f.title} className="group bg-white p-7 transition-colors hover:bg-forest-50/50">
              <IconTile icon={f.icon} />
              <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-[0.95rem] leading-relaxed text-mute">{f.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Products() {
  const products = [
    {
      app: apps.center,
      icon: centerIcon,
      to: '/advertisers',
      title: 'Find and book outdoor sites',
      points: ['Browse sites by area, format and availability', 'Free enquiries with no commitment', 'Artwork checked before it is printed'],
    },
    {
      app: apps.fielder,
      icon: fielderIcon,
      to: '/site-owners',
      title: 'List and fill your ad space',
      points: ['List hoardings, screens and vehicles for free', 'Every listing reviewed, with clear feedback', 'Your exact location stays private'],
    },
  ]
  return (
    <section className="bg-surface py-20 lg:py-28">
      <div className="container-page">
        <SectionHeader
          eyebrow="The platform"
          title="Two apps, one team between them"
          lead="Advertisers and site owners each get an app built for their side of the deal. AdOne’s team connects the two."
        />
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {products.map((p) => (
            <article key={p.app.name} className="flex flex-col rounded-2xl bg-white p-8 shadow-card ring-1 ring-line lg:p-10">
              <div className="flex items-center gap-4">
                <img src={p.icon} alt="" width={56} height={56} className="h-14 w-14 rounded-2xl ring-1 ring-line" />
                <div>
                  <Eyebrow>{p.app.audience}</Eyebrow>
                  <p className="mt-1 text-lg font-semibold text-ink">{p.app.name}</p>
                </div>
              </div>
              <h3 className="mt-8 text-2xl font-semibold tracking-tight">{p.title}</h3>
              <ul className="mt-5 space-y-3">
                {p.points.map((pt) => (
                  <li key={pt} className="flex gap-3 text-[0.95rem] text-body">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-forest-600" /> {pt}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap items-center gap-4 pt-9">
                <PlayStoreButton href={p.app.url} app={p.app.name} />
                <WebAppButton href={p.app.web} app={p.app.name} />
                <Link to={p.to} className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-700 hover:text-forest-900">
                  Learn more <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function SocialBand() {
  const { user } = useAuth()
  const items = [
    { icon: Megaphone, title: 'Advertisers', text: 'Browse verified billboards and creators, compare them side by side and shortlist.' },
    { icon: Building2, title: 'Billboard owners', text: 'List static boards with photos, exact map location, availability and pricing.' },
    { icon: Sparkles, title: 'Influencers', text: 'Connect Instagram and YouTube with consent to show verified audience numbers.' },
  ]
  return (
    <section id="social" className="pb-20 lg:pb-28">
      <div className="container-page">
        <div data-surface="dark" className="relative overflow-hidden rounded-3xl bg-forest-950 px-6 py-12 sm:px-10 lg:px-14 lg:py-14">
          <div aria-hidden className="absolute inset-0 bg-grid-dark [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_75%)]" />
          <div aria-hidden className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-forest-500/25 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div>
              <Eyebrow inverted>Self-serve discovery · AdOne Social</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Find billboards and creators your way.
              </h2>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/70">
                AdOne Social is the self-serve directory for advertisers who want to explore and shortlist directly,
                with exact locations kept private until a conversation starts.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                {user ? (
                  <ButtonLink to={user.role === 'admin' ? '/admin' : '/dashboard'} variant="lime" className="h-12 rounded-xl">
                    Open your dashboard <ArrowRight className="h-4 w-4" />
                  </ButtonLink>
                ) : (
                  <ButtonLink to="/login?role=advertiser" variant="lime" className="h-12 rounded-xl">
                    Advertiser sign in <ArrowRight className="h-4 w-4" />
                  </ButtonLink>
                )}
                <ButtonLink to="/social" variant="ghost-inverted" className="h-12 rounded-xl">
                  Explore AdOne Social
                </ButtonLink>
              </div>
            </div>
            <ul className="grid gap-3">
              {items.map((item) => (
                <li key={item.title} className="flex gap-4 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-lime ring-1 ring-white/15">
                    <item.icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-white/65">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="py-20 lg:py-28">
      <div className="container-page">
        <SectionHeader
          eyebrow="How it works"
          title="From enquiry to a live campaign"
          lead="One process for every format. Our team does the coordinating, so you deal with one point of contact instead of several vendors."
        />
        <div className="mt-12">
          <Steps steps={advertiserSteps} />
        </div>
        <p className="mt-6 text-sm text-mute">
          Own an ad space?{' '}
          <Link to="/site-owners#process" className="font-semibold text-forest-700 hover:underline">
            See how listing works
          </Link>
        </p>
      </div>
    </section>
  )
}

function Trust() {
  return (
    <section data-surface="dark" className="relative overflow-hidden bg-forest-950 py-20 lg:py-28">
      <div aria-hidden className="absolute inset-0 bg-grid-dark [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="container-page relative">
        <SectionHeader
          inverted
          eyebrow="Why AdOne"
          title="Built on verification, privacy and accountability"
          lead="Outdoor advertising depends on trust between people who never meet. These are the commitments that make it work."
        />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <li key={p.title} className="rounded-2xl bg-white/[0.04] p-7 ring-1 ring-white/10">
              <IconTile icon={p.icon} inverted />
              <h3 className="mt-6 text-lg font-semibold text-white">{p.title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-white/65">{p.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Questions() {
  const faqs = [generalFaqs[0], advertiserFaqs[0], advertiserFaqs[1], ownerFaqs[0], ownerFaqs[2], generalFaqs[1]]
  return (
    <section className="py-20 lg:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionHeader eyebrow="FAQ" title="Common questions" />
          <p className="mt-4 text-lg text-mute">
            Can’t find what you need?{' '}
            <Link to="/contact" className="font-semibold text-forest-700 hover:underline">
              Contact our team
            </Link>
            .
          </p>
        </div>
        <FaqList faqs={faqs} />
      </div>
    </section>
  )
}
