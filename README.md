# Campus Makers _ CSC3100

### Roles
* **Scrum Master:** Sai Deekshitha
* **Product Manager:** Celeste
* **Lead Engineer:** Jarek
* **Tester:** Hunter


### TE6 : SEQUENCE DIAGRAM
https://github.com/CampusMakers/CampusMakers/blob/main/SRD/TE6-SequenceDiagrams.pdf


## Testing — TE 7

From the repository root, install dependencies with `npm ci` and `npm ci --prefix frontend`. Run `npm test` for the current service and component tests, or `npm run test:tdd` for Explore's event-status component tests. Verified locally using Node.js v26.9.0; these tests require no credentials or external services.

### TDD: distinguish Explore event states

Requirement: show Upcoming, In Progress, and Completed on Explore event cards. Tests rendering the actual card were written first: three failed because the labels were missing, while the ordinary-post case passed. The smallest fix displayed the existing event-status helper's result (all four passed). Refactoring extracted a shared badge for cards and event details, added distinct colors and automatic refresh; all 17 tests and the frontend build passed.

See [the full TDD workflow and failing-test example](SRD/TESTING.md#part-i-test-driven-development-tdd), with linked Red, Green, and Refactor output. These component checks do not replace complete user-story UI tests.

## Reviews, saved items, and discounts

Run `npm run db:migrate:reviews` before using this version with an existing database. This additive migration introduces review rounds, rejection feedback, distinct administrator votes, saved posts, and sale prices. It uses the database configured in `.dev.vars`. New databases get the same changes from `npm run db:migrate`.

Pending content requires two distinct admin approvals (a majority of three). Each rejection requires a category and explanation. Owners can request reevaluation after the first rejection; a second rejection blocks further submission, including through edits. Edits start a fresh approval round. Event posts are reviewed together with their associated event; standalone events appear separately in the admin queue. Admin announcements can be published and pinned directly.

Sellers can set an optional sale price below the regular price. Public cards show the original price and discount, and new orders use the sale price. Existing orders retain the price recorded when ordered. Sellers can cancel active orders from Profile → Seller → Orders; cancellation restores inventory.

## iPhone simulator

On a Mac with Xcode and an installed iOS simulator runtime, run `npm run simulator`. The command starts the local app if needed, boots an available iPhone, and opens `http://localhost:8787` in simulator Safari. This is the web app running in an iPhone browser. Set `SIMULATOR_DEVICE` to a simulator UDID to select a device, or `SIMULATOR_URL` to use another running app URL. Stop a server started by the launcher with Ctrl+C.

## Android emulator and phone sizing

Run `npm run simulator:android` to boot an installed Android virtual phone and open the same app in its browser. Android Studio, Android Emulator, Platform-Tools, and a phone created in **Device Manager** are required. The launcher detects the standard SDK location; set `ANDROID_HOME` for a custom SDK path. See the [Android emulator documentation](https://developer.android.com/studio/run/emulator-commandline).

- `npm run simulator:android -- --list` lists installed virtual phones.
- `ANDROID_AVD=Pixel_10 npm run simulator:android` selects a particular phone.
- `npm run simulator:ios` runs the existing iPhone launcher (`npm run simulator` still works).
- `SIMULATOR_URL` can point either launcher at an already running environment.

Android forwards its localhost port to your computer using `adb reverse`, preserving the local app's authentication origin. Both launchers can share the server at `http://localhost:8787`. Keep whichever command started the server running; Ctrl+C stops that server while leaving the emulator open.

The shared layout uses the available phone width (up to a 480 CSS-pixel reading width), dynamic viewport height, and safe-area insets for notches and home indicators. Check 320, 360, 390, 430, and 480 CSS-pixel widths, landscape rotation, and forms with the keyboard open on both platforms. Verify navigation, scrolling, dialogs, login, and checkout before release.

These commands test the web app in Android and iOS browsers. They do not create Android APK/AAB or iOS IPA packages, store signing, or store deployment pipelines. Native app-store distribution needs a separate packaging integration.
