import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';
import { EUserGender, EUserRole } from './enum';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  username: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  password: string;

  @Column({
    type: 'enum',
    enum: EUserGender,
    nullable: true,
  })
  gender: EUserGender;

  @Column({
    type: 'enum',
    enum: EUserRole,
    default: EUserRole.CLIENT,
  })
  role: EUserRole;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}