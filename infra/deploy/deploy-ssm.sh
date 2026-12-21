#!/usr/bin/env bash
set -Eeuo pipefail

SHA="${1:?release SHA is required}"
HOST="${2:?public host is required}"
STAGE="/opt/cloudnotes-deploy/$SHA"
BACKUP="/var/backups/cloudnotes/github-deploy-${SHA}-$(date -u +%Y%m%dT%H%M%SZ)"
JAR="/opt/cloudnotes/cloudnotes.jar"
WEB="/var/www/cloudnotes"
ENV_FILE="/etc/cloudnotes/cloudnotes.env"
FIREBASE_FILE="/etc/cloudnotes/firebase-adminsdk.json"

echo "===== PRODUCTION PREFLIGHT ====="
test -s "$STAGE/backend/cloudnotes.jar"
test -s "$STAGE/frontend/index.html"
test -f "$JAR"
test -d "$WEB"
test -f "$ENV_FILE"
test -s "$FIREBASE_FILE"
runuser -u cloudnotes -- test -r "$FIREBASE_FILE"
grep -qx 'FIREBASE_CREDENTIALS_PATH=/etc/cloudnotes/firebase-adminsdk.json' "$ENV_FILE"
grep -qx 'APP_AUTH_CLAIM_LEGACY_DATA_ON_FIRST_REGISTRATION=false' "$ENV_FILE"
grep -qx 'SPRING_JPA_HIBERNATE_DDL_AUTO=validate' "$ENV_FILE"

DB_READY="$(mysql --protocol=socket --batch --skip-column-names -uroot -e "
  SELECT IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema='cloudnotes_db' AND table_name='users' AND column_name='firebase_uid' AND is_nullable='YES') = 1
    AND
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema='cloudnotes_db' AND table_name='users' AND column_name='password_hash' AND is_nullable='YES') = 1
    AND
    (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema='cloudnotes_db' AND table_name='users' AND index_name='uk_users_firebase_uid' AND non_unique=0) = 1,
    'READY','NOT_READY');
")"
if [[ "$DB_READY" != "READY" ]]; then
  echo "ERROR: Firebase database schema is not ready."
  exit 1
fi
echo "Preflight passed."

if [[ -e "$BACKUP" ]]; then
  echo "ERROR: Backup path already exists: $BACKUP"
  exit 1
fi
install -d -m 700 "$BACKUP"
cp -a "$JAR" "$BACKUP/cloudnotes.jar"
cp -a "$WEB" "$BACKUP/frontend"
cp -a "$ENV_FILE" "$BACKUP/cloudnotes.env"

DEPLOY_SUCCEEDED=0
rollback() {
  local rc=$?
  local rollback_failed=0

  # Prevent this EXIT trap from running again when the original exit is issued.
  trap - EXIT

  if [[ "$DEPLOY_SUCCEEDED" != "1" ]]; then
    echo "Deployment failed. Attempting to restore the previous release."

    if cp -a "$BACKUP/cloudnotes.jar" "$JAR.rollback"; then
      if chown cloudnotes:cloudnotes "$JAR.rollback" &&
         chmod 640 "$JAR.rollback" &&
         mv -f "$JAR.rollback" "$JAR"; then
        echo "Previous backend artifact restored."
      else
        echo "ERROR: Backend artifact restoration was incomplete."
        rollback_failed=1
      fi
    else
      echo "ERROR: Could not copy the previous backend artifact."
      rollback_failed=1
    fi

    if rsync -a --delete --exclude='.well-known/' "$BACKUP/frontend/" "$WEB/"; then
      echo "Previous frontend files restored."
    else
      echo "ERROR: Frontend restoration failed."
      rollback_failed=1
    fi

    if chown -R www-data:www-data "$WEB"; then
      echo "Frontend ownership restored."
    else
      echo "ERROR: Frontend ownership restoration failed."
      rollback_failed=1
    fi

    if systemctl restart cloudnotes; then
      echo "CloudNotes service restart after rollback completed."
    else
      echo "ERROR: CloudNotes service restart after rollback failed."
      rollback_failed=1
    fi

    if [[ "$rollback_failed" -eq 0 ]]; then
      echo "Rollback completed. Previous backup retained at: $BACKUP"
    else
      echo "CRITICAL: Rollback was incomplete. Manual recovery is required. Backup retained at: $BACKUP"
    fi
  fi

  exit "$rc"
}
trap rollback EXIT

rsync -a --delete --exclude='.well-known/' "$STAGE/frontend/" "$WEB/"
chown -R www-data:www-data "$WEB"
install -o cloudnotes -g cloudnotes -m 640 "$STAGE/backend/cloudnotes.jar" "$JAR.new"
mv -f "$JAR.new" "$JAR"
systemctl restart cloudnotes

HEALTHY=0
for attempt in $(seq 1 30); do
  if curl --fail --silent --show-error --max-time 5 http://127.0.0.1:8080/api/health >/dev/null; then
    HEALTHY=1
    break
  fi
  sleep 5
done
if [[ "$HEALTHY" != "1" ]]; then
  echo "ERROR: Backend health check failed."
  exit 1
fi
curl --fail --silent --show-error -H "Host: $HOST" http://127.0.0.1/ >/dev/null

# Staging cleanup is best-effort: a cleanup issue must not mark a healthy
# release as failed or trigger a rollback after successful health checks.
if ! rm -rf "$STAGE"; then
  echo "WARNING: Staging cleanup failed; retained at: $STAGE"
fi

DEPLOY_SUCCEEDED=1
trap - EXIT

echo "===== DEPLOYMENT SUCCESSFUL ====="
echo "Backup retained at: $BACKUP"
