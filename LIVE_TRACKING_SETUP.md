# Live Tracking Setup — Local testing & Google Directions safety

This file explains how to wire up the live delivery tracking end-to-end for local development and configure Google API keys safely without exposing them.

## 1) Keys & env variables
- Backend `.env` (server) - add these (example in `backend/.env.example`)
  - MONGO_URI (MongoDB Atlas connection string)
  - PORT (4000 by default)
  - JWT_SECRET
  - GOOGLE_MAPS_API_KEY — **Directions API only**. In Google Cloud console enable **Directions API** and restrict this key to the Directions API and to the server's public IP (or your hosting IP).

- Frontend `.env` (expo) - add these (example in `frontend/.env.example`)
  - EXPO_PUBLIC_GOOGLE_MAPS_API_KEY — **Maps SDK (Android / iOS)** only. Use `EXPO_PUBLIC_` prefix so it can be embedded in the mobile app. Restrict this key in Google Cloud Console to the Maps SDK for Android and Maps SDK for iOS.
  - EXPO_PUBLIC_LOCAL_IP — your dev machine LAN IP used for connecting devices on same Wi‑Fi (e.g. `192.168.1.10`)
  - API_BASE_URL — optional override if you expose server in a different host/port

> DO NOT commit real keys. Use the `.env.example` files included in the repo as templates.

## 2) Local test on two devices (driver + customer)
1. Connect both devices to the same Wi‑Fi network as your dev machine (the machine running the Node server).
2. Find your dev machine's LAN IP. On Windows run:

```powershell
ipconfig | Select-String "IPv4" -Context 0,0
```

3. Put that address in `frontend/.env` as `EXPO_PUBLIC_LOCAL_IP` and/or set `API_BASE_URL=http://<LAN_IP>:4000`.
4. Start your backend server: `cd backend; npm run dev` (nodemon) or `npm start`.
5. Start frontend with expo: `cd frontend; npx expo start` and open the app on both devices using QR codes / expo dev client.
6. Use the app as driver on one device, customer on the other — both will connect to `ws://<LAN_IP>:4000` and join order rooms.

## 3) Directions & billing best-practices
- Directions API can be expensive when misused. To stay under the free $200 monthly credit:
  - Restrict the SERVER key to the `Directions API` only.
  - Add a low server-side usage limit and disable route requests if the API reports `OVER_QUERY_LIMIT` (this repo disables per-order queries for 1 hour when that happens).
  - Only request routes when the driver has moved significantly (this repo uses a 50m movement threshold and a 10s minimum interval).
  - Prefer caching a route and only re-query if the driver has moved beyond the threshold.

## 4) Monitoring & alerts
- Set up project budget alerts in Google Cloud Console (Billing -> Budgets & alerts) so you get notified when spending approaches a threshold (e.g., 75% of the free tier).
- You can also integrate Stackdriver (Cloud Monitoring) alerts for API quota usage.

## 5) Safety limits in this codebase
- Server will mark a per-order route request `disabledUntil` when Google returns quota related errors (it disables for 1 hour by default).
- Frontend services queue up locations while offline and will not spam the server when socket is disconnected.

If you want, I can also add optionally a Prometheus/Datadog metric for directions calls and quota usage hooks to notify you by email/slack when approaching quota.

## iOS: embed Google Maps API key in app.json

- Expo / native iOS builds require the Google Maps SDK key present in `app.json` under `ios.config.googleMapsApiKey`.
- Example: open `frontend/app.json` and set:

```json
"ios": {
  "config": {
    "googleMapsApiKey": "YOUR_GOOGLE_MAPS_IOS_API_KEY_HERE"
  }
}
```

- After placing a real iOS key (and enabling the **Maps SDK for iOS** + **Directions API** on the same Google Cloud project) you must rebuild the app:

  - For normal Expo managed workflow with simulator / testers: `expo start -c` then run via Expo Go (note: Expo Go doesn't include custom native Google SDK; for maps you might need the dev client or a native build)
  - For a dev-client or local plain native build: `npx expo run:ios` (this performs a native build and picks up the `googleMapsApiKey`)

Be careful to add the correct platform-specific keys and limit them in Google Cloud (Maps SDK for iOS + Maps SDK for Android + Directions API) to avoid misuse and unexpected billing.
