# ATEHON — AI-Powered Personal Fitness & Lifestyle Companion

**Project:** AI-Powered Personal Fitness & Lifestyle Companion  
**Hackathon:** Build with Sarvam AI  
**Track:** Hit the Gym — Resolution 02  
**Stack:** Expo (React Native + Web) · NestJS · PostgreSQL (Supabase) · Prisma 7 · Sarvam AI

> **Track everything. Understand your progress. Improve continuously.**

---

## Try the live demo

| Platform | Link | How to use it |
| --- | --- | --- |
| Demo video | [Watch the Atheon demo](https://drive.google.com/file/d/1rABV1K2pTnXMREY5mXiIew63j0ofgOLc/view?usp=sharing) | Product walkthrough and feature demonstration. |
| Web (desktop, Android, or iPhone) | [Open the web app](https://atheon-web.vercel.app/) | Open in your browser. On iPhone, use Safari; no iOS installation is needed. |
| Android APK | [Download the Android preview from Expo](https://expo.dev/accounts/ary1905/projects/mobile/builds/8eae0334-36f7-4835-8fd2-3f96ffd3906e) | Open the build page on your Android phone, download the APK, and tap it to install. This is a standalone app: no Expo Go, USB connection, or Play Store account is needed. |

**First visit:** Sign in with Google or create an account with email and verify the one-time code. Finish profile setup, then open **Coach** and ask “What should I focus on today?” Both clients use the same live backend, so use demo data rather than sensitive health information. Native health integrations are not available in the browser.

## Screenshots

### Onboarding, Theme & Navigation

| Login Page | Loading Screen | Home (Day — Default) | Home (Night Mode) |
| :---: | :---: | :---: | :---: |
| ![Login Page](AtheonSS/LoginPage.png) | ![Loading Page](AtheonSS/LoadingPage.png) | ![Home Day Mode](AtheonSS/Homepage.png) | ![Home Night Mode](AtheonSS/DarkMode.png) |

### Coaching, Quick Actions & Multilingual Support

| Quick Add Menu (`+`) | AI Coach Chat | 11 Indian Languages | Profile & Settings |
| :---: | :---: | :---: | :---: |
| ![Quick Add Menu](AtheonSS/QuickMenu.png) | ![AI Coach](AtheonSS/Coach.png) | ![Multilingual Support](AtheonSS/Multilanguage%20support.png) | ![Profile](AtheonSS/Profile.png) |

### Workouts, Nutrition, Recovery & Hydration

| Workout Analytics | Voice Meal Logging | Meal Analytics | Sleep & Recovery | Hydration Check |
| :---: | :---: | :---: | :---: | :---: |
| ![Analytics](AtheonSS/Analytics.png) | ![Log Meal](AtheonSS/LogMeal.png) | ![Meal Analytics](AtheonSS/MealAnalytics.png) | ![Recover Page](AtheonSS/Recoverpage.png) | ![Hydration Check](AtheonSS/hydrationCheck.png) |

---

## What's Built — Architecture & Flow

```mermaid
flowchart LR
    Client["Mobile & Web App\n(Expo Router · React Native · Reanimated)"]
    API["NestJS REST API\n(JWT Auth · DTO Validation · Throttler)"]
    DB[("PostgreSQL (Supabase)\nPrisma 7")]
    Mail["Gmail SMTP\n(OTP Verification)"]
    Google["Google OAuth\n(ID Token Verifier)"]
    Sarvam["Sarvam AI Gateway\n(API Key Server-Side Only)"]

    Client -- "HTTPS / Bearer JWT" --> API
    API --> DB
    API --> Mail
    API --> Google
    API --> Sarvam
```

### Monorepo Layout

- **`Atheon/apps/mobile`** — Cross-platform iOS, Android, and Web client built with Expo Router, React Native, Reanimated, `expo-audio`, `expo-image-picker`, `expo-blur`, `react-native-svg`, and 11-language static i18n JSON bundles (`Noto Sans` scripts).
- **`Atheon/apps/api`** — NestJS backend with strict `ValidationPipe` DTOs, JWT access/refresh sessions, rate limiting (`@nestjs/throttler`), Swagger docs, and modular domains:
  - `auth` — Email OTP (`SIGNUP` / `LOGIN`) via Gmail SMTP with a 60s resend cooldown. Email login returns `404` for an unregistered address so the UI can direct the user to Create Account; this reveals whether an address is registered. Google Sign-In uses `POST /api/v1/auth/google` and `/google/link`.
  - `profile` & `onboarding` — User profile (`displayName`, `dateOfBirth`, `heightCm`, `gender`, `activityLevel`), targets, and first-time `/setup-profile` flow asking for **name, age, and weight** whenever missing.
  - `training`, `nutrition`, `wellness`, `reports` — Workouts, meals, daily steps, hydration, recovery check-ins, body metrics (weight history), and weekly summaries.
  - `ai` — Server-side gateway for all Sarvam AI endpoints (keeps `SARVAM_API_KEY` off the client).

---

## Design System

ATEHON uses an original **Retro 8-Bit Arcade** design system with **Day (light) as the default theme** and an instant Night toggle:

- **Palette & Surfaces**
  - **Day (default):** Sky background `#EAF6FF`, white cards `#FFFFFF`, crisp dark borders `#111827`, hard offset shadows (`4px`), pixel clouds, and a pixel ground strip.
  - **Night:** Deep navy sky `#0B1030`, elevated indigo cards `#141B44`, dark ink borders `#050814`.
  - **Arcade accents:** Yellow `#FFD12E`, Red `#E52521`, Green `#35C759`, Blue `#2E9BFF` (always paired with high-contrast text).
- **Chunky Tactile UI**
  - `3px` dark borders, hard `4px` shadows, press-down micro-interaction (`translateX/Y`), pixelated 24-block readiness ring, pixelated progress bars, and a sliding Reanimated tab bar.
  - Consistent retro sub-navigation icon tiles across **Train**, **Food**, **Coach**, **Recover**, and **Me**.
  - Unified retro status-bar header with square avatar (`→ /profile`), one-line greeting, yellow streak chip, language globe, search, and theme toggle.
  - First-time **Player Setup** (`/setup-profile`) and **Login / OTP** pages share the exact same chunky retro styling, including a full-width retro **Continue with Google** button with the 4-color Google SVG icon.
- **Original 8-Bit Icons & Typography**
  - Custom `16×16` SVG `PixelIcon` set (sneaker, droplet, moon, egg, flame, bolt, dumbbell, battery, diamond, flag).
  - Pixel font (`PressStart2P`) reserved strictly for short English labels/chips; `Inter` / `Newsreader` for readable body & display text; **Noto Sans** families for Indian scripts.
- **11-Language Localization**
  - Instant, zero-credit app-wide switching across **English, Hindi (`hi`), Tamil (`ta`), Telugu (`te`), Kannada (`kn`), Bengali (`bn`), Marathi (`mr`), Gujarati (`gu`), Malayalam (`ml`), Punjabi (`pa`), and Odia (`od`)** via committed static translation files.
- **Accessibility & Motion**
  - Respects OS `Reduce Motion`, supports tactile haptics on phones, and keeps placeholder hints intentionally light for clear form readability.

---

## Sarvam AI Models & How They Power ATEHON

All Sarvam API calls are proxied through `/api/v1/ai/*` on the NestJS API (protected by JWT auth and rate limiting).

| Sarvam Product / Model | Backend Endpoint | How It Helps the User |
| :--- | :--- | :--- |
| **`sarvam-105b-conversations`** (LLM) | `POST /ai/chat`<br>`POST /ai/parse-meal`<br>`POST /ai/parse-workout`<br>`POST /ai/todays-call` | Powers the conversational **AI Coach**, parses natural-language meal & workout transcripts into structured JSON (kcal/macros or sets/reps/weight), and explains *Today's Call* with short **Train / Eat / Drink** actions grounded strictly in supplied data (using `"you"`, never inventing missing metrics). |
| **`saaras:v4`** (Speech-to-Text) | `POST /ai/speech-to-text` | Transcribes voice notes in 11 Indian languages and code-mixed speech (e.g., Hinglish) so users can log meals and talk to the coach hands-free. |
| **`bulbul:v3`** (Text-to-Speech) | `POST /ai/text-to-speech` | Reads Coach replies and *Today's Call* aloud in the user's chosen Indian language, with client-side audio caching and stop/replay controls. |
| **`sarvam-prism`** (Decisions API) | `POST /ai/todays-call` | Evaluates user feeling (`Fresh` / `Okay` / `Sore` / `Pain`), sleep, recent training, steps, water, and protein to return **`Go hard` / `Keep it light` / `Rest`** with probabilities and confidence. **`Pain` is hard-overridden to `Rest` in code** with safety advice. |
| **`mayura:v1` / `sarvam-translate:v1`** (Translation) | `POST /ai/translate` | Translates dynamic text across all 11 supported Indian languages and generated the static UI locale files once so switching languages costs zero credits. |
| **`dictate-v1`** (Dictate) | `POST /ai/dictate-workout` | Single-step audio → transcript + structured strength sets (`exercise`, `reps`, `weightKg`) for hands-free gym logging. |
| **`gemma4`** (Vision) | `POST /ai/analyze-meal-photo` | Estimates editable meal items and macros from food photos before logging. |
| **`sarvam-vision-v1`** (Document AI) | `POST /ai/parse-plan-pdf` | Parses uploaded gym or diet plan PDFs into structured markdown. |
| **Voice Library (Voice Cloning)** | `POST /ai/voice-clone/peptalk`<br>`GET /ai/voice-clone`<br>`DELETE /ai/voice-clone/:voiceId` | The authenticated API stores an account-owned deletion handle, not samples or generated audio. Analytics restores that handle after restart. Newly enrolled voices are removed if synthesis fails; an unconfirmed deletion remains available to retry. The standalone dev server cannot manage voices. |

---

## Hosted deployment

For the hosted demo, Vercel serves the web app and the [NestJS API](https://atheon-api.vercel.app/api/v1) as separate projects. The API connects to PostgreSQL on Supabase. The Android APK is distributed through EAS, not Vercel.

To deploy another client against this API, set `EXPO_PUBLIC_API_URL=https://atheon-api.vercel.app/api/v1` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in the web project's Vercel **Production** environment or the mobile project's EAS **Preview** environment **before building**. These values are public. Keep database credentials, signing secrets, SMTP credentials, and the Sarvam API key on the API server only.

For Google sign-in, authorize the deployed web origin on the Google **web** client. Register the Android package `com.atheon.mobile` with the **EAS signing certificate's SHA-1** on a separate Android OAuth client in the same Google Cloud project; a registration for the local debug certificate alone does not cover the distributed APK.

## Local Development Quick Start

### 1. Start the NestJS API (`http://localhost:3000`)

```bash
cd Atheon/apps/api
# Configure .env with DATABASE_URL, DIRECT_URL, JWT_ACCESS_SECRET, AUTH_OTP_SECRET,
# SARVAM_API_KEY, SMTP_*, AUTH_EMAIL_FROM, and optionally GOOGLE_CLIENT_IDS
pnpm install
npx nest build
node dist/main.js
```

### 2. Start the Expo App (`http://localhost:8081`)

```bash
cd Atheon/apps/mobile
# Optional: create .env with EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (and EXPO_PUBLIC_API_URL if not localhost)
pnpm install
npx expo start --web --localhost --port 8081
```

> **Note:** On first sign-up (or if name, age, or weight is missing), users are routed to `/setup-profile` to save their details to PostgreSQL via `PUT /api/v1/profile` and `POST /api/v1/body-metrics`.

---

# Full Product, Architecture & Development Plan

---

# 1. Product Overview

## 1.1 Vision

ATEHON is an AI-powered personal fitness application that brings together workout management, nutrition tracking, physical activity, recovery and personalized fitness coaching into one platform.

Instead of using separate applications to track workouts, food intake, steps, hydration and sleep, users can manage their entire fitness journey through a unified application.

The application will use Sarvam AI products to enable intelligent fitness assistance, multilingual voice interactions, automated data entry and personalized recommendations.

**Core proposition: Track everything. Understand your progress. Improve continuously.**

## 1.2 Problem Statement

People interested in fitness typically use multiple applications for different purposes:

- Workout tracking and exercise management.
- Calorie and nutrition tracking.
- Step and activity monitoring.
- Sleep and recovery tracking.
- Fitness goals and progress monitoring.

These applications often operate independently, requiring users to manually maintain information and interpret their own progress.

Additionally, most fitness applications rely heavily on manual input, making consistent tracking inconvenient.

ATEHON aims to solve this by providing:

1. A unified fitness tracking platform.
2. AI-assisted workout and nutrition management.
3. Voice-based logging to minimize manual input.
4. Personalized recommendations based on actual user data.
5. A conversational AI fitness coach.

## 1.3 Target Audience

- Beginners starting their fitness journey.
- Regular gym-goers.
- Individuals focused on muscle gain or fat loss.
- People tracking nutrition and daily activity.
- Fitness enthusiasts looking for a centralized health and fitness dashboard.

---

# 2. Product Modules and Functional Requirements

The application will consist of eight major modules.

## Module 1: User Profile & Fitness Onboarding

Collect information required to personalize the application.

**User information:**
- Name, age and gender (optional where appropriate).
- Height and current weight.
- Fitness experience.
- Fitness objective: Bulking, Cutting or Maintenance.
- Dietary preferences.
- Food allergies and restrictions.
- Available workout equipment.
- Preferred workout schedule.

**System functionality:**
- Calculate an initial calorie target.
- Establish protein, carbohydrate and fat targets.
- Configure daily activity goals.
- Generate an initial workout plan.
- Allow users to modify their goals.

Targets should be configurable and treated as estimates rather than medical prescriptions.

## Module 2: Workout Management

A comprehensive workout tracking system.

**A. Exercise Library**
- Exercise name and description.
- Target muscle groups.
- Equipment required.
- Exercise instructions.
- Demonstration images/videos.
- Exercise alternatives.

**B. Workout Plans**
- Push/Pull/Legs.
- Upper/Lower.
- Bro Split.
- Full Body.
- Custom workout routines.

**C. Workout Session Tracking**
- Start and finish workout sessions.
- Add exercises dynamically.
- Record sets, reps and weights.
- Track workout duration.
- Rest timers.
- Warm-up and working sets.
- Edit or remove exercises.

**D. Workout Analytics**
- Total volume lifted.
- Exercise-wise progression.
- Personal records.
- Weekly training frequency.
- Muscle-group training distribution.
- Historical workout comparisons.

**E. Progressive Overload**

Compare current exercise performance with previous sessions and provide suggestions for gradual progression.

Example:

Previous session: Bench Press — 50 kg × 10 reps.

Current session: Bench Press — 50 kg × 12 reps.

Recommendation: Consider a small weight increase in the next session if technique and effort remain appropriate.

## Module 3: Nutrition & Food Management

A complete daily food and nutrition tracking system.

**A. Food Logging**

Support four input methods:

- Manual food search.
- Voice-based food logging.
- Image-based meal logging.
- Custom food and recipe creation.

**B. Nutrition Information**

Track:
- Calories.
- Protein.
- Carbohydrates.
- Fats.
- Fiber.
- Other nutrients where data is available.

**C. Meal Categories**
- Breakfast.
- Lunch.
- Evening snacks.
- Dinner.
- Pre-workout.
- Post-workout.

**D. Indian Food Database**

Prioritize commonly consumed Indian foods:

- Roti and paratha.
- Rice.
- Dal.
- Rajma and chole.
- Paneer.
- Idli and dosa.
- Poha and upma.
- Chicken and eggs.
- Common snacks and homemade meals.

**E. Nutrition Analytics**
- Daily calorie consumption.
- Macro distribution.
- Remaining calorie budget.
- Protein target completion.
- Weekly nutrition trends.

**F. Meal Recommendations**

Generate meal suggestions based on:
- Remaining calorie requirements.
- Protein requirements.
- Dietary preferences.
- Available ingredients.
- User-defined budget.

Image-based estimates must allow portion and ingredient corrections before logging.

## Module 4: Activity & Step Tracking

Track physical activity independently of gym workouts.

**Metrics:**
- Daily step count.
- Walking distance.
- Active calories.
- Activity duration.
- Daily movement goals.
- Sedentary periods, where available.

**Integrations:**
- Android Health Connect.
- Apple HealthKit.

The application will retrieve activity data with explicit user permission.

Manual/demo data entry will also be available for development and demonstration purposes.

## Module 5: Sleep & Recovery

Monitor recovery-related information.

**Metrics:**
- Sleep duration.
- Sleep schedule.
- Resting heart rate.
- Heart-rate variability, where supported.
- Subjective fatigue.
- Muscle soreness.

**Functionalities:**
- Sleep history.
- Recovery trends.
- Daily wellness check-in.
- Workout adjustment suggestions.

Recovery recommendations will be informational and will not attempt to diagnose medical conditions.

## Module 6: Hydration & Habit Tracking

Track everyday fitness habits.

**Functionalities:**
- Daily water intake.
- Custom hydration targets.
- Optional daily water, workout and bedtime reminders scheduled on iOS and Android with permission. Web does not schedule background reminders.
- Workout consistency.
- Sleep consistency.
- Daily goal completion.
- Habit streaks.

## Module 7: Progress & Analytics

Provide a centralized view of fitness progress.

**Metrics:**
- Body weight.
- Body measurements.
- Progress photographs.
- Strength progression.
- Workout frequency.
- Calorie and macro consistency.
- Step-count trends.

**Visualizations:**
- Weekly and monthly charts.
- Weight trends.
- Exercise progression graphs.
- Nutrition adherence.
- Activity history.

## Module 8: ATEHON AI Coach

This will be the central intelligence layer and the primary differentiator.

The AI Coach will have access to the user's structured fitness information.

**Capabilities:**

1. Answer questions about workout history.
2. Retrieve daily nutrition information.
3. Recommend meals based on remaining macros.
4. Suggest workout adjustments.
5. Interpret natural-language workout logs.
6. Interpret natural-language food logs.
7. Explain fitness progress.
8. Generate weekly fitness summaries.
9. Provide personalized fitness recommendations.
10. Support multilingual voice interaction.

**Example interactions:**

- "How much protein have I consumed today?"
- "How much did I bench press last week?"
- "I have 30 minutes today. Suggest a workout."
- "I have 500 calories remaining. What should I eat?"
- "I haven't completed my step goal. How many more steps do I need?"
- "Analyze my fitness progress this week."

The AI must retrieve actual application data before answering questions about personal progress.

---

# 3. Sarvam AI Integration Strategy

Sarvam AI will be integrated throughout the application rather than being restricted to a standalone chatbot.

## 3.1 Sarvam 105B — Primary Reasoning Engine

**Purpose:** Conversational intelligence and tool execution.

Responsibilities:
- Interpret user requests.
- Understand fitness-related context.
- Extract structured workout and nutrition information.
- Generate personalized recommendations.
- Invoke backend tools.
- Generate weekly summaries.

Example:

User: "I had two rotis, one bowl of dal and 150 grams of paneer."

The model extracts the food items and quantities, requests nutritional estimates from the backend and presents the result for user confirmation.

## 3.2 Saaras — Speech-to-Text

**Purpose:** Voice-based interaction.

Use cases:
- Voice-based workout logging.
- Food logging.
- Natural-language fitness queries.
- Hindi and other supported Indian-language input.
- Speech translation where required.

Example:

"Bench press, 50 kilos, 12 reps. Second set, 50 kilos, 10 reps."

The transcribed input is converted into structured workout information.

## 3.3 Dictate — Intelligent Dictation

**Purpose:** Clean and structured voice input.

Use cases:
- Converting spoken workout descriptions into readable text.
- Food journal dictation.
- Longer fitness notes.
- Voice-based daily check-ins.

Saaras and Dictate should be evaluated for overlapping functionality rather than unnecessarily processing every recording through both.

## 3.4 Bulbul — Text-to-Speech

**Purpose:** Generate spoken responses.

Use cases:
- Spoken AI Coach responses.
- Workout guidance.
- Daily fitness summaries.
- Voice-based nutrition suggestions.
- Multilingual assistant responses.

## 3.5 Mayura / Sarvam Translate

**Purpose:** Multilingual application experience.

Use cases:
- Translate fitness instructions.
- Translate AI Coach responses.
- Support multilingual interactions.
- Localize food and exercise descriptions.

Initial language support: English and Hindi, with additional languages depending on API support and implementation time.

## 3.6 Sarvam Prism — Structured Decision API

**Purpose:** Structured classification, choice and scoring.

Potential applications:
- Food categorization.
- Exercise categorization.
- Choosing between predefined workout alternatives.
- Evaluating structured recommendation options against user preferences.

Use Prism only for tasks where its structured decision capabilities provide value.

## 3.7 Voice Agents

**Purpose:** Dedicated conversational fitness assistant.

Potential functionality:
- Daily fitness check-ins.
- Workout discussions.
- Nutrition conversations.
- Spoken progress summaries.

## 3.8 Cowork

**Purpose:** Automated fitness workflows.

Potential weekly workflow:
1. Retrieve weekly workout history.
2. Analyze nutrition consistency.
3. Retrieve activity trends.
4. Identify missed goals.
5. Prepare next week's workout schedule.
6. Suggest a meal plan.
7. Present recommendations for user approval.

## 3.9 Document AI

**Purpose:** Import existing fitness information.

Use cases:
- Parse trainer-provided workout plans.
- Extract information from diet plans.
- Import nutrition documents.
- Extract information from fitness assessment reports.

## 3.10 Token Factory

**Purpose:** Access alternative models for specialized tasks.

Potential uses:
- Text classification.
- Structured extraction.
- Summarization.
- Background analytical tasks.

The primary reasoning engine will remain Sarvam 105B, while alternative models can be evaluated based on quality, latency and cost.

---

# 4. System Architecture

## 4.1 High-Level Architecture

The application will follow a modular client-server architecture.

**Layer 1: Client Application**

React Native + Expo

Responsibilities:
- User interface.
- Authentication screens.
- Workout management.
- Nutrition logging.
- Activity dashboard.
- Voice and camera input.
- Health data permissions.
- AI Coach interface.

**Layer 2: Backend Application**

Node.js + NestJS

Responsibilities:
- Authentication and authorization.
- User and profile management.
- Workout business logic.
- Nutrition calculations.
- Activity data management.
- Analytics.
- Sarvam API orchestration.
- Integration with external services.

**Layer 3: AI Orchestration Layer**

Sarvam AI APIs

Responsibilities:
- LLM reasoning.
- Tool calling.
- Speech recognition.
- Speech synthesis.
- Translation.
- Structured extraction.
- Automated workflows.

**Layer 4: Database**

PostgreSQL

Responsibilities:
- Persistent user information.
- Workout history.
- Food journals.
- Nutrition records.
- Activity metrics.
- Recovery information.
- Goals and preferences.
- AI interaction metadata.

**Layer 5: External Integrations**

- Android Health Connect.
- Apple HealthKit.
- Food and nutrition databases.
- Cloud object storage.
- Notification services.

## 4.2 Architecture Flow

User Input → React Native Application → NestJS Backend → AI Orchestration → Sarvam APIs → Backend Business Logic → PostgreSQL → Application Response.

Important: The LLM should never directly access the database or execute arbitrary queries. It should invoke explicitly defined backend tools with validated parameters.

## 4.3 Recommended Technology Stack

| Component | Technology |
|---|---|
| Mobile frontend | React Native + Expo |
| Language | TypeScript |
| Backend | Node.js + NestJS |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT / managed authentication |
| AI | Sarvam APIs |
| State management | Zustand or Redux Toolkit |
| API communication | REST |
| Charts | React Native chart library |
| Health integration | Health Connect / HealthKit |
| File storage | Cloud object storage |
| Notifications | Expo Notifications / FCM |
| Version control | Git |

---

# 5. Backend Module Structure

Organize the backend into independent modules.

```text
src/
├── auth/
├── users/
├── profiles/
├── fitness-goals/
├── exercises/
├── workouts/
├── nutrition/
├── food/
├── activity/
├── recovery/
├── hydration/
├── analytics/
├── ai-coach/
│   ├── sarvam-client/
│   ├── conversation/
│   ├── tools/
│   ├── speech/
│   └── recommendations/
├── integrations/
│   ├── health-connect/
│   ├── healthkit/
│   └── food-database/
├── notifications/
└── common/
```

## 5.1 Core Database Entities

| Entity | Description |
|---|---|
| Users | User accounts |
| UserProfiles | Personal and fitness information |
| FitnessGoals | User targets |
| Exercises | Exercise library |
| WorkoutPlans | Workout routines |
| WorkoutSessions | Individual workout sessions |
| WorkoutExercises | Exercises performed |
| WorkoutSets | Sets, reps and weights |
| FoodItems | Nutritional food database |
| Meals | Daily meal records |
| MealItems | Individual meal entries |
| NutritionTargets | Daily nutritional goals |
| DailyActivity | Step and activity records |
| SleepRecords | Sleep information |
| BodyMeasurements | Physical measurements |
| HydrationLogs | Water consumption |
| AIConversations | Coach conversation history |

Include timestamps, data provenance and source information for health metrics.

---

# 6. AI Agent and Tool-Calling Architecture

The AI Coach will interact with the application through controlled backend tools.

Initial tool definitions:

| Tool | Responsibility |
|---|---|
| get_user_profile | Retrieve user information |
| get_daily_summary | Retrieve daily fitness summary |
| get_workout_history | Retrieve previous sessions |
| log_workout | Record workout information |
| get_nutrition_summary | Retrieve daily nutrition |
| log_food | Record a meal |
| search_food | Search nutritional database |
| get_daily_activity | Retrieve step and activity information |
| get_fitness_goals | Retrieve user targets |
| update_fitness_goals | Update goals with confirmation |
| generate_workout_plan | Generate a proposed workout |
| generate_meal_plan | Generate a proposed meal plan |
| get_progress_analytics | Retrieve historical progress |

**Tool execution workflow:**

1. User submits a natural-language request.
2. Backend identifies the appropriate AI workflow.
3. Sarvam 105B interprets the request.
4. The model selects an available tool.
5. Backend validates the parameters.
6. Backend retrieves or updates application data.
7. Results are returned to the model.
8. The model generates a natural-language response.
9. Bulbul optionally converts the response into speech.

Any consequential action, such as modifying goals or saving uncertain food estimates, should require appropriate user confirmation.

---

# 7. Proposed API Structure

Initial REST API endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Register user |
| POST | /auth/login | Authenticate |
| GET | /profile | Retrieve profile |
| PUT | /profile | Update profile |
| GET | /dashboard | Retrieve daily summary |
| GET | /exercises | List exercises |
| POST | /workouts | Create workout session |
| POST | /workouts/:id/sets | Log workout sets |
| GET | /workouts/history | Retrieve workout history |
| POST | /meals | Log meal |
| GET | /nutrition/daily | Retrieve nutrition summary |
| GET | /food/search | Search foods |
| POST | /activity/sync | Synchronize activity |
| GET | /activity/daily | Retrieve daily activity |
| POST | /hydration | Log water |
| GET | /analytics/weekly | Weekly analytics |
| POST | /ai/chat | AI Coach interaction |
| POST | /ai/speech-to-text | Speech transcription |
| POST | /ai/text-to-speech | Generate spoken response |

All user-specific endpoints must enforce authentication and ownership checks.

---

# 8. Development Roadmap

Development should be divided into four phases.

## Phase 1 — Foundation

**Objective:** Establish the core application.

Tasks:
- Set up React Native project.
- Set up NestJS backend.
- Configure PostgreSQL.
- Implement authentication.
- Build onboarding.
- Implement user profiles and fitness goals.
- Establish application navigation.
- Create initial database schema.

**Deliverable:** A working application foundation with user onboarding.

## Phase 2 — Core Fitness Functionality

**Objective:** Implement the actual fitness tracker.

Tasks:
- Exercise library.
- Workout plan management.
- Workout session tracking.
- Set, rep and weight logging.
- Workout history.
- Food database.
- Meal logging.
- Nutrition calculations.
- Daily dashboard.
- Hydration tracking.

**Deliverable:** Functional workout and nutrition tracking.

## Phase 3 — Sarvam AI Integration

**Objective:** Introduce intelligent interactions.

Tasks:
- Integrate Sarvam 105B.
- Implement AI Coach.
- Develop backend tool-calling framework.
- Integrate Saaras / Dictate.
- Implement voice-based workout logging.
- Implement voice-based food logging.
- Integrate Bulbul.
- Implement multilingual support.
- Add AI-generated recommendations.

**Deliverable:** Working conversational fitness assistant with voice interactions.

## Phase 4 — Activity, Analytics & Polish

**Objective:** Complete the core user experience.

Tasks:
- Health Connect integration.
- Step tracking.
- Activity dashboard.
- Weekly analytics.
- Fitness progress charts.
- Recovery information.
- UI refinement.
- Error handling.
- Performance testing.
- Demo preparation.

**Deliverable:** Complete hackathon-ready ATEHON application.

---

# 9. Suggested Team Responsibilities

The responsibilities can be divided into independent workstreams.

| Workstream | Responsibilities |
|---|---|
| Frontend | Screens, navigation, UI, state management |
| Backend | APIs, database, authentication, business logic |
| Sarvam AI | API integrations, AI Coach, tool calling, voice |
| Fitness & Data | Exercise library, food database, calculations, analytics |
| Integration & QA | Health APIs, testing, end-to-end integration |

For a smaller team, members can own multiple workstreams.

Maintain a shared API contract so that frontend and backend development can proceed in parallel.

---

# 10. Hackathon MVP Scope

The complete product is ambitious. We should prioritize functionality that demonstrates the core concept without compromising reliability.

## Must-Have Features

1. User onboarding and fitness goals.
2. Personalized home dashboard.
3. Workout routine management.
4. Exercise and set tracking.
5. Food and nutrition logging.
6. Daily calorie and macro calculations.
7. Voice-based workout logging.
8. Sarvam-powered AI Coach.
9. Workout history and progress.
10. Daily step tracking, preferably through Health Connect.

## High-Priority Differentiators

1. Voice-based food logging.
2. Bulbul spoken AI responses.
3. Indian food intelligence.
4. AI-powered workout recommendations.
5. Weekly fitness summary.
6. Multilingual interaction.

## Future Enhancements

1. Apple HealthKit.
2. Wearable integrations.
3. Sleep and recovery analytics.
4. Progress photograph analysis.
5. Advanced workout analytics.
6. Automated weekly planning using Cowork.
7. Community challenges.

---

# 11. Hackathon Demonstration Strategy

The demo should showcase one connected user journey rather than presenting unrelated features.

**Scenario: A complete day with ATEHON**

**Step 1 — Onboarding**

Create a user profile and establish fitness goals.

**Step 2 — Morning nutrition**

User says: "I had two eggs, two slices of toast and a glass of milk."

Saaras transcribes the input. Sarvam 105B extracts the food information. The backend calculates nutritional values and asks for confirmation.

**Step 3 — Workout**

User opens their Push Day routine and logs exercises and sets.

The application compares current performance against previous sessions.

**Step 4 — AI Coach**

User asks: "How did I perform today compared to last week?"

The AI retrieves actual workout records and generates a comparison.

**Step 5 — Activity**

The application imports steps from Health Connect and updates the dashboard.

**Step 6 — Daily summary**

ATEHON generates a summary of workout performance, nutrition, hydration and daily activity, along with suggestions for tomorrow.

This demonstration will showcase the integration of fitness tracking, application data, AI reasoning and Sarvam voice capabilities.

---

# 12. Important Engineering Considerations

- The backend remains the source of truth for all fitness records.
- The AI must not fabricate user statistics or historical information.
- Nutrition values should originate from a nutritional database or validated calculation, not unsupported LLM guesses.
- Food image recognition should be treated as an estimate and require user confirmation.
- Health data must be imported through authorized platform integrations.
- Sarvam API keys must remain on the backend.
- Implement input validation, rate limiting and error handling.
- Maintain clear separation between AI orchestration and fitness business logic.
- Health metrics must preserve timestamps and source information.
- AI recommendations should be informational, not medical diagnoses or treatment instructions.

---

# 13. Final Product Positioning

ATEHON is not just another workout tracker or calorie counter.

It is an AI-powered personal fitness ecosystem that combines workout management, nutrition intelligence, activity monitoring and personalized coaching.

Its primary differentiator is the ability to interact naturally with the application through voice and conversational AI, while maintaining a structured understanding of the user's fitness journey.

**The goal is to build an application that doesn't merely record what users do, but helps them understand their progress and make better fitness decisions.**

**ATEHON — Your fitness. Your data. Your AI coach.**

---

# 14. Implementation Status, Local Setup & Live API Reference

> **Naming note:** The product plan above uses **ATEHON**; the monorepo directory and package scopes use **Atheon** (`@atheon/api`, `@atheon/mobile`).

## 14.1 Current Monorepo Structure

```text
Atheon/
├── apps/
│   ├── api/                 # @atheon/api — NestJS 12 (ESM), Prisma 7, PostgreSQL (Supabase), Sarvam AI SDK
│   │   ├── prisma/          # schema.prisma & migrations/20261225104600_init
│   │   ├── prisma7.config.ts
│   │   ├── ai-dev-server.mjs # Standalone AI-only dev server (no auth env keys required)
│   │   └── src/             # auth/, profile/, ai/, prisma/
│   └── mobile/              # @atheon/mobile — Expo SDK 58, React Native 0.88, Expo Router
│       └── src/
│           ├── app/         # 18 screens (5 tabs: Train, Food, Coach, Recover, Me)
│           ├── components/  # journey-shell, pixel-ui, journey-ui, pip-mascot, app-icon
│           ├── context/     # journey-context, rewards-context, theme-context
│           ├── hooks/       # use-live-audio (real mic + live amplitude waveform)
│           └── services/    # api-hooks, sarvam-ai, permissions, secure-auth, storage(.native)
└── pnpm-workspace.yaml
```

## 14.2 Implemented vs. Pending

**Implemented**
- **Database:** Prisma 7 schema & initial Supabase migration (`20261225104600_init`) with Auth, Profile, Settings, Goals, Workouts, Nutrition, BodyMetric, and AI models.
- **Auth & Profile (`@atheon/api`):** Email OTP signup/login (Gmail SMTP via Nodemailer), JWT access/refresh tokens, `logout` / `logout-all`, `JwtAuthGuard`, `GET` / `PUT /api/v1/profile`.
- **Sarvam AI (`@atheon/api`):** `AiModule` + standalone `ai-dev-server.mjs` using `sarvamai`:
  - Chat & meal parsing: `sarvam-105b-conversations`
  - Speech-to-Text: `saaras:v4`
- **Mobile (`@atheon/mobile`):**
  - Forest & Mist day/night themes based on the supplied Atheon identity. Inter is used for reading and metrics; Pip and pixel styling are reserved for rewards. Navigation, sign-in and launch surfaces use Atheon's barbell emblem or wordmark.
  - 5-tab shell (`Train`, `Food`, raised center `Coach`, `Recover`, `Me`), global search modal, metric strip on Home, and Quick-Add sheet.
  - Live reactive state (XP, levels, coins, streaks with rest days, daily quests, badges), editable workout/overload/nutrition/sleep/steps/hydration screens, and bespoke pixelated live microphone waveform on Voice Food Log.
  - `expo-secure-store` for tokens and platform-split offline storage (`expo-sqlite` on iOS/Android, `localStorage` on Web).
  - Real microphone permission (`expo-audio` / Web `getUserMedia`) and `react-native-health-connect` / `@kingstinct/react-native-healthkit` adapters.

- The mobile app uses the authenticated Nest API for training, nutrition, wellness, daily and weekly reports, profile and coaching. See the [mobile acceptance flow](./Atheon/apps/mobile/README.md#connected-ui-acceptance-flow) for a screen-by-screen verification sequence.

- Profile exports stored account records (including profile, fitness history, saved plans and Coach messages) as JSON using `GET /api/v1/profile/export`. Web requests a download; iOS and Android save to a selected folder. Device-only drafts, credentials, and external provider assets are excluded. Profile’s confirmed local clear signs out without deleting the server account.
- **Delete my account** is separate: sign in within the previous ten minutes, type `DELETE` and confirm to call `DELETE /api/v1/profile/account`. Session age is measured from OTP/Google sign-in, not token refresh. A transaction removes the authenticated account, its sessions, owned records and email OTP challenges. Enrolled or pending cloud voices block deletion until the voice lifecycle is resolved; the app does not claim to erase external provider data or exported files.

**Pending / Requires device setup**
- Device Google sign-in, health sync and native local reminder delivery require a compatible native build. Reminders do not require a push service; delivery time is best effort and subject to OS settings.
- External food provider, photo-based logging and general model-directed tool execution. The current coach can read a seven-day summary with consent and preview logs, not mutate health records.

## 14.3 Local Setup & Quick Start

**Prerequisites:** Node.js `>=22.22.3` (`nvm use 22.23.1`), `corepack` / `pnpm@12.30.1`.

```zsh
# 1. Install workspace dependencies
cd Atheon
corepack pnpm install

# 2. Check DIRECT_URL points to your intended disposable/local dev database.
# Apply the checked-in migrations (initial schema, exercise catalog, wellness tables).
corepack pnpm --filter @atheon/api exec prisma migrate deploy --config prisma7.config.ts
corepack pnpm --filter @atheon/api exec prisma generate --config prisma7.config.ts

# 3a. Run the full NestJS API (port 3000, Swagger at /api/v1/docs)
corepack pnpm dev:api

# 3b. Or run the standalone Sarvam AI dev server only (port 3000, no auth keys required)
node apps/api/ai-dev-server.mjs

# 4. Run the mobile / web app
corepack pnpm dev:mobile
```

> **Native Health note:** Android **Health Connect** and iOS **Apple HealthKit** require a native development build (`npx expo run:android` / `npx expo run:ios` or EAS dev build). On Web and Expo Go, the app runs safely without crashing and displays `Native`.

## 14.4 Environment Variables

**`Atheon/apps/api/.env`** *(gitignored — never commit secrets)*

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase PostgreSQL connection string (port `5432`) |
| `DIRECT_URL` | Direct migration connection for the intended database; review the target before running migrations |
| `GOOGLE_CLIENT_IDS` | Comma-separated allowed Google client IDs; optional for OTP-only deployments |
| `JWT_ACCESS_SECRET` | Secret for signing JWT access tokens |
| `AUTH_OTP_SECRET` | HMAC secret for hashing email OTP codes |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Gmail: `smtp.gmail.com`, `465`, `true` (implicit TLS) |
| `SMTP_USER`, `SMTP_APP_PASSWORD` | Gmail SMTP account and its app password; backend only |
| `AUTH_EMAIL_FROM` | Bare sender email address (Gmail account or approved alias); displayed as **Atheon** |
| `SARVAM_API_KEY` | Sarvam AI API key (**backend-only**, never in mobile client) |

**Optional (`Atheon/apps/mobile`)**

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | Override API base URL for physical devices (e.g. `http://<your-lan-ip>:3000/api/v1`) |

## 14.5 Implemented API Endpoints (`/api/v1`)

Swagger docs are served at **`http://localhost:3000/api/v1/docs`**.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/v1` | Health check (`message`, `database`) |
| POST | `/api/v1/auth/request-otp` | Request 6-digit email OTP (`SIGNUP` / `LOGIN`) |
| POST | `/api/v1/auth/verify-otp` | Verify OTP and issue JWT access + refresh tokens |
| POST | `/api/v1/auth/refresh` | Rotate refresh token and issue new access token |
| POST | `/api/v1/auth/logout` | Revoke current session |
| POST | `/api/v1/auth/logout-all` | Revoke all sessions (Bearer JWT) |
| GET | `/api/v1/profile` | Fetch authenticated user profile (Bearer JWT) |
| PUT | `/api/v1/profile` | Create/update authenticated user profile (Bearer JWT) |
| GET | `/api/v1/ai/health` | Check Sarvam AI configuration & active models |
| POST | `/api/v1/ai/chat` | Send `prompt`, optional `conversationId`; set `includeSummary: true` to share your recorded seven-day aggregate with Sarvam |
| POST | `/api/v1/ai/speech-to-text` | Transcribe base64 audio (`saaras:v4`, `en-IN` / `hi-IN` / `unknown`) |
| POST | `/api/v1/ai/parse-meal` | Parse structured Indian nutrition items from a meal transcript |

### Core fitness API handoff

Paths below are relative to `/api/v1`. Use the **full Nest server**, not the standalone AI prototype. Fitness, reports, onboarding and AI routes require a bearer access token. Swagger shows the individual methods, request DTOs and enums.

| Area | Routes | Integration notes |
| --- | --- | --- |
| Identity | `POST /auth/google`, `POST /auth/google/link` | Send `{ "idToken": "…" }`. Existing OTP accounts are **not** linked by email: on `409 GOOGLE_LINK_REQUIRED`, authenticate first and call `/link` with the bearer token. |
| Onboarding | `/onboarding`, `/onboarding/settings`, `/onboarding/targets` | Read and save the signed-in user's settings, goal and daily targets. |
| Training | `/exercises`, `/workout-plans`, `/workouts`, `/workouts/active`, `/workouts/history`, `/workouts/progress` | Use the session ID for exercise, set, finish and cancel operations. |
| Food | `GET /food/search?q=`, `/meals`, `/meals/:id`, `GET /nutrition/daily?date=`, `GET /nutrition/day-entries?date=` | Search estimated servings or submit manual nutrients. Day entries and totals use the signed-in account's timezone (UTC if unset). |
| Wellness | `/activity/sync`, `/activity/daily`, `/hydration`, `/hydration/daily`, `/hydration/history`, `/recovery/check-in`, `/recovery/history`, `/body-metrics`, `/body-metrics/history` | The backend accepts client-supplied observations; it does not read phone sensors. Hydration is in mL, sleep in minutes, body weight in kg. |
| Reports | `GET /dashboard?date=`, `GET /analytics/weekly?date=` | `date` is an optional local `YYYY-MM-DD`; weekly covers the seven dates ending on that date. Returns nutrition, completed workouts and lifted volume, activity, hydration, recovery, and daily targets. Missing observations are distinguished from logged zeroes using counts and nullable aggregates. |
| Coach | `/ai/chat`, `GET /ai/conversations`, `GET /ai/conversations/:id`, `POST /ai/parse-workout`, `POST /ai/text-to-speech` | Chat returns `conversationId`. History returns the latest 100 messages in chronological order. Food and workout parses are previews; submit confirmed records via their own API. TTS returns base64 WAV. |

**Verification before UI integration:** Run `corepack pnpm --filter @atheon/api test` and `corepack pnpm --filter @atheon/api test:e2e`. Fitness persistence tests replay the migrations against disposable in-memory PostgreSQL-compatible databases. Google and Sarvam checks in CI are offline; verify real credentials separately in staging.


## Sarvam AI Product Integrations

All Sarvam API calls stay strictly server-side using `SARVAM_API_KEY`. NestJS routes use `JwtAuthGuard` + `ThrottlerGuard` (`20 req/60s/user`); the standalone `ai-dev-server.mjs` uses an in-memory per-IP rate limit (`30 req/60s/IP`).

| Product | Feature | Endpoint | File path | Tested (yes/no) |
| --- | --- | --- | --- | --- |
| Sarvam 105B (`sarvam-105b-conversations`) | AI Coach Chat + meal/workout parsing + Prism explainer | `POST /api/v1/ai/chat`, `POST /api/v1/ai/parse-meal`, `POST /api/v1/ai/parse-workout` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/coach.tsx` | yes |
| Saaras v4 (`saaras:v4`) | Voice meal & coach speech-to-text (11 languages + auto) | `POST /api/v1/ai/speech-to-text` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/voicelog.tsx` | yes |
| Bulbul v3 (`bulbul:v3`) | "Listen · Bulbul" button on coach replies & Today's Call (web + phone) | `POST /api/v1/ai/text-to-speech` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/coach.tsx`, `Atheon/apps/mobile/src/app/voicecoach.tsx` | yes |
| Mayura / Sarvam Translate (`mayura:v1`, `sarvam-translate:v1`) | 11-language picker (`en, hi, ta, te, kn, bn, mr, gu, ml, pa, od`) for UI, coach replies, STT, and TTS | `POST /api/v1/ai/translate` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/context/journey-context.tsx`, `Atheon/apps/mobile/src/app/coach.tsx` | yes |
| Sarvam Prism (`sarvam-prism`) | "Today's Call" card (Push / Maintain / Rest) from sleep, steps, water, protein + 105B explanation | `POST /api/v1/ai/todays-call` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/home.tsx` | yes |
| Sarvam Dictate (`dictate-v1-2026-11-11`) | Speak workout sets, parse JSON, edit, then save | `POST /api/v1/ai/dictate-workout` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/push.tsx` | yes |
| Token Factory (`gemma4` vision) | "Snap your thali" photo to estimated editable macros | `POST /api/v1/ai/analyze-meal-photo` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/voicelog.tsx` | yes |
| Document AI (`sarvam-vision-v1`) | Upload gym or diet plan PDF, parse via upload URL + poll, user confirms | `POST /api/v1/ai/parse-plan-pdf` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/nutrition.tsx` | yes |
| Content Studio / Voice Cloning Beta | Weekly recap pep talk in user's cloned voice (consent checkbox + delete option) | `POST /api/v1/ai/voice-clone/peptalk`, `DELETE /api/v1/ai/voice-clone/:voiceId` | `Atheon/apps/api/src/ai/ai.service.ts`, `Atheon/apps/mobile/src/app/analytics.tsx` | partial (`listVoices` tested live 200; voice creation needs real 5-10s human clip) |
| Voice Agents (in-app loop) | Hands-free workout companion (Dictate -> log set -> Bulbul confirm) | `POST /api/v1/ai/dictate-workout` + `POST /api/v1/ai/text-to-speech` | `Atheon/apps/mobile/src/app/voicecoach.tsx` | yes (in-app loop; hosted Samvaad requires separate dashboard agent ID) |
| Cowork / MCP Server | Read-only, Bearer-authenticated MCP server exposing weekly stats & AI capabilities | `POST /mcp`, `GET /health` | `Atheon/apps/api/mcp-server.mjs` | yes (`401` unauth, `200` `tools/list` & `tools/call`) |
### Daily quest persistence

Daily quest checkmarks and their XP/coins are saved by the authenticated API. `GET /api/v1/quests/daily` returns today's quests, the next reset time, and lifetime quest XP/coins. `PUT /api/v1/quests/daily/:date/:kind` uses the date from that response. A quest pays once per account per calendar day in the account's settings timezone (UTC if unset). Logging out does not delete completions. Older device-only checkmarks have no date and are not imported.

Completing at least one quest counts the account day once towards the streak. A rest-only day preserves an existing streak but adds neither a day nor XP. Rest can be enabled or canceled for today, not retroactively. The five-day badge uses the longest streak, so a later missed day does not revoke it.

Quick Add Water saves the 250 mL glass, its 10 XP / 5 coin bonus, and the once-a-day water quest together. New bonuses follow the account across devices. Historical device-only bonuses are still displayed on the original installation when available.

Apply the `20261227130000_daily_quests` Prisma migration before deploying the updated API and app. To verify a test account in Supabase SQL Editor:

```sql
SELECT q.date, q.kind, q.xp, q.coins
FROM daily_quest_completions q JOIN users u ON u.id = q."userId"
WHERE u.email = 'your-test-account@example.com'
ORDER BY q.date DESC, q.kind;
```

### Voice logging and Coach playback

In Food > Voice Log, speak or type a meal, then review the portions and estimated calories before confirming. Simple lists of catalog foods (for example, `2 rotis dal paneer`) can be parsed on-device. Free-form descriptions go to the AI meal parser.

Choose a meal photo on web or mobile, or use **Take photo** on a phone. Photos go to the configured analysis service; results are previews until confirmed. In Food Search, **Add & Log** writes the meal and the reusable account-specific custom food together. Deleting the meal does not remove its catalog entry. Deploy `20261227171000_custom_foods` before the new client. Older custom meals remain logged but cannot reliably be distinguished from other manual entries for catalog backfill.

A Voice Coach reply keeps playing when you switch modules. Tap the Coach tab during playback to return to the same reply and use **Stop audio**. The microphone is not kept listening on another tab. Signing out clears the voice session.

### Saved PDF references and weekly pep talks

Under **Food > Today**, upload a PDF (up to 10 MiB), review the extracted text, and select **Confirm and save plan**. **Saved plans** reopens the full text for the signed-in account on other devices. It does not log meals, schedule workouts, or change targets. Deploy migration `20261227140000_reference_plans` and rebuild existing native clients for the Expo document picker. Earlier previews were not stored and need to be uploaded again.

Under **Reports > Weekly Pep Talk**, consent and record yourself speaking continuously for 10–15 seconds in a quiet place. The provider requires at least five seconds. Enrollment, subscription/access, and speech-generation errors are reported separately.

### Session expiry and signing out

For this release, deploy pending Prisma migrations to staging first, then deploy the matching API before updating web or native clients. The new working-weight, voice-clone and custom-food migrations do not recreate the previous device-only data. Rebuild native clients and test notification delivery, camera, health permissions and voice enrollment on installed builds. Older untracked provider voices cannot be attributed safely from the app; reconcile those separately with the provider administrator.

Protected mobile requests share one refresh-token rotation on an access-token 401 and retry once. Network failures leave the session available for retry; a rejected refresh token returns the user to sign-in. In **Profile**, **Sign Out** affects this device; **Sign out of all devices** revokes all refresh sessions for the account. Already issued access tokens on other devices remain valid until their normal expiry.
