import { PixSettings } from '../entities/pix-settings.entity';

export const PIX_SETTINGS_REPOSITORY = Symbol('PIX_SETTINGS_REPOSITORY');

export interface IPixSettingsRepository {
  get(): Promise<PixSettings | null>;
  save(settings: PixSettings): Promise<PixSettings>;
}
