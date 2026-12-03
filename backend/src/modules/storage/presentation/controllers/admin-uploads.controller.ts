import {
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/presentation/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/presentation/guards/roles.guard';
import { Roles } from '../../../auth/presentation/decorators/roles.decorator';
import { UserRole } from '../../../auth/domain/enums/user-role.enum';
import {
  UploadedImageInput,
  UploadImageUseCase,
} from '../../application/use-cases/upload-image.use-case';

@ApiTags('Admin - Uploads (Cloudflare R2)')
@Controller('admin/uploads')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class AdminUploadsController {
  constructor(private readonly uploadImageUseCase: UploadImageUseCase) {}

  @Post('image')
  @ApiOperation({
    summary: 'Enviar imagem da rifa para Cloudflare R2 (ou disco local em dev)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    const input: UploadedImageInput | undefined = file
      ? {
          buffer: file.buffer,
          mimetype: file.mimetype,
          originalname: file.originalname,
          size: file.size,
        }
      : undefined;
    return this.uploadImageUseCase.execute(input, 'raffles');
  }
}
