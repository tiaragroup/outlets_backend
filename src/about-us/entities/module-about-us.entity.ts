import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { OutletModule } from '../../menu/entities/module.entity';
import type { AboutSectionDto } from '../dto/save-about-us.dto';

@Entity('module_about_us')
export class ModuleAboutUs {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'module_id',
    type: 'integer',
    unique: true,
  })
  moduleId: number;

  @ManyToOne(() => OutletModule, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module: OutletModule;

  @Column({ type: 'jsonb' })
  sections: AboutSectionDto[];

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt: Date;
}