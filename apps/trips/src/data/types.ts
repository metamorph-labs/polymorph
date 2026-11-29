import type raw from './data.json'

/** The data file as it is written, with its day offsets unresolved. */
export type RawData = typeof raw

export type Words = RawData['words']
export type CurrencyCode = 'GBP' | 'EUR' | 'USD' | 'JPY'
export type TripStatus = keyof Words['trips']['statuses']
export type ItemKind = 'flight' | 'stay' | 'activity' | 'food' | 'train'
export type SpendCategory = 'Travel' | 'Stay' | 'Activities' | 'Food' | 'Other'

export interface Currency {
  code: CurrencyCode
  name: string
  perGBP: number
}

export interface Scene {
  subject: string
  colours: string[]
}

export interface Room {
  id: string
  name: string
  description: string
  extraPerNightGBP: number
}

export interface Review {
  author: string
  rating: number
  /** The day it was written, as an ISO date. */
  date: string
  text: string
}

export interface Stay {
  id: string
  name: string
  city: string
  country: string
  kind: string
  pricePerNightGBP: number
  rating: number
  reviewCount: number
  sleeps: number
  host: string
  checkIn: string
  checkOut: string
  cancellation: string
  amenities: string[]
  about: string
  location: { latitude: number; longitude: number }
  scenes: Scene[]
  rooms: Room[]
  reviews: Review[]
}

export interface Extra {
  id: string
  name: string
  /** Charged once for the stay. */
  priceGBP?: number
  /** Charged for each night. */
  pricePerNightGBP?: number
}

export interface Delay {
  minutes: number
  message: string
}

export interface TripItem {
  id: string
  /** Days after the trip starts. */
  day: number
  /** The day itself, as an ISO date. */
  date: string
  time: string
  kind: ItemKind
  title: string
  detail: string
  ticket?: string
  delay?: Delay
}

export interface Spend {
  /** Days after the trip starts; negative before it. */
  day: number
  /** The day itself, as an ISO date. */
  date: string
  what: string
  category: SpendCategory
  amountGBP: number
}

export interface Trip {
  id: string
  title: string
  stayId: string
  status: TripStatus
  /** The first day, as an ISO date. */
  start: string
  /** The day the stay ends, as an ISO date. */
  end: string
  nights: number
  guests: number
  budgetGBP: number
  items: TripItem[]
  spending: Spend[]
}

export type RawItem = Omit<TripItem, 'date'>
export type RawSpend = Omit<Spend, 'date'>

export interface AssistantToolCall {
  name: string
  input: string
  result: string
}

export interface AssistantApproval {
  title: string
  summary: string
  adds: RawItem
  spends: RawSpend
  approved: string
  declined: string
}

export interface AssistantTurn {
  tripId?: string
  reasoning?: string
  plan?: { title: string; steps: { title: string; status: 'done' | 'active' | 'pending' }[] }
  toolCalls?: AssistantToolCall[]
  text: string
  approval?: AssistantApproval
  sources?: { title: string; site: string }[]
}

export interface Suggestion {
  id: string
  prompt: string
}

/** Everything the app reads, with each day offset resolved against the day it loaded. */
export interface Data {
  product: RawData['product']
  words: Words
  person: { name: string; email: string; phone: string; currency: CurrencyCode }
  currencies: Currency[]
  amenities: string[]
  stays: Stay[]
  extras: Extra[]
  trips: Trip[]
  assistant: {
    suggestions: Suggestion[]
    turns: Record<string, AssistantTurn>
    fallback: AssistantTurn
  }
  /** The day the offsets were resolved against, as an ISO date. */
  today: string
}
