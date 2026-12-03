/**
 * The seeded issues' titles, one line each: the kind, the component, the title. The kind decides
 * the labels and the description's shape. Every line is written by hand, so the list reads as a
 * team's real backlog. The generator in `seed.ts` gives each line its dates, people and fields.
 */

export type IssueKind = 'bug' | 'feature' | 'chore' | 'design' | 'research'

export const TITLES: Record<string, string> = {
  mobile: `
bug|mob-pairing|Pairing times out on Android 14 when Bluetooth was off at launch
feature|mob-signup|Rework onboarding so a household can finish without a meter
bug|mob-live|Live usage freezes after the phone wakes from a long sleep
feature|mob-history|Compare this week with the same week last year
bug|mob-push|Peak-rate alert arrives twice when two phones share an account
chore|mob-account|Move account deletion to the new confirmation sheet
bug|mob-signup|Verification code field rejects a pasted code with a space
feature|mob-tips|Show one tip a day based on yesterday's usage
bug|mob-history|Monthly chart shows 31 bars for February
design|mob-pairing|Redraw the pairing illustrations for the square meter model
bug|mob-permissions|Location prompt appears before the screen that explains it
feature|mob-schedules|Quiet hours that follow the phone's sleep schedule
bug|mob-live|Usage ring animates backwards when the reading drops to zero
chore|mob-home|Remove the old tariff banner and its feature flag
feature|mob-pairing|Pair by scanning the QR code on the meter's label
bug|mob-push|Tapping a notification opens Home instead of the alert
bug|mob-account|Changing email leaves the old address on the profile until restart
feature|mob-history|Export a month of readings as a CSV from the phone
research|mob-signup|Interview five households who dropped out at meter pairing
bug|mob-pairing|iPhone 12 mini cuts off the last step's button under the home bar
feature|mob-live|Home screen widget with the current draw
chore|mob-home|Upgrade the charts library to the version with accessible labels
bug|mob-tips|Tip card shows a raw placeholder when the tariff is unknown
feature|mob-account|Invite a housemate with a link instead of an email
bug|mob-schedules|Quiet hours ignore daylight saving in the week it changes
design|mob-home|Dark mode pass on the history charts
bug|mob-signup|Back gesture on the address step loses the typed postcode
feature|mob-push|Weekly summary notification with one number and one chart
bug|mob-live|Kilowatt label overlaps the ring on the smallest font size
chore|mob-pairing|Log pairing failures with the meter firmware version
feature|mob-home|Let a household set a monthly budget and track against it
bug|mob-history|Pull to refresh on History scrolls the chart instead
bug|mob-account|Sign out leaves cached readings visible to the next account
feature|mob-permissions|Explain Bluetooth permission with a short animation
bug|mob-push|Alert sound plays in silent mode on some Samsung phones
chore|mob-home|Split the Home screen module so it builds in under a minute
feature|mob-tips|Mark a tip as done and stop showing it
bug|mob-pairing|Meter with a non-Latin name shows as question marks
design|mob-signup|Shorter copy on the three sign-up screens
bug|mob-live|Reading is an hour behind for households in Lisbon time
feature|mob-history|Annotate a day with a note such as "guests staying"
bug|mob-schedules|Editing quiet hours discards the change if the app goes to background
chore|mob-account|Replace the hand-rolled keychain wrapper
feature|mob-live|Show the cost per hour beside the draw
bug|mob-home|Skeleton never clears when the first request fails
research|mob-tips|Which tips do people act on? Read three months of taps
bug|mob-signup|Screen reader announces the progress dots as "image"
feature|mob-pairing|Retry pairing in place instead of starting over
bug|mob-history|Year view rounds totals differently from the invoice
chore|mob-push|Rotate the push certificate before it expires
bug|mob-live|App draws 4 percent battery an hour with live usage open
feature|mob-account|Let installers switch between the households they manage
bug|mob-permissions|Declining notifications once hides the setting forever
design|mob-home|Empty state for a home with no readings yet
bug|mob-pairing|Pairing succeeds but the meter never appears on Home
feature|mob-schedules|Different quiet hours for weekends
chore|mob-home|Add a release checklist for the device lab
bug|mob-tips|Tips repeat after the app is reinstalled
feature|mob-history|Share a chart as an image
bug|mob-account|Deleting the last household member leaves an orphan account
`,
  platform: `
bug|api-readings|Intermittent 502 from the readings endpoint under burst load
feature|api-tariffs|Support tariffs with three daily price bands
bug|api-backfill|Backfill job stops at the first gap longer than a day
chore|api-infra|Move the ingestion workers to the smaller instance type
bug|api-invoices|Invoice total is off by a cent for readings that end at midnight
feature|api-auth|Scoped API keys that can read one household only
bug|api-webhooks|Webhook retries stop after one failure instead of five
feature|api-limits|Return the remaining quota in a response header
bug|api-readings|Duplicate readings when a meter reconnects mid-upload
chore|api-infra|Alert on queue depth instead of worker CPU
feature|api-tariffs|Import a supplier's tariff sheet from a spreadsheet
bug|api-auth|Revoked key still works for up to ten minutes
research|api-readings|Measure what a reading costs us to store for seven years
bug|api-invoices|Billing sync marks a refunded invoice as unpaid
feature|api-webhooks|Signed webhooks with a rotating secret
bug|api-limits|Rate limit counts a failed request twice
chore|api-readings|Drop the legacy half-hourly table after the migration
feature|api-backfill|Backfill on demand for one household from the console
bug|api-tariffs|Tariff change at 00:00 applies a day late in UTC+10
bug|api-infra|Deploys pause ingestion for about forty seconds
feature|api-readings|Accept readings in batches of a thousand
chore|api-auth|Rotate the signing keys and write down how
bug|api-webhooks|Webhook payload leaves out the household's time zone
feature|api-invoices|Estimate the next invoice from the month so far
bug|api-readings|Negative reading accepted from a meter that reset its counter
chore|api-infra|Cut log volume from the health checks by ninety percent
feature|api-limits|Per-key limits an installer can raise from the console
bug|api-backfill|Backfill writes readings with the wrong unit for gas meters
bug|api-auth|Login from the mobile app fails when the clock is five minutes off
feature|api-tariffs|Notify households a week before their tariff changes
research|api-infra|Would a regional replica cut read latency for Oceania?
bug|api-invoices|Invoices endpoint times out for accounts with ten years of history
chore|api-readings|Add a contract test for the meter firmware's payload
feature|api-webhooks|Replay a webhook from the delivery log
bug|api-limits|Quota header is missing from cached responses
bug|api-tariffs|Standing charge counted twice in the month a tariff changes
feature|api-auth|Sign in with a passkey
chore|api-infra|Upgrade the database to the supported major version
bug|api-readings|Readings arrive out of order after a long outage
feature|api-backfill|Show backfill progress as a percentage
bug|api-webhooks|Delivery log shows success for a request that got a 500
chore|api-invoices|Archive invoices older than the retention period
feature|api-readings|Flag a reading that is ten times the household's usual
bug|api-infra|Staging database fills up every second Friday
bug|api-auth|Password reset link is valid for a week instead of an hour
feature|api-limits|A dashboard of who is close to their quota
chore|api-tariffs|Delete tariffs no household has used since launch
bug|api-readings|Timestamp loses its offset when a reading is edited
feature|api-invoices|Split an invoice between two housemates
research|api-webhooks|Ask three partners what they do when a webhook fails
bug|api-backfill|Two backfills for one household run at the same time
chore|api-infra|Write the runbook for a failed region
feature|api-tariffs|Price bands that change with the season
bug|api-limits|Burst allowance resets at the wrong minute
bug|api-invoices|Currency symbol missing from invoices in Swiss francs
feature|api-auth|Audit log of every key that read a household
chore|api-readings|Compress readings older than two years
bug|api-webhooks|Secret shown in full in the console after creation
feature|api-infra|Blue-green deploys for the ingestion service
bug|api-tariffs|Tariff with no end date breaks the forecast endpoint
`,
  web: `
bug|web-usage|Usage chart tooltip shows the wrong day near midnight
feature|web-compare|Compare two households side by side
bug|web-exports|CSV export puts the header row at the bottom
feature|web-fleet|Fleet view map with meters that have gone quiet
bug|web-members|Inviting a member twice sends two invites and shows one
chore|web-usage|Replace the date picker with the design system's
bug|web-billing|Card form accepts an expiry date in the past
feature|web-jobs|Assign an installation job to an installer
bug|web-usage|Chart is blank in Safari when the range crosses a year
design|web-fleet|A denser table for installers with five hundred meters
bug|web-exports|PDF export cuts the last column on A4
feature|web-usage|Zoom into a day by dragging across the chart
bug|web-members|Role menu closes when the list refreshes
chore|web-billing|Remove the old checkout page
feature|web-exports|Schedule a monthly export to an email address
bug|web-jobs|Job list sorts dates as text
bug|web-compare|Comparison uses different units for the two columns
feature|web-members|Transfer ownership of a household
research|web-fleet|Sit with two installers for a morning and watch them work
bug|web-usage|Legend wraps under the chart at 1024 pixels wide
feature|web-billing|Download every invoice of a year as one file
bug|web-fleet|Search in fleet view ignores the meter's serial number
chore|web-usage|Load the chart code only on pages that draw one
feature|web-jobs|A calendar of the week's installations
bug|web-members|Removed member still sees the dashboard until they reload
bug|web-exports|Export button stays busy after the download starts
design|web-usage|Colours a colour-blind reader can tell apart in the stacked chart
feature|web-compare|Compare against similar homes in the same postcode area
bug|web-billing|Changing plan mid-month shows next month's price at once
chore|web-fleet|Paginate the fleet endpoint on the server
bug|web-usage|Hourly view shows 23 hours on the day the clocks change
feature|web-members|Read-only access for a landlord
bug|web-jobs|Job detail loses its scroll position after an edit
feature|web-usage|Mark an appliance and see when it runs
bug|web-exports|Decimal comma breaks the CSV in German locales
chore|web-members|Audit who can see billing details
feature|web-fleet|Bulk-assign a tariff to selected meters
bug|web-billing|Invoice link opens a blank tab when pop-ups are blocked
bug|web-compare|Empty comparison shows a spinner forever
feature|web-jobs|Text the household when the installer is on the way
bug|web-usage|Keyboard focus is lost after changing the date range
design|web-jobs|A job card that fits a phone held in one hand
chore|web-exports|Stream large exports instead of building them in memory
bug|web-fleet|Offline meters counted twice in the header total
feature|web-billing|Pay by bank transfer with a reference
bug|web-members|Long names push the remove button off the row
research|web-compare|Do people want to be compared with their neighbours?
bug|web-usage|Screen reader reads every data point of the chart
feature|web-fleet|Save a filter of the fleet as a named view
bug|web-jobs|Reassigning a job leaves it on the first installer's list
chore|web-billing|Move tax calculation to the platform API
feature|web-exports|Choose the columns of an export
bug|web-usage|Printing the dashboard prints the navigation too
bug|web-members|Invite link works after the invite was withdrawn
feature|web-usage|Annotations for tariff changes on the chart
bug|web-fleet|Table header scrolls away on long lists
design|web-members|One pattern for every destructive action in settings
bug|web-billing|VAT number field rejects valid Irish numbers
feature|web-jobs|Attach photos of the finished installation
chore|web-usage|Delete the experiment that showed usage in trees
`,
  design: `
feature|dsn-colour|A warning colour that passes contrast on the dark surface
bug|dsn-forms|Select loses its focus ring inside a dialog
feature|dsn-data|A table that keeps its header while the page scrolls
chore|dsn-type|Move both apps to the new type scale
bug|dsn-overlays|Tooltip stays open after its button is disabled
feature|dsn-icons|Twelve icons for appliances
design|dsn-forms|One date field for web and mobile
bug|dsn-colour|Disabled text fails contrast on the tinted card
chore|dsn-docs|Write the usage notes for every form control
feature|dsn-overlays|A bottom sheet for phones
bug|dsn-data|Badge text clips at the largest system font size
feature|dsn-forms|A field for a meter serial number with a check digit
bug|dsn-icons|Bolt icon is a pixel off centre at 16 pixels
chore|dsn-colour|Name the chart colours by role, not by hue
design|dsn-data|An empty state pattern with one action
bug|dsn-forms|Number field accepts letters on Android keyboards
feature|dsn-type|Tabular figures for every number in a table
bug|dsn-overlays|Dialog scrolls the page behind it on iOS
chore|dsn-docs|Record a five-minute tour of the library for new joiners
feature|dsn-data|A progress ring for the monthly budget
bug|dsn-colour|Chart grid lines vanish in high-contrast mode
research|dsn-docs|Ask both teams which components they rebuilt themselves
feature|dsn-forms|Inline validation that waits until the field is left
bug|dsn-type|Line height collapses for text set in Thai
chore|dsn-icons|Remove the forty icons nothing uses
feature|dsn-overlays|A menu that becomes a sheet on small screens
bug|dsn-data|Skeleton rows shift the table's columns when data arrives
design|dsn-colour|A calmer danger colour for irreversible actions
bug|dsn-forms|Checkbox label is not part of the click target
feature|dsn-docs|A page that shows every component in dark mode
chore|dsn-forms|Delete the second button component from the web app
bug|dsn-overlays|Toast covers the bottom navigation on phones
feature|dsn-data|A list row with a leading avatar and a trailing action
bug|dsn-icons|Icons inherit the wrong colour inside a link
feature|dsn-type|A mono style for meter readings
chore|dsn-colour|Check every pairing of text and surface in both modes
bug|dsn-data|Table sort arrow points the wrong way in right-to-left
design|dsn-overlays|When to use a dialog and when a drawer, written down
bug|dsn-forms|Placeholder is read out as the value by one screen reader
feature|dsn-icons|An icon for each meter model
`,
}

/** The comment pool: real sentences a team writes, with `{who}` where a teammate is mentioned. */
export const COMMENTS: string[] = [
  'I can reproduce this on the test device in the lab. It happens every time on the second attempt.',
  'This is blocked until the firmware team confirms the payload format. I asked them on Monday.',
  '{who} can you take a look at the pull request when you have a moment? It is small.',
  'Moved this into the current cycle. It came up in three support tickets last week.',
  'I have a fix, but it changes the cache key, so everyone will refetch once after the update.',
  'Design is ready and linked in the description. Two open questions are at the bottom of the file.',
  'We agreed in planning to split this in two. The second half is its own issue now.',
  'Tested on the oldest phone we support. It is slow, but it works and nothing is cut off.',
  '{who} this overlaps with what you did for exports. Worth ten minutes together before I start?',
  'The numbers from last month say eleven percent of households hit this at least once.',
  'Reverted the first attempt. It fixed the crash and broke the retry, which is worse.',
  'I wrote down the steps to reproduce. The trick is to turn Bluetooth off before opening the app.',
  'Shipping behind a flag for the pilot households first. Full rollout a week later if it is quiet.',
  'Not a regression: this has been wrong since the launch build. It is just easier to see now.',
  'Estimate went from three points to five after I read the old code. There is no test for any of it.',
  '{who} do you remember why we rounded here? The comment in the code only says "do not change".',
  'Closing this in favour of the newer issue, which has better steps and a recording.',
  'Paired on this for an hour. The cause is in the platform, not the app. Moving it over.',
  'Copy is approved. The legal line stays as it is.',
  'This needs a migration. I would rather do it at the start of a cycle than at the end of one.',
  'Looks good on web. Mobile still needs the same change and a look from {who}.',
  'Added a screenshot of what installers see today. It is worse than the issue says.',
  'I would not call this urgent. Nobody loses data and there is a workaround.',
  'Raised the priority. A partner hit this in a demo.',
  'Half done. The easy cases are merged and the hard one needs a decision about time zones.',
  '{who} thank you for the careful review. All four comments are addressed.',
  'We tried this two years ago and removed it. The notes from then are linked in the description.',
  'Verified on staging with real meter data from the pilot homes.',
  'This will miss the cycle. I am out on Thursday and Friday.',
  'Good catch. I added a test so it cannot come back quietly.',
]

/** Replies, which are shorter. */
export const REPLIES: string[] = [
  'Yes, I can do that today.',
  'Agreed. I will update the estimate.',
  'Thanks, that explains it.',
  'I would wait for the firmware answer before we decide.',
  'Done. Have another look when you can.',
  'That matches what I saw in the logs.',
  'Fine by me.',
  'Let us talk about it at stand-up tomorrow.',
]
