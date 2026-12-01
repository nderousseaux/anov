import { toIsoDate } from "@/lib/utils/date";

export const ALL_SLOTS: Record<string, string[]> = {
  Déjeuner: [
    "11:00",
    "11:30",
    "12:00",
    "12:30",
    "13:00",
    "13:30",
    "14:00",
    "14:30",
  ],
  Dîner: [
    "18:00",
    "18:30",
    "19:00",
    "19:30",
    "20:00",
    "20:30",
    "21:00",
    "21:30",
    "22:00",
    "22:30",
  ],
};

export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DAYS_SHORT: Record<number, string> = {
  0: "Dim",
  1: "Lun",
  2: "Mar",
  3: "Mer",
  4: "Jeu",
  5: "Ven",
  6: "Sam",
};
export const DAYS_FULL: Record<number, string> = {
  0: "Dimanche",
  1: "Lundi",
  2: "Mardi",
  3: "Mercredi",
  4: "Jeudi",
  5: "Vendredi",
  6: "Samedi",
};
export const MONTHS_ABBR = [
  "janv",
  "févr",
  "mars",
  "avr",
  "mai",
  "juin",
  "juil",
  "août",
  "sept",
  "oct",
  "nov",
  "déc",
];
export const MONTHS_FULL = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

export function formatCardDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00.000Z");
  return `${d.getUTCDate()} ${MONTHS_ABBR[d.getUTCMonth()]}`;
}

export function formatFullDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00.000Z");
  return `${DAYS_FULL[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function isToday(dateStr: string): boolean {
  return dateStr === toIsoDate(new Date());
}

export function isPast(dateStr: string): boolean {
  const d = new Date(dateStr + "T00:00:00.000Z");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
}
