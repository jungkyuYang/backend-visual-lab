import type { LabDatabase } from '../../db/sqlite.js';

import { createStage7Controller } from './controller.js';
import { InMemoryCouponRepository, SqliteCouponRepository } from './repository.js';
import { CouponService } from './service.js';

/**
 * Composition Root (의존성 조립 지점 — DI)
 * 같은 CouponService 클래스에 SQLite 저장소와 In-Memory 저장소를 각각 주입합니다.
 * Service 코드는 단 1줄도 다르지 않습니다!
 */
export function createStage7Router(db: LabDatabase) {
  const sqliteService = new CouponService(new SqliteCouponRepository(db.raw));
  const memoryService = new CouponService(new InMemoryCouponRepository());

  return createStage7Controller({
    sqlite: sqliteService,
    memory: memoryService,
  });
}
