import { entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class ControlDomain {
  @uuid() id!: string;
  @text({ min: 1, max: 40 }) name!: string;
  @int() targetPct!: number;
  @int() sortOrder!: number;
}
