import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('roles')
export class Role {
  @PrimaryColumn({ length: 50 })
  key: string;

  @Column({ length: 100 })
  name: string;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  permissions: string[];
}
