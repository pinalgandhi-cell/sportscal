import type {
  SpondEvent,
  SpondEventQuery,
  SpondGroup,
  SpondLoginResponse,
} from "@/lib/spond/types";

const API_BASE_URL = "https://api.spond.com/core/v1/";

type Fetcher = typeof fetch;

export class SpondClient {
  private token: string | null = null;

  constructor(
    private readonly email = process.env.SPOND_USERNAME ?? process.env.SPOND_EMAIL,
    private readonly password = process.env.SPOND_PASSWORD,
    private readonly fetcher: Fetcher = fetch,
  ) {}

  private async login(): Promise<string> {
    if (!this.email || !this.password) {
      throw new Error(
        "Spond credentials are required. Set SPOND_USERNAME (or SPOND_EMAIL) and SPOND_PASSWORD.",
      );
    }

    const response = await this.fetcher(`${API_BASE_URL}login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: this.email,
        password: this.password,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Spond login failed: ${response.status} ${errorData}`);
    }

    const data: SpondLoginResponse = await response.json();
    if (!data.loginToken) {
      throw new Error(`Spond login failed: missing login token in response.`);
    }

    this.token = data.loginToken;
    return this.token;
  }

  private async ensureAuthenticated(): Promise<string> {
    if (this.token) return this.token;
    return this.login();
  }

  private async getAuthHeaders(): Promise<HeadersInit> {
    const token = await this.ensureAuthenticated();
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }

  async getEvents(options: SpondEventQuery = {}): Promise<SpondEvent[]> {
    const headers = await this.getAuthHeaders();
    const params = new URLSearchParams();

    params.set("max", String(options.maxEvents ?? 100));
    params.set("scheduled", String(options.includeScheduled ?? false));
    if (options.groupId) params.set("groupId", options.groupId);
    if (options.subgroupId) params.set("subGroupId", options.subgroupId);
    if (options.includeHidden) params.set("includeHidden", "true");
    if (options.maxEnd) params.set("maxEndTimestamp", options.maxEnd.toISOString());
    if (options.maxStart) params.set("maxStartTimestamp", options.maxStart.toISOString());
    if (options.minEnd) params.set("minEndTimestamp", options.minEnd.toISOString());
    if (options.minStart) params.set("minStartTimestamp", options.minStart.toISOString());

    const response = await this.fetcher(`${API_BASE_URL}sponds/?${params.toString()}`, {
      headers,
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Failed to fetch Spond events: ${response.status} ${errorData}`);
    }

    return response.json();
  }

  async getGroups(): Promise<SpondGroup[]> {
    const headers = await this.getAuthHeaders();
    const response = await this.fetcher(`${API_BASE_URL}groups/`, {
      headers,
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Failed to fetch Spond groups: ${response.status} ${errorData}`);
    }

    return response.json();
  }
}
