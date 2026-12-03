import { ValueObject } from '../../../../shared/domain/value-object.base';
import { ValidationError } from '../../../../shared/domain/domain-error';

interface EmailProps {
  value: string;
}

export class Email extends ValueObject<EmailProps> {
  private static readonly EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  private constructor(props: EmailProps) {
    super(props);
  }

  public static create(raw: string): Email {
    const normalized = raw.trim().toLowerCase();
    if (!Email.EMAIL_REGEX.test(normalized)) {
      throw new ValidationError('Endereço de e-mail inválido.', 'INVALID_EMAIL');
    }
    return new Email({ value: normalized });
  }

  public get value(): string {
    return this.props.value;
  }
}
