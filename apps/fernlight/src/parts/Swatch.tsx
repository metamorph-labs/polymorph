import { Code, CopyButton, Image, Inline } from '@polymorph/react-ui'

import { swatchUrl } from '../logic/palette'
import { LIBRARY } from '../words'

export interface SwatchProps {
  colour: string
  /** Writes the colour's hex beside it, with a control that copies it. */
  detail?: boolean
}

/** The edge of a swatch, in pixels of the picture Image draws. */
const EDGE = 24

/**
 * One colour a person chose or a picture holds. The vocabulary draws no colour an application
 * names, so the swatch is a picture: a flat square made from the colour, drawn by Image.
 */
export function Swatch({ colour, detail = false }: SwatchProps) {
  const image = (
    <Image src={swatchUrl(colour)} alt={LIBRARY.swatch(colour)} width={EDGE} height={EDGE} />
  )
  if (!detail) return image
  return (
    <Inline gap={2} align="center">
      {image}
      <Code>{colour}</Code>
      <CopyButton
        size="sm"
        value={colour}
        label={LIBRARY.copyColour(colour)}
        copiedLabel={LIBRARY.copied}
      />
    </Inline>
  )
}
