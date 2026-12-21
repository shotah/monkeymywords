export async function fetchJson<T>(
  input: string,
  init?: RequestInit,
): Promise<{ data?: T; error?: string; status: number }> {
  const hasBody = init?.body !== undefined && init?.body !== null;
  const headers = new Headers(init?.headers);
  if (hasBody && !headers.has("Content-Type")) {
    const body = init?.body;
    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    if (!isFormData) {
      headers.set("Content-Type", "application/json");
    }
  }
  const res = await fetch(input, {
    credentials: "include",
    ...init,
    headers,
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
