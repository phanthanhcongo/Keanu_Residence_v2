import { Global, Module } from '@nestjs/common';
import Redis from 'ioredis';
import { RedisStateService } from './redis-state.service';

@Global()
@Module({
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: () => {
        const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
        return new Redis(redisUrl);
      },
    },
    RedisStateService,
  ],
  exports: ['REDIS_CLIENT', RedisStateService],
})
export class RedisStateModule {}
