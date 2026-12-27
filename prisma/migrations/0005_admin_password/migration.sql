-- LiboTech staff can change their own password. Every other place they are signed in is signed out.
CREATE FUNCTION platform_set_password(p_session TEXT, p_hash TEXT) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me TEXT;
BEGIN
  PERFORM platform_who(p_session);
  SELECT "adminId" INTO me FROM "PlatformSession" WHERE "id" = p_session;
  UPDATE "PlatformAdmin" SET "passwordHash" = p_hash WHERE "id" = me;
  DELETE FROM "PlatformSession" WHERE "adminId" = me AND "id" <> p_session;
END $$;
REVOKE EXECUTE ON FUNCTION platform_set_password FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform_set_password TO platform_app;
