# MediVault

MediVault Group 1 originally uses Flask, MySQL, Werkzeug password hashing and session-based access. The redesign is a standalone browser demo of the patient directory and checkup workflows. It uses fictional seed records and browser-local storage.

## Run or deploy

Serve **dist/** as the document root on a static HTTPS host. There is no build step. For a local preview run `python -m http.server 8765 --directory dist` and open http://localhost:8765.

## Repository review

- The original update endpoint selects by vital-record ID without checking the owning doctor. The delete endpoint deletes dependent readings before checking patient ownership and accepts GET. Any future deployment of that backend needs owner-scoped mutations and CSRF protection.
- The original application hardcodes a session signing key and database credentials. Replace and rotate deployed values, and clean the committed SQL dump of account and patient entries before distributing it.
- The README demonstrates a database structure that differs from the schema used by the application. The original dashboard also counts historical threshold crossings as current critical patients. The demo displays recorded activity without assigning clinical severity.

## Supabase integration

`supabase-schema.sql` is an optional PostgreSQL starting schema for a new project. It contains no accounts or records. The hosted demo has no network database connection. To move beyond the demo, connect Supabase Auth and provision approved clinicians, wire the data operations to the authenticated client, add transactional patient/checkup creation, and test with two clinician accounts and an anonymous session. Verify each account can access only its own records for each operation. Existing MySQL data is not migrated by this schema. Configure retention, audit and hosting requirements before handling patient data.
