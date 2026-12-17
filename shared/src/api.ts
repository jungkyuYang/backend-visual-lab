export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_SERVER_ERROR';

export interface ApiErrorResponse {
  ok: false;
  code: ApiErrorCode;
  message: string;
  requestId?: string;
  details?: Record<string, unknown>;
}

export interface HealthResponse {
  ok: true;
  service: string;
  environment: string;
  stages: ReadonlyArray<number>;
  dbPath: string;
  uptimeSec: number;
  timestamp: string;
}
