import { useState } from 'react'

import { useThemeValues } from '@polymorph/react'
import {
  Badge,
  Button,
  Card,
  DescriptionList,
  DetailPage,
  Carousel,
  Image,
  Inline,
  Lightbox,
  Link,
  Rating,
  RelativeTime,
  Stack,
  Stat,
  Tabs,
  Text,
} from '@polymorph/react-ui'

import type { Stay } from '../data/types'
import { ratingText } from '../format'
import { LOCALE } from '../logic/currency'
import { dataUrl, mapSvg, sceneImage } from '../logic/scene'
import { paths, useNavigate } from '../router'
import { useApp } from '../state/store'
import { EXTRA } from '../words'
import { NotFound } from './NotFound'

const coordinate = (value: number) =>
  new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(
    value,
  )

interface StayMapProps {
  stay: Stay
}

/**
 * Where the stay is. The vocabulary has no map and the app loads none, so this is a drawing in
 * the theme's own colours, handed to Image like the stay's pictures. It redraws when the pairing
 * or the mode changes, because the colours are read from the theme.
 */
function StayMap({ stay }: StayMapProps) {
  const theme = useThemeValues()
  const { latitude, longitude } = stay.location
  const src = dataUrl(
    mapSvg(latitude, longitude, {
      land: theme.color('bg.subtle'),
      street: theme.color('border.default'),
      water: theme.color('info.subtle'),
      pin: theme.color('accent.bg'),
    }),
  )
  return (
    <Stack gap={2}>
      <Image src={src} alt={EXTRA.stay.mapAlt(stay.name, stay.city)} aspectRatio={16 / 10} />
      <Text size="sm" tone="secondary">
        {EXTRA.stay.coordinates(coordinate(latitude), coordinate(longitude))}
      </Text>
    </Stack>
  )
}

export interface StayPageProps {
  stayId: string
}

/** One stay: its pictures, what it is, what it has, what guests wrote, its facts and where it is. */
export function StayPage({ stayId }: StayPageProps) {
  const { data, money } = useApp()
  const navigate = useNavigate()
  const [photo, setPhoto] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const stay = data.stays.find((candidate) => candidate.id === stayId)
  if (stay === undefined) {
    return <NotFound title={EXTRA.stay.notFoundTitle} body={EXTRA.stay.notFoundBody} />
  }

  const words = data.words.stay
  const extra = EXTRA.stay
  const [about = '', amenities = '', reviews = ''] = words.tabs
  const pictures = stay.scenes.map((scene) => ({
    src: sceneImage(scene),
    alt: EXTRA.explore.photo(scene.subject, stay.name),
  }))

  return (
    <DetailPage
      title={stay.name}
      backLabel={extra.back}
      onBack={() => navigate(paths.explore)}
      meta={
        <Inline gap={3} align="center" wrap>
          <Rating
            label={EXTRA.explore.ratingOf(stay.name)}
            value={stay.rating}
            readOnly
            size="sm"
          />
          <Text size="sm" tone="secondary">
            {EXTRA.explore.ratingCount(ratingText(stay.rating), stay.reviewCount)}
          </Text>
          <Text size="sm" tone="secondary">
            {EXTRA.explore.place(stay.kind, stay.city, stay.country)}
          </Text>
        </Inline>
      }
      actions={
        <Link
          href={paths.book(stay.id)}
          variant="button"
          buttonVariant="solid"
          onNavigate={navigate}
        >
          {words.book}
        </Link>
      }
      aside={
        <Stack gap={5}>
          <Card>
            <Stack gap={5}>
              <DescriptionList
                items={[
                  { term: words.facts.checkIn, detail: stay.checkIn },
                  { term: words.facts.checkOut, detail: stay.checkOut },
                  { term: words.facts.sleeps, detail: extra.guests(stay.sleeps) },
                  { term: words.facts.host, detail: stay.host },
                  { term: words.facts.cancellation, detail: stay.cancellation },
                ]}
              />
            </Stack>
          </Card>
          <Card title={words.mapLabel}>
            <StayMap stay={stay} />
          </Card>
        </Stack>
      }
    >
      <Stack gap={6}>
        {/* The price is in the main column, so it is above the picture on a phone too. */}
        <Stat
          label={data.words.explore.filters.price}
          value={money(stay.pricePerNightGBP)}
          numeric
        />
        <Stack gap={3}>
          <Carousel
            label={EXTRA.explore.photosOf(stay.name)}
            previousLabel={EXTRA.explore.previousPhoto}
            nextLabel={EXTRA.explore.nextPhoto}
            index={photo}
            onIndexChange={setPhoto}
            slides={stay.scenes.map((scene, index) => ({
              id: scene.subject,
              label: scene.subject,
              content: (
                <Image
                  src={pictures[index]?.src ?? ''}
                  alt={pictures[index]?.alt ?? ''}
                  aspectRatio={16 / 9}
                  loading="eager"
                />
              ),
            }))}
          />
          <Inline justify="end">
            <Button
              variant="outline"
              tone="neutral"
              size="sm"
              label={extra.viewPhotos}
              onClick={() => setLightbox(true)}
            />
          </Inline>
        </Stack>
        <Lightbox
          label={EXTRA.explore.photosOf(stay.name)}
          images={pictures}
          index={photo}
          onIndexChange={setPhoto}
          open={lightbox}
          onOpenChange={setLightbox}
        />
        <Tabs
          tabs={[
            { value: 'about', label: about },
            { value: 'amenities', label: amenities, count: stay.amenities.length },
            { value: 'reviews', label: reviews, count: stay.reviews.length },
          ]}
          defaultValue="about"
        >
          <Tabs.Content value="about">
            <Text>{stay.about}</Text>
          </Tabs.Content>
          <Tabs.Content value="amenities">
            <Inline gap={2} wrap>
              {stay.amenities.map((amenity) => (
                <Badge key={amenity} variant="outline" icon="confirm">
                  {amenity}
                </Badge>
              ))}
            </Inline>
          </Tabs.Content>
          <Tabs.Content value="reviews">
            <Stack gap={4}>
              {stay.reviews.map((review) => (
                <Card key={review.author} as="article" title={review.author}>
                  <Stack gap={2}>
                    <Inline gap={3} align="center" wrap>
                      <Rating
                        label={extra.ratingBy(review.author)}
                        value={review.rating}
                        readOnly
                        size="sm"
                      />
                      <RelativeTime value={review.date} mode="relative" />
                    </Inline>
                    <Text>{review.text}</Text>
                  </Stack>
                </Card>
              ))}
            </Stack>
          </Tabs.Content>
        </Tabs>
      </Stack>
    </DetailPage>
  )
}
