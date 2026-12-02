UPDATE profiles
SET two_factor_enabled = false,
    totp_secret = null,
    totp_secret_pending = null
WHERE two_factor_enabled = true;