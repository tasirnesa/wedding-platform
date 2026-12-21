export * from './ceremony-invitation';
export * from './auth';
export * from './guests';

export interface HealthStatusResponse {
  status: 'ok' | 'degraded';
  service: string;
  timezone: string;
  timestamp: string;
  database: {
    status: 'up' | 'down';
  };
}
