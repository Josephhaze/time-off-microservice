import { Controller, Get, Post, Body, Query, HttpException, HttpStatus } from '@nestjs/common';

interface HCMBalance {
  employeeId: string;
  locationId: string;
  balance: number;
}

@Controller('hcm-mock')
export class HcmMockController {
  // In-memory store for the mock HCM
  private balances: HCMBalance[] = [
    { employeeId: 'emp1', locationId: 'loc1', balance: 10 },
    { employeeId: 'emp2', locationId: 'loc1', balance: 5 },
  ];

  @Get('balance')
  getBalance(@Query('employeeId') employeeId: string, @Query('locationId') locationId: string) {
    const record = this.balances.find(b => b.employeeId === employeeId && b.locationId === locationId);
    if (!record) {
      throw new HttpException('Employee/Location not found in HCM', HttpStatus.NOT_FOUND);
    }
    return record;
  }

  @Post('request')
  syncRequest(@Body() data: { employeeId: string; locationId: string; amount: number }) {
    const record = this.balances.find(b => b.employeeId === data.employeeId && b.locationId === data.locationId);
    if (!record) {
      throw new HttpException('Invalid dimensions', HttpStatus.BAD_REQUEST);
    }
    if (record.balance < data.amount) {
      throw new HttpException('Insufficient HCM balance', HttpStatus.BAD_REQUEST);
    }
    
    // Simulate deduction
    record.balance -= data.amount;
    return { status: 'success', newBalance: record.balance };
  }

  @Get('batch')
  getBatch() {
    return this.balances;
  }

  // Helper for tests to simulate independent updates
  @Post('update-balance')
  updateBalance(@Body() data: { employeeId: string; locationId: string; amount: number }) {
    const record = this.balances.find(b => b.employeeId === data.employeeId && b.locationId === data.locationId);
    if (record) {
      record.balance += data.amount;
    } else {
      this.balances.push({ ...data, balance: data.amount });
    }
    return { status: 'updated' };
  }

  @Post('set-balance')
  setBalance(@Body() data: { employeeId: string; locationId: string; balance: number }) {
    const record = this.balances.find(b => b.employeeId === data.employeeId && b.locationId === data.locationId);
    if (record) {
      record.balance = data.balance;
    } else {
      this.balances.push(data);
    }
    return { status: 'set', balance: data.balance };
  }
}
