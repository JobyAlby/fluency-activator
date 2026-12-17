const port = process.env.PORT || "3000";
const url = `http://127.0.0.1:${port}/api/health`;

try {
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) process.exit(1);
  const data = await res.json();
  if (data?.status !== "ok") process.exit(1);
} catch {
  process.exit(1);
}
