#!/bin/sh
# Writes each emitted screen of the app from its spec in `Screens/`, with the
# repository's emitter. Run it from anywhere after changing a spec; `--check`
# writes nothing and fails when a committed screen differs from what its spec
# emits. The hand-written screens (Explore, a stay, the itinerary, the
# assistant) have no spec: README.md says what the emitter could not express.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../../../.." && pwd)
out="$here/app/src/main/kotlin/dev/polymorph/examples/outbound"
cd "$root"
status=0
for pair in \
    sign-in:SignInScreen sign-in-code:SignInCodeScreen settings:SettingsScreen \
    trips:TripsScreen budget:BudgetScreen \
    book-dates:BookDatesScreen book-room:BookRoomScreen book-details:BookDetailsScreen; do
    spec="$here/Screens/${pair%%:*}.json"
    file="$out/${pair##*:}.kt"
    if [ "${1:-}" = "--check" ]; then
        fresh=$(mktemp -d)/${pair##*:}.kt
        mkdir -p "$(dirname "$fresh")/kotlin/dev/polymorph/examples/outbound"
        fresh="$(dirname "$fresh")/kotlin/dev/polymorph/examples/outbound/${pair##*:}.kt"
        node packages/spec/bin/emit.js "$spec" "$fresh" >/dev/null
        if ! cmp -s "$fresh" "$file"; then
            echo "stale: $file" >&2
            status=1
        fi
    else
        node packages/spec/bin/emit.js "$spec" "$file"
    fi
done
exit $status
