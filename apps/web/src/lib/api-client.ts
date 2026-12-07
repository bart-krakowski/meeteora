import 'server-only';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function errorMessage(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== 'object' || body === null) return undefined;
    const { message } = body as { message?: unknown };
    if (typeof message === 'string' && message) return message;
    if (Array.isArray(message) && typeof message[0] === 'string') {
      return message[0];
    }
  } catch {}
  return undefined;
}

export class ApiClient {
  constructor(
    private readonly baseUrl: string,
    private readonly requestHeaders: () => Promise<
      Record<string, string>
    > = async () => ({}),
  ) {}

  get<T>(path: string, query?: Record<string, string>): Promise<T> {
    const url = this.url(path);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        url.searchParams.set(key, value);
      }
    }
    return this.request('GET', url);
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.request('POST', this.url(path), body);
  }

  patch<T>(path: string, body: unknown): Promise<T> {
    return this.request('PATCH', this.url(path), body);
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request('PUT', this.url(path), body);
  }

  delete<T>(path: string, body?: unknown): Promise<T> {
    return this.request('DELETE', this.url(path), body);
  }

  private url(path: string): URL {
    return new URL(`${this.baseUrl}${path}`);
  }

  private async request<T>(
    method: string,
    url: URL,
    body?: unknown,
  ): Promise<T> {
    const headers = await this.requestHeaders();
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, {
      method,
      cache: 'no-store',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      throw new ApiError(
        response.status,
        (await errorMessage(response)) ??
          `${method} ${url.pathname} failed: ${response.status}`,
      );
    }
    if (response.status === 204) return undefined as T;
    const data: T = await response.json();
    return data;
  }
}
