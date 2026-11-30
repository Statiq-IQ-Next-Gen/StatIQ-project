import { readFileSync } from "node:fs";
import { once } from "node:events";
import { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import tls from "node:tls";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { mysqlConnectionOptions } from "./mysql-tls";

const fixtureDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), "__fixtures__", "mysql-tls");
const ca = readFileSync(path.join(fixtureDirectory, "ca.pem"), "utf8");
const normalizedCa = ca.trim();
const wrongCa = readFileSync(path.join(fixtureDirectory, "wrong-ca.pem"), "utf8");
const expiredCa = readFileSync(path.join(fixtureDirectory, "expired-ca.pem"), "utf8");
const serverKey = readFileSync(path.join(fixtureDirectory, "server-key.pem"), "utf8");
const serverCertificate = readFileSync(path.join(fixtureDirectory, "server-cert.pem"), "utf8");
const expiredServerCertificate = readFileSync(path.join(fixtureDirectory, "expired-server-cert.pem"), "utf8");
const production = { NODE_ENV: "production" };

async function withTlsServer<T>(certificate: string, run: (port: number) => Promise<T>): Promise<T> {
  const server = tls.createServer({ cert: certificate, key: serverKey }, (socket) => socket.end());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    return await run(address.port);
  } finally {
    server.close();
    await once(server, "close");
  }
}

function connectWithOptions(servername: string, port: number, caBundle: string): Promise<void> {
  const options = mysqlConnectionOptions(`mysql://synthetic:synthetic@${servername}:${port}/statiq_test`, {
    ...production,
    MYSQL_SSL_CA: caBundle,
  });
  const ssl = options.ssl;
  if (!ssl || typeof ssl === "string" || typeof ssl.ca !== "string") throw new Error("Test TLS options were not created.");
  return new Promise((resolve, reject) => {
    const socket = tls.connect({
      host: "127.0.0.1",
      port,
      servername,
      ca: ssl.ca,
      rejectUnauthorized: ssl.rejectUnauthorized,
      minVersion: "TLSv1.2",
    }, () => {
      socket.end();
      resolve();
    });
    socket.once("error", reject);
  });
}

describe("mysqlConnectionOptions", () => {
  it("keeps local development compatible when no TLS CA is configured", () => {
    const options = mysqlConnectionOptions("mysql://learner:secret@127.0.0.1:3306/statiq", { NODE_ENV: "development" });
    expect(options.ssl).toBeUndefined();
    expect(options.host).toBe("127.0.0.1");
    expect(options.database).toBe("statiq");
  });

  it("fails closed in production when the trusted CA is missing", () => {
    expect(() => mysqlConnectionOptions("mysql://user:pass@mysql.internal/app", production))
      .toThrow(/requires a trusted CA/);
  });

  it("enables CA and identity verification explicitly and parses URL credentials", () => {
    const options = mysqlConnectionOptions("mysql://app%40service:p%3Ass@mysql.internal:3307/statiq", {
      ...production,
      MYSQL_SSL_CA: ca.replace(/\n/g, "\\n"),
    });
    expect(options).toMatchObject({
      host: "mysql.internal",
      port: 3307,
      user: "app@service",
      password: "p:ss",
      database: "statiq",
      ssl: {
        rejectUnauthorized: true,
        verifyIdentity: true,
        minVersion: "TLSv1.2",
        ca: normalizedCa,
      },
    });
  });

  it("accepts a Base64 CA bundle and rejects malformed Base64", () => {
    const encoded = Buffer.from(ca).toString("base64");
    expect(mysqlConnectionOptions("mysql://user:pass@db/app", { ...production, MYSQL_SSL_CA_BASE64: encoded }).ssl)
      .toMatchObject({ rejectUnauthorized: true, verifyIdentity: true, ca: normalizedCa });
    expect(() => mysqlConnectionOptions("mysql://user:pass@db/app", { ...production, MYSQL_SSL_CA_BASE64: "%%%" }))
      .toThrow(/valid base64/);
  });

  it("loads a CA PEM from an explicit file path", () => {
    expect(mysqlConnectionOptions("mysql://user:pass@db/app", {
      ...production,
      MYSQL_SSL_CA_FILE: path.join(fixtureDirectory, "ca.pem"),
    }).ssl).toMatchObject({ rejectUnauthorized: true, verifyIdentity: true, ca: normalizedCa });
  });

  it("rejects conflicting CA sources, expired or non-CA certificates, and malformed PEM", () => {
    expect(() => mysqlConnectionOptions("mysql://user:pass@db/app", {
      ...production,
      MYSQL_SSL_CA: ca,
      MYSQL_SSL_CA_FILE: path.join(fixtureDirectory, "ca.pem"),
    })).toThrow(/only one/);
    expect(() => mysqlConnectionOptions("mysql://user:pass@db/app", { ...production, MYSQL_SSL_CA: serverCertificate }))
      .toThrow(/must be a CA/);
    expect(() => mysqlConnectionOptions("mysql://user:pass@db/app", { ...production, MYSQL_SSL_CA: expiredCa }))
      .toThrow(/outside its validity/);
    expect(() => mysqlConnectionOptions("mysql://user:pass@db/app", { ...production, MYSQL_SSL_CA: "not a certificate" }))
      .toThrow(/PEM bundle/);
  });

  it("rejects unsupported TLS downgrade parameters and non-MySQL URLs", () => {
    expect(() => mysqlConnectionOptions("mysql://user:pass@db/app?ssl-mode=DISABLED", { NODE_ENV: "development" }))
      .toThrow(/must not disable MySQL TLS/);
    expect(() => mysqlConnectionOptions("postgres://user:pass@db/app", { NODE_ENV: "development" }))
      .toThrow(/MySQL protocol/);
  });

  it("accepts the trusted CA for a matching TLS server name", async () => {
    await withTlsServer(serverCertificate, async (port) => {
      await expect(connectWithOptions("localhost", port, ca)).resolves.toBeUndefined();
    });
  });

  it("rejects an untrusted CA", async () => {
    await withTlsServer(serverCertificate, async (port) => {
      await expect(connectWithOptions("localhost", port, wrongCa)).rejects.toHaveProperty("code");
    });
  });

  it("rejects a TLS server name that does not match the certificate SAN", async () => {
    await withTlsServer(serverCertificate, async (port) => {
      await expect(connectWithOptions("wrong.example", port, ca)).rejects.toMatchObject({ code: "ERR_TLS_CERT_ALTNAME_INVALID" });
    });
  });

  it("rejects an expired TLS server certificate", async () => {
    await withTlsServer(expiredServerCertificate, async (port) => {
      await expect(connectWithOptions("localhost", port, ca)).rejects.toMatchObject({ code: "CERT_HAS_EXPIRED" });
    });
  });
});
