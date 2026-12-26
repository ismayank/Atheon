# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

Run commands from the inner `Atheon` pnpm workspace (the directory containing the lockfile).

1. Restore missing dependencies with `pnpm install --frozen-lockfile`. Provision the API's local environment securely. Use an isolated development database provisioned with the existing schema; do not reset or migrate a shared database to test onboarding.

2. Start the API with `pnpm dev:api`. Expo Web development requests use `/api/v1` on the Expo port; Metro forwards them to `127.0.0.1:3000`, so no browser CORS change is needed. Leave `EXPO_PUBLIC_API_URL` unset to use the proxy, and restart Expo after changing its configuration. The Android emulator still uses `http://10.0.2.2:3000/api/v1`. For a physical device or deployed web app set `EXPO_PUBLIC_API_URL` to the reachable API URL **including** `/api/v1`; do not place API keys in Expo variables.

3. Run `pnpm dev:mobile` and open the Android development build. Choose **Create a new account** for a new email or **Sign in** for an existing account. Both flows verify an emailed OTP; there is no local password or test fixture. Real email delivery requires a configured backend sender.

### Onboarding acceptance check

A successful email request opens a separate six-digit verification screen. You can paste a code, request another, or change the email. During onboarding, search the timezone dropdown for a city or zone and select a result; Mumbai uses `Asia/Kolkata`. Leaving the timezone unset is supported.

With two authorized development accounts, save a goal, preferences, and edited daily targets as the first user. Reopen the app or sign in on another installation: the dashboard and editor should load the saved values. Check that a failed save leaves the editor open, a retry does not duplicate the goal, and signing into the second account does not display the first account's data. Sensors are optional. Google sign-in and syncing workout or meal history are outside this milestone.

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
