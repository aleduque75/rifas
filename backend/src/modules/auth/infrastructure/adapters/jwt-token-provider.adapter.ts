import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ITokenProvider,
  TokenPayload,
} from '../../application/ports/token-provider.port';

@Injectable()
export class JwtTokenProviderAdapter implements ITokenProvider {
  constructor(private readonly jwtService: JwtService) {}

  async sign(payload: TokenPayload): Promise<string> {
    return this.jwtService.signAsync(payload);
  }
}
