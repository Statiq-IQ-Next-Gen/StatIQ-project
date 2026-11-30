# MySQL TLS configuration

## Application contract

The root web app, `statiq-ai-backend`, and canonical root migration and inspection commands share `src/db/mysql-tls.ts`. Configure `DATABASE_URL` only as a server-side Railway variable, referencing the existing MySQL private URL. Production requires exactly one trusted CA source:

| Variable | Use |
|---|---|
| `MYSQL_SSL_CA` | PEM certificate or PEM chain, with escaped `\\n` or literal newlines |
| `MYSQL_SSL_CA_BASE64` | Base64 encoded PEM certificate bundle |
| `MYSQL_SSL_CA_FILE` | Path to a mounted or locally protected PEM bundle |

Set only one of these variables. The parser validates PEM syntax, each X.509 certificate's CA property and current validity. It configures mysql2 with `rejectUnauthorized: true`, `verifyIdentity: true`, and TLS 1.2 minimum. Production fails closed when the trusted CA is missing. A `DATABASE_URL` containing `ssl-mode=DISABLED` is rejected. Development may omit TLS for local MySQL only.

Do not set `NODE_TLS_REJECT_UNAUTHORIZED=0`, use a permissive fallback, or expose any database variable through a `NEXT_PUBLIC_` name. Keep production CA material in Railway's protected service variables or a protected mounted file, not in Git. The local retrieved copy is stored under ignored `.local/railway/` and is not part of the repository patch.

## Certificate collected from Railway

The authenticated Railway SSH session read the public `/var/lib/mysql/ca.pem` and `server-cert.pem` from the existing MySQL container. No private key or database files were retrieved. The CA is self-issued, has `CA:TRUE`, is valid from 27 November 2026 through 24 November 2036, and has SHA-256 fingerprint:

```text
BE:99:66:1C:C7:36:2C:1C:59:DF:F3:8F:A1:81:50:2B:34:E1:D4:42:DE:13:96:B8:90:F5:E4:06:D9:32:0B:6D
```

The server certificate chains to that CA (`openssl verify` returned `OK`), but is issued for `CN=MySQL_Server_8.4.13_Auto_Generated_Server_Certificate` and has no Subject Alternative Name extension. Railway's MySQL private endpoint is `mysql.railway.internal`. The server certificate does not establish that endpoint's identity, so the chain is trusted but the peer identity is not. Do not install this CA into production application variables and assume that it alone fixes the connection.

## Local regression evidence

The synthetic-certificate suite covers a matching SAN success, untrusted CA, hostname mismatch, expired server certificate, expired/non-CA CA, malformed PEM and Base64, production missing CA, and TLS downgrade rejection. It uses generated fixture certificates only. On 30 November 2026, root `npm test -- --reporter=dot` passed 82 tests across 17 files. mysql2's installed implementation uses Node's `tls.checkServerIdentity` when `verifyIdentity` is enabled. The Railway identity mismatch remains unresolved and no production SQL handshake has succeeded.

## Required infrastructure remediation

An administrator must provide a Railway/MySQL-supported server certificate whose SAN matches the actual private endpoint (`mysql.railway.internal`) and whose chain is trusted by the applications, or a Railway-supported private hostname that matches the existing certificate. This requires a reviewed maintenance and backup plan and separate approval before changing MySQL configuration, certificates, or restarting the service. Preserve strict CA and hostname verification. After that approved remediation, retry only the bounded private read-only diagnostic and remove its temporary function immediately.
