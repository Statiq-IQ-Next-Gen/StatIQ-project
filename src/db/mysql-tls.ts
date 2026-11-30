import { readFileSync } from "node:fs";
import { X509Certificate } from "node:crypto";

export type MysqlConnectionOptions = {
  host: string;
  port: number;
  user: string;
  password: string;
  database?: string;
  ssl?: {
    ca: string;
    rejectUnauthorized: true;
    verifyIdentity: true;
    minVersion: "TLSv1.2";
  };
};

const CERTIFICATE_PATTERN = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g;

type MysqlEnvironment = {
  NODE_ENV?: string;
  MYSQL_SSL_CA?: string;
  MYSQL_SSL_CA_BASE64?: string;
  MYSQL_SSL_CA_FILE?: string;
};

function loadConfiguredCa(environment: MysqlEnvironment): string | undefined {
  const sources = [environment.MYSQL_SSL_CA, environment.MYSQL_SSL_CA_BASE64, environment.MYSQL_SSL_CA_FILE]
    .filter((value) => value !== undefined && value.length > 0);
  if (sources.length > 1) {
    throw new Error("Configure only one of MYSQL_SSL_CA, MYSQL_SSL_CA_BASE64, or MYSQL_SSL_CA_FILE.");
  }
  if (environment.MYSQL_SSL_CA) return environment.MYSQL_SSL_CA.replace(/\\n/g, "\n").trim();
  if (environment.MYSQL_SSL_CA_BASE64) {
    const encoded = environment.MYSQL_SSL_CA_BASE64.trim();
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
      throw new Error("MYSQL_SSL_CA_BASE64 must contain valid base64-encoded PEM data.");
    }
    return Buffer.from(encoded, "base64").toString("utf8").trim();
  }
  if (environment.MYSQL_SSL_CA_FILE) {
    try {
      return readFileSync(environment.MYSQL_SSL_CA_FILE, "utf8").trim();
    } catch {
      throw new Error("MYSQL_SSL_CA_FILE could not be read.");
    }
  }
  return undefined;
}

/** Parse a MySQL URL and return strict TLS options for every production client. */
export function mysqlConnectionOptions(
  connectionString: string,
  environment: MysqlEnvironment = process.env,
): MysqlConnectionOptions {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL must be a valid MySQL connection URL.");
  }
  if (url.protocol !== "mysql:" && url.protocol !== "mysql2:") {
    throw new Error("DATABASE_URL must use the MySQL protocol.");
  }
  if ((url.searchParams.get("ssl-mode") ?? "").toUpperCase() === "DISABLED") {
    throw new Error("DATABASE_URL must not disable MySQL TLS.");
  }

  const ca = loadConfiguredCa(environment);
  const production = environment.NODE_ENV === "production";
  if (production && !ca) {
    throw new Error("Production MySQL requires a trusted CA via MYSQL_SSL_CA, MYSQL_SSL_CA_BASE64, or MYSQL_SSL_CA_FILE.");
  }
  if (ca) {
    const certificates = ca.match(CERTIFICATE_PATTERN) ?? [];
    const remainder = ca.replace(CERTIFICATE_PATTERN, "").trim();
    if (certificates.length === 0 || remainder.length > 0) {
      throw new Error("MySQL CA must be a PEM bundle containing only certificate blocks.");
    }
    const now = Date.now();
    for (const pem of certificates) {
      let certificate: X509Certificate;
      try {
        certificate = new X509Certificate(pem);
      } catch {
        throw new Error("MySQL CA contains an invalid X.509 certificate.");
      }
      if (!certificate.ca) {
        throw new Error("Every certificate in the MySQL CA bundle must be a CA certificate.");
      }
      if (Date.parse(certificate.validFrom) > now || Date.parse(certificate.validTo) < now) {
        throw new Error("MySQL CA bundle contains a certificate outside its validity period.");
      }
    }
  }

  const options: MysqlConnectionOptions = {
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, "")) || undefined,
  };
  if (ca) {
    options.ssl = {
      ca,
      rejectUnauthorized: true,
      verifyIdentity: true,
      minVersion: "TLSv1.2",
    };
  }
  return options;
}
