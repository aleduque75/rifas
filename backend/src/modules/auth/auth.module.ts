import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { USER_REPOSITORY } from './domain/repositories/user.repository.interface';
import { PASSWORD_HASHER } from './application/ports/hasher.port';
import { TOKEN_PROVIDER } from './application/ports/token-provider.port';
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case';
import { LoginUseCase } from './application/use-cases/login.use-case';
import { GetProfileUseCase } from './application/use-cases/get-profile.use-case';
import { UpdateBuyerUseCase } from './application/use-cases/update-buyer.use-case';
import { PrismaUserRepository } from './infrastructure/repositories/prisma-user.repository';
import { BcryptHasherAdapter } from './infrastructure/adapters/bcrypt-hasher.adapter';
import { JwtTokenProviderAdapter } from './infrastructure/adapters/jwt-token-provider.adapter';
import { JwtStrategy } from './infrastructure/strategies/jwt.strategy';
import { AuthController } from './presentation/controllers/auth.controller';
import { AdminBuyersController } from './presentation/controllers/admin-buyers.controller';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const expiresIn = (config.get<string>('JWT_EXPIRES_IN') || '7d') as
          | `${number}d`
          | `${number}h`
          | `${number}m`
          | `${number}s`;
        return {
          secret: config.get<string>('JWT_SECRET') || 'dev-jwt-secret-change-me',
          signOptions: {
            expiresIn,
          },
        };
      },
    }),
  ],
  controllers: [AuthController, AdminBuyersController],
  providers: [
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: PASSWORD_HASHER, useClass: BcryptHasherAdapter },
    { provide: TOKEN_PROVIDER, useClass: JwtTokenProviderAdapter },
    JwtStrategy,
    RegisterUserUseCase,
    LoginUseCase,
    GetProfileUseCase,
    UpdateBuyerUseCase,
  ],
  exports: [
    USER_REPOSITORY,
    PASSWORD_HASHER,
    TOKEN_PROVIDER,
    PassportModule,
    JwtModule,
  ],
})
export class AuthModule {}
