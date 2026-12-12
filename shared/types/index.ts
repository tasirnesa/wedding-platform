export interface HealthStatusResponse {
  status: 'ok' | 'degraded';
  service: string;
  timezone: string;
  timestamp: string;
}
