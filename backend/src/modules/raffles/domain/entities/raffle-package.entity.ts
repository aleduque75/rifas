import { Entity } from '../../../../shared/domain/entity.base';
import { UniqueEntityId } from '../../../../shared/domain/unique-entity-id.vo';
import { ValidationError } from '../../../../shared/domain/domain-error';
import { Money } from '../value-objects/money.vo';

export interface RafflePackageProps {
  name: string;
  quantity: number;
  totalPrice: Money;
  isPopular: boolean;
}

export class RafflePackage extends Entity<RafflePackageProps> {
  private constructor(props: RafflePackageProps, id?: UniqueEntityId) {
    super(props, id);
  }

  public static create(
    params: {
      name: string;
      quantity: number;
      totalPrice: Money;
      isPopular?: boolean;
    },
    id?: UniqueEntityId,
  ): RafflePackage {
    if (!params.name.trim()) {
      throw new ValidationError(
        'Nome do pacote promocional é obrigatório.',
        'INVALID_PACKAGE_NAME',
      );
    }
    if (!Number.isInteger(params.quantity) || params.quantity < 2) {
      throw new ValidationError(
        'A quantidade de cotas de um pacote promocional deve ser no mínimo 2.',
        'INVALID_PACKAGE_QUANTITY',
      );
    }
    if (params.totalPrice.cents <= 0) {
      throw new ValidationError(
        'O preço do pacote promocional deve ser maior que zero.',
        'INVALID_PACKAGE_PRICE',
      );
    }

    return new RafflePackage(
      {
        name: params.name.trim(),
        quantity: params.quantity,
        totalPrice: params.totalPrice,
        isPopular: params.isPopular ?? false,
      },
      id,
    );
  }

  public get name(): string {
    return this.props.name;
  }

  public get quantity(): number {
    return this.props.quantity;
  }

  public get totalPrice(): Money {
    return this.props.totalPrice;
  }

  public get isPopular(): boolean {
    return this.props.isPopular;
  }
}
