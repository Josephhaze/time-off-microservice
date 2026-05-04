import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TimeOffService } from './time-off.service';
import { EmployeeBalance, TimeOffRequest } from './entities';
import { HcmMockController } from '../hcm-mock/hcm-mock.controller';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('TimeOff Microservice E2E', () => {
  let app: INestApplication;
  let service: TimeOffService;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'sqlite',
          database: ':memory:',
          entities: [EmployeeBalance, TimeOffRequest],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([EmployeeBalance, TimeOffRequest]),
      ],
      controllers: [HcmMockController],
      providers: [TimeOffService],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    service = moduleFixture.get<TimeOffService>(TimeOffService);

    // Mock global fetch for internal calls to HCM Mock
    // In a real app, we'd use a real HTTP client and mock it properly
    // Here we'll just mock the fetch to call the controller directly or use supertest
    global.fetch = vi.fn(async (url: string, init?: any) => {
      const urlObj = new URL(url);
      const path = urlObj.pathname + urlObj.search;
      const method = init?.method || 'GET';
      const body = init?.body ? JSON.parse(init.body) : undefined;

      // Ensure we handle the /api prefix correctly in tests
      const response = await request(app.getHttpServer())[method.toLowerCase()](path).send(body);
      
      return {
        ok: response.status >= 200 && response.status < 300,
        status: response.status,
        json: async () => response.body,
      } as any;
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('should sync initial balance from HCM', async () => {
    const balance = await service.getBalance('emp1', 'loc1');
    expect(balance.balance).toBe(10);
  });

  it('should successfully process a time-off request', async () => {
    const req = await service.createRequest({
      employeeId: 'emp1',
      locationId: 'loc1',
      startDate: '2026-05-01',
      endDate: '2026-05-02',
      amount: 2,
    });

    expect(req.status).toBe('PENDING');
    
    // Manager approves
    await service.approveRequest(req.id);
    
    const approvedReq = await (service as any).requestRepo.findOne({ where: { id: req.id } });
    expect(approvedReq.status).toBe('APPROVED');
    
    const newBalance = await service.getBalance('emp1', 'loc1');
    expect(newBalance.balance).toBe(8);
  });

  it('should fail if local balance is insufficient', async () => {
    await expect(service.createRequest({
      employeeId: 'emp1',
      locationId: 'loc1',
      startDate: '2026-05-01',
      endDate: '2026-05-02',
      amount: 20,
    })).rejects.toThrow('Insufficient local balance');
  });

  it('should automatically sync with HCM if local balance is insufficient (JIT sync)', async () => {
    // 1. Initial sync (10 days)
    await service.getBalance('emp1', 'loc1');
    
    // 2. Simulate external replenishment in HCM (add 20 days, total 30)
    await request(app.getHttpServer())
      .post('/api/hcm-mock/update-balance')
      .send({ employeeId: 'emp1', locationId: 'loc1', amount: 20 });

    // 3. Request 15 days (local thinks it only has 10)
    const req = await service.createRequest({
      employeeId: 'emp1',
      locationId: 'loc1',
      startDate: '2026-05-01',
      endDate: '2026-05-02',
      amount: 15,
    });

    // 4. Verification: Request should be created (PENDING) because JIT sync found the 30 days
    expect(req.status).toBe('PENDING');
    
    const local = await service.getBalance('emp1', 'loc1');
    expect(local.balance).toBe(30); // Local balance should have been updated by JIT sync
  });

  it('should handle HCM sync failure and update status', async () => {
    // Attempt to request more than HCM has (even if local thinks it has enough)
    const local = await service.getBalance('emp1', 'loc1');
    local.balance = 100;
    await (service as any).balanceRepo.save(local);

    const req = await service.createRequest({
      employeeId: 'emp1',
      locationId: 'loc1',
      startDate: '2026-05-01',
      endDate: '2026-05-02',
      amount: 50, 
    });

    await expect(service.approveRequest(req.id)).rejects.toThrow('HCM Sync Failed');

    // Check that the request is marked as SYNC_FAILED
    const updatedReq = await (service as any).requestRepo.findOne({ where: { id: req.id } });
    expect(updatedReq.status).toBe('SYNC_FAILED');
  });

  it('should reconcile balances during batch sync', async () => {
    // 1. Initial sync
    await service.getBalance('emp1', 'loc1');
    
    // 2. Simulate independent HCM update (anniversary bonus)
    await request(app.getHttpServer())
      .post('/api/hcm-mock/update-balance')
      .send({ employeeId: 'emp1', locationId: 'loc1', amount: 5 });

    // 3. Batch sync
    await service.batchSync();

    // 4. Check local balance
    const local = await service.getBalance('emp1', 'loc1');
    expect(local.balance).toBe(15); // 10 + 5
  });
});
