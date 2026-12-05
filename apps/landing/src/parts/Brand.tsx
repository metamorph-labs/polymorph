import { Image, Inline, Link } from '@polymorph/react-ui'

import { picture } from '../art/pictures'
import { PRODUCT } from '../words/site'

export interface BrandProps {
  /** Where the name leads. */
  href: string
  /** The mark alone, for a rail too narrow for the name. */
  markOnly?: boolean
}

/** The mark and the name, as the frame's and a status page's brand. */
export function Brand({ href, markOnly = false }: BrandProps) {
  const mark = picture('mark')
  if (markOnly) return <Image src={mark.src} alt={PRODUCT} width={24} height={24} />
  return (
    <Inline gap={2} align="center">
      <Image src={mark.src} alt="" width={24} height={24} />
      <Link variant="standalone" href={href}>
        {PRODUCT}
      </Link>
    </Inline>
  )
}
