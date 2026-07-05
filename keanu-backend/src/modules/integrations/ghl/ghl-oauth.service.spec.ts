import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../common/services/prisma.service';
import { RedisStateService } from '../../../common/services/redis-state.service';
import { GHLOAuthService } from './ghl-oauth.service';

describe('GHLOAuthService Redis state', () => {
  const prisma = { integration: { findFirst: jest.fn() } };
  const configService = {
    get: jest.fn((key: string) => {
      const values: Record<string, string> = {
        GHL_CLIENT_ID: 'client-id',
        GHL_CLIENT_SECRET: 'client-secret',
        GHL_REDIRECT_URI: 'http://localhost:4000/api/v1/oauth/callback',
      };
      return values[key];
    }),
  };
  const redisState = {
    getJson: jest.fn(),
    setJson: jest.fn(),
    del: jest.fn(),
    delMany: jest.fn(),
  };

  let service: GHLOAuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        GHLOAuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: ConfigService, useValue: configService },
        { provide: RedisStateService, useValue: redisState },
      ],
    }).compile();

    service = moduleRef.get(GHLOAuthService);
  });

  it('stores oauth state in redis with ttl', async () => {
    const url = await service.generateAuthorizationUrl('user-1');

    expect(url).toContain('state=');
    expect(redisState.setJson).toHaveBeenCalled();
  });

  it('consumes oauth state once during validation', async () => {
    redisState.getJson.mockResolvedValue({
      userId: 'user-1',
      timestamp: Date.now(),
      nonce: 'abc',
    });

    const result = await (service as any).validateState('state-1');

    expect(result.userId).toBe('user-1');
    expect(redisState.del).toHaveBeenCalledWith('keanu:oauth:state:state-1');
  });
});
