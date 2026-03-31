import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { UserEntity } from './user.entity';
import { EReportTarget, EReportStatus } from './enum.entity';

@Entity('reports')
export class ReportEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: EReportTarget })
  targetType: EReportTarget;

  @Column()
  targetId: string;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'enum', enum: EReportStatus, default: EReportStatus.PENDING })
  status: EReportStatus;

  @Column({ type: 'text', nullable: true })
  adminNote: string;

  @ManyToOne(() => UserEntity, (user) => user.reports, { onDelete: 'CASCADE' })
  reporter: UserEntity;
}
