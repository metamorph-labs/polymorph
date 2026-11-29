---
"@polymorph/react-ui": patch
"@polymorph/native": patch
---

RelativeTime's `value` says, on every platform, how a timestamp and a date count: a timestamp
counts the time from now and rounds to the nearest unit ("in 5 days" for five days and four hours),
and a date alone counts calendar days in the reader's time zone ("in 6 days" for the date six days
away). An app that says how many days until a day passes the date. The web, SwiftUI and Compose
members are held to one table of values and phrases. Nothing changes in what they draw.
