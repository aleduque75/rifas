import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class LookupTicketsDto {
  @ApiProperty({
    description: 'E-mail, WhatsApp/telefone ou código do pedido (ex: RF-A1B2C3D4)',
    example: 'maria@exemplo.com',
  })
  @IsString()
  @MinLength(4)
  query!: string;
}
