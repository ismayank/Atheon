# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

Run commands from the inner `Atheon` pnpm workspace (the directory containing the lockfile).

1. Restore missing dependencies with `pnpm install --frozen-lockfile`. Provision the API's local environment securely. Use an isolated development database provisioned with the existing schema; do not reset or migrate a shared database to test onboarding.

2. Start the API with `pnpm dev:api`. Expo Web development requests use `/api/v1` on the Expo port; Metro forwards them to `127.0.0.1:3000`, so no browser CORS change is needed. Leave `EXPO_PUBLIC_API_URL` unset to use the proxy, and restart Expo after changing its configuration. The Android emulator still uses `http://10.0.2.2:3000/api/v1`. For a physical device or deployed web app set `EXPO_PUBLIC_API_URL` to the reachable API URL **including** `/api/v1`; do not place API keys in Expo variables.

3. Run `pnpm dev:mobile` and open the Android development build. Choose **Create a new account** for a new email or **Sign in** for an existing account. Both flows verify an emailed OTP; there is no local password or test fixture. Real email delivery requires a configured backend sender.

### Theme and accessibility checks

Use `useTheme().palette` for paper/graphite day and night surfaces. Use Inter for prose, forms and navigation; use pixel lettering for short labels, journal totals and rewards. Reserve matte ochre for the active tab notch, recording and milestones. Keep progress tracks square and prominent panels stepped. Run `node --test test/theme-contrast.test.mjs` from `apps/mobile` after editing tokens.

The footer is Train, Food, Quick Add, Coach, Recover. Quick Add is a centered action, not a tab: dismissing the sheet must leave the current destination selected. Profile and its subnavigation are available from the header. Verify all five slots at narrow phone widths and confirm no footer tab is selected on Profile.

Night mode uses a black canvas and `#161616` panels. Keep header tools unframed and use an underline for section navigation rather than enclosing every link. The workout studio uses one sliding selector; reduced motion snaps it into place. In-app brand marks render as vectors with theme ink, independent of API or image-server availability.

Full-screen loading states show a pixel dumbbell lifting and lowering above its shadow. With Reduce Motion enabled, the weight stays still and the same status text remains visible. Loading never waits for a rep to finish.

Check both themes using keyboard navigation and large text. Enable the system’s Reduce Motion preference: progress updates and saved totals should still appear immediately, without sliding bars, button scaling, or a pulsing skeleton.

### Coach keyboard check

On a phone, open Coach chat, tap **Ask Coach...**, and type a draft. With the software keyboard open, the input and Send button should stay visible and the conversation should still scroll. Dismiss the keyboard without sending: the original layout and draft should be restored. Check both the mobile browser and the installed native build.

### Onboarding acceptance check

A fresh account has no logged meals, completed sets, Coach messages or earned rewards. Food search results and goal presets are choices, not personal history. Nutrition loads the signed-in user's meals from the API. Verify by logging one food, refreshing, then deleting and undoing the deletion. Switch to a second account on the same device and confirm its log is empty. Old unscoped device meal logs are not imported: their owner cannot be determined reliably.

After sign-in the app checks `GET /onboarding`. An incomplete account finishes profile setup (if needed), goal, preferences, and daily targets; a completed account skips setup. On the same device an unfinished account resumes its last goal/preferences/targets step. **Finish setup** sends one authenticated `PUT /onboarding`; a failed request keeps the form and its retry action available. Run `node --test test/onboarding.test.mjs` in `apps/mobile` for an isolated check without accounts or a running API.

A successful email request opens a separate six-digit verification screen. You can paste a code, request another, or change the email. During onboarding, search the timezone dropdown for a city or zone and select a result; Mumbai uses `Asia/Kolkata`. Leaving the timezone unset is supported.

With two authorized development accounts, save a goal, preferences, and edited daily targets as the first user. Reopen the app or sign in on another installation: the dashboard and editor should load the saved values. Check that a failed save leaves the editor open, a retry does not duplicate the goal, and signing into the second account does not display the first account's data. Sensors are optional.

### Google sign-in and linking

Google is optional. With no Google configuration, email signup, OTP login, session restore and onboarding still work. Use app-specific OAuth registrations for each environment. Only public client IDs belong in the mobile build; never copy server environment files, OAuth client secrets, signing keys or service-account JSON into the app.

- **All platforms:** set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in the mobile build environment to this app's **Web application** client ID. Configure the API separately to accept this audience in its `GOOGLE_CLIENT_IDS` allowlist. Use HTTPS for deployed API endpoints.
- **Web:** register the exact authorized JavaScript origin (scheme, host and port, including the Expo localhost origin during development). The button uses Google's hosted Identity Services library. A restrictive CSP must permit the [Google Identity Services script, frame, style and connect origins](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
- **Android:** register an Android OAuth client in the same project for the build's package (`com.atheon.mobile` by default) and signing certificate SHA-1. Debug, EAS release and Play App Signing may use different certificates. No Android client secret or ID goes in JS. Test on a device/emulator with Google Play Services.
- **iOS:** register an iOS OAuth client using the build's exact `ios.bundleIdentifier`. Set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` to its public client ID. `app.config.js` registers the reversed client ID as the native callback scheme. No Firebase configuration files are required.
- Restart Expo after changing public values, and **rebuild the native app** after changing native configuration. The native Google SDK is not included in Expo Go.

Both signup and login offer **Continue with Google**. A new account follows normal onboarding. A Google email matching an existing OTP account cannot sign in or merge by email alone. After the API returns `GOOGLE_LINK_REQUIRED`, verify the existing email by OTP, then explicitly choose **Link Google to this account** and select the matching Google account. Selecting **Continue to Atheon** instead leaves Google unlinked. Linking is also available later in Profile. A failed link leaves the OTP session intact. The app never stores or logs Google ID tokens; only Atheon's own session is persisted.

**Offline checks:** from `apps/mobile`, run `pnpm exec tsc --noEmit` and `node --test test/account-request.test.mjs test/session-access.test.mjs`. No Google account or credentials are needed. For an isolated integration test, use mocked credential callbacks and a test API: exercise fresh signup, returning login, `409 GOOGLE_LINK_REQUIRED` → OTP → skip/link, cancellation, mismatched-account rejection, and a relaunch with the saved Atheon session. Check that no link request occurs before explicit consent and no Google credential appears in route parameters or session storage.

### Connected UI acceptance flow

Use a test account: saves are real and shared across installations, not local demo logs. Device appearance and rewards are local. For a clean comparison, note existing totals on **Train → Home** first.

1. **Train → Workout:** add Bench press, long-press its set to enter 10 reps at 20 kg, then tap it to mark complete. Reopen the app: the same session and set should be active. Finish it, accept a next-session weight, and reopen Overload to verify the saved target. Start a new session and add Bench press; its initial weight should match. The weekly report should show one additional completed workout and 200 kg (or its equivalent in pounds). Draft sets must not appear in the weekly total or pep-talk input.
2. **Food:** search for a catalog food and log a serving. Add a manual food with known nutrient totals, edit it, and delete it. Compare the totals to the daily nutrition summary. Refresh or restart to verify the saved entry persists.
3. **Recover:** log 250 mL water, a sleep check-in, daily steps, and a body measurement. Compare daily and history views. Native sensors require permission and a compatible device/build; use manual input on web. A daily activity snapshot replaces the day rather than incrementing it.
4. **Coach:** send a prompt, continue the same conversation, then reopen it from history. Share the seven-day summary only if desired. Test voice recording and reply playback with device audio enabled. Inspect a parsed log before confirming; a preview alone should not change your fitness records.
5. **Me:** edit your profile, save, reopen, and confirm its values. Change targets and check the dashboard. **Export account records** downloads JSON on web or saves it in the folder selected on iOS/Android. Check the account ID and stored entries. Device-only data, credentials, and provider voice assets are excluded. Cancel **Clear device cache & sign out** to verify nothing changes; confirming clears the offline cache and signs out without erasing server records.
   - **Permanent account deletion** is separate and requires typing `DELETE` within ten minutes of signing in. An older session must sign out and sign back in via the usual OTP/Google flow. The API rejects deletion if a cloud voice exists or enrollment is pending. Remove voices using the voice controls first. Exported files and third-party health data are not erased. Test this only with `src/profile/avatar.sql.spec.ts` in the API: its database is created in memory, never from application credentials.
   - **Optional reminders** are off by default. On iOS/Android a switch requests notification permission and schedules one daily local reminder. Switches read OS schedules, not simulated settings. Delivery can be delayed or silenced by the OS. Rebuild the native app after enabling the notification plugin. Web has no background reminder controls. Signing out, switching accounts or deleting the account cancels the old schedules on that device. A disconnected device cannot receive a remote cancellation; its schedules are cleared when its app observes sign-out or an invalidated session.
6. **Failure and isolation:** stop the test API and open a data screen. Expect a recoverable error, not example data or a successful save. Restart the API and retry. Sign out and use a second test account; its dashboard, workouts, meals and conversations should not contain the first account's data.

**Catalog and coach UI checks:** In the plan or session exercise picker, apply two filters, close the filters, and confirm the count remains visible. Clear filters to return to the first matching page without losing the search. Opening **Directions** must not add an exercise; **Add** should return to the draft or session. Repeat with reduced motion enabled. In Coach, check the summary switch is off for a new reply. In Voice Log, skipping an unsaved preview must not show a saved confirmation.

**Coach continuity and voice privacy:** Open an older conversation, switch between text and voice, and restart the app. Both modes should restore that account’s selected thread. Only its selection is cached locally. In Analytics, enrollment requires consent to send the sample and weekly summary. Return after restart to delete the provider clone without re-recording or sharing another summary. A failed or unconfirmed deletion keeps the handle available for retry. If enrollment timed out and remains unconfirmed, contact support for provider reconciliation; do not clear the database row as a substitute for deleting the cloud asset. Voices created before account ownership was recorded require provider-side administrative reconciliation.

**Health sync:** open Sensors & access in a rebuilt iOS or Android development build. Android needs Health Connect with readable records (minimum app SDK 26); iOS needs Apple Health. Connecting or choosing **Sync today’s readings** saves measured activity and sleep; no readings are invented when permission or data is missing. Manual step adjustments start from the saved total. Microphone capture requires the in-app microphone switch as well as platform permission.

Meals and wellness follow the account timezone (UTC if unset). Adding, subtracting and resetting hydration change the server log for that day only. Use **Save water goal** to persist a goal change. Imperial readouts convert stored metric measurements, including water in US fluid ounces. Run `node --test test/health-log.test.mjs test/wellness-day.test.mjs test/onboarding.test.mjs` for offline checks.

The initial setup profile asks for centimetres and kilograms before you choose units. After selecting Imperial, Profile displays and accepts inches and pounds; API storage remains metric. Nutrition labels and macro targets use grams and kcal in both systems, while step counts and sleep times are unit-system independent.

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
