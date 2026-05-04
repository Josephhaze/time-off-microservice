import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmployeeBalance, TimeOffRequest } from './entities';

@Injectable()
export class TimeOffService {
  private readonly logger = new Logger(TimeOffService.name);
  private readonly hcmBaseUrl = 'http://127.0.0.1:3000/api/hcm-mock';

  constructor(
    @InjectRepository(EmployeeBalance)
    private readonly balanceRepo: Repository<EmployeeBalance>,
    @InjectRepository(TimeOffRequest)
    private readonly requestRepo: Repository<TimeOffRequest>,
  ) {
    console.log('TimeOffService initialized');
  }

  async getBalance(employeeId: string, locationId: string) {
    let balance = await this.balanceRepo.findOne({ where: { employeeId, locationId } });
    if (!balance) {
      // Initial sync if not found locally
      balance = await this.syncIndividualBalance(employeeId, locationId);
    }
    return balance;
  }

  async getRequests(employeeId: string, locationId: string) {
    return await this.requestRepo.find({ 
      where: { employeeId, locationId },
      order: { id: 'DESC' }
    });
  }

  async getAllPendingRequests() {
    return await this.requestRepo.find({
      where: { status: 'PENDING' },
      order: { id: 'ASC' }
    });
  }

  async createRequest(data: { employeeId: string; locationId: string; startDate: string; endDate: string; amount: number }) {
    let localBalance = await this.getBalance(data.employeeId, data.locationId);
    
    // Just-in-Time Sync: If local balance is too low, check the HCM one last time before rejecting
    if (localBalance.balance < data.amount) {
      this.logger.log(`Insufficient local balance (${localBalance.balance}) for ${data.employeeId}. Triggering JIT sync...`);
      try {
        await this.syncIndividualBalance(data.employeeId, data.locationId);
        localBalance = await this.getBalance(data.employeeId, data.locationId); // Refresh local balance after sync
      } catch (e) {
        this.logger.warn(`JIT sync failed for ${data.employeeId}: ${e.message}`);
      }
    }

    if (localBalance.balance < data.amount) {
      throw new HttpException('Insufficient local balance', HttpStatus.BAD_REQUEST);
    }

    const request = this.requestRepo.create({ ...data, status: 'PENDING' });
    return await this.requestRepo.save(request);
  }

  async approveRequest(id: number) {
    const request = await this.requestRepo.findOne({ where: { id } });
    if (!request) throw new HttpException('Request not found', HttpStatus.NOT_FOUND);
    if (request.status !== 'PENDING') throw new HttpException('Request is already processed', HttpStatus.BAD_REQUEST);

    const localBalance = await this.getBalance(request.employeeId, request.locationId);
    if (localBalance.balance < request.amount) {
      request.status = 'SYNC_FAILED';
      await this.requestRepo.save(request);
      throw new HttpException('Insufficient balance at time of approval', HttpStatus.BAD_REQUEST);
    }

    // Defensive Sync with HCM
    try {
      const response = await fetch(`${this.hcmBaseUrl}/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: request.employeeId, locationId: request.locationId, amount: request.amount }),
      });

      if (!response.ok) {
        const error = await response.json();
        request.status = 'SYNC_FAILED';
        await this.requestRepo.save(request);
        throw new Error(error.message || 'HCM Sync Failed');
      }

      // Success
      request.status = 'APPROVED';
      await this.requestRepo.save(request);

      // Update local balance
      localBalance.balance -= request.amount;
      await this.balanceRepo.save(localBalance);

      return request;
    } catch (error) {
      this.logger.error(`Sync failed for request ${request.id}: ${error.message}`);
      request.status = 'SYNC_FAILED';
      await this.requestRepo.save(request);
      throw new HttpException(`HCM Sync Failed: ${error.message}`, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async rejectRequest(id: number) {
    const request = await this.requestRepo.findOne({ where: { id } });
    if (!request) throw new HttpException('Request not found', HttpStatus.NOT_FOUND);
    request.status = 'REJECTED';
    return await this.requestRepo.save(request);
  }

  async syncIndividualBalance(employeeId: string, locationId: string) {
    try {
      const response = await fetch(`${this.hcmBaseUrl}/balance?employeeId=${employeeId}&locationId=${locationId}`);
      if (!response.ok) throw new Error('HCM record not found');
      
      const hcmData = await response.json();
      let balance = await this.balanceRepo.findOne({ where: { employeeId, locationId } });
      
      if (!balance) {
        balance = this.balanceRepo.create({ employeeId, locationId, balance: hcmData.balance });
      } else {
        balance.balance = hcmData.balance;
      }
      
      return await this.balanceRepo.save(balance);
    } catch (error) {
      this.logger.error(`Failed to sync individual balance: ${error.message}`);
      throw new HttpException('Failed to sync with HCM', HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  async batchSync() {
    this.logger.log('Starting batch sync...');
    try {
      const response = await fetch(`${this.hcmBaseUrl}/batch`);
      const hcmCorpus = await response.json();

      for (const record of hcmCorpus) {
        let local = await this.balanceRepo.findOne({ where: { employeeId: record.employeeId, locationId: record.locationId } });
        if (!local) {
          local = this.balanceRepo.create({ employeeId: record.employeeId, locationId: record.locationId, balance: record.balance });
        } else {
          if (local.balance !== record.balance) {
            this.logger.warn(`Balance mismatch for ${record.employeeId}: Local ${local.balance}, HCM ${record.balance}. Updating local.`);
            local.balance = record.balance;
          }
        }
        await this.balanceRepo.save(local);
      }
      this.logger.log('Batch sync completed.');
      return { status: 'success', processed: hcmCorpus.length };
    } catch (error) {
      this.logger.error(`Batch sync failed: ${error.message}`);
      throw new HttpException('Batch sync failed', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
