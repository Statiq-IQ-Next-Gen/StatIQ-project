# StatIQ password recovery

There is no verified email delivery service configured. The reset-password page allows a user who knows their current password to update it.
For forgotten passwords, it directs the user to a StatIQ administrator.
Never reset a user password based on a public email address alone.

An authorized operator with access to the app container must independently verify
that the requester owns the account, then use the CLI from the application working
directory (for example, after opening a Railway SSH session to statiq-web):

```bash
read -r -s -p "New password (12+ characters): " NEW_PASSWORD; echo
printf '%s' "$NEW_PASSWORD" | node scripts/reset-user-password.mjs verified-user@example.com
unset NEW_PASSWORD
```

Do not put passwords in arguments, source control, chat logs, or environment
configuration. The CLI uses the existing strict MySQL TLS configuration, updates
exactly one active account using a bcrypt hash, and revokes its existing
sessions in the same transaction. It does not change the user's role or
organization. Deliver the replacement password by an approved private channel
and verify login using the existing authentication flow.
