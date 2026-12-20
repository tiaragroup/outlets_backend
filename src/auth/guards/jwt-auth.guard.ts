import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PATH_METADATA } from '@nestjs/common/constants';
import { RESOURCES, hasPermission } from '../../users/permissions';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    const request = context.switchToHttp().getRequest();
    const resource: string = Reflect.getMetadata(
      PATH_METADATA,
      context.getClass(),
    );
    if (request.user.role === 'admin') return true;
    if (resource === 'auth') return true;
    if (resource === 'roles' || resource === 'users') {
      throw new ForbiddenException('Admin access is required.');
    }
    const action = {
      GET: 'view',
      POST: 'create',
      PATCH: 'edit',
      PUT: 'edit',
      DELETE: 'delete',
    }[request.method];
    // About Us uses POST to save the entire page, including initial creation.
    const allowed =
      resource === 'about-us' && request.method === 'POST'
        ? hasPermission(request.user, 'about-us.edit')
        : RESOURCES.some((item) => item.key === resource) &&
          action &&
          hasPermission(request.user, `${resource}.${action}`);
    if (!allowed)
      throw new ForbiddenException('Your role does not allow this action.');
    return true;
  }
}
