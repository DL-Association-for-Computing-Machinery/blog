export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "include",
    ...options,
    headers:
      options.body instanceof FormData
        ? options.headers
        : { "Content-Type": "application/json", ...options.headers },
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => {
    throw new ApiError(response.status, "博客服务返回了无效响应，请稍后重试");
  });
  if (!response.ok)
    throw new ApiError(
      response.status,
      body.error || "服务暂时不可用，请稍后重试",
    );
  return body as T;
}
