import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { QueryFailedError, Repository } from 'typeorm';
import { Role } from './entities/role.entity';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

const dbError = (code: string) =>
  new QueryFailedError('', [], Object.assign(new Error(), { code }));

const admin = {
  id: 1,
  name: 'Ada',
  email: 'ada@x.co',
  role: 'admin',
  isActive: true,
};
const editor = { ...admin, id: 2, email: 'ed@x.co', role: 'editor' };

describe('UsersService', () => {
  const emailLookup = { where: jest.fn(), getOne: jest.fn() };
  const createQueryBuilder = () => emailLookup;
  const manager = {
    query: jest.fn(),
    findOneBy: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    getRepository: () => ({ createQueryBuilder }),
  };
  const users = {
    createQueryBuilder,
    create: jest.fn((user: Partial<User>) => user),
    save: jest.fn(),
    manager: {
      transaction: (work: (m: typeof manager) => unknown) => work(manager),
    },
  };
  const roles = { findOneBy: jest.fn(), insert: jest.fn(), update: jest.fn() };
  const service = new UsersService(
    users as unknown as Repository<User>,
    roles as unknown as Repository<Role>,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    emailLookup.where.mockReturnValue(emailLookup);
    emailLookup.getOne.mockResolvedValue(null);
    users.create.mockImplementation((user) => user);
    users.save.mockImplementation((user: Partial<User>) =>
      Promise.resolve({ id: 3, ...user }),
    );
    roles.findOneBy.mockResolvedValue({ key: 'editor', permissions: [] });
    roles.update.mockResolvedValue({ affected: 1 });
  });

  describe('create', () => {
    const dto = {
      name: 'New',
      email: 'new@x.co',
      password: 'password123',
      role: 'editor',
    };

    it('stores a hashed password and does not return it', async () => {
      const result = await service.create(dto);

      const [[saved]] = users.save.mock.calls as [[User]];
      expect(await bcrypt.compare(dto.password, saved.password)).toBe(true);
      expect(result).toEqual({
        id: 3,
        name: 'New',
        email: 'new@x.co',
        role: 'editor',
        isActive: true,
      });
    });

    it('rejects an unknown role', async () => {
      roles.findOneBy.mockResolvedValue(null);
      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
      expect(users.save).not.toHaveBeenCalled();
    });

    it('rejects a password over 72 bytes, which bcrypt would truncate', async () => {
      await expect(
        service.create({ ...dto, password: 'é'.repeat(37) }),
      ).rejects.toThrow(BadRequestException);
      expect(users.save).not.toHaveBeenCalled();
    });

    it('rejects a taken email', async () => {
      emailLookup.getOne.mockResolvedValue(editor);
      await expect(service.create(dto)).rejects.toThrow(ConflictException);
      expect(users.save).not.toHaveBeenCalled();
    });

    it('reports a conflict when another request takes the email first', async () => {
      users.save.mockRejectedValue(dbError('23505'));
      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('updateUser', () => {
    it('cancels a pending password reset when the email changes', async () => {
      manager.findOneBy.mockResolvedValue(editor);
      await service.updateUser(2, { name: 'Ed', email: 'new@x.co' });
      expect(manager.update).toHaveBeenCalledWith(User, 2, {
        name: 'Ed',
        email: 'new@x.co',
        resetPasswordToken: null,
        resetPasswordExpiresAt: null,
      });
    });

    it('keeps a pending password reset when only the name changes', async () => {
      manager.findOneBy.mockResolvedValue(editor);
      await service.updateUser(2, { name: 'Ed', email: editor.email });
      expect(manager.update).toHaveBeenCalledWith(User, 2, {
        name: 'Ed',
        email: editor.email,
      });
    });

    it('rejects a taken email', async () => {
      manager.findOneBy.mockResolvedValue(editor);
      emailLookup.getOne.mockResolvedValue(admin);
      await expect(
        service.updateUser(2, { name: 'Ed', email: admin.email }),
      ).rejects.toThrow(ConflictException);
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('rejects a missing user', async () => {
      manager.findOneBy.mockResolvedValue(null);
      await expect(
        service.updateUser(9, { name: 'X', email: 'x@x.co' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteUser', () => {
    it('refuses to delete your own account', async () => {
      await expect(service.deleteUser(1, 1)).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.delete).not.toHaveBeenCalled();
    });

    it('refuses to delete the last active admin', async () => {
      manager.findOneBy.mockResolvedValue(admin);
      manager.count.mockResolvedValue(1);
      await expect(service.deleteUser(1, 2)).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.count).toHaveBeenCalledWith(User, {
        where: { role: 'admin', isActive: true },
      });
      expect(manager.delete).not.toHaveBeenCalled();
    });

    it.each([
      ['an admin when another remains', admin, 2],
      ['an inactive admin', { ...admin, isActive: false }, 1],
      ['a non-admin', editor, 1],
    ])('deletes %s', async (_, user, admins) => {
      manager.findOneBy.mockResolvedValue(user);
      manager.count.mockResolvedValue(admins);
      await service.deleteUser(user.id, 99);
      expect(manager.delete).toHaveBeenCalledWith(User, user.id);
    });

    it('rejects a missing user', async () => {
      manager.findOneBy.mockResolvedValue(null);
      await expect(service.deleteUser(9, 1)).rejects.toThrow(NotFoundException);
    });

    it('reports a conflict when the user has related records', async () => {
      manager.findOneBy.mockResolvedValue(editor);
      manager.delete.mockRejectedValue(dbError('23503'));
      await expect(service.deleteUser(2, 1)).rejects.toThrow(ConflictException);
    });
  });

  describe('assignRole', () => {
    it('refuses to demote the last active admin', async () => {
      manager.findOneBy.mockResolvedValue(admin);
      manager.count.mockResolvedValue(1);
      await expect(service.assignRole(1, 'editor')).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('demotes an admin when another remains', async () => {
      manager.findOneBy.mockResolvedValue(admin);
      manager.count.mockResolvedValue(2);
      await expect(service.assignRole(1, 'editor')).resolves.toMatchObject({
        id: 1,
        role: 'editor',
      });
      expect(manager.update).toHaveBeenCalledWith(User, 1, { role: 'editor' });
    });

    it('rejects an unknown role', async () => {
      roles.findOneBy.mockResolvedValue(null);
      await expect(service.assignRole(2, 'nope')).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('rejects a missing user', async () => {
      manager.findOneBy.mockResolvedValue(null);
      await expect(service.assignRole(9, 'editor')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  it('takes the same lock before every admin count or user change', async () => {
    manager.findOneBy.mockResolvedValue(editor);
    await service.assignRole(2, 'viewer');
    await service.deleteUser(2, 1);
    await service.updateUser(2, { name: 'Ed', email: editor.email });

    const locks = manager.query.mock.calls.map(([sql]: [string]) => sql);
    expect(locks).toHaveLength(3);
    expect(locks[0]).toContain('pg_advisory_xact_lock');
    expect(new Set(locks).size).toBe(1);
    manager.query.mock.invocationCallOrder.forEach((lock, i) =>
      expect(lock).toBeLessThan(manager.findOneBy.mock.invocationCallOrder[i]),
    );
  });

  describe('saveRole', () => {
    it('adds view to every section with a write permission, once', async () => {
      const permissions = ['sliders.edit', 'sliders.delete', 'galleries.view'];
      await service.saveRole('staff', { name: 'Staff', permissions }, true);
      expect(roles.insert).toHaveBeenCalledWith({
        key: 'staff',
        name: 'Staff',
        permissions: [
          'sliders.edit',
          'sliders.view',
          'sliders.delete',
          'galleries.view',
        ],
      });
    });

    it.each([true, false])(
      'never changes the admin role (creating: %s)',
      async (creating) => {
        await expect(
          service.saveRole('admin', { name: 'A', permissions: [] }, creating),
        ).rejects.toThrow(BadRequestException);
        expect(roles.insert).not.toHaveBeenCalled();
        expect(roles.update).not.toHaveBeenCalled();
      },
    );

    it('updates an existing role', async () => {
      await service.saveRole('editor', { name: 'E', permissions: [] }, false);
      expect(roles.update).toHaveBeenCalledWith('editor', {
        name: 'E',
        permissions: [],
      });
    });

    it('rejects updating a missing role', async () => {
      roles.update.mockResolvedValue({ affected: 0 });
      await expect(
        service.saveRole('nope', { name: 'N', permissions: [] }, false),
      ).rejects.toThrow(NotFoundException);
    });

    it('reports a conflict for a duplicate key', async () => {
      roles.insert.mockRejectedValue(dbError('23505'));
      await expect(
        service.saveRole('editor', { name: 'E', permissions: [] }, true),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('permissionsForRole', () => {
    it('gives admin everything without reading the roles table', async () => {
      await expect(service.permissionsForRole('admin')).resolves.toEqual(['*']);
      expect(roles.findOneBy).not.toHaveBeenCalled();
    });

    it('returns the stored permissions, or none for an unknown role', async () => {
      roles.findOneBy.mockResolvedValueOnce({ permissions: ['sliders.view'] });
      await expect(service.permissionsForRole('staff')).resolves.toEqual([
        'sliders.view',
      ]);
      roles.findOneBy.mockResolvedValueOnce(null);
      await expect(service.permissionsForRole('gone')).resolves.toEqual([]);
    });
  });
});
