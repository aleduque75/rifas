import { ValueObject } from '../../../../shared/domain/value-object.base';
import { ValidationError } from '../../../../shared/domain/domain-error';

interface MoneyProps {
  cents: number;
}

export class Money extends ValueObject<MoneyProps> {
  private constructor(props: MoneyProps) {
    super(props);
  }

  public static fromCents(cents: number): Money {
    if (!Number.isInteger(cents) || cents < 0) {
      throw new ValidationError(
        'Valor monetário deve ser um inteiro não negativo em centavos.',
        'INVALID_MONEY',
      );
    }
    return new Money({ cents });
  }

  public static fromReais(reais: number): Money {
    if (!Number.isFinite(reais) || reais < 0) {
      throw new ValidationError('Valor em reais inválido.', 'INVALID_MONEY');
    }
    return new Money({ cents: Math.round(reais * 100) });
  }

  public get cents(): number {
    return this.props.cents;
  }

  public get reais(): number {
    return this.props.cents / 100;
  }

  public multiply(factor: number): Money {
    if (!Number.isInteger(factor) || factor < 0) {
      throw new ValidationError('Fator multiplicador inválido.', 'INVALID_MONEY_MULTIPLIER');
    }
    return Money.fromCents(this.props.cents * factor);
  }

  public toDecimalString(): string {
    return (this.props.cents / 100).toFixed(2);
  }

  public formatBRL(): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(this.reais);
  }
}
