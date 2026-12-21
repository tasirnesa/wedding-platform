import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  createUserAdminSchema,
  updateUserAdminSchema,
  type AuthUser,
  type CreateUserAdminInput,
  type ManagedUserSummary,
  type UpdateUserAdminInput,
} from '@wedora/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePlatformRoles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PlatformRolesGuard } from '../../common/guards/platform-roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, PlatformRolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePlatformRoles('admin', 'operator')
  list(@Query('search') search?: string): Promise<ManagedUserSummary[]> {
    return this.users.listUsers(search);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePlatformRoles('admin')
  create(
    @Body(new ZodValidationPipe(createUserAdminSchema)) input: CreateUserAdminInput,
  ): Promise<ManagedUserSummary> {
    return this.users.createUser(input);
  }

  @Patch(':id')
  @RequirePlatformRoles('admin')
  update(
    @Param('id') id: string,
    @CurrentUser() actor: AuthUser,
    @Body(new ZodValidationPipe(updateUserAdminSchema)) input: UpdateUserAdminInput,
  ): Promise<ManagedUserSummary> {
    return this.users.updateUser(id, actor.id, input);
  }
}
