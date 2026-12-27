# Desk Dine

Desk Dine is a corporate cafeteria ordering demo. Docker Compose runs the Node.js/Express app and MySQL database. You do not need Node.js or MySQL installed on the host computer.

## Requirements

- Docker Desktop with Docker Compose
- MySQL Workbench is optional; it can connect to the Docker database

## Configure

Create a file named `.env` in the project root. Replace the sample values with unique credentials. Do not commit `.env` or share its contents.

```env
MYSQL_ROOT_PASSWORD=replace-with-a-unique-root-password
MYSQL_USER=desk_dine_app
MYSQL_PASSWORD=replace-with-a-unique-app-password
MYSQL_DATABASE=desk_dine

# Optional: required only for emailing order receipts
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your-address@gmail.com
SMTP_PASS=your-google-app-password
SMTP_FROM=Desk Dine <your-address@gmail.com>
```

For Gmail, enable 2-Step Verification and create a Google App Password. Use that App Password for `SMTP_PASS`, not your regular Google password. If receipt email is not configured, orders can still be saved, but email delivery will fail.

## Start the App

Run these commands from the project directory:

```sh
docker compose up --build -d
docker compose ps
```

Open http://localhost:3000 and register using **Create account**, or continue as a guest. The app container installs its Node.js dependencies during the image build.

The app uses the Compose service hostname `db` and port `3306` to connect to MySQL. The app itself is exposed on host port `3000`.

## Jenkins Pipeline

The root `Jenkinsfile` installs dependencies, runs SonarQube analysis, and builds the Docker image. Pushing to Docker Hub is optional and disabled by default.

Configure a Linux Jenkins agent with Node.js 26 and Docker CLI access to a Docker daemon, and install the Git, SonarQube Scanner, and Credentials Binding plugins. In **Manage Jenkins → Tools**, configure a SonarScanner installation named `SonarScanner`. In **Manage Jenkins → System**, configure a SonarQube server named `SonarQube` and its authentication token.

To push an image, add a Jenkins username/password credential with ID `dockerhub-credentials`, then run the pipeline with **PUSH_IMAGE** enabled and **IMAGE_NAME** set to your Docker Hub repository (for example, `myuser/desk-dine`). The pipeline pushes both the build-number tag and `latest`. The project currently has no test script, so no test stage is configured.

## Database Access

The MySQL server is inside Docker. To connect with MySQL Workbench, create a **Standard TCP/IP** connection:

- Hostname: `127.0.0.1`
- Port: `3307`
- Username: the `MYSQL_USER` value from `.env`
- Password: the `MYSQL_PASSWORD` value from `.env`

After connecting, refresh **Schemas**, select `desk_dine`, then open `users` or `user_orders`. The host port is bound to loopback and is not exposed to other computers. Port `3306` inside Docker is the database's internal port; host port `3306` may belong to a separate local MySQL installation.

The app creates both tables on startup. The schema definition is also in `database/schema.sql`:

- `users`: account ID, first and last name, phone, email, password hash and salt, and creation time. ID is the primary key; phone and email are unique.
- `user_orders`: order ID, optional user ID, receipt email, unique bill number, payment mode, total, itemized order JSON, and creation time. `user_id` references `users.id`.

For example, in a Workbench SQL tab connected on port `3307`:

```sql
USE desk_dine;
SELECT * FROM users;
SELECT * FROM user_orders ORDER BY id DESC;
```

The MySQL data directory is stored in the named Docker volume `mysql_data`.

## Common Commands

```sh
# Show running services
docker compose ps

# Follow app logs
docker compose logs -f app

# Follow database logs
docker compose logs -f db

# Restart after changing app or SMTP settings
docker compose up -d --build --force-recreate app

# Stop and remove containers while keeping database data
docker compose down
```

**Destructive:** `docker compose down -v` also deletes the `mysql_data` volume and all database data. Do not use it unless you intend to erase the database.

## Troubleshooting

- **Workbench cannot connect:** confirm the Docker `db` service is healthy with `docker compose ps`, then connect to `127.0.0.1:3307` (not host port `3306`).
- **No schema selected:** run `USE desk_dine;` or double-click the `desk_dine` schema in Workbench.
- **Receipt email is not configured:** verify the four `SMTP_*` settings are in `.env`, then recreate the app with `docker compose up -d --force-recreate app`. Never put the real App Password in documentation or Git.
- **Changed MySQL credentials:** MySQL initialization variables are applied when the data volume is first created. Editing `.env` later does not automatically change an existing MySQL user's password.
- **App startup or database error:** inspect `docker compose logs app` and `docker compose logs db`. Keep `.env` values out of shared logs and screenshots.

## Demo Limitations

- UPI, Card, and Cash are demo payment choices; no real payment is processed.
- Email/password login accepts a Gmail address as the account email, but Google OAuth sign-in is not implemented.
- Receipt email is sent only when SMTP is configured. A failed send can be retried from the receipt screen.
- Order records persist in MySQL. The order history screen currently displays only the most recent order held in the browser session; it does not yet fetch the full order history from `user_orders`.
- The demo does not implement authenticated sessions. The API checks that a submitted user ID matches the receipt email, but this is not production-grade authentication or authorization.
- The demo OTP is returned to the browser and is not sent by SMS or email. Do not use this OTP flow in production.

