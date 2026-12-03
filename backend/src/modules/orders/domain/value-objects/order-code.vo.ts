import { randomBytes } from 'crypto';
import { ValueObject } from '../../../../shared/domain/value-object.base';

interface OrderCodeProps {
  value: string;
}

export class OrderCode extends ValueObject<OrderCodeProps> {
  private constructor(props: OrderCodeProps) {
    super(props);
  }

  public static generate(): OrderCode {
    const token = randomBytes(4).toString('hex').toUpperCase();
    return new OrderCode({ value: `RF-${token}` });
  }

  public static create(value: string): OrderCode {
    return new OrderCode({ value: value.trim().toUpperCase() });
  }

  public get value(): string {
    return this.props.value;
  }

  /**
   * BACEN EMVCo txId allows alphanumeric up to 25 chars (no hyphens/spaces).
   */
  public toPixTxId(): string {
    return this.props.value.replace(/[^A-Z0-9]/g, '').slice(0, 25);
  }
}
