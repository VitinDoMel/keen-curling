import { daysBetween } from '../play/lastStone.js';

/** Writes one try at the day's last stone into the book, and returns the new page. */
export function writeInBook(book, day, made) {
  const page = book.day === day ? { ...book } : { ...book, day, tries: 0, firstTry: false, made: false };
  if (page.made) return page;
  page.tries++;
  if (!made) return page;
  page.made = true;
  page.firstTry = page.tries === 1;
  page.streak = page.lastMade !== null && daysBetween(page.lastMade, day) === 1 ? page.streak + 1 : 1;
  page.lastMade = day;
  return page;
}

/** What the title's button says about today. */
export function bookLine(book, day) {
  if (book.day !== day || book.tries === 0) return 'Not thrown yet';
  if (!book.made) return `${book.tries} ${book.tries === 1 ? 'try' : 'tries'}, not made yet`;
  const how = book.firstTry ? 'Made on the first try' : `Made in ${book.tries} tries`;
  return book.streak > 1 ? `${how}, ${book.streak} days running` : how;
}
