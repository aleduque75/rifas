import { randomUUID } from 'crypto';

export class UniqueEntityId {
  private readonly value: string;

  private constructor(id?: string) {
    this.value = id ?? randomUUID();
  }

  public static create(id?: string): UniqueEntityId {
    return new UniqueEntityId(id);
  }

  public toString(): string {
    return this.value;
  }

  public equals(other?: UniqueEntityId): boolean {
    if (!other) return false;
    return this.value === other.value;
  }
}
