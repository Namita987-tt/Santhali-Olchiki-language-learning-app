# Johar Language — PRD

## Original problem
Mobile-friendly, Duolingo-style platform to learn Santhali (Ol Chiki) and English through Bengali/English/Santhali. Gamified home (streaks, XP, goals), characters Jili/Marang/Piku, Santhali + English courses, vocabulary library, exercises, "Speak with Jili" (scripted role-plays), speaking practice (recordings stored ONLY on the phone), badges/hearts/levels, email+password and Google sign-in, admin content dashboard, culture/heritage + contributions, PWA.

## Key decisions
- App name: "Johar Language" (singular).
- Admin: ONLY baskeyd001@gmail.com, Google sign-in only, no password. Enforced server-side (core.is_owner). Temp admin deleted.
- Audio rules: Santhali plays ONLY verified native-speaker recordings (vocab_audio collection, linked to exact Ol Chiki + Roman); otherwise "Santhali audio coming soon". Never TTS for Santhali; AI voices never labelled native. English/Bengali: native recording first, else OpenAI TTS (tts-1, labelled "AI voice", cached). Controls: play/pause/replay/slow, regional variants.
- ChatGPT (gpt-5.4, Emergent key): AI voices EN/BN, admin word-suggest helper (saved as needs review), Ask Jili learner chat (40/day).
- Speak with Jili = scripted role-plays.

## Implemented
- 2026-12: App routing; auth (email/password + Google), onboarding, home, learn, lessons, vocabulary, alphabet, profile, settings.
- Owner-only admin security; rename to Johar Language.
- Audio system backend (audio_service.py, audio_routes.py: TTS + admin upload/replace/verify/delete) + new AudioButton player.
- Speaking practice page (/speaking) with consent, local recording, compare, saved-on-phone list.
- Heritage section (/heritage) built from user's HTML design: hero, stories search/filter, animated scenes, story dialog (+ per-story quiz), audio note, quiz, culture words.
- Admin dashboard (/admin) — Heritage stories tab: create/edit (EN/BN fields, category, characters, glyph, sources, note, quiz, live preview), status draft/needs_review/published, soft delete. Public page shows only published.
- Backend ready but NO UI yet: Ask Jili (ai_routes.py /api/ask/*), admin word AI suggest (/api/admin/ai/suggest-word), admin word audio management.

## Backlog (do one by one, user wants minimal credit use)
- P0: Admin tabs: Words (verify + AI helper), Word audio (upload/verify native recordings), Contributions review, Lessons/questions, Users.
- P1: Speak with Jili scripted role-play UI (/speak), Contribute page (/contribute), Ask Jili chat UI (/ask).
- P2: Offline lesson fallback (PWA), full testing-agent e2e run.
