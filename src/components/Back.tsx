import { Link } from 'react-router'
import { Icon } from './Icon'

/** The way back, above the title of a page. */
export const Back = ({ to, children }: { to: string; children: string }) => <Link className="link" to={to}><Icon name="left" />{children}</Link>
