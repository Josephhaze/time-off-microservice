import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity()
export class EmployeeBalance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  employeeId: string;

  @Column({ type: 'varchar' })
  locationId: string;

  @Column({ type: 'float' })
  balance: number;

  @UpdateDateColumn()
  lastSyncedAt: Date;
}

@Entity()
export class TimeOffRequest {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar' })
  employeeId: string;

  @Column({ type: 'varchar' })
  locationId: string;

  @Column({ type: 'varchar' })
  startDate: string;

  @Column({ type: 'varchar' })
  endDate: string;

  @Column({ type: 'float' })
  amount: number;

  @Column({ type: 'varchar', default: 'PENDING' })
  status: string; // PENDING, APPROVED, REJECTED, SYNC_FAILED

  @CreateDateColumn()
  createdAt: Date;
}
