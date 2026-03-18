import { Entity, Column, PrimaryGeneratedColumn } from 'typeorm';

@Entity('token_blacklist')
export class TokenBlacklistEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'text' })
  token: string;
}
