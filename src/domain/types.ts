/** Datum dne ve tvaru 'YYYY-MM-DD'. */
export type ISODate = string

export type AbsenceType = 'vacation' | 'doctor' | 'sick' | 'comp_leave'

export const ABSENCE_TYPES: AbsenceType[] = ['vacation', 'doctor', 'sick', 'comp_leave']

export const ABSENCE_LABELS: Record<AbsenceType, string> = {
  vacation: 'Dovolená',
  doctor: 'Lékař',
  sick: 'Nemoc',
  comp_leave: 'Náhradní volno',
}

export interface Project {
  id: string
  name: string
  color: string
  archived: boolean
  order: number
  createdAt: Date
}

export interface Workplace {
  id: string
  name: string
  archived: boolean
}

/** Jeden uložený pracovní den. */
export interface Day {
  date: ISODate
  /** Začátek práce v minutách od půlnoci (480 = 8:00). */
  start: number | null
  /** Pracoviště pro celý den. Prázdné (NO_WORKPLACE) jen u dne bez práce, např. jen s nepřítomností. */
  workplaceId: string
  savedAt: Date | null
}

/**
 * Přepsaný převod přesčasů DO měsíce `month` ('YYYY-MM') z předchozího měsíce čtvrtletí.
 * Bez záznamu se převod počítá.
 */
export interface OvertimeCarry {
  month: string
  hours: number
}

/** Den bez pracoviště (jen nepřítomnost, žádná práce). */
export const NO_WORKPLACE = ''

/** Hodiny na projektu v daný den. */
export interface Allocation {
  id: string
  date: ISODate
  projectId: string
  /** Krok 0,25 h, 0 < hours ≤ 10. */
  hours: number
  /** Pořadí na časové ose = pořadí, v jakém jsem projekt táhl. */
  seq: number
  note?: string
}

export interface Absence {
  id: string
  date: ISODate
  type: AbsenceType
  /** Celý den = 8. */
  hours: number
}

export interface Settings {
  id: 'main'
  dailyNetHours: number
  lunchMinutes: number
  lunchThresholdHours: number
  /** Čas oběda v minutách od půlnoci (720 = 12:00). */
  lunchAt: number
  overtimePeriod: 'quarter'
  lastWorkplaceId: string
  lastStart: number
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  dailyNetHours: 8,
  lunchMinutes: 30,
  lunchThresholdHours: 6,
  lunchAt: 720,
  overtimePeriod: 'quarter',
  lastWorkplaceId: 'homeoffice',
  lastStart: 480,
}

/** Celodenní nepřítomnost má vždy 8 h (rozhodnutí z fáze 0). */
export const FULL_DAY_ABSENCE_HOURS = 8

/** Alokace v konceptu: může mít 0 h, pokud drží poznámku. */
export interface DraftAllocation {
  projectId: string
  hours: number
  seq: number
  note?: string
}

export interface DraftAbsence {
  type: AbsenceType
  hours: number
}

/**
 * Rozdělaný (neuložený) den. Drží se zvlášť v tabulce `drafts`,
 * do Day / Allocation / Absence se zapíše až po Uložit.
 */
export interface Draft {
  date: ISODate
  start: number | null
  workplaceId: string
  allocations: DraftAllocation[]
  absences: DraftAbsence[]
  updatedAt: Date
}

/** Obsah dne, jak ho edituje DayEditor a jak se ukládá. */
export interface DayInput {
  date: ISODate
  start: number | null
  workplaceId: string
  allocations: DraftAllocation[]
  absences: DraftAbsence[]
}
