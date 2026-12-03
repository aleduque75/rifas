import { UserRole } from '../../domain/enums/user-role.enum';

export interface UserResponseDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  phoneFormatted: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponseDto {
  accessToken: string;
  user: UserResponseDto;
}
