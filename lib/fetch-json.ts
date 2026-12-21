export async function fetchJson<T>(
  input: string,
  init?: RequestInit,
): Promise<{ data?: T; error?: string; status: number }> {
  const hasBody = init?.body !== undefined && init?.body !== null;
  const res = await fetch(input, {
    credentials: "include",
    ...init,
    headers: {
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const error =
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof (body as { error: unknown }).error === "string"
      ? (body as { error: string }).error
      : !res.ok
        ? `HTTP ${res.status}`
        : undefined;
  return { data: body as T, error, status: res.status };
}
