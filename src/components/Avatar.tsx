import { initial } from '../lib/format'
import type { Profile } from '../types'

/** The picture of a person, or their first letter. Decorative: the name always stands next to it. */
export function Avatar({ of: { name, photo }, className = '' }: { of: Pick<Profile, 'name' | 'photo'>; className?: string }) {
  return photo
    ? <img className={`avatar ${className}`} src={photo} alt="" />
    : <span className={`avatar ${className}`} aria-hidden="true">{initial(name)}</span>
}
