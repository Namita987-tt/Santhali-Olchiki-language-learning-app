# Auth Testing Playbook (Johar Languages)

The app supports BOTH:
1. Email/password JWT auth (cookies: access_token 15 min, refresh_token 7 days)
2. Emergent-managed Google login (cookie: session_token, stored in `user_sessions`)

All users live in `users` collection with custom `user_id` (never `_id`).

## Email/password
```
API=<REACT_APP_BACKEND_URL>
curl -c c.txt -X POST $API/api/auth/register -H "Content-Type: application/json" -d '{"name":"Test Learner","email":"learner.test@example.com","password":"Learner123!"}'
curl -c c.txt -X POST $API/api/auth/login -H "Content-Type: application/json" -d '{"email":"learner.test@example.com","password":"Learner123!"}'
curl -b c.txt $API/api/auth/me
curl -b c.txt -c c.txt -X POST $API/api/auth/refresh
```
Forgot password: POST /api/auth/forgot-password {"email"} -> always generic success; token stored in `password_reset_tokens` (read it from Mongo for testing), then POST /api/auth/reset-password {"token","password"}.
Brute force: 5 failed attempts per ip:email -> 15 min lockout (429).

## Google (Emergent) session — test without Google
```
mongosh --eval "
use('test_database');
var userId = 'user_test' + Date.now();
var sessionToken = 'test_session_' + Date.now();
db.users.insertOne({user_id: userId, email: 'test.user.' + Date.now() + '@example.com', name: 'Test User', role: 'learner', onboarded: true, xp_total: 0, settings: {interface_lang: 'en', direction: 'sat_via_en', daily_goal: 20, sound: true, text_size: 'normal', timezone: 'Asia/Kolkata', notifications: {daily_reminder: true, weekly_summary: false}, recording_consent: false}, streak: {current: 0, longest: 0, last_active_date: null}, hearts: {count: 5, updated_at: new Date()}, created_at: new Date()});
db.user_sessions.insertOne({user_id: userId, session_token: sessionToken, expires_at: new Date(Date.now()+7*24*60*60*1000), created_at: new Date()});
print(sessionToken);
"
curl -H "Authorization: Bearer <sessionToken>" $API/api/auth/me
```
Browser: add cookie `session_token` (httpOnly, secure, sameSite None) for the app domain, then open /home.

## Admin (owner) — Google only
The ONLY admin is the email in backend/.env ADMIN_EMAIL (baskeyd001@gmail.com). It has no password; /auth/login, /auth/register,
forgot/reset/change-password are refused for it. To test admin endpoints, use the Google-session snippet above but with
email 'baskeyd001@gmail.com' and role 'admin' (reuse the existing user doc if one exists). Any other account with role admin/reviewer
is demoted to learner on backend startup and is refused by /api/admin/*.
