import { Test } from '@nestjs/testing';
import { RedisStateService } from './redis-state.service';

describe('RedisStateService', () => {
  const redisClient = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    scan: jest.fn(),
  };

  let service: RedisStateService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        RedisStateService,
        { provide: 'REDIS_CLIENT', useValue: redisClient },
      ],
    }).compile();

    service = moduleRef.get(RedisStateService);
  });

  it('stores JSON payload with TTL milliseconds (PX)', async () => {
    await service.setJson('keanu:test:key', { ok: true }, 60_000);

    expect(redisClient.set).toHaveBeenCalledWith(
      'keanu:test:key',
      JSON.stringify({ ok: true }),
      'PX',
      60_000,
    );
  });

  it('returns parsed JSON when key exists', async () => {
    redisClient.get.mockResolvedValue(JSON.stringify({ id: 'u1' }));

    await expect(service.getJson('keanu:test:key')).resolves.toEqual({
      id: 'u1',
    });
  });

  it('returns null when key missing', async () => {
    redisClient.get.mockResolvedValue(null);

    await expect(service.getJson('keanu:test:key')).resolves.toBeNull();
  });

  it('deletes many keys in a single call', async () => {
    await service.delMany(['a', 'b', 'c']);

    expect(redisClient.del).toHaveBeenCalledWith('a', 'b', 'c');
  });

  it('deletes every key matching a prefix via SCAN', async () => {
    redisClient.scan
      .mockResolvedValueOnce(['7', ['keanu:unit:list:a', 'keanu:unit:list:b']])
      .mockResolvedValueOnce(['0', ['keanu:unit:list:c']]);

    await service.delByPrefix('keanu:unit:list:');

    expect(redisClient.scan).toHaveBeenCalledTimes(2);
    expect(redisClient.del).toHaveBeenCalledWith(
      'keanu:unit:list:a',
      'keanu:unit:list:b',
    );
    expect(redisClient.del).toHaveBeenCalledWith('keanu:unit:list:c');
  });
});
