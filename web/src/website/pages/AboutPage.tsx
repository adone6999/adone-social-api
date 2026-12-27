import { Building2, Megaphone, Users } from 'lucide-react'
import { pillars } from '../content/marketing'
import { CtaBand, PageHero } from '../components/sections'
import { IconTile, SectionHeader } from '../components/ui'

export function AboutPage() {
  return (
    <>
      <PageHero
        crumbs={[{ to: '/', label: 'Home' }, { label: 'About' }]}
        eyebrow="About AdOne"
        title="Making outdoor advertising simple to buy and to sell."
        lead="Outdoor advertising reaches people where they live, travel and shop. Buying it still means phone calls, scattered vendors and guesswork. AdOne exists to change that."
      />

      <section className="py-20 lg:py-28">
        <div className="container-page grid gap-14 lg:grid-cols-2">
          <div>
            <SectionHeader eyebrow="Why we exist" title="The sites are everywhere. Finding them shouldn’t be hard." />
          </div>
          <div className="space-y-5 text-lg leading-relaxed text-body">
            <p>
              For a brand, planning an outdoor campaign usually means tracking down owners one by one, comparing offers that
              are impossible to compare, and hoping the board looks the way it did in a photo.
            </p>
            <p>
              For a site owner, it means waiting for the phone to ring, and sharing details with people you have never met.
            </p>
            <p>
              AdOne brings the sites into one place and puts a dedicated team between the two sides of every deal. Advertisers
              get one point of contact. Owners get serious enquiries. Neither side has to do the other’s legwork.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-surface py-20 lg:py-28">
        <div className="container-page">
          <SectionHeader
            eyebrow="How we work"
            title="One team in the middle of every deal"
            lead="Advertisers and site owners never need to contact each other. Our team is the conduit, and that is deliberate."
          />
          <div className="mt-12 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
            <Party icon={Megaphone} title="Advertiser" text="Finds sites in AdOne Center and sends an enquiry." />
            <Connector />
            <Party icon={Users} title="AdOne team" text="Confirms availability, price and dates with both sides, and checks the artwork." highlight />
            <Connector />
            <Party icon={Building2} title="Site owner" text="Lists the site in AdOne Fielder and agrees each deal." />
          </div>
        </div>
      </section>

      <section className="py-20 lg:py-28">
        <div className="container-page">
          <SectionHeader eyebrow="Our principles" title="What we hold ourselves to" />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl bg-line ring-1 ring-line sm:grid-cols-2">
            {pillars.map((p) => (
              <li key={p.title} className="bg-white p-8">
                <IconTile icon={p.icon} />
                <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-mute">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CtaBand title="Work with AdOne." lead="Whether you are planning a campaign or have a site to list, we would like to hear from you." />
    </>
  )
}

function Party({ icon, title, text, highlight = false }: { icon: typeof Users; title: string; text: string; highlight?: boolean }) {
  return (
    <div data-surface={highlight ? 'dark' : undefined} className={`rounded-2xl p-7 ring-1 ${highlight ? 'bg-forest-950 ring-forest-900' : 'bg-white ring-line'}`}>
      <IconTile icon={icon} inverted={highlight} />
      <h3 className={`mt-5 text-lg font-semibold ${highlight ? 'text-white' : ''}`}>{title}</h3>
      <p className={`mt-2 text-[0.95rem] leading-relaxed ${highlight ? 'text-white/70' : 'text-mute'}`}>{text}</p>
    </div>
  )
}

function Connector() {
  return (
    <div aria-hidden className="flex items-center justify-center">
      <span className="h-6 w-px bg-forest-300 lg:h-px lg:w-10" />
    </div>
  )
}
