import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';

import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

import { ReservationsModule } from './modules/reservations/reservations.module';
import { ReservationCycleModule } from './modules/reservation-cycle/reservation-cycle.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { ShortlistModule } from './modules/shortlist/shortlist.module';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './modules/auth/auth.module';
import { UnitsModule } from './modules/units/units.module';
import { UsersModule } from './modules/users/users.module';
import { AdminModule } from './modules/admin/admin.module';
import { ActivityModule } from './modules/activity/activity.module';
import { GHLModule } from './modules/integrations/ghl/ghl.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { CurrencyModule } from './modules/currency/currency.module';
import { BullModule } from '@nestjs/bull';
import { DatabaseInitService } from './common/services/database-init.service';
import { PrismaService } from './common/services/prisma.service';
import { GeolocationService } from './common/services/geolocation.service';
import { RedisStateModule } from './common/services/redis-state.module';

const redisUrl = new URL(process.env.REDIS_URL || 'redis://localhost:6379');

@Module({
  imports: [
    // #1 Load .env
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
    }),

    // #2 Schedule (still available for other purposes)
    ScheduleModule.forRoot(),

    // Rate limiting (config only — applied selectively via UserThrottlerGuard
    // on mutating endpoints like shortlist; not a global guard so reads and
    // other routes are unaffected).
    ThrottlerModule.forRoot([
      {
        name: 'shortlist',
        ttl: 60_000, // 1 minute window
        limit: 20, // max 20 shortlist mutations per user per minute
      },
    ]),

    // #4 Bull MQ (NO url property allowed)
    BullModule.forRoot({
      redis: {
        host: redisUrl.hostname,
        port: Number(redisUrl.port) || 6379,
        password: redisUrl.password || undefined,
      },
    }),
    RedisStateModule,

    // Feature modules
    ReservationsModule,
    ReservationCycleModule,
    AuthModule,
    UnitsModule,
    UsersModule,
    AdminModule,
    ActivityModule,
    ProjectsModule,
    ShortlistModule,
    GHLModule,
    PaymentsModule,
    CurrencyModule,
  ],

  controllers: [AppController],
  providers: [
    AppService,
    DatabaseInitService,
    PrismaService,
    GeolocationService,
  ],
  exports: [GeolocationService], // Export to make available in other modules
})
export class AppModule {}
