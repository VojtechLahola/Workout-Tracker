import { pictureUrl } from '../lib/catalog'

/** An exercise picture. Decorative by default: the exercise name always stands next to it. */
export function Picture({ id, pose = 'main', alt = '', className = '' }: { id: string; pose?: 'main' | 'start'; alt?: string; className?: string }) {
  return <img className={`picture ${className}`} src={pictureUrl(id, pose)} alt={alt} width={400} height={300} loading="lazy" decoding="async"
    onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
}
