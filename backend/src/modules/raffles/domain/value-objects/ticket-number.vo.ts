import { ValueObject } from '../../../../shared/domain/value-object.base';
import { ValidationError } from '../../../../shared/domain/domain-error';

interface TicketNumberProps {
  value: number;
  totalTickets: number;
}

export class TicketNumber extends ValueObject<TicketNumberProps> {
  private constructor(props: TicketNumberProps) {
    super(props);
  }

  public static create(value: number, totalTickets: number): TicketNumber {
    if (!Number.isInteger(value) || value < 1 || value > totalTickets) {
      throw new ValidationError(
        `Número da cota ${value} inválido. Deve estar entre 1 e ${totalTickets}.`,
        'INVALID_TICKET_NUMBER',
      );
    }
    return new TicketNumber({ value, totalTickets });
  }

  public get value(): number {
    return this.props.value;
  }

  public format(): string {
    const padLength = Math.max(3, String(this.props.totalTickets).length);
    return String(this.props.value).padStart(padLength, '0');
  }
}
