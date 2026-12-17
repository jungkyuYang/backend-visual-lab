export type StorageDriver = 'sqlite' | 'memory';

export interface CouponRecord {
  id: number;
  code: string;
  userId: string;
  discountPercent: number;
  minOrderAmount: number;
  storage: StorageDriver;
  createdAt: string;
}

export interface CreateCouponInput {
  code: string;
  userId: string;
  discountPercent: number;
  minOrderAmount: number;
}

/**
 * Repository 경계 인터페이스 (Dependency Inversion Principle)
 * Service는 실제 저장소가 SQLite인지, PostgreSQL인지, 메모리인지 전혀 알 필요가 없습니다.
 */
export interface CouponRepository {
  readonly driver: StorageDriver;
  readonly storageLabel: string;
  findByCode(code: string): CouponRecord | null;
  listAll(): CouponRecord[];
  save(input: CreateCouponInput): CouponRecord;
  clear(): void;
}

export interface LayerTraceEntry {
  layer: 'middleware' | 'controller' | 'service' | 'repository';
  title: string;
  metaphor: string;
  responsibility: string;
  doesNotKnow: string;
  durationMs: number;
  status: 'ok' | 'error' | 'skipped';
  detail: string;
}
