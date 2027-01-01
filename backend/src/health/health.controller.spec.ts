import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let healthService: HealthService;

  const mockHealthService = {
    getHealth: jest.fn().mockResolvedValue({
      status: 'ok',
      service: 'opspilot-api',
      database: 'connected',
      timestamp: '2027-01-01T09:00:00.000Z',
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthService,
          useValue: mockHealthService,
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    healthService = module.get<HealthService>(HealthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return health information from the service', async () => {
    const result = await controller.getHealth();

    expect(result.status).toBe('ok');
    expect(result.database).toBe('connected');
    expect(healthService.getHealth).toHaveBeenCalledTimes(1);
  });
});
