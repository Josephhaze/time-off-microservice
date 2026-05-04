import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployeeBalance, TimeOffRequest } from './time-off/entities';
import { TimeOffService } from './time-off/time-off.service';
import { TimeOffController } from './time-off/time-off.controller';
import { HcmMockController } from './hcm-mock/hcm-mock.controller';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'data/database.sqlite',
      entities: [EmployeeBalance, TimeOffRequest],
      synchronize: true, // Only for development
    }),
    TypeOrmModule.forFeature([EmployeeBalance, TimeOffRequest]),
  ],
  controllers: [TimeOffController, HcmMockController],
  providers: [
    {
      provide: 'TIME_OFF_SERVICE',
      useClass: TimeOffService,
    },
  ],
})
export class AppModule {}
