import {
  Controller,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from './jwt-auth.guard';

type TestUser = { role: string; permissions?: string[] };

const run = (path: string, method: string, user: TestUser) => {
  @Controller(path)
  class TestController {}

  return new JwtAuthGuard().canActivate({
    getClass: () => TestController,
    switchToHttp: () => ({ getRequest: () => ({ method, user }) }),
  } as unknown as ExecutionContext);
};

const staff = (...permissions: string[]): TestUser => ({
  role: 'staff',
  permissions,
});

describe('JwtAuthGuard', () => {
  let authenticate: jest.SpyInstance;

  beforeEach(() => {
    // AuthGuard('jwt') is memoized, so this is the class JwtAuthGuard extends.
    authenticate = jest
      .spyOn(AuthGuard('jwt').prototype, 'canActivate')
      .mockResolvedValue(true);
  });

  afterEach(() => jest.restoreAllMocks());

  it('rejects when authentication fails, even for an admin', async () => {
    authenticate.mockRejectedValue(new UnauthorizedException());
    await expect(run('sliders', 'GET', { role: 'admin' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it.each(['sliders', 'users', 'roles', 'unknown'])(
    'lets an admin through on %s',
    async (path) => {
      await expect(run(path, 'DELETE', { role: 'admin' })).resolves.toBe(true);
    },
  );

  it('lets any signed-in user reach auth routes', async () => {
    await expect(run('auth', 'POST', staff())).resolves.toBe(true);
  });

  it.each(['users', 'roles'])('keeps non-admins out of %s', async (path) => {
    await expect(run(path, 'GET', staff(`${path}.view`, '*'))).rejects.toThrow(
      'Admin access is required.',
    );
  });

  it.each([
    ['GET', 'view'],
    ['POST', 'create'],
    ['PATCH', 'edit'],
    ['PUT', 'edit'],
    ['DELETE', 'delete'],
  ])('%s requires only the %s permission', async (method, action) => {
    const others = ['view', 'create', 'edit', 'delete']
      .filter((other) => other !== action)
      .map((other) => `sliders.${other}`);

    await expect(
      run('sliders', method, staff(`sliders.${action}`)),
    ).resolves.toBe(true);
    await expect(run('sliders', method, staff(...others))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('does not carry a permission over to another section', async () => {
    await expect(
      run('promotions', 'PATCH', staff('sliders.edit')),
    ).rejects.toThrow(ForbiddenException);
  });

  it('saves About Us (POST) with the edit permission', async () => {
    await expect(run('about-us', 'POST', staff('about-us.edit'))).resolves.toBe(
      true,
    );
    await expect(
      run('about-us', 'POST', staff('about-us.view', 'about-us.create')),
    ).rejects.toThrow(ForbiddenException);
  });

  it('denies by default', async () => {
    const denied = ForbiddenException;
    await expect(run('unknown', 'GET', staff('unknown.view'))).rejects.toThrow(
      denied,
    );
    await expect(
      run('sliders', 'OPTIONS', staff('sliders.undefined')),
    ).rejects.toThrow(denied);
    await expect(run('sliders', 'GET', { role: 'staff' })).rejects.toThrow(
      denied,
    );
  });
});
