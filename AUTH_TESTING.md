AUTH_TESTING.md# Authentication Testing – Johar Language

Johar Language supports two authentication methods:

1. Email and password authentication.
2. Google authentication through Emergent-managed sessions.

## 1. Email and Password Authentication

The application supports:

- User registration.
- User login.
- Secure session cookies.
- Access token and refresh token management.
- Password recovery.
- Password reset.
- Protection against repeated failed login attempts.

## 2. Google Authentication

The application supports Google sign-in through Emergent-managed sessions.

Authenticated users have their session information stored securely in the backend database.

## 3. User Management

- Each user has a custom `user_id`.
- User information is stored in the `users` collection.
- User sessions are stored separately.
- Learner accounts have access to learner features.

## 4. Admin Authentication

- Admin access is restricted to the authorised owner account.
- Admin authentication uses Google sign-in.
- Other accounts cannot access protected admin endpoints.
- Admin permissions are checked on the backend.

## 5. Security Considerations

- Passwords must not be stored in plain text.
- Authentication tokens and credentials must remain private.
- Environment variables must not be committed to GitHub.
- Protected admin routes must be checked server-side.

## Development Status

Authentication features have been implemented. Testing should be performed in a development environment before production deployment.
