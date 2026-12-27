import {
  BadgeCheck,
  Bus,
  Clapperboard,
  FileCheck2,
  Handshake,
  MapPinned,
  MonitorPlay,
  Send,
  ShieldCheck,
  Signpost,
  TrainFront,
  type LucideIcon,
} from 'lucide-react'

// Marketing copy shared across pages. Every line must be true of the apps as they
// ship: advertisers ENQUIRE (no in-app booking or payment); the exact location and
// the price come from the AdOne team after an enquiry; every listing is reviewed
// before it is published. No site counts, client names or results we cannot prove.

export type Item = { icon: LucideIcon; title: string; text: string }

export const formats: Item[] = [
  { icon: Signpost, title: 'Roadside hoardings', text: 'Large-format static boards on arterial roads and junctions.' },
  { icon: MonitorPlay, title: 'Digital screens', text: 'LED and digital displays with flexible creative.' },
  { icon: Bus, title: 'Bus advertising', text: 'Full wraps and side panels that travel the city.' },
  { icon: TrainFront, title: 'Metro', text: 'Platform posters where commuters wait every day.' },
  { icon: Clapperboard, title: 'Cinema', text: 'On-screen and pre-roll spots in front of seated audiences.' },
  { icon: MapPinned, title: 'Place-based media', text: 'Screens and boards where people gather and spend time.' },
]

export const advertiserSteps = [
  { title: 'Discover', text: 'Browse sites by area and format, with photos and the dates each site is available.' },
  { title: 'Enquire', text: 'Send an enquiry on any site. It is free and does not commit you to anything.' },
  { title: 'Confirm', text: 'We check availability with the owner and share the exact location and final price.' },
  { title: 'Prepare', text: 'Upload your artwork in the app. It is checked against the site before printing.' },
  { title: 'Go live', text: 'We coordinate with the owner and follow up until your campaign is up.' },
]

export const ownerSteps = [
  { title: 'List', text: 'Add photos, place the site on the map and answer a short, guided set of questions.' },
  { title: 'Review', text: 'Our team checks every listing. If anything needs changing, we tell you exactly what.' },
  { title: 'Get discovered', text: 'Advertisers find your site by area and format. Your exact location stays private.' },
  { title: 'Agree the deal', text: 'When an advertiser is interested, we call you. You decide whether it goes ahead.' },
]

export const pillars: Item[] = [
  {
    icon: BadgeCheck,
    title: 'Verified inventory',
    text: 'Every listing is reviewed by our team before advertisers can see it, and sent back with clear notes when something is missing.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy by design',
    text: 'Exact locations and contact details are shared only for a specific enquiry. Advertisers and owners never need to exchange numbers.',
  },
  {
    icon: FileCheck2,
    title: 'Artwork checked before print',
    text: 'Files are checked for type, resolution and shape against the site, so problems surface before printing, not after.',
  },
  {
    icon: Handshake,
    title: 'One accountable team',
    text: 'A single AdOne team coordinates price, dates and artwork with both sides, from first enquiry to a live campaign.',
  },
]

export const valueStrip = [
  { icon: Send, label: 'Free enquiries, no commitment' },
  { icon: BadgeCheck, label: 'Every listing reviewed' },
  { icon: ShieldCheck, label: 'Exact locations kept private' },
]

export type Faq = { q: string; a: string }

export const generalFaqs: Faq[] = [
  {
    q: 'What is AdOne?',
    a: 'AdOne is a marketplace for outdoor advertising. Advertisers find sites in the AdOne Center app, site owners list them in the AdOne Fielder app, and the AdOne team coordinates every deal between the two.',
  },
  {
    q: 'Does AdOne charge a platform fee?',
    a: 'No. Advertisers pay for the ad site itself, with no platform fee on top, and owners list their sites for free.',
  },
  {
    q: 'Do you take payments in the app?',
    a: 'No. AdOne does not process payments online. Each deal is confirmed directly with our team.',
  },
  {
    q: 'How do I delete my account?',
    a: 'You can delete your account from the profile screen in either app at any time, or contact us and we will help.',
  },
]

export const advertiserFaqs: Faq[] = [
  {
    q: 'How do I book a site?',
    a: 'Send an enquiry from AdOne Center. Our team confirms availability with the owner and comes back to you with the exact location, the dates and the final price. Nothing is booked until you confirm.',
  },
  {
    q: 'Why can’t I see the exact location or price in the app?',
    a: 'To protect site owners, the app shows the area a site is in rather than its exact position. Once you enquire, our team shares the exact location and the final price for your dates.',
  },
  {
    q: 'Who prepares the artwork?',
    a: 'You or your agency. You upload the file in the app against your enquiry, and it is checked against the site’s size and resolution before it goes to print.',
  },
  {
    q: 'Can I advertise on more than one site?',
    a: 'Yes. Send an enquiry on each site you are interested in and our team will coordinate them together.',
  },
]

export const ownerFaqs: Faq[] = [
  {
    q: 'What does it cost to list my ad space?',
    a: 'Nothing. Listing on AdOne Fielder is free, and no commission is taken in the app.',
  },
  {
    q: 'What kind of ad space can I list?',
    a: 'Hoardings, digital screens, vehicles, transit and other outdoor sites. The app asks only the questions that apply to your type of site.',
  },
  {
    q: 'Will advertisers contact me directly?',
    a: 'No. Our team speaks to both sides, so you never need to share your number with an advertiser.',
  },
  {
    q: 'What happens if my listing needs changes?',
    a: 'Our reviewer sends it back with a note explaining what to fix. You correct it in the app and resubmit, and nothing you entered is lost.',
  },
]
