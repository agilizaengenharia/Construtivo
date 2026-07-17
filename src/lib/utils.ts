import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, parseISO } from "date-fns";
import { Timestamp } from "firebase/firestore";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}


/**
 * Parses a date value from various common formats into a Date object.
 * This function is designed to be robust against different data types (string, Firestore Timestamp)
 * and formats (YYYY-MM-DD, DD/MM/YYYY), avoiding common timezone pitfalls by
 * interpreting date-only strings in the local timezone.
 *
 * @param dateValue The date value to parse (string, Firestore Timestamp, etc.).
 * @returns A Date object, or undefined if parsing fails.
 */
export function parseDateString(dateValue: any): Date | undefined {
  if (!dateValue) {
    return undefined;
  }

  // Handle Firestore Timestamp object with toDate method
  if (dateValue instanceof Timestamp) {
    return dateValue.toDate();
  }
  if (typeof dateValue.toDate === 'function') {
    return dateValue.toDate();
  }

  // Handle plain object with seconds and nanoseconds (from JSON serialization, etc.)
  if (typeof dateValue === 'object' && dateValue !== null && 'seconds' in dateValue && typeof dateValue.seconds === 'number' && 'nanoseconds' in dateValue && typeof dateValue.nanoseconds === 'number') {
    try {
        const date = new Date(dateValue.seconds * 1000 + dateValue.nanoseconds / 1000000);
        if (!isNaN(date.getTime())) {
            return date;
        }
    } catch (e) {
        // Ignore if constructor fails
    }
  }
  
  const dateString = String(dateValue).trim();

  // Pattern: YYYY-MM-DD. This is a common and unambiguous format.
  // Using parseISO from date-fns can correctly handle this format.
  if (/^\d{4}-\d{2}-\d{2}/.test(dateString)) {
    try {
      const date = parseISO(dateString);
      if (!isNaN(date.getTime())) return date;
    } catch (e) {
      // ignore
    }
  }

  // Pattern: DD/MM/YYYY or DD-MM-YYYY (and variations like D/M/YYYY)
  const dmyMatch = dateString.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch.map(Number);
    // Construct with local time components.
    const date = new Date(year, month - 1, day);
    if (!isNaN(date.getTime())) return date;
  }
  
  // General fallback for other JS-parsable formats (e.g., ISO with time, 'Month Day, Year')
  // This is less reliable and should only be a last resort.
  try {
    const generalDate = new Date(dateString);
    if (!isNaN(generalDate.getTime())) {
      return generalDate;
    }
  } catch(e) {
    // ignore if new Date() throws an error
  }

  return undefined;
}


/**
 * Normalizes a date-like value from various formats into a 'yyyy-MM-dd' string.
 *
 * @param dateValue The date value to normalize (string, Date, Timestamp, etc.).
 * @returns A string in 'yyyy-MM-dd' format, or undefined if parsing fails.
 */
export function normalizeDateStringToYYYYMMDD(dateValue: any): string | undefined {
  const date = parseDateString(dateValue);
  if (date) {
    return format(date, 'yyyy-MM-dd');
  }
  return undefined;
}
