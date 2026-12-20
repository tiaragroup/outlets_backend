import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, QueryFailedError, Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import * as bcrypt from 'bcrypt';
import { Role } from './entities/role.entity';
import { SaveRoleDto } from './dto/save-role.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Role) private readonly roleRepository: Repository<Role>,
  ) {}

  async create(dto: CreateUserDto) {
    await this.requireRole(dto.role);
    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('Password must be at most 72 UTF-8 bytes.');
    }
    const existing = await this.userRepository
      .createQueryBuilder('user')
      .where('LOWER(user.email) = :email', { email: dto.email })
      .getOne();
    if (existing) {
      throw new ConflictException('A user with this email already exists.');
    }
    const password = await bcrypt.hash(dto.password, 12);
    try {
      const user = await this.userRepository.save(
        this.userRepository.create({
          name: dto.name,
          email: dto.email,
          password,
          role: dto.role,
          isActive: true,
        }),
      );
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
      };
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === '23505'
      ) {
        throw new ConflictException('A user with this email already exists.');
      }
      throw error;
    }
  }

  findById(id: number) {
    return this.userRepository.findOne({
      where: { id },
    });
  }

  async permissionsForRole(role: string) {
    if (role === 'admin') return ['*'];
    return (
      (await this.roleRepository.findOneBy({ key: role }))?.permissions ?? []
    );
  }

  listRoles() {
    return this.roleRepository.find({ order: { name: 'ASC' } });
  }

  listUsers() {
    return this.userRepository.find({
      select: { id: true, name: true, email: true, role: true, isActive: true },
      order: { id: 'ASC' },
    });
  }

  async updateUser(id: number, dto: UpdateUserDto) {
    try {
      return await this.userRepository.manager.transaction(async (manager) => {
        await manager.query('SELECT pg_advisory_xact_lock(1800000000000)');
        const user = await manager.findOneBy(User, { id });
        if (!user) throw new NotFoundException('User not found.');
        const duplicate = await manager
          .getRepository(User)
          .createQueryBuilder('user')
          .where('LOWER(user.email) = :email AND user.id <> :id', {
            email: dto.email,
            id,
          })
          .getOne();
        if (duplicate)
          throw new ConflictException('A user with this email already exists.');
        const changes =
          user.email === dto.email
            ? { name: dto.name, email: dto.email }
            : {
                name: dto.name,
                email: dto.email,
                resetPasswordToken: null,
                resetPasswordExpiresAt: null,
              };
        await manager.update(User, id, changes);
        return {
          id: user.id,
          name: dto.name,
          email: dto.email,
          role: user.role,
          isActive: user.isActive,
        };
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === '23505'
      ) {
        throw new ConflictException('A user with this email already exists.');
      }
      throw error;
    }
  }

  async deleteUser(id: number, actorId: number): Promise<void> {
    if (id === actorId)
      throw new BadRequestException('You cannot delete your own account.');
    try {
      await this.userRepository.manager.transaction(async (manager) => {
        // Share the role-assignment lock so concurrent removals cannot remove every admin.
        await manager.query('SELECT pg_advisory_xact_lock(1800000000000)');
        const user = await manager.findOneBy(User, { id });
        if (!user) throw new NotFoundException('User not found.');
        if (user.role === 'admin' && user.isActive) {
          const admins = await manager.count(User, {
            where: { role: 'admin', isActive: true },
          });
          if (admins <= 1)
            throw new BadRequestException(
              'At least one active admin must remain.',
            );
        }
        await manager.delete(User, id);
      });
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === '23503'
      ) {
        throw new ConflictException(
          'This user has related records and cannot be deleted.',
        );
      }
      throw error;
    }
  }

  async requireRole(key: string) {
    const role = await this.roleRepository.findOneBy({ key });
    if (!role) throw new BadRequestException('Select an existing role.');
    return role;
  }

  async saveRole(key: string, dto: SaveRoleDto, creating: boolean) {
    if (key === 'admin')
      throw new BadRequestException('The Admin role always has full access.');
    // Every write permission also grants access to its section.
    const permissions = [
      ...new Set(
        dto.permissions.flatMap((permission) => [
          permission,
          `${permission.split('.')[0]}.view`,
        ]),
      ),
    ];
    try {
      if (creating) {
        await this.roleRepository.insert({ key, name: dto.name, permissions });
        return this.requireRole(key);
      }
      const result = await this.roleRepository.update(key, {
        name: dto.name,
        permissions,
      });
      if (!result.affected) throw new NotFoundException('Role not found.');
      return this.requireRole(key);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === '23505'
      )
        throw new ConflictException('A role with this key already exists.');
      throw error;
    }
  }

  async assignRole(id: number, role: string) {
    await this.requireRole(role);
    return this.userRepository.manager.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(1800000000000)');
      const user = await manager.findOneBy(User, { id });
      if (!user) throw new NotFoundException('User not found.');
      if (user.role === 'admin' && user.isActive && role !== 'admin') {
        const admins = await manager.count(User, {
          where: { role: 'admin', isActive: true },
        });
        if (admins <= 1)
          throw new BadRequestException(
            'At least one active admin must remain.',
          );
      }
      await manager.update(User, id, { role });
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        isActive: user.isActive,
      };
    });
  }

  findByEmailWithPassword(email: string) {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  updatePassword(id: number, password: string) {
    return this.userRepository.update(id, {
      password,
      resetPasswordToken: null,
      resetPasswordExpiresAt: null,
    });
  }

  findByEmail(email: string) {
    return this.userRepository.findOne({
      where: { email: email.toLowerCase() },
    });
  }

  setResetToken(id: number, tokenHash: string, expiresAt: Date) {
    return this.userRepository.update(id, {
      resetPasswordToken: tokenHash,
      resetPasswordExpiresAt: expiresAt,
    });
  }

  findByValidResetToken(tokenHash: string) {
    return this.userRepository.findOne({
      where: {
        resetPasswordToken: tokenHash,
        resetPasswordExpiresAt: MoreThan(new Date()),
      },
    });
  }
}
