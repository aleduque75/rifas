import { UniqueEntityId } from './unique-entity-id.vo';

export abstract class Entity<TProps> {
  protected readonly _id: UniqueEntityId;
  protected props: TProps;

  protected constructor(props: TProps, id?: UniqueEntityId) {
    this._id = id ?? UniqueEntityId.create();
    this.props = props;
  }

  public get id(): UniqueEntityId {
    return this._id;
  }

  public equals(entity?: Entity<TProps>): boolean {
    if (entity === null || entity === undefined) {
      return false;
    }
    if (this === entity) {
      return true;
    }
    return this._id.equals(entity._id);
  }
}
