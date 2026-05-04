import { Controller, Get, Post, Body, Query, Inject, Param } from '@nestjs/common';
import { TimeOffService } from './time-off.service';

@Controller('time-off')
export class TimeOffController {
  constructor(
    @Inject('TIME_OFF_SERVICE')
    private readonly timeOffService: TimeOffService
  ) {
    console.log('TimeOffController initialized with service:', !!this.timeOffService);
  }

  @Get('balance')
  getBalance(@Query('employeeId') employeeId: string, @Query('locationId') locationId: string) {
    if (!this.timeOffService) {
      throw new Error('TimeOffService is NOT injected. Check AppModule providers.');
    }
    return this.timeOffService.getBalance(employeeId, locationId);
  }

  @Get('requests')
  getRequests(@Query('employeeId') employeeId: string, @Query('locationId') locationId: string) {
    return this.timeOffService.getRequests(employeeId, locationId);
  }

  @Get('pending')
  getAllPendingRequests() {
    return this.timeOffService.getAllPendingRequests();
  }

  @Post('request')
  createRequest(@Body() data: { employeeId: string; locationId: string; startDate: string; endDate: string; amount: number }) {
    return this.timeOffService.createRequest(data);
  }

  @Post('approve/:id')
  approveRequest(@Param('id') id: string) {
    return this.timeOffService.approveRequest(parseInt(id));
  }

  @Post('reject/:id')
  rejectRequest(@Param('id') id: string) {
    return this.timeOffService.rejectRequest(parseInt(id));
  }

  @Post('sync')
  triggerBatchSync() {
    if (!this.timeOffService) {
      throw new Error('TimeOffService is not injected');
    }
    return this.timeOffService.batchSync();
  }
}
