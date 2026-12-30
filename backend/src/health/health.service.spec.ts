import { Test, TestingModule } from '@nestjs/testing';
import { HealthService } from './health.service';

describe('HealthService', () => {
  let service: HealthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [HealthService],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getHealth', () => {
    it('should return the correct health information', () => {
      const result = service.getHealth();

      expect(result.status).toBe('ok');
      expect(result.service).toBe('opspilot-api');
      expect(result.timestamp).toBeDefined();
    });

    it('should return a valid ISO timestamp', () => {
      const result = service.getHealth();

      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });
});
