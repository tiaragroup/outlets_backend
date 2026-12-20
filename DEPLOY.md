# Deploying the API to production

The API runs on Cloud Run. Pushing to GitHub does **not** deploy it.

| | |
|---|---|
| Project / region | `outlets-ddf9c` / `us-east4` |
| Service | `outlets-api` |
| Cloud SQL instance | `outlets-ddf9c-instance` |
| Database | `outlets-ddf9c-2-database` |

Run the steps in order from the repo root. Stop if a result differs from what is written here.

Do **not** run `npm run seed` against production: it resets the admin password to the one in the source code.

## 1. Set up (once per computer)

```bash
brew install --cask gcloud-cli
brew install cloud-sql-proxy
gcloud auth login
gcloud auth application-default login
gcloud config set project outlets-ddf9c
```

## 2. Check the code

```bash
git switch main && git pull
git status -sb          # must not show "ahead", "behind" or changed files
npm ci && npm run build && npm test
```

## 3. Record what is live now

```bash
gcloud run services describe outlets-api --region us-east4 \
  --format="value(status.traffic[].revisionName)"
gcloud run services describe outlets-api --region us-east4 \
  --format="value(spec.template.spec.containers[0].env[].name)"
```

Keep the revision name for the rollback (on 2026-12-20 it was `outlets-api-00027-wcp`).
The second list must include `JWT_SECRET`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` and
either `INSTANCE_CONNECTION_NAME` or `DB_HOST`. A deploy keeps these settings.

## 4. Back up the database

```bash
gcloud sql backups create --instance=outlets-ddf9c-instance
gcloud sql backups list --instance=outlets-ddf9c-instance --limit=1   # SUCCESSFUL
```

## 5. Connect to the production database

In a second terminal, and leave it running:

```bash
cloud-sql-proxy outlets-ddf9c:us-east4:outlets-ddf9c-instance --port 5433
```

In the first terminal:

```bash
export DOTENV_CONFIG_PATH=.env.production
npm run typeorm -- query "SELECT current_database()"   # outlets-ddf9c-2-database
```

Until step 8, every database command in this terminal changes production.

## 6. Check which migrations have run

```bash
npm run typeorm -- query "SELECT id, timestamp, name FROM migrations ORDER BY id"
npm run typeorm -- migration:show
```

For the first deploy after 2026-12-20, only these three should be `[ ]`:

- `AddPasswordResetToUsers1710000000006`
- `CreateModuleAboutUs1795478400000`
- `CreateRoles1797761502000`

If any other migration is `[ ]`, stop: the table may already exist without a record.

Only if the first command lists `CreateRoles1800000000000`, the roles migration already ran
under its old name. Rename its record, then run `migration:show` again:

```bash
npm run typeorm -- query "UPDATE migrations SET timestamp = 1797761502000, name = 'CreateRoles1797761502000' WHERE name = 'CreateRoles1800000000000'"
```

## 7. Run the migrations

```bash
npm run migration:run
npm run typeorm -- migration:show    # every line [X]
```

They only add columns, tables and a foreign key, so the old API keeps working meanwhile.

## 8. Give content staff the editor role

After the deploy, `user` accounts are read-only. List them:

```bash
npm run typeorm -- query "SELECT id, email, role, is_active FROM users ORDER BY id"
```

For the people who edit content, replace the ids and run:

```bash
npm run typeorm -- query "UPDATE users SET role = 'editor' WHERE role = 'user' AND id IN (1, 2)"
```

At least one active account must have the role `admin`. `editor` cannot delete; only `admin`
or a custom role can.

Then disconnect: `unset DOTENV_CONFIG_PATH`, and press Ctrl+C in the proxy terminal.

## 9. Deploy without sending visitors to it

```bash
gcloud run deploy outlets-api --source . --region us-east4 --no-traffic --tag check
```

The output ends with a test address starting with `https://check---`. Test it:

```bash
URL=https://check---...        # paste the address from the output
curl -s -o /dev/null -w "%{http_code}\n" $URL/api/modules    # 200
curl -s -o /dev/null -w "%{http_code}\n" $URL/api/users      # 401 (was 404)
curl -s -o /dev/null -w "%{http_code}\n" $URL/api/roles      # 401 (was 404)
```

If one differs, visitors are still on the old version. Read the logs:

```bash
gcloud run services logs read outlets-api --region us-east4 --limit 50
```

## 10. Go live

```bash
gcloud run services update-traffic outlets-api --region us-east4 --to-latest
```

Then in the live dashboard:

- [ ] An admin can sign in and open Users and Roles.
- [ ] An editor can save the About Us page.
- [ ] The public sites still show their menus.

## Rollback

```bash
gcloud run services update-traffic outlets-api --region us-east4 \
  --to-revisions REVISION_FROM_STEP_3=100
```

Leave the migrations in place; the old version works with them. After a rollback, new deploys
get no visitors until step 10 is run again.

## Password reset emails

Until this is done, "Forgot password" shows an error. Everything else works.

Set these on Cloud Run (`outlets-api` > Edit & deploy new revision > Variables & Secrets):

- `DASHBOARD_URL`: `https://outlets-ddf9c--outlets-ddf9c.us-east4.hosted.app`, with no `/` at the
  end. The link in the email starts with it. Any live domain of the dashboard works.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Use
  `SMTP_SECURE=true` for port 465 and `false` for 587. Store `SMTP_PASS` as a secret.

Leave `FRONTEND_URL` as it is: it controls which sites may call the API.

Do this after step 10, then request a reset for your own account and open the link.
