// Background sync: asks the app to pull the Anajak API into PostgreSQL every
// SYNC_INTERVAL_MINUTES. Run with `npm run worker` (Docker Compose runs it as its own
// service). It calls the app's /api/sync endpoint so there is one sync implementation.
import 'dotenv/config'

const APP_URL = process.env.APP_INTERNAL_URL ?? 'http://localhost:3000'
const SECRET = process.env.SESSION_SECRET ?? ''
const minutes = Number(process.env.SYNC_INTERVAL_MINUTES ?? 2)

async function tick() {
  try {
    const res = await fetch(`${APP_URL}/api/sync`, { method: 'POST', headers: { 'x-sync-secret': SECRET } })
    const body = await res.json().catch(() => ({}))
    console.log(new Date().toISOString(), res.status, JSON.stringify(body))
  } catch (e) {
    console.error(new Date().toISOString(), 'sync call failed:', (e as Error).message)
  }
}

console.log(`Worker: syncing every ${minutes} min via ${APP_URL}/api/sync`)
await tick()
setInterval(tick, minutes * 60_000)
