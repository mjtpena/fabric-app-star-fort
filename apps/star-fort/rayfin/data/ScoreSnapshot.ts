import { date, decimal, entity, role, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class ScoreSnapshot {
  @uuid() id!: string;
  @date() on!: Date;
  @uuid() domainId!: string;
  @decimal() pct!: number;
}
