// Names that may not be used on the site. firestore.rules has the same two patterns, because only the rules can
// really stop someone. names.test.ts checks that they are equal.

/** Not allowed anywhere in a name, also not inside another word. */
export const ANYWHERE = 'fuck|nigger|nigga|faggot|bitch|whore|pussy|hitler|cunt|kurva|kurvy|kokot|curak|zmrd|mrdk|mrdat|buzerant|jebat|zjeb|vyjeb|hovno|prdel'
/** Not allowed as a word of their own. Inside another word they can be part of a real name, such as Nazir or Montenegro. */
export const AS_WORD = 'nazi|shit|slut|sluts|rapist|rape|porn|porno|penis|vagina|kkk|retard|negr|pica|picus|debil|kunda|sracka|asshole|dickhead|sieg heil|heil'

/** Lowercase, without accents, and with look-alikes turned back into letters. */
const plain = (name: string) => name.toLowerCase()
  .replace(/[áàâäãå@4]/g, 'a').replace(/[čç]/g, 'c').replace(/[éèêëě3]/g, 'e').replace(/[íìîï1!]/g, 'i')
  .replace(/[óòôöõ0]/g, 'o').replace(/[š$5]/g, 's').replace(/[úùûüů]/g, 'u').replace(/[ýÿ]/g, 'y')

export function isOffensive(name: string) {
  const text = plain(name)
  return new RegExp(ANYWHERE).test(text.replace(/[^a-z]/g, '')) || new RegExp(`(^|[^a-z])(${AS_WORD})([^a-z]|$)`).test(text)
}
export const OFFENSIVE = 'That name is not allowed here. Choose another one.'
