export type ReservationStatus =
  "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface ReservationRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  date: string;
  guests: number;
  status: ReservationStatus;
  specialRequest: string | null;
  wantsSmsReminder: boolean;
  depositPaidCents: number | null;
  transactionExpireAt: string | null;
  createdAt: string;
}

export interface ApiResponse {
  data: ReservationRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface RestaurantSettings {
  mealDuration: number;
  openingDays: number[];
  openingSlots: string[];
  depositPerGuestCents: number;
  daysBeforeReminder: number;
}

export interface EventInfo {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  startService: string | null;
  endService: string | null;
}

export interface DayInfo {
  date: string;
  dayOfWeek: number;
  isGloballyOpen: boolean;
  hasOverride: boolean;
  override: { closed: boolean; openingSlots: string[] | null } | null;
  effectiveOpen: boolean;
  effectiveSlots: string[];
  mealDuration: number;
  lunchOpen: string | null;
  lunchClose: string | null;
  dinnerOpen: string | null;
  dinnerClose: string | null;
  totalCapacity: number;
  reservedGuests: number;
  reservationCount: number;
  events: EventInfo[];
}
