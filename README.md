# CloudNotes & To-Do

A full-stack notes and task-management application with JWT authentication, user-specific data access, and an AWS EC2 deployment. The production setup serves the React frontend through Nginx, routes API requests to a Spring Boot backend, stores application data in MySQL, and sends scheduled database backups to a private Amazon S3 bucket.

> **Live demo:** [https://16.179.202.65](https://16.179.202.65)
> This is the current EC2 public-IP endpoint. The address can change if the instance is stopped and started without an Elastic IP. Update this link if the public IP changes.

## Features

- Account registration and login using JWT bearer tokens.
- Password hashing with BCrypt.
- User-scoped notes and to-do data.
- Create, view, update, and delete notes and tasks.
- Search and filtering for organizing items.
- Theme preference and dashboard views, including analytics/calendar features.
- HTTPS delivery through Nginx.
- Automated MySQL backups compressed with gzip and uploaded to private Amazon S3 storage.
- Scheduled backup execution using systemd timers.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8, JavaScript, Axios |
| Backend | Java 21, Spring Boot 4.2, Spring Security, Spring Data JPA, Hibernate |
| Authentication | JWT (HS256), BCrypt |
| Database | MySQL 8.4 |
| Web server / reverse proxy | Nginx |
| Compute | Amazon EC2, Ubuntu Server |
| Backup storage | Amazon S3, AWS CLI, EC2 IAM role |
| Operations | systemd services and timers, `mysqldump`, gzip, Let's Encrypt / Certbot |

## Architecture

```mermaid
flowchart TB
    U[User browser]
    subgraph AWS[Amazon Web Services - Sydney region]
      subgraph EC2[EC2 instance - Ubuntu]
        N[Nginx - HTTPS and static frontend]
        F[React production build]
        B[Spring Boot API - Java 21\nJWT authentication]
        DB[(MySQL 8.4)]
        T[systemd daily backup timer]
        D[mysqldump + gzip\nLocal backup directory]
        R[EC2 IAM role\nscoped S3 permissions]
      end
      S3[(Private S3 bucket\ncloudnotes/ prefix\n30-day lifecycle expiration)]
    end
    U -->|HTTPS :443| N
    N --> F
    N -->|/api/* reverse proxy| B
    B --> DB
    T -->|02:00 UTC daily| D
    DB --> D
    D -->|AWS CLI upload| S3
    R -. temporary credentials .-> D
```

### Request flow

1. The browser loads the React production build served by Nginx over HTTPS.
2. Requests under `/api/` are reverse-proxied by Nginx to the Spring Boot application on `127.0.0.1:8080`.
3. Spring Security validates JWT bearer tokens for protected endpoints.
4. Spring Data JPA accesses the MySQL database on the EC2 host.

### Backup flow

1. A systemd timer starts the backup service every day at **02:00 UTC (07:30 India Standard Time)**.
2. The script creates a consistent MySQL dump, compresses it, and verifies the gzip file.
3. The backup is retained locally for approximately seven days and uploaded to the private S3 bucket under the `cloudnotes/` prefix.
4. The S3 lifecycle rule expires matching objects after 30 days.
5. The EC2 instance uses the attached IAM role for temporary AWS credentials; no permanent AWS access keys are stored on the server.

The S3 upload and download path has been tested, and the downloaded archive passed `gzip -t`. The dump was also inspected to confirm it contains the `notes`, `todos`, and `users` tables. A full database restore drill has not yet been performed.

## Repository layout

The repository layout below is a suggested structure. Adjust paths if your local project uses a different folder arrangement.

```text
CloudNotesTodo/
├── backend/
│   └── cloudnotes/       # Spring Boot application
├── frontend/             # React + Vite application
├── docs/
│   ├── architecture.mmd
│   └── screenshots/
├── README.md
└── .gitignore
```

## Run locally

### Prerequisites

- Java 21
- Node.js and npm (compatible with the Vite version in `frontend/package.json`)
- MySQL 8.4 or a compatible MySQL server

### Backend

1. Create a local MySQL database for the application.
2. Configure the local datasource settings in `backend/cloudnotes/src/main/resources/application-local.properties`. Do not commit passwords or other secrets.
3. From the backend project directory, build and run the tests:

   ```powershell
   cd backend/cloudnotes
   .\mvnw.cmd clean package
   ```

4. Start the Spring Boot application using your preferred local workflow (for example, the Maven wrapper's `spring-boot:run` goal or your IDE).

### Frontend

1. Open a second terminal.
2. Install dependencies and start the Vite development server:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

3. Confirm that the frontend's API configuration and Vite development proxy point to your local backend. In production, the frontend uses the same-origin `/api` path through Nginx.

> The exact local database credentials and any machine-specific settings belong in local configuration files or environment variables, not in source control.

## Production deployment overview

The current production topology is a **single EC2 instance**. Nginx serves the built frontend and proxies `/api/` to Spring Boot. Spring Boot and MySQL run on the same EC2 host. Database port 3306 and application port 8080 are not exposed publicly; external web traffic enters through HTTPS on port 443, with HTTP on port 80 available for redirect and certificate validation. SSH access is restricted by the EC2 security group.

The backend is managed by a systemd service. Its production environment file is stored outside the repository with restricted permissions. The frontend build is deployed to the Nginx document root.

### Production configuration principles

- Keep database credentials and the JWT signing secret outside Git.
- Store production configuration in a protected environment file (for example, `/etc/cloudnotes/cloudnotes.env`).
- Restrict inbound SSH to a trusted administrator IP address.
- Do not expose MySQL or the Spring Boot port to the public internet.
- Keep S3 Block Public Access enabled and use an EC2 IAM role with least-privilege permissions.
- Verify database backups and periodically conduct a restore test.

## Backup configuration

| Setting | Current configuration |
|---|---|
| Backup command | `mysqldump` with gzip compression |
| Schedule | Daily at 02:00 UTC |
| Local destination | `/var/backups/cloudnotes/` |
| Local retention | Approximately 7 days |
| Remote destination | Private S3 bucket, `cloudnotes/` prefix |
| S3 retention | 30 days via lifecycle rule |
| Authentication to S3 | EC2 IAM role / temporary credentials |

To inspect the timer on the server:

```bash
sudo systemctl list-timers cloudnotes-backup.timer --all
```

To inspect the most recent backup run:

```bash
sudo journalctl -u cloudnotes-backup.service -n 50 --no-pager
```

To list remote backup objects (replace the bucket name with your own):

```bash
aws s3 ls s3://YOUR_PRIVATE_BUCKET/cloudnotes/ --region ap-southeast-2
```

## Screenshots

Add genuine screenshots from the running application to `docs/screenshots/` and update the paths below:

| Screenshot | Suggested file |
|---|---|
| Registration / login | `docs/screenshots/auth.png` |
| Main dashboard | `docs/screenshots/dashboard.png` |
| Notes view | `docs/screenshots/notes.png` |
| To-do view | `docs/screenshots/todos.png` |
| AWS deployment / backup evidence (redact account IDs and sensitive details) | `docs/screenshots/aws-backup.png` |

<!-- After adding screenshots, replace this comment with Markdown image links, for example:
![CloudNotes dashboard](docs/screenshots/dashboard.png)
-->

## Security notes

Never commit any of the following:

- `.env` files or production environment files.
- JWT signing secrets, database passwords, or AWS credentials.
- `.pem` private keys, certificates' private keys, or SSH configuration containing secrets.
- SQL dumps, compressed database backups, or production logs containing personal data.
- Production JARs or build output unless there is a specific release reason.

The project uses JWT bearer authentication and BCrypt password hashing. CORS must allow only the frontend origins that are actually in use. Review the origin allow-list whenever the production hostname or IP changes.

## Current limitations and future improvements

- The current deployment uses one EC2 instance, so it is not a highly available or horizontally scaled architecture.
- The EC2 public IP is not an Elastic IP and may change after a stop/start.
- A full automated restore test and monitoring/alerting for backup failures should be added.
- Consider a stable domain name, managed database hosting, and a multi-instance architecture as future enhancements when budget and requirements justify them.

## License

No license has been selected yet. Add a license file before inviting external reuse or contributions.
