import nextConfig from "eslint-config-next/core-web-vitals";

export default [
  ...nextConfig,
  {
    ignores: [
      ".next/**",
      "out/**",
      "node_modules/**",
      "drizzle/**",
      "statiq-ai-backend/**",
      "nextgen-engine/**",
      "scratch/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
];
