import { Module, forwardRef } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';
import { BullModule } from '@nestjs/bull';
import { PrismaService } from 'src/common/services/prisma.service';
import { ProjectGateway } from './project.gateway';
import { ProjectLaunchProcessor } from './project-launch.processor';
import { ReservationsModule } from '../reservations/reservations.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'project-launch',
    }),
    forwardRef(() => ReservationsModule),
  ],
  providers: [
    ProjectsService,
    PrismaService,
    ProjectLaunchProcessor,
    ProjectGateway,
  ],
  controllers: [ProjectsController],
  exports: [ProjectsService, ProjectGateway],
})
export class ProjectsModule {}
