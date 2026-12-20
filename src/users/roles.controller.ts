import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsersService } from './users.service';
import { CreateRoleDto, SaveRoleDto } from './dto/save-role.dto';
import { ACTIONS, RESOURCES } from './permissions';

@Controller('roles')
@UseGuards(JwtAuthGuard)
export class RolesController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list() {
    return this.usersService.listRoles();
  }

  @Get('permissions')
  catalog() {
    return { resources: RESOURCES, actions: ACTIONS };
  }

  @Post()
  create(@Req() req: { user: { role: string } }, @Body() dto: CreateRoleDto) {
    this.requireAdmin(req.user.role);
    return this.usersService.saveRole(dto.key, dto, true);
  }

  @Patch(':key')
  update(
    @Req() req: { user: { role: string } },
    @Param('key') key: string,
    @Body() dto: SaveRoleDto,
  ) {
    this.requireAdmin(req.user.role);
    return this.usersService.saveRole(key, dto, false);
  }

  private requireAdmin(role: string) {
    if (role !== 'admin')
      throw new ForbiddenException('Only admins can manage roles.');
  }
}
