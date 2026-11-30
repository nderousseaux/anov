// Jours et créneaux d'ouverture sont stockés en JSON (chaînes) dans RestaurantSettings / DayOverride.

/** Jours d'ouverture (0 = dimanche … 6 = samedi). */
export const parseOpeningDays = (json: string): number[] => JSON.parse(json);

/** Créneaux d'ouverture (ex. `"12:00"`). */
export const parseOpeningSlots = (json: string): string[] => JSON.parse(json);
