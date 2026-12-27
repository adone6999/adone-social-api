import type { ReactNode } from 'react'

export type PolicySection = { id: string; title: string; body: ReactNode }

export type Policy = {
  slug: string
  title: string
  updated: string
  description: string
  intro: ReactNode
  sections: PolicySection[]
}
