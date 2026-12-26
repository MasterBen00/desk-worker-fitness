# Desk Break

Open **Daily stretch** for a three-move routine. Start or pause each 30-second move, progress at your own pace, and complete the final move to record the day. The animation follows your device's reduced-motion setting and each move has written directions.

**Hourly desk break** starts a repeating one-hour timer for posture changes and a distance-looking break. Keep the page open. Browser throttling or device sleep can delay the prompt. Stop the timer at any time. Use **Today’s steps** to add steps manually and set your own goal. Steps and stretch history follow the device's local dates and stay in this browser's storage. The streak counts completed stretch days.

**Browser notifications** are off until you select **Turn on notifications**. They work only while the page is open and send one notification per break, including after sleep. A meeting pause holds them back until it ends. Browsers that require a service worker for notifications, such as Chrome on Android, are reported as unsupported.

Gentle movement references include the [NHS flexibility guide](https://www.nhs.uk/live-well/exercise/flexibility-exercises/) and [NHS sitting exercises](https://www.nhs.uk/live-well/exercise/sitting-exercises/). The short distance-looking break draws on [AAO guidance](https://www.aao.org/eye-health/tips-prevention/what-is-eye-strain). The in-app prompt cadence is one hour.

## Run and deploy

From this directory with Node 22.12+ (Node 24 recommended), run `npm ci` and `npm run dev`. Run `npm test` for calendar and timer logic or `npm run build` followed by `npm run preview` for a production preview.

Run `npx wrangler login` to authenticate, then run `npm run deploy`. The [Workers Static Assets configuration](https://developers.cloudflare.com/workers/static-assets/) publishes only `dist/` under the configured Worker name. Change the name in `wrangler.jsonc` if it is already taken in your account.

## Licence

The code is open source under the [MIT licence](LICENSE).
