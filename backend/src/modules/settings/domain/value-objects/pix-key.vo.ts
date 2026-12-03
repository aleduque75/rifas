import { ValueObject } from '../../../../shared/domain/value-object.base';
import { ValidationError } from '../../../../shared/domain/domain-error';

interface PixKeyProps {
  value: string;
}

export class PixKey extends ValueObject<PixKeyProps> {
  private constructor(props: PixKeyProps) {
    super(props);
  }

  public static create(raw: string): PixKey {
    const trimmed = raw.trim();
    if (trimmed.length < 5 || trimmed.length > 77) {
      throw new ValidationError(
        'Chave PIX inválida. Deve ter entre 5 e 77 caracteres (CPF, CNPJ, e-mail, telefone +55... ou chave aleatória EVP).',
        'INVALID_PIX_KEY',
      );
    }
    return new PixKey({ value: trimmed });
  }

  public get value(): string {
    return this.props.value;
  }
}
