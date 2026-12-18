-- Optional staging migration for live updates to the account list.
-- Existing account rows are never read or rewritten by this migration.
BEGIN;
CREATE FUNCTION notify_webadmin_users_changed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('webadmin_users_changed', 'changed');
  RETURN NULL;
END;
$$;

CREATE TRIGGER webadmin_users_changed
AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON users
FOR EACH STATEMENT EXECUTE FUNCTION notify_webadmin_users_changed();
COMMIT;
