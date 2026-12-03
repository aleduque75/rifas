import { ValueObject } from '../../../../shared/domain/value-object.base';
import { ValidationError } from '../../../../shared/domain/domain-error';

interface PhoneProps {
  digits: string;
}

export class Phone extends ValueObject<PhoneProps> {
  private constructor(props: PhoneProps) {
    super(props);
  }

  public static create(raw: string): Phone {
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      throw new ValidationError(
        'Telefone/WhatsApp inválido. Informe DDD + número (10 a 13 dígitos).',
        'INVALID_PHONE',
      );
    }
    return new Phone({ digits });
  }

  public get value(): string {
    return this.props.digits;
  }

  public get formatted(): string {
    const d = this.props.digits;
    if (d.length === 11) {
      return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    }
    if (d.length === 10) {
      return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    }
    return d;
  }
}
