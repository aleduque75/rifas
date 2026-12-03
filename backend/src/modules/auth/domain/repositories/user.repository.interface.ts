import { User } from '../entities/user.entity';

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByPhone(phoneDigits: string): Promise<User | null>;
  findByEmailOrPhone(query: string): Promise<User[]>;
  save(user: User): Promise<User>;
}
