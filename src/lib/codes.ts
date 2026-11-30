// Sans O, 0, I, 1 pour éviter la confusion
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const randomPart = (length = 4) =>
  Array.from(
    { length },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
  ).join("");

/** Code lisible `PREFIXE-XXXX-XXXX` (ex. `ANOV-G-AB3D-K9MP`). */
export function generateCode(prefix: string): string {
  return `${prefix}-${randomPart()}-${randomPart()}`;
}
