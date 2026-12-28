# Training API

All paths are relative to `/api/v1` and require a bearer access token. IDs are UUIDs. List endpoints accept `limit` (1–100; default 30) and `offset` (default 0) and return arrays.

| Route | Contract |
| --- | --- |
| `GET /exercises` | System exercises and the caller's private exercises. Optional filters: `q` (name), `type`, `muscleGroup` (primary), `equipment`. |
| `POST /exercises` | Create a private exercise with `name`, `type`, `primaryMuscleGroup`; optional `description`, `equipment`, `secondaryMuscles`, `instructions`. |
| `GET /workout-plans`, `GET /workout-plans/:id` | Active routines, including ordered exercises and targets. |
| `POST /workout-plans`, `PUT /workout-plans/:id` | Create or replace a routine: `name`, optional `description`, and `exercises` in execution order. Each item takes `exerciseId` and optional `targetSets`, `targetRepsMin`, `targetRepsMax`, `restSeconds`, `notes`. |
| `DELETE /workout-plans/:id` | Archive a routine without changing workout history. |
| `POST /workouts` | Start a workout; optionally send `planId` and/or `name`. Starting from a routine copies exercise identity, name, order and notes, **not** completed sets. A second active workout returns 409. |
| `GET /workouts/active`, `GET /workouts/:id` | Active lookup returns `{ "session": null }` when none, or the active session in that field. ID lookup returns the session directly. |
| `POST /workouts/:id/exercises` | Append `{ exerciseId, notes? }`. The returned `id` identifies the exercise occurrence. |
| `POST /workouts/:id/journey-exercises` | Add `{ name, muscle, initialSet? }`. Resolves a visible catalog exercise or creates an owned one. If no initial set is specified, creates an incomplete set at this account's latest accepted working weight for that exercise (otherwise 0 kg). |
| `POST /workouts/:id/exercises/:entryId/sets`, `PUT` or `DELETE .../sets/:setId` | Add, edit (`{ weightKg, reps, done }`), or remove a specific strength set while the workout is active. |
| `PUT /workouts/:id/exercises/:entryId/working-weight` | Save `{ weightKg }` for next time. Requires a completed weighted set in that exercise occurrence. Repeating the request replaces its target, not its recorded performance. |
| `PATCH /workouts/:id/exercises/:entryId`, `DELETE /workouts/:id/exercises/:entryId` | Update `{ notes }`, or remove an occurrence **and its sets** during an active workout. |
| `POST /workouts/:id/sets` | Append a completed set with `sessionExerciseId` **or** `exerciseId`. The latter adds the exercise if absent; repeated occurrences require `sessionExerciseId`. Log at least one of `reps`, `durationSeconds`, `distanceMeters`. `weightKg` and `notes` are optional. Set numbering is assigned by the server. |
| `POST /workouts/:id/finish`, `POST /workouts/:id/cancel` | End the workout. Finishing requires at least one logged set. Finished and cancelled sessions cannot be edited. Duration is elapsed time, including rests. |
| `GET /workouts/history` | Sessions and ordered sets, newest start first; `status` defaults to `COMPLETED`. |
| `GET /workouts/progress?days=28` | Trends for sessions with completed sets, started in the last 1–366 UTC calendar days and completed. Returns sessions per UTC date, sets per primary muscle, and per-exercise/session performance. |

Volume is the sum of `reps × weightKg` **only** where both were recorded. No measured volume means `null`, not zero. Peak weight and peak reps are independent maxima, not necessarily from the same set. Measurements read from Prisma decimal fields in session/history JSON are decimal strings; analytics are numbers. Missing workout data does not imply missing physical activity. Plan targets, warm-up classification, demo media, timers and recommendations are not inferred from set logs.
