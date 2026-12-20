import {
  Body,
  Controller,
  ForbiddenException,
  Post,
  Get,
  Patch,
  Delete,
  HttpCode,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UserRole } from './entities/user.entity';
import { UsersService } from './users.service';
import { AssignRoleDto } from './dto/save-role.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list(@Req() req: { user: { role: string } }) {
    if (req.user.role !== UserRole.ADMIN)
      throw new ForbiddenException('Only admins can manage users.');
    return this.usersService.listUsers();
  }

  @Patch(':id/role')
  assignRole(
    @Req() req: { user: { role: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignRoleDto,
  ) {
    if (req.user.role !== UserRole.ADMIN)
      throw new ForbiddenException('Only admins can manage users.');
    return this.usersService.assignRole(id, dto.role);
  }

  @Post()
  create(@Req() req: { user: { role: string } }, @Body() dto: CreateUserDto) {
    if (req.user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admins can create users.');
    }
    return this.usersService.create(dto);
  }

  @Patch(':id')
  update(
    @Req() req: { user: { role: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    if (req.user.role !== UserRole.ADMIN)
      throw new ForbiddenException('Only admins can manage users.');
    return this.usersService.updateUser(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Req() req: { user: { id: number; role: string } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (req.user.role !== UserRole.ADMIN)
      throw new ForbiddenException('Only admins can manage users.');
    return this.usersService.deleteUser(id, req.user.id);
  }
}
