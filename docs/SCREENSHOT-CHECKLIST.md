# CloudNotes screenshot checklist

Capture screenshots from the real running application. Do not use mockups or expose private information.

1. `auth.png` — registration or login screen. Use a test account and hide personal email addresses.
2. `dashboard.png` — main dashboard with realistic sample data.
3. `notes.png` — notes list and a note open for viewing/editing.
4. `todos.png` — task list showing status, priority, or due dates if those fields are present in the UI.
5. `aws-backup.png` — successful backup service log and S3 object list. Redact AWS account IDs, instance identifiers, public IPs, usernames, and any unrelated console details before publishing.

Save images under `docs/screenshots/` and link them from README.md. Never include passwords, JWT tokens, database records belonging to real users, `.pem` files, environment files, or unredacted system logs.
