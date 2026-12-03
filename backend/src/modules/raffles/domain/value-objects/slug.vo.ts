import { ValueObject } from '../../../../shared/domain/value-object.base';
import { ValidationError } from '../../../../shared/domain/domain-error';

interface SlugProps {
  value: string;
}

export class Slug extends ValueObject<SlugProps> {
  private static readonly SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  private constructor(props: SlugProps) {
    super(props);
  }

  public static fromText(text: string): Slug {
    const normalized = text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);

    return Slug.create(normalized);
  }

  public static create(raw: string): Slug {
    const value = raw.trim().toLowerCase();
    if (value.length < 3 || !Slug.SLUG_REGEX.test(value)) {
      throw new ValidationError(
        'Slug inválido. Use apenas letras minúsculas, números e hífens (mínimo 3 caracteres).',
        'INVALID_SLUG',
      );
    }
    return new Slug({ value });
  }

  public get value(): string {
    return this.props.value;
  }
}
