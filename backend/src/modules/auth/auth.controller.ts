import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import {
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  setupAdminSchema,
  type AuthSession,
  type AuthSetupStatus,
  type AuthUser,
  type LoginInput,
  type RefreshTokenInput,
  type RegisterInput,
  type SetupAdminInput,
} from '@wedora/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('setup-status')
  getSetupStatus(): Promise<AuthSetupStatus> {
    return this.auth.getSetupStatus();
  }

  @Post('setup-admin')
  @HttpCode(HttpStatus.CREATED)
  setupAdmin(
    @Body(new ZodValidationPipe(setupAdminSchema)) input: SetupAdminInput,
  ): Promise<AuthSession> {
    return this.auth.setupAdmin(input);
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(
    @Body(new ZodValidationPipe(registerSchema)) input: RegisterInput,
  ): Promise<AuthSession> {
    return this.auth.register(input);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body(new ZodValidationPipe(loginSchema)) input: LoginInput): Promise<AuthSession> {
    return this.auth.login(input);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(
    @Body(new ZodValidationPipe(refreshTokenSchema)) input: RefreshTokenInput,
  ): Promise<AuthSession> {
    return this.auth.refresh(input.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Body(new ZodValidationPipe(refreshTokenSchema)) input: RefreshTokenInput,
  ): Promise<void> {
    await this.auth.logout(input.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
