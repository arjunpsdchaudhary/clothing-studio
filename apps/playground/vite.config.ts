import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Host allowlist for the dev and preview servers.
 *
 * Vite's host-header check rejects requests whose `Host` header is not on this
 * list, which is what stops DNS-rebinding attacks against a locally running dev
 * server. Setting `allowedHosts: true` disables that check entirely, so the
 * servers would answer *any* hostname a browser was tricked into resolving to
 * them. This list keeps the check enabled and admits only the names that are
 * actually needed:
 *
 * - `localhost`, `127.0.0.1` and `[::1]` are always allowed by Vite itself.
 * - A leading dot matches the apex domain and every subdomain
 *   (`.e2b.app` matches `abc.e2b.app`).
 *
 * Arena previews are served from `<port>-<sandbox-id>.e2b.app`, so that domain
 * is allow-listed here.
 *
 * Any other environment (a self-hosted preview, a tunnel, a second sandbox
 * provider) can append its own host patterns through
 * `PLAYGROUND_ALLOWED_HOSTS`, a comma-separated list, without editing code:
 *
 *     PLAYGROUND_ALLOWED_HOSTS=preview.example.com,.internal.test pnpm dev
 *
 * The variable only ever *adds* patterns; it can never disable the check, and
 * a bare `*` is rejected rather than silently reintroducing `allowedHosts:
 * true`.
 */
const DEFAULT_ALLOWED_HOSTS = [".e2b.app"] as const;

function resolveAllowedHosts(rawValue: string): string[] {
  const fromEnvironment = rawValue
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .map((entry) => {
      if (entry === "*" || entry === "true") {
        throw new Error(
          "PLAYGROUND_ALLOWED_HOSTS cannot disable host checking. List explicit hostnames instead of '*'."
        );
      }

      return entry;
    });

  return [...new Set([...DEFAULT_ALLOWED_HOSTS, ...fromEnvironment])];
}

export default defineConfig(({ mode }) => {
  // `loadEnv` reads .env files and the process environment without needing
  // Node typings, which keeps this config free of an extra @types/node
  // dependency. Only non-VITE_ variables are considered, and the value is used
  // solely to extend the host allowlist.
  const env = loadEnv(mode, ".", "");

  return {
    plugins: [react()],
    resolve: {
      dedupe: ["react", "react-dom", "react-konva", "konva"]
    },
    server: {
      // Bind to all interfaces so the sandbox proxied preview can reach the
      // dev server; `allowedHosts` constrains *which* hostnames may use it.
      host: true,
      allowedHosts: resolveAllowedHosts(env.PLAYGROUND_ALLOWED_HOSTS ?? "")
    },
    preview: {
      host: true,
      allowedHosts: resolveAllowedHosts(env.PLAYGROUND_ALLOWED_HOSTS ?? "")
    },
    build: {
      outDir: "dist"
    }
  };
});
