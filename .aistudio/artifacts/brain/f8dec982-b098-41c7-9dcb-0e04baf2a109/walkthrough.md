# Security Summary

**Reviewed Files**: 2 (`server.ts`, `package.json`)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Oversized Request Bodies | `server.ts` | 19 | Global JSON and URL-encoded parsers accepted payloads up to 50 MB on every route, allowing large-body memory pressure. | Medium | Fixed | Lowered global body limits to 1 MB and scoped a 15 MB limit strictly to `/api/transcribe-audio`. |
| Missing Security Headers | `server.ts` | 19 | Responses exposed the `X-Powered-By` server header and lacked browser hardening headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`). | Low | Fixed | Disabled `x-powered-by` and added security header middleware across all HTTP responses (keeping iframe embedding intact). |
| Missing Rate Limiting | `server.ts` | 33 | AI-backed routes (`/api/generate-plan`, `/api/chat-concierge`, `/api/transcribe-audio`, `/api/regenerate-activity`) had no per-IP request throttling. | Medium | Fixed | Added an in-memory sliding-window rate limiter (`aiRateLimiter`) returning standard rate-limit headers and HTTP 429 on bursts. |
| Unbounded Input & MIME Handling | `server.ts` | 85 | API routes accepted arbitrary string lengths, control characters, and unverified audio MIME types. | Medium | Fixed | Added `sanitizeTextInput` length/control-character bounds across all POST handlers and enforced an audio MIME allowlist + 12 MB payload cap on `/api/transcribe-audio`. |
| Internal Error Detail Exposure | `server.ts` | 65, 1087 | Raw SDK exception messages were returned directly in JSON and WebSocket error payloads. | Low | Fixed | Logged detailed errors server-side and returned generic, user-safe error messages to clients. |
| WebSocket Frame Cap & Vulnerable `ws` Version | `server.ts`, `package.json` | 1046 | WebSocket server had no `maxPayload` cap and `ws@8.22.0` had a known memory-exhaustion advisory. | High | Fixed | Upgraded `ws` to the latest patched release, enforced a 2 MB `maxPayload` cap, checked socket readiness before sending, and validated frame sizes/types. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts` | `GEMINI_API_KEY` is loaded strictly from `process.env` on the server and never bundled or sent to the browser. |
| Safe Rendering | `src/` | React renders all itinerary, guide, and chat text via safe JSX text bindings without `dangerouslySetInnerHTML`, `innerHTML`, or `eval`. |
| External Geocoding | `server.ts` | Outbound geocoding requests target a hardcoded OpenStreetMap Nominatim URL with `encodeURIComponent`, a 1.5s timeout, and coordinate bounds validation. |
| Health Monitoring | `server.ts` | Dedicated `GET /api/health` endpoint returns minimal uptime metadata without exposing secrets or stack traces. |

## PoC Verification

### Oversized Global JSON Body & Unvalidated Audio MIME Type

#### Summary
| Field | Value |
|---|---|
| Issue Type | Oversized Payload Acceptance & Unvalidated MIME Type |
| Impact | Medium |
| Affected File | `server.ts:30`, `server.ts:85` |
| Test Scenario | Sending a 2 MB JSON payload to `POST /api/generate-plan` or sending `mimeType: "text/html"` to `POST /api/transcribe-audio` |

#### How It Was Fixed
Global JSON parsing is now capped at `1mb`, while `/api/transcribe-audio` explicitly enforces an allowlist of audio MIME types (`audio/webm`, `audio/mp4`, `audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/aac`, `audio/flac`) and a 12 MB base64 cap.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | A 2 MB JSON request arrives at `POST /api/generate-plan` | Intercepted by `express.json({ limit: '1mb' })` |
| 2 | Express rejects the oversized body before reaching the route handler | Returns HTTP 413 Payload Too Large |
| 3 | A request with `mimeType: "text/html"` arrives at `POST /api/transcribe-audio` | Checked against `ALLOWED_AUDIO_MIMES` allowlist |
| 4 | Non-audio MIME type is rejected immediately | **Handled Safely (HTTP 400)** |

#### Conclusion
**Fix Verified** - Oversized JSON bodies and unsupported MIME types are rejected before reaching AI processing.

### Unthrottled AI Endpoints & WebSocket Frame Size

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing API Rate Limiting & Uncapped WebSocket Payload |
| Impact | High |
| Affected File | `server.ts:38`, `server.ts:1038` |
| Test Scenario | Sending bursts exceeding `API_RATE_LIMIT_MAX` requests/min to `/api/generate-plan` or sending a WebSocket frame larger than 2 MB to `/api/live-concierge` |

#### How It Was Fixed
Added per-IP sliding-window throttling (`aiRateLimiter`) on all AI endpoints, upgraded `ws` to the latest patched version, and set `maxPayload: 2 * 1024 * 1024` on the `WebSocketServer`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Burst requests arrive at `POST /api/generate-plan` | Enters `aiRateLimiter` middleware |
| 2 | Request counter exceeds `RATE_LIMIT_MAX` within the 60s window | Returns HTTP 429 with rate-limit headers |
| 3 | Oversized frame (>2 MB) arrives at `/api/live-concierge` | Rejected by `WebSocketServer` `maxPayload` guard |
| 4 | Final result | **Handled Safely** |

#### Conclusion
**Fix Verified** - Automated request bursts and oversized WebSocket frames are blocked safely at the server boundary.
